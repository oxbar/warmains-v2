import { Injectable, inject } from '@angular/core';
import { APP_CONFIG } from '../../../core/config/app-config';
import { ScriptLoaderService } from '../../../core/http/script-loader.service';
import type { Appearance, Gender, PlayableRace } from '../../../core/wow/wow.models';
import { CUSTOMIZATION_FIELDS, toModelId, type ViewerItem } from './model-viewer.mapping';
import type {
  CustomizationPayload,
  ZamModelOptions,
  ZamViewerInstance,
} from './model-viewer.types';

export interface ViewerRequest {
  container: HTMLElement;
  race: PlayableRace;
  gender: Gender;
  appearance: Appearance;
  items: ViewerItem[];
  aspect?: number;
}

const WOW_INVENTORY_TYPES = {
  INVENTORY_TYPE_HEAD: 1,
  INVENTORY_TYPE_NECK: 2,
  INVENTORY_TYPE_SHOULDERS: 3,
  INVENTORY_TYPE_SHIRT: 4,
  INVENTORY_TYPE_CHEST: 5,
  INVENTORY_TYPE_WAIST: 6,
  INVENTORY_TYPE_LEGS: 7,
  INVENTORY_TYPE_FEET: 8,
  INVENTORY_TYPE_WRISTS: 9,
  INVENTORY_TYPE_HANDS: 10,
  INVENTORY_TYPE_FINGER: 11,
  INVENTORY_TYPE_TRINKET: 12,
  INVENTORY_TYPE_ONE_HAND: 13,
  INVENTORY_TYPE_SHIELD: 14,
  INVENTORY_TYPE_RANGED: 15,
  INVENTORY_TYPE_BACK: 16,
  INVENTORY_TYPE_TWO_HAND: 17,
  INVENTORY_TYPE_BAG: 18,
  INVENTORY_TYPE_TABARD: 19,
  INVENTORY_TYPE_ROBE: 20,
  INVENTORY_TYPE_MAIN_HAND: 21,
  INVENTORY_TYPE_OFF_HAND: 22,
  INVENTORY_TYPE_HELD_IN_OFF_HAND: 23,
  INVENTORY_TYPE_PROJECTILE: 24,
  INVENTORY_TYPE_THROWN: 25,
  INVENTORY_TYPE_RANGED_RIGHT: 26,
  INVENTORY_TYPE_QUIVER: 27,
  INVENTORY_TYPE_RELIC: 28,
  INVENTORY_TYPE_PROFESSION_TOOL: 29,
  INVENTORY_TYPE_PROFESSION_ACCESSORY: 30,
} as const;

/**
 * Thin, typed wrapper around the third-party ZamModelViewer runtime.
 *
 * The viewer is isolated behind our same-origin /modelviewer gateway. The rest
 * of the Angular application stays jQuery-free and does not depend on Wowhead
 * globals.
 */
@Injectable({ providedIn: 'root' })
export class ModelViewerService {
  private readonly scripts = inject(ScriptLoaderService);
  private readonly config = inject(APP_CONFIG).modelViewer;

  private readonly customizationCache = new Map<string, CustomizationPayload | null>();
  private readonly displayIdCache = new Map<string, Promise<[number, number] | null>>();
  private runtime: Promise<void> | null = null;

  get enabled(): boolean {
    return this.config.enabled;
  }

  /** Loads jQuery, then the viewer bundle, exactly once per session. */
  ensureRuntime(): Promise<void> {
    this.runtime ??= (async () => {
      // The Zam bundle reads this global when it resolves models/textures.
      window.CONTENT_PATH = this.config.contentPath;

      // Do not pre-create window.WH here. The current viewer bundle creates its
      // own partial WH object. We complete that object after the bundle loads.
      await this.scripts.loadSequential([this.config.jqueryUrl, this.config.scriptUrl]);
      this.ensureWowheadGlobals();

      if (!window.ZamModelViewer) {
        this.runtime = null;
        throw new Error('The model viewer runtime did not register itself.');
      }
    })().catch((error) => {
      this.runtime = null;
      throw error;
    });

    return this.runtime;
  }

  async create(request: ViewerRequest): Promise<ZamViewerInstance> {
    await this.ensureRuntime();

    // Keep the compatibility shim in place even if another script mutates WH.
    this.ensureWowheadGlobals();

    const ViewerConstructor = window.ZamModelViewer;
    const jquery = window.jQuery;
    if (!ViewerConstructor || !jquery) throw new Error('The model viewer runtime is unavailable.');

    const items = await this.resolveLegacyDisplayIds(request.items);

    const options: ZamModelOptions = {
      type: 2,
      contentPath: this.config.contentPath,
      container: jquery(request.container),
      aspect: request.aspect ?? 1,
      hd: true,
      models: { id: toModelId(request.race, request.gender), type: 16 },
      items,
    };

    // Customization metadata is optional. A missing/changed metadata endpoint
    // must never prevent the base character + equipment from rendering.
    const customization = await this.buildCustomization(request.race, request.gender, request.appearance);
    if (customization) options.charCustomization = customization;

    return new ViewerConstructor(options);
  }


