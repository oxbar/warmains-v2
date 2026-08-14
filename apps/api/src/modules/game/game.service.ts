import { env } from '../../config/env.js';
import { HttpError } from '../../lib/http-error.js';
import { logger } from '../../lib/logger.js';
import { buildPage, escapeRegExp, type Page } from '../../lib/pagination.js';
import { Glyph, Item, TalentTree, type ItemAttributes } from './game.models.js';
import type { ItemQuery } from './game.schemas.js';

type Category = 'item' | 'gem' | 'enchant';

export async function listItems(category: Category, query: ItemQuery): Promise<Page<ItemAttributes>> {
  const filter: Record<string, unknown> = { category };

  // `slots` is the multi-valued field: asking for "MainHand" must also return
  // one- and two-handed weapons, and an armour kit valid for several slots.
  if (query.slot) filter['slots'] = query.slot;
  if (query.type) filter['type'] = { $in: query.type.split(',') };
  if (query.quality) filter['quality'] = { $in: query.quality.split(',') };
  if (query.faction) filter['faction'] = { $in: [query.faction, 'Neutral'] };
  if (query.search) filter['name'] = { $regex: escapeRegExp(query.search), $options: 'i' };
  if (query.minItemLevel !== undefined || query.maxItemLevel !== undefined) {
    filter['itemLevel'] = {
      ...(query.minItemLevel !== undefined ? { $gte: query.minItemLevel } : {}),
      ...(query.maxItemLevel !== undefined ? { $lte: query.maxItemLevel } : {}),
    };
  }

  const sort: Record<string, 1 | -1> = { [query.sort]: query.order === 'asc' ? 1 : -1 };
  if (query.sort !== 'name') sort['name'] = 1;

  const [data, total] = await Promise.all([
    Item.find(filter)
      .sort(sort)
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean<ItemAttributes[]>(),
    Item.countDocuments(filter),
  ]);

  return buildPage(data, total, query.page, query.limit);
}

export async function findItemsByIds(ids: number[], category?: Category): Promise<ItemAttributes[]> {
  return Item.find({ itemId: { $in: ids }, ...(category ? { category } : {}) }).lean<ItemAttributes[]>();
}

export async function getItem(itemId: number): Promise<ItemAttributes> {
  const item = await Item.findOne({ itemId }).lean<ItemAttributes>();
  if (!item) throw HttpError.notFound(`Item ${itemId} not found`);
  return item;
}

export async function getTalents(characterClass?: string) {
  if (characterClass) {
    const tree = await TalentTree.findOne({ class: characterClass.toLowerCase() }).lean();
    if (!tree) throw HttpError.notFound(`No talent tree for class "${characterClass}"`);
    return [tree];
  }
  return TalentTree.find().sort({ class: 1 }).lean();
}

export async function getGlyphs(characterClass?: string) {
  return Glyph.find(characterClass ? { class: characterClass.toLowerCase() } : {})
    .sort({ kind: 1, name: 1 })
    .lean();
}

export async function getFacets(category: Category = 'item') {
  const [slots, types, qualities] = await Promise.all([
    Item.distinct('slots', { category }),
    Item.distinct('type', { category }),
    Item.distinct('quality', { category }),
  ]);
  return { slots: slots.sort(), types: types.sort(), qualities: qualities.sort() };
}


const viewerDisplayIdCache = new Map<string, number>();
const fallbackDisplayIdCache = new Map<number, number | null>();
const viewerItemCache = new Map<string, Promise<ViewerItemResolution>>();
const metadataAvailabilityCache = new Map<string, Promise<boolean>>();

export interface ViewerItemResolution {
  itemId: number;
  originalSlot: number;
  originalDisplayId: number;
  inventoryType: number;
  newSlot: number;
  newDisplayId: number;
  renderable: boolean;
  source: 'original' | 'translated' | 'fallback' | 'unavailable';
}

/**
 * Last-resort resolver for catalogue rows where the legacy display id is stale
 * or missing. This remains server-side so the browser never depends on a
 * third-party page or its CORS policy.
 */
