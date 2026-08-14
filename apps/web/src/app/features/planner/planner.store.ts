import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CharacterApiService, type CharacterPatch } from '../../core/api/character-api.service';
import { GameApiService } from '../../core/api/game-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { toErrorMessage } from '../../core/http/api-error';
import { ToastService } from '../../core/notifications/toast.service';
import type {
  Appearance,
  Character,
  EquipmentSlot,
  EquippedSlot,
  Gender,
  PlayableRace,
  WowItem,
} from '../../core/wow/wow.models';
import { averageItemLevel, computeStats, type EquippedPiece } from './domain/stats-engine';
import { toViewerItems, type ViewerItem } from './services/model-viewer.mapping';

/**
 * Single source of truth for one planner session.
 *
 * All derived data (stats, item level, viewer payload) is computed from the
 * character + resolved item catalogue, so a mutation can never leave the UI in
 * an inconsistent state. Provided per planner route, not globally.
 */
@Injectable()
export class PlannerStore {
  private readonly characterApi = inject(CharacterApiService);
  private readonly gameApi = inject(GameApiService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  private readonly characterState = signal<Character | null>(null);
  private readonly catalogue = signal<ReadonlyMap<number, WowItem>>(new Map());

  readonly character = this.characterState.asReadonly();
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly dirty = signal(false);
  readonly loadError = signal<string | null>(null);

  readonly canEdit = computed(() => {
    const character = this.characterState();
    const user = this.auth.user();
    return !!character && !!user && character.ownerName === user.username;
  });

  /** Equipment joined with the resolved catalogue entries. */
  readonly pieces = computed<EquippedPiece[]>(() => {
    const character = this.characterState();
    const items = this.catalogue();
    if (!character) return [];

    return character.equipment.flatMap((equipped) => {
      const item = items.get(equipped.itemId);
      if (!item) return [];

      const piece: EquippedPiece = {
        item,
        enchant: equipped.enchantId ? (items.get(equipped.enchantId) ?? null) : null,
        gems: item.socketColors.map((_, index) => {
          const gemId = equipped.gems[index];
          return gemId ? (items.get(gemId) ?? null) : null;
        }),
      };
      return [piece];
    });
  });

  readonly totals = computed(() => computeStats(this.pieces()));
  readonly averageItemLevel = computed(() => averageItemLevel(this.pieces()));

  readonly viewerItems = computed<ViewerItem[]>(() => {
    const character = this.characterState();
    if (!character) return [];
    const items = this.catalogue();
    return toViewerItems(character.equipment, (id) => items.get(id));
  });

  /** Fast lookup used by the paperdoll: slot -> equipped entry. */
  readonly equipmentBySlot = computed<ReadonlyMap<EquipmentSlot, EquippedSlot>>(() => {
    const map = new Map<EquipmentSlot, EquippedSlot>();
    for (const entry of this.characterState()?.equipment ?? []) map.set(entry.slot, entry);
    return map;
  });

  item(itemId: number | null | undefined): WowItem | undefined {
    return itemId ? this.catalogue().get(itemId) : undefined;
  }

  async loadById(id: string): Promise<void> {
    await this.load(() => firstValueFrom(this.characterApi.get(id)));
  }

  async loadByName(owner: string, name: string): Promise<void> {
    await this.load(() => firstValueFrom(this.characterApi.getByName(owner, name)));
  }

  private async load(fetcher: () => Promise<Character>): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);

