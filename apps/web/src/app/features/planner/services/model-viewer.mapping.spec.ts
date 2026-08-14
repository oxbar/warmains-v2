import { describe, expect, it } from 'vitest';
import { toModelId, toViewerItems, toViewerSlot, VIEWER_MODEL_IDS } from './model-viewer.mapping';
import { CLASS_RACES } from '../../../core/wow/wow-rules';
import { PLAYABLE_CLASSES, PLAYABLE_RACES, type EquippedSlot, type WowItem } from '../../../core/wow/wow.models';

const item = (displaySlot: number, displayId = 500, itemId = 1): WowItem => ({
  itemId,
  name: 'x',
  slot: 'Head',
  slots: ['Head'],
  category: 'item',
  itemLevel: 200,
  quality: 'Epic',
  type: 'Plate',
  faction: 'Neutral',
  bind: null,
  unique: false,
  iconPath: 'icon',
  displayId,
  displaySlot,
  stats: {},
  socketColors: [],
  socketBonus: null,
  requirements: null,
});

describe('toViewerSlot', () => {
  it('maps logical paperdoll armour slots into legacy Zam character slots', () => {
    expect(toViewerSlot(item(1), 'head')).toBe(1);
    expect(toViewerSlot(item(3), 'shoulders')).toBe(3);
    expect(toViewerSlot(item(16), 'back')).toBe(15);
    expect(toViewerSlot(item(5), 'chest')).toBe(5);
    // Robe migration 5 -> 20 is intentionally decided by the resolver.
    expect(toViewerSlot(item(20), 'chest')).toBe(5);
    expect(toViewerSlot(item(7), 'legs')).toBe(7);
  });

  it('keeps legacy hand slots so the resolver can choose the correct metadata tree', () => {
    expect(toViewerSlot(item(17), 'mainhand')).toBe(16);
    expect(toViewerSlot(item(13), 'mainhand')).toBe(16);
    expect(toViewerSlot(item(13), 'offhand')).toBe(17);
    expect(toViewerSlot(item(14), 'offhand')).toBe(17);
    expect(toViewerSlot(item(23), 'offhand')).toBe(17);
    expect(toViewerSlot(item(15), 'ranged')).toBe(18);
    expect(toViewerSlot(item(26), 'ranged')).toBe(18);
    expect(toViewerSlot(item(28), 'ranged')).toBe(18);
  });

  it('drops slots that are never drawn on the model', () => {
    expect(toViewerSlot(item(2), 'neck')).toBeNull();
    expect(toViewerSlot(item(11), 'finger1')).toBeNull();
    expect(toViewerSlot(item(12), 'trinket1')).toBeNull();
  });
});

describe('toViewerItems', () => {
  it('preserves item id, inventory type and legacy display id for server-side resolution', () => {
    const equipment: EquippedSlot[] = [
      { slot: 'head', itemId: 1, enchantId: null, gems: [] },
      { slot: 'neck', itemId: 2, enchantId: null, gems: [] },
      { slot: 'mainhand', itemId: 3, enchantId: null, gems: [] },
      { slot: 'feet', itemId: 99, enchantId: null, gems: [] },
    ];

    const catalogue = new Map<number, WowItem>([
      [1, item(1, 1000, 1)],
      [2, item(2, 2000, 2)],
      [3, item(17, 3000, 3)],
    ]);

    expect(toViewerItems(equipment, (id) => catalogue.get(id))).toEqual([
      { slot: 1, itemId: 1, displayId: 1000, inventoryType: 1 },
      { slot: 16, itemId: 3, displayId: 3000, inventoryType: 17 },
    ]);
  });

  it('keeps displayId=0 items so the backend can recover them from itemId', () => {
    const equipment: EquippedSlot[] = [
      { slot: 'head', itemId: 7, enchantId: null, gems: [] },
    ];
    const missing = item(0, 0, 7);

    expect(toViewerItems(equipment, () => missing)).toEqual([
      { slot: 1, itemId: 7, displayId: 0, inventoryType: 0 },
    ]);
  });
});

describe('viewer race/gender mapping', () => {
  it('contains both bodies for every playable WotLK race', () => {
    for (const race of PLAYABLE_RACES) {
      expect(VIEWER_MODEL_IDS[race].male).toBeTypeOf('number');
      expect(VIEWER_MODEL_IDS[race].female).toBeTypeOf('number');
      expect(VIEWER_MODEL_IDS[race].male).not.toBe(VIEWER_MODEL_IDS[race].female);
    }
  });

  it('uses the runtime mapping observed by this Zam live bundle', () => {
    expect(toModelId('human', 'male')).toBe(1);
    expect(toModelId('human', 'female')).toBe(2);
    expect(toModelId('tauren', 'male')).toBe(11);
    expect(toModelId('tauren', 'female')).toBe(12);
    expect(toModelId('bloodelf', 'male')).toBe(19);
    expect(toModelId('bloodelf', 'female')).toBe(20);
    expect(toModelId('draenei', 'male')).toBe(21);
    expect(toModelId('draenei', 'female')).toBe(22);
  });

  it('covers every configured class with only mapped playable races', () => {
    for (const playableClass of PLAYABLE_CLASSES) {
      expect(CLASS_RACES[playableClass].length).toBeGreaterThan(0);
      for (const race of CLASS_RACES[playableClass]) {
        expect(VIEWER_MODEL_IDS[race]).toBeDefined();
      }
    }
  });
});