async function resolveDisplayIdFromFallback(itemId: number): Promise<number | null> {
  if (fallbackDisplayIdCache.has(itemId)) return fallbackDisplayIdCache.get(itemId) ?? null;

  const baseUrl = env.DISPLAY_ID_FALLBACK_ITEM_URL.replace(/\/$/, '');
  try {
    const response = await fetch(`${baseUrl}/${itemId}`, {
      headers: {
        accept: 'text/html,application/xhtml+xml',
        'user-agent': 'Warmains/2.0 model-viewer resolver',
      },
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) {
      fallbackDisplayIdCache.set(itemId, null);
      return null;
    }

    const html = await response.text();
    const match = html.match(/\bdisplayId\s*[:=]?\s*['"]?(\d{2,})/i)
      ?? html.match(/\bdisplayId\D{0,20}(\d{2,})/i);
    const candidate = match ? Number(match[1]) : NaN;
    const resolved = Number.isFinite(candidate) && candidate > 0 ? candidate : null;
    fallbackDisplayIdCache.set(itemId, resolved);
    return resolved;
  } catch (error) {
    logger.debug({ itemId, error }, 'Fallback display-id resolver unavailable');
    fallbackDisplayIdCache.set(itemId, null);
    return null;
  }
}

async function translateWotlkDisplayId(itemId: number, displayId: number): Promise<number | null> {
  if (displayId <= 0) return null;

  const key = `${itemId}:${displayId}`;
  const cached = viewerDisplayIdCache.get(key);
  if (cached !== undefined) return cached;

  const baseUrl = env.WOTLK_DISPLAY_ID_API_URL.replace(/\/$/, '');
  try {
    const response = await fetch(`${baseUrl}/${itemId}/${displayId}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(5_000),
    });

    if (!response.ok) {
      logger.debug(
        { itemId, displayId, status: response.status },
        'WotLK display-id translator did not return a mapping',
      );
      return null;
    }

    const body = (await response.json()) as {
      data?: { newDisplayId?: number };
      newDisplayId?: number;
    };
    const candidate = body.data?.newDisplayId ?? body.newDisplayId;
    if (typeof candidate === 'number' && Number.isFinite(candidate) && candidate > 0) {
      viewerDisplayIdCache.set(key, candidate);
      return candidate;
    }
  } catch (error) {
    logger.debug({ itemId, displayId, error }, 'WotLK display-id translator unavailable');
  }

  return null;
}

/**
 * The live Zam viewer does not use one metadata namespace for every slot.
 * New weapon slots 21/22 are read from meta/item, while the legacy character
 * slots (including 16/17/18) and armour are read from meta/armor/{slot}.
 */
function viewerMetadataPath(slot: number, displayId: number): string {
  return [21, 22].includes(slot)
    ? `meta/item/${displayId}.json`
    : `meta/armor/${slot}/${displayId}.json`;
}

async function viewerMetadataExists(slot: number, displayId: number): Promise<boolean> {
  if (slot <= 0 || displayId <= 0) return false;

  const path = viewerMetadataPath(slot, displayId);
  const cached = metadataAvailabilityCache.get(path);
  if (cached) return cached;

  const pending = (async () => {
    const baseUrl = env.MODEL_VIEWER_CDN_URL.replace(/\/$/, '');
    try {
      const response = await fetch(`${baseUrl}/${path}`, {
        headers: {
          accept: 'application/json,*/*',
          'user-agent': 'Warmains/2.0 model-viewer resolver',
        },
        signal: AbortSignal.timeout(5_000),
      });

      // We only need existence. Do not keep the whole metadata document in API
      // memory; Nginx/browser will fetch it normally after a successful resolve.
      try { await response.body?.cancel(); } catch { /* best effort */ }
      return response.ok;
    } catch (error) {
      logger.debug({ slot, displayId, path, error }, 'Model metadata probe unavailable');
      return false;
    }
  })();

  metadataAvailabilityCache.set(path, pending);
  return pending;
}

/**
 * Candidate slots for a WotLK character paperdoll entry.
 *
 * We intentionally keep old slots first and only migrate when the metadata
 * tree proves that migration is required. That mirrors the upstream
 * wow-model-viewer strategy and avoids the bug where every weapon was forced to
 * 21/22 before its display id had been resolved.
 */
function candidateViewerSlots(slot: number, _inventoryType: number): number[] {
  const migrated: Record<number, number> = {
    5: 20,  // chest -> robe/new chest metadata
    16: 21, // main hand -> new main hand metadata
    17: 22, // off hand -> new off hand metadata
  };

  // IMPORTANT: inventoryType is *not* a Zam character slot. Values such as 13
  // (one-hand weapon), 14 (shield) and 17 (two-hand weapon) belong to WoW's
  // InventoryType enum and must never be blindly used as a model-viewer slot.
  // The viewer contract exposes legacy 16/17/18 and, for migrated weapons,
  // 21/22. Keeping those namespaces separate is what prevents valid display
  // IDs from being requested from the wrong metadata tree.
  const values: Array<number | undefined> = [slot, migrated[slot]];

  return [...new Set(values.filter((value): value is number =>
    typeof value === 'number' && Number.isInteger(value) && value > 0,
  ))];
}

async function firstRenderablePair(
  slots: number[],
  displayId: number,
): Promise<{ slot: number; displayId: number } | null> {
  if (displayId <= 0) return null;

  // Probe sequentially because slot order carries semantics: legacy first,
  // migrated slot second. This also avoids unnecessary CDN traffic on success.
  for (const slot of slots) {
    if (await viewerMetadataExists(slot, displayId)) return { slot, displayId };
  }
  return null;
}

/**
 * Resolve a complete viewer pair, not just a display id.
 *
 * A display id can be perfectly valid and still 404 when paired with the wrong
 * slot/metadata namespace. Every candidate is therefore verified server-side
 * against the live Zam metadata tree before the browser receives it.
 *
 * Order:
 *   1. original WotLK id on legacy/new candidate slots;
 *   2. WotLK -> live translated id on those same slots;
 *   3. current item-page fallback id (also covers local displayId=0 rows);
 *   4. mark non-renderable and omit it from the 3D payload.
 */
export function resolveViewerItem(
  itemId: number,
  displayId: number,
  slot: number,
  inventoryType = 0,
): Promise<ViewerItemResolution> {
  const key = `${itemId}:${displayId}:${slot}:${inventoryType}`;
  const cached = viewerItemCache.get(key);
  if (cached) return cached;

  const pending = (async (): Promise<ViewerItemResolution> => {
    const slots = candidateViewerSlots(slot, inventoryType);

    const original = await firstRenderablePair(slots, displayId);
    if (original) {
      return {
        itemId,
        originalSlot: slot,
        originalDisplayId: displayId,
        inventoryType,
        newSlot: original.slot,
        newDisplayId: original.displayId,
        renderable: true,
        source: 'original',
      };
    }

    const translatedId = await translateWotlkDisplayId(itemId, displayId);
    if (translatedId && translatedId !== displayId) {
      const translated = await firstRenderablePair(slots, translatedId);
      if (translated) {
        return {
          itemId,
          originalSlot: slot,
          originalDisplayId: displayId,
          inventoryType,
          newSlot: translated.slot,
          newDisplayId: translated.displayId,
          renderable: true,
          source: 'translated',
        };
      }
    }

    const fallbackId = await resolveDisplayIdFromFallback(itemId);
    if (fallbackId && fallbackId !== displayId && fallbackId !== translatedId) {
      const fallback = await firstRenderablePair(slots, fallbackId);
      if (fallback) {
        return {
          itemId,
          originalSlot: slot,
          originalDisplayId: displayId,
          inventoryType,
          newSlot: fallback.slot,
          newDisplayId: fallback.displayId,
          renderable: true,
          source: 'fallback',
        };
      }
    }

    logger.debug(
      { itemId, displayId, slot, inventoryType, translatedId, fallbackId },
      'No renderable Zam metadata found for item',
    );

    return {
      itemId,
      originalSlot: slot,
      originalDisplayId: displayId,
      inventoryType,
      newSlot: slot,
      newDisplayId: displayId,
      renderable: false,
      source: 'unavailable',
    };
  })();

  viewerItemCache.set(key, pending);
  return pending;
}

/**
 * Backwards-compatible id-only resolver retained for existing callers.
 * New viewer code should use resolveViewerItem so the slot is validated too.
 */
export async function resolveViewerDisplayId(itemId: number, displayId: number): Promise<number> {
  const translated = await translateWotlkDisplayId(itemId, displayId);
  if (translated && translated > 0) return translated;

  const fallback = await resolveDisplayIdFromFallback(itemId);
  return fallback && fallback > 0 ? fallback : displayId;
}