  /**
   * Resolve every equipped WotLK item against the actual Zam live metadata
   * tree before it reaches viewer.min.js.
   *
   * This is intentionally a server-side resolution step. A translated display
   * id alone is not sufficient: some current ids live under an old armour slot
   * (for example slot 16), while others require the newer item slots 21/22.
   * Sending a valid id with the wrong slot is what produced requests such as
   * `/meta/item/691764.json` and the repeated 404s in DevTools.
   *
   * The API returns both the final slot and final display id, and marks items
   * that have no usable model metadata as non-renderable. Non-renderable pieces
   * are omitted from the 3D payload instead of allowing the third-party viewer
   * to spam 404s or break the whole character.
   */
  private async resolveLegacyDisplayIds(items: ViewerItem[]): Promise<[number, number][]> {
    const resolved = await Promise.all(items.map((item) => this.resolveLegacyDisplayId(item)));
    return resolved.filter((item): item is [number, number] => item !== null);
  }

  private resolveLegacyDisplayId(item: ViewerItem): Promise<[number, number] | null> {
    const key = `${item.itemId}:${item.displayId}:${item.slot}:${item.inventoryType}`;
    const cached = this.displayIdCache.get(key);
    if (cached) return cached;

    const pending = (async (): Promise<[number, number] | null> => {
      const baseUrl = this.config.wotlkDisplayIdApi?.replace(/\/$/, '');
      if (!baseUrl) {
        return item.displayId > 0 ? [item.slot, item.displayId] : null;
      }

      try {
        const url = new URL(`${baseUrl}/${item.itemId}/${item.displayId}`, window.location.origin);
        url.searchParams.set('slot', String(item.slot));
        url.searchParams.set('inventoryType', String(item.inventoryType));

        const response = await fetch(url.toString(), {
          cache: 'force-cache',
          signal: AbortSignal.timeout(8_000),
        });
        if (!response.ok) return null;

        const body = (await response.json()) as {
          data?: {
            newSlot?: number;
            newDisplayId?: number;
            renderable?: boolean;
          };
          newSlot?: number;
          newDisplayId?: number;
          renderable?: boolean;
        };
        const data = body.data ?? body;

        if (data.renderable === false) return null;

        const slot = data.newSlot;
        const displayId = data.newDisplayId;
        if (
          typeof slot === 'number' && Number.isFinite(slot) && slot > 0
          && typeof displayId === 'number' && Number.isFinite(displayId) && displayId > 0
        ) {
          return [slot, displayId];
        }

        return null;
      } catch {
        // Never feed an unvalidated pair to Zam: a transient resolver outage is
        // preferable to repeating a known-bad third-party metadata request in
        // the browser. The character still renders; only this item is omitted.
        return null;
      }
    })();

    this.displayIdCache.set(key, pending);
    return pending;
  }

  destroy(instance: ZamViewerInstance | null, container: HTMLElement | null): void {
    try {
      instance?.destroy?.();
    } catch {
      /* the third-party runtime does not always expose a clean teardown */
    }
    if (container) container.replaceChildren();
  }

  /**
   * The standalone Zam bundle assumes a small subset of Wowhead's site-wide WH
   * namespace exists. Loading viewer.min.js outside wowhead.com leaves that
   * namespace incomplete; notably WH.debug is missing, which crashes model
   * creation before WebGL can render anything.
   */
  private ensureWowheadGlobals(): void {
    const wh = (window.WH ??= {}) as Record<string, unknown>;

    if (typeof wh['debug'] !== 'function') wh['debug'] = () => undefined;
    if (!wh['defaultAnimation']) wh['defaultAnimation'] = 'Stand';

    const webp = wh['WebP'] as { getImageExtension?: unknown } | undefined;
    if (!webp || typeof webp.getImageExtension !== 'function') {
      wh['WebP'] = { getImageExtension: () => '.webp' };
    }

    const wow = wh['Wow'] as { Item?: unknown } | undefined;
    if (!wow?.Item) {
      wh['Wow'] = { ...(wow ?? {}), Item: WOW_INVENTORY_TYPES };
    }
  }

  /**
   * Translates our five appearance sliders into the viewer's
   * `{ optionId, choiceId }` pairs. Returns null when metadata is unavailable;
   * rendering then continues with the model's default appearance.
   */
  private async buildCustomization(
    race: PlayableRace,
    gender: Gender,
    appearance: Appearance,
  ): Promise<ZamModelOptions['charCustomization'] | null> {
    const payload = await this.fetchCustomization(race, gender);
    if (!payload?.Options?.length) return null;

    const options: { optionId: number; choiceId: number | undefined }[] = [];

    for (const [optionName, field] of Object.entries(CUSTOMIZATION_FIELDS)) {
      const option = payload.Options.find((candidate) => candidate.Name === optionName);
      if (!option?.Choices?.length) continue;

      const desired = field ? appearance[field] : 0;
      const choice = option.Choices[desired % option.Choices.length] ?? option.Choices[0];
      options.push({ optionId: option.Id, choiceId: choice?.Id });
    }

    return options.length ? { options } : null;
  }

  private async fetchCustomization(race: PlayableRace, gender: Gender): Promise<CustomizationPayload | null> {
    // The current Zam asset tree keys customization metadata by the same numeric
    // race/body id used by models, e.g. tauren male => 12.json.
    const modelId = toModelId(race, gender);
    const key = String(modelId);

    if (this.customizationCache.has(key)) return this.customizationCache.get(key) ?? null;

    try {
      const response = await fetch(`${this.config.contentPath}meta/charactercustomization/${modelId}.json`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = (await response.json()) as CustomizationPayload & { data?: CustomizationPayload };
      const payload = body.data ?? body;
      this.customizationCache.set(key, payload);
      return payload;
    } catch {
      // Appearance metadata is optional: never fail the actual 3D model because
      // a customization file is absent for a race/body combination.
      this.customizationCache.set(key, null);
      return null;
    }
  }
}