    try {
      const character = await fetcher();
      this.characterState.set(character);
      await this.hydrateCatalogue(character);
      this.dirty.set(false);
    } catch (error) {
      this.loadError.set(toErrorMessage(error, 'Could not load this character'));
    } finally {
      this.loading.set(false);
    }
  }

  /** Resolves every id referenced by the loadout in a single request. */
  private async hydrateCatalogue(character: Character): Promise<void> {
    const ids = character.equipment.flatMap((entry) => [
      entry.itemId,
      ...(entry.enchantId ? [entry.enchantId] : []),
      ...entry.gems.filter(Boolean),
    ]);

    if (ids.length === 0) return;

    try {
      const resolved = await firstValueFrom(this.gameApi.resolve(ids));
      this.mergeCatalogue(resolved);
    } catch (error) {
      this.toast.error(toErrorMessage(error, 'Some equipped items could not be loaded'));
    }
  }

  private mergeCatalogue(items: WowItem[]): void {
    if (items.length === 0) return;
    this.catalogue.update((current) => {
      const next = new Map(current);
      for (const item of items) next.set(item.itemId, item);
      return next;
    });
  }

  private mutate(update: (character: Character) => Character): void {
    const current = this.characterState();
    if (!current || !this.canEdit()) return;
    this.characterState.set(update(current));
    this.dirty.set(true);
  }

  private replaceSlot(
    character: Character,
    slot: EquipmentSlot,
    update: (entry: EquippedSlot | undefined) => EquippedSlot | null,
  ): Character {
    const existing = character.equipment.find((entry) => entry.slot === slot);
    const next = update(existing);
    const rest = character.equipment.filter((entry) => entry.slot !== slot);
    return { ...character, equipment: next ? [...rest, next] : rest };
  }

  equip(slot: EquipmentSlot, item: WowItem): void {
    this.mergeCatalogue([item]);
    this.mutate((character) =>
      this.replaceSlot(character, slot, () => ({
        slot,
        itemId: item.itemId,
        enchantId: null,
        gems: [],
      })),
    );
  }

  unequip(slot: EquipmentSlot): void {
    this.mutate((character) => this.replaceSlot(character, slot, () => null));
  }

  setEnchant(slot: EquipmentSlot, enchant: WowItem | null): void {
    if (enchant) this.mergeCatalogue([enchant]);
    this.mutate((character) =>
      this.replaceSlot(character, slot, (entry) =>
        entry ? { ...entry, enchantId: enchant?.itemId ?? null } : entry ?? null,
      ),
    );
  }

  setGem(slot: EquipmentSlot, socketIndex: number, gem: WowItem | null): void {
    if (gem) this.mergeCatalogue([gem]);
    this.mutate((character) =>
      this.replaceSlot(character, slot, (entry) => {
        if (!entry) return null;
        const gems = [...entry.gems];
        while (gems.length <= socketIndex) gems.push(0);
        gems[socketIndex] = gem?.itemId ?? 0;
        return { ...entry, gems: gems.filter((id, index) => id > 0 || index < gems.length) };
      }),
    );
  }

  setTalentRank(index: number, rank: number): void {
    this.mutate((character) => {
      const talents = { ...character.talents };
      if (rank > 0) talents[String(index)] = rank;
      else delete talents[String(index)];
      return { ...character, talents };
    });
  }

  setTalentPoints(points: Record<string, number>, spec: string | null): void {
    this.mutate((character) => ({ ...character, talentPoints: points, spec }));
  }

  resetTalents(): void {
    this.mutate((character) => ({ ...character, talents: {}, talentPoints: {}, spec: null }));
  }

  setGlyphs(kind: 'major' | 'minor', glyphIds: number[]): void {
    this.mutate((character) => ({
      ...character,
      glyphs: { ...character.glyphs, [kind]: glyphIds },
    }));
  }

  setProfessions(professions: string[]): void {
    this.mutate((character) => ({ ...character, professions }));
  }

  setRace(race: PlayableRace | null): void {
    this.mutate((character) => ({ ...character, race }));
  }

  setGender(gender: Gender): void {
    this.mutate((character) => ({ ...character, gender }));
  }

  setAppearance(appearance: Appearance): void {
    this.mutate((character) => ({ ...character, appearance }));
  }

  setVisibility(visibility: 'public' | 'private'): void {
    this.mutate((character) => ({ ...character, visibility }));
  }

  async save(): Promise<void> {
    const character = this.characterState();
    if (!character || !this.canEdit() || this.saving()) return;

    this.saving.set(true);
    const patch: CharacterPatch = {
      race: character.race,
      gender: character.gender,
      description: character.description,
      spec: character.spec,
      talents: character.talents,
      talentPoints: character.talentPoints,
      glyphs: character.glyphs,
      professions: character.professions,
      appearance: character.appearance,
      equipment: character.equipment,
      visibility: character.visibility,
    };

    try {
      const updated = await firstValueFrom(this.characterApi.update(character.id, patch));
      this.characterState.set(updated);
      this.dirty.set(false);
      this.toast.success('Build saved.');
    } catch (error) {
      this.toast.error(toErrorMessage(error, 'Could not save the build'));
    } finally {
      this.saving.set(false);
    }
  }

  async clone(name: string): Promise<Character | null> {
    const character = this.characterState();
    if (!character) return null;

    try {
      const copy = await firstValueFrom(this.characterApi.clone(character.id, name));
      this.toast.success(`${copy.name} added to your roster.`);
      return copy;
    } catch (error) {
      this.toast.error(toErrorMessage(error, 'Could not copy this build'));
      return null;
    }
  }
}
