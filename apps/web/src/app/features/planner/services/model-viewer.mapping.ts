import type { Appearance, EquippedSlot, Gender, PlayableRace, WowItem } from '../../../core/wow/wow.models';

/** Race ids used by Wowhead/Zam for the ten playable WotLK races. */
export const VIEWER_RACE_IDS: Record<PlayableRace, number> = {
  human: 1,
  orc: 2,
  dwarf: 3,
  nightelf: 4,
  undead: 5,
  tauren: 6,
  gnome: 7,
  troll: 8,
  bloodelf: 10,
  draenei: 11,
};

/**
 * Explicit character-model ids for every WotLK playable race/body pair.
 *
 * Do not derive this with a gender boolean in UI code. Keeping the complete
 * table here prevents a male/female inversion from being reintroduced and
 * gives us one auditable source of truth for all races/classes that use the
 * viewer.
 */
export const VIEWER_MODEL_IDS: Record<PlayableRace, Record<Gender, number>> = {
  human:    { male: 1,  female: 2 },
  orc:      { male: 3,  female: 4 },
  dwarf:    { male: 5,  female: 6 },
  nightelf: { male: 7,  female: 8 },
  undead:   { male: 9,  female: 10 },
  tauren:   { male: 11, female: 12 },
  gnome:    { male: 13, female: 14 },
  troll:    { male: 15, female: 16 },
  bloodelf: { male: 19, female: 20 },
  draenei:  { male: 21, female: 22 },
};

/**
 * Internal viewer payload.
 *
 * `slot` is deliberately the legacy character-paperdoll slot (16/17/18 for
 * main/off/ranged), not the newer 21/22 weapon slot. The backend resolver probes
 * the real Zam metadata tree and decides whether an item must stay on its old
 * slot or move to the newer slot. Hard-coding every weapon to 21/22 is what
 * caused valid translated display ids such as 691764 to be requested from the
 * wrong `meta/item/*.json` tree.
 */
export interface ViewerItem {
  slot: number;
  itemId: number;
  displayId: number;
  /** Original WotLK InventoryType / display slot from the catalogue. */
  inventoryType: number;
}

/**
 * Character equipment slots expected by the legacy WotLK -> live resolver.
 * The resolver is responsible for the old->new slot migration when required.
 */
export function toViewerSlot(_item: WowItem, slot: EquippedSlot['slot']): number | null {
  switch (slot) {
    case 'head': return 1;
    case 'shoulders': return 3;
    case 'chest': return 5;
    case 'waist': return 6;
    case 'legs': return 7;
    case 'feet': return 8;
    case 'wrist': return 9;
    case 'hands': return 10;
    case 'back': return 15;
    case 'mainhand': return 16;
    case 'offhand': return 17;
    case 'ranged': return 18;
    // Neck, rings and trinkets exist on the paperdoll but are not rendered.
    case 'neck':
    case 'finger1':
    case 'finger2':
    case 'trinket1':
    case 'trinket2':
      return null;
  }
}

export function toViewerItems(
  equipment: EquippedSlot[],
  resolve: (itemId: number) => WowItem | undefined,
): ViewerItem[] {
  const items: ViewerItem[] = [];

  for (const equipped of equipment) {
    const item = resolve(equipped.itemId);
    if (!item) continue;

    const viewerSlot = toViewerSlot(item, equipped.slot);
    if (viewerSlot === null) continue;

    // Keep displayId=0 entries too. About two thousand catalogue rows do not
    // have a legacy display id; the server-side resolver can still recover a
    // current id from the item id. Previously those items were silently skipped.
    items.push({
      slot: viewerSlot,
      itemId: item.itemId,
      displayId: item.displayId ?? 0,
      inventoryType: item.displaySlot ?? 0,
    });
  }

  return items;
}

export const toModelId = (race: PlayableRace, gender: Gender): number =>
  VIEWER_MODEL_IDS[race][gender];

/** Names of the customization options we can drive, mapped to our fields. */
export const CUSTOMIZATION_FIELDS: Record<string, keyof Appearance | undefined> = {
  Face: 'face',
  'Skin Color': 'skin',
  'Hair Style': 'hairStyle',
  'Hair Color': 'hairColor',
  'Facial Hair': 'facialStyle',
  Mustache: 'facialStyle',
  Beard: 'facialStyle',
  Sideburns: 'facialStyle',
  'Face Shape': 'facialStyle',
  Eyebrow: 'facialStyle',
};
