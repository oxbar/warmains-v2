import { describe, expect, it } from 'vitest';
import {
  averageItemLevel,
  computeStats,
  deriveSecondaryStats,
  isSocketBonusActive,
  socketMatches,
  type EquippedPiece,
} from './stats-engine';
import type { WowItem } from '../../../core/wow/wow.models';

const item = (overrides: Partial<WowItem> = {}): WowItem => ({
  itemId: 1,
  name: 'Test item',
  slot: 'Head',
  slots: ['Head'],
  category: 'item',
  itemLevel: 200,
  quality: 'Epic',
  type: 'Plate',
  faction: 'Neutral',
  bind: 'BoP',
  unique: false,
  iconPath: 'inv_helmet',
  displayId: 100,
  displaySlot: 1,
  stats: {},
  socketColors: [],
  socketBonus: null,
  requirements: null,
  ...overrides,
});

describe('socketMatches', () => {
  it('accepts exact colours and prismatic on either side', () => {
    expect(socketMatches('Red', 'Red')).toBe(true);
    expect(socketMatches('Prismatic', 'Blue')).toBe(true);
    expect(socketMatches('Meta', 'Prismatic')).toBe(true);
  });

  it('accepts hybrid gems in either parent socket', () => {
    expect(socketMatches('Red', 'Purple')).toBe(true);
    expect(socketMatches('Blue', 'Purple')).toBe(true);
    expect(socketMatches('Yellow', 'Green')).toBe(true);
    expect(socketMatches('Red', 'Orange')).toBe(true);
  });

  it('rejects mismatched colours', () => {
    expect(socketMatches('Red', 'Blue')).toBe(false);
    expect(socketMatches('Meta', 'Red')).toBe(false);
  });
});

describe('isSocketBonusActive', () => {
  const socketed = item({ socketColors: ['Red', 'Yellow'], socketBonus: { Stamina: 8 } });

  it('is active only when every socket holds a matching gem', () => {
    const gemRed = item({ itemId: 2, category: 'gem', slot: 'Red' });
    const gemYellow = item({ itemId: 3, category: 'gem', slot: 'Yellow' });
    expect(isSocketBonusActive({ item: socketed, gems: [gemRed, gemYellow] })).toBe(true);
  });

  it('is inactive with an empty or mismatched socket', () => {
    const gemRed = item({ itemId: 2, category: 'gem', slot: 'Red' });
    const gemBlue = item({ itemId: 4, category: 'gem', slot: 'Blue' });
    expect(isSocketBonusActive({ item: socketed, gems: [gemRed, null] })).toBe(false);
    expect(isSocketBonusActive({ item: socketed, gems: [gemRed, gemBlue] })).toBe(false);
  });
});

describe('computeStats', () => {
  it('sums item, gem and enchant stats', () => {
    const pieces: EquippedPiece[] = [
      {
        item: item({ stats: { Agility: 90, Stamina: 79 } }),
        enchant: item({ itemId: 9, category: 'enchant', stats: { Agility: 20 } }),
        gems: [item({ itemId: 8, category: 'gem', slot: 'Red', stats: { Agility: 20 } })],
      },
    ];

    const { stats } = computeStats(pieces);
    expect(stats['Agility']).toBe(130);
    expect(stats['Stamina']).toBe(79);
  });

  it('adds a socket bonus only when the sockets are satisfied', () => {
    const base = item({ socketColors: ['Red'], socketBonus: { Agility: 4 }, stats: { Agility: 90 } });
    const matching = item({ itemId: 8, category: 'gem', slot: 'Red', stats: { Agility: 20 } });

    expect(computeStats([{ item: base, gems: [matching] }]).stats['Agility']).toBe(114);
    expect(computeStats([{ item: base, gems: [null] }]).stats['Agility']).toBe(90);
  });

  it('applies multipliers to the stat they scale', () => {
    const pieces: EquippedPiece[] = [
      { item: item({ stats: { Stamina: 100, BonusStaminaMultiplier: 0.02 } }) },
    ];
    expect(computeStats(pieces).stats['Stamina']).toBe(102);
  });

  it('ignores special-effect bookkeeping keys', () => {
    const pieces: EquippedPiece[] = [
      { item: item({ stats: { Stamina: 10, SpecialEffectCount: 2 } as never }) },
    ];
    expect(computeStats(pieces).stats['SpecialEffectCount']).toBeUndefined();
  });
});

describe('deriveSecondaryStats', () => {
  it('converts ratings into their level-80 percentages', () => {
    const derived = deriveSecondaryStats({ HitRating: 32.78, CritRating: 45.91, ArmorPenetrationRating: 60 });
    expect(derived['HitPercent']).toBe(1);
    expect(derived['CritPercent']).toBe(1);
    expect(derived['ArmorPenetrationPercent']).toBe(4.29);
  });

  it('folds bonus armor into armor and reports mitigation', () => {
    const derived = deriveSecondaryStats({ Armor: 10000, BonusArmor: 5232.5 });
    expect(derived['Armor']).toBe(15232.5);
    expect(derived['BonusArmor']).toBeUndefined();
    expect(derived['ArmorReduction80']).toBe(50);
  });

  it('always reports the base 400 defense', () => {
    expect(deriveSecondaryStats({})['Defense']).toBe(400);
  });
});

describe('averageItemLevel', () => {
  it('averages equipped pieces and handles an empty loadout', () => {
    expect(averageItemLevel([{ item: item({ itemLevel: 200 }) }, { item: item({ itemLevel: 264 }) }])).toBe(232);
    expect(averageItemLevel([])).toBe(0);
  });
});
