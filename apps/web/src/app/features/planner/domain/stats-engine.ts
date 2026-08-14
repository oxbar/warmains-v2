import { MULTIPLIER_TO_STAT } from '../../../core/wow/wow-rules';
import type { StatMap, WowItem } from '../../../core/wow/wow.models';

/**
 * Pure, framework-free stat engine.
 *
 * The legacy app mutated a global stat object on every click, which made bugs
 * order-dependent and untestable. Here the totals are always *derived* from the
 * current loadout, so any input produces exactly one output.
 *
 * Rating conversions are the level-80 values from WotLK 3.3.5.
 */
export const RATING_CONVERSIONS = {
  meleeHit: 32.78,
  spellHit: 26.23,
  crit: 45.91,
  armorPenetration: 13.99,
  expertise: 8.1975,
  defense: 5.03,
  dodge: 45.25,
  parry: 45.25,
  block: 16.39,
  haste: 32.79,
  spellHaste: 32.79,
  resilience: 94.27,
} as const;

const IGNORED_STAT_KEYS = new Set(['SpecialEffects', 'SpecialEffectCount']);

export interface EquippedPiece {
  item: WowItem;
  enchant?: WowItem | null;
  gems?: (WowItem | null)[];
}

export interface StatTotals {
  /** Raw stat sum plus multipliers, socket bonuses and derived percentages. */
  stats: StatMap;
  /** Socket bonuses that are currently active, keyed by item id. */
  activeSocketBonuses: number[];
  /** Number of item slots filled. */
  equippedCount: number;
}

const addStats = (target: StatMap, source: StatMap | null | undefined, multipliers: StatMap): void => {
  if (!source) return;

  for (const [key, rawValue] of Object.entries(source)) {
    if (IGNORED_STAT_KEYS.has(key)) continue;

    const value = typeof rawValue === 'number' ? rawValue : Number.parseFloat(String(rawValue));
    if (!Number.isFinite(value)) continue;

    if (key.includes('Multiplier')) {
      multipliers[key] = (multipliers[key] ?? 0) + value;
    } else {
      target[key] = (target[key] ?? 0) + value;
    }
  }
};

/** A gem lights up a socket when the colours are compatible. */
export function socketMatches(socketColor: string, gemColor: string): boolean {
  if (socketColor === 'Prismatic' || gemColor === 'Prismatic') return true;
  if (socketColor === gemColor) return true;
  if ((socketColor === 'Red' || socketColor === 'Blue') && gemColor === 'Purple') return true;
  if ((socketColor === 'Blue' || socketColor === 'Yellow') && gemColor === 'Green') return true;
  if ((socketColor === 'Yellow' || socketColor === 'Red') && gemColor === 'Orange') return true;
  return false;
}

/** The socket bonus only applies when *every* socket holds a matching gem. */
export function isSocketBonusActive(piece: EquippedPiece): boolean {
  const colors = piece.item.socketColors;
  if (colors.length === 0 || !piece.item.socketBonus) return false;

  return colors.every((color, index) => {
    const gem = piece.gems?.[index];
    return !!gem && socketMatches(color, gem.slot);
  });
}

function applyMultipliers(stats: StatMap, multipliers: StatMap): void {
  for (const [key, value] of Object.entries(multipliers)) {
    const target = MULTIPLIER_TO_STAT[key];
    if (!target) continue;
    stats[target] = Math.round((stats[target] ?? 0) * (1 + value));
  }
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

/** Adds the derived values a player actually reads: percentages and totals. */
export function deriveSecondaryStats(stats: StatMap): StatMap {
  const derived: StatMap = { ...stats };

  if (derived['HitRating']) {
    derived['SpellHitRating'] = derived['HitRating'];
    derived['HitPercent'] = round2(derived['HitRating'] / RATING_CONVERSIONS.meleeHit);
    derived['SpellHitPercent'] = round2(derived['HitRating'] / RATING_CONVERSIONS.spellHit);
  }

  if (derived['CritRating']) {
    derived['SpellCritRating'] = derived['CritRating'];
    derived['CritPercent'] = round2(derived['CritRating'] / RATING_CONVERSIONS.crit);
    derived['SpellCritPercent'] = derived['CritPercent'];
  }

  if (derived['HasteRating']) {
    derived['HastePercent'] = round2(derived['HasteRating'] / RATING_CONVERSIONS.haste);
  }

  if (derived['ArmorPenetrationRating']) {
    derived['ArmorPenetrationPercent'] = round2(
      derived['ArmorPenetrationRating'] / RATING_CONVERSIONS.armorPenetration,
    );
  }

  if (derived['ExpertiseRating']) {
    derived['Expertise'] = Math.floor(derived['ExpertiseRating'] / RATING_CONVERSIONS.expertise);
    derived['ExpertisePercent'] = round2(derived['Expertise'] * 0.25);
  }

  if (derived['ResilienceRating']) {
    derived['ResiliencePercent'] = round2(derived['ResilienceRating'] / RATING_CONVERSIONS.resilience);
  }

  if (derived['Armor'] !== undefined || derived['BonusArmor'] !== undefined) {
    const armor = (derived['Armor'] ?? 0) + (derived['BonusArmor'] ?? 0);
    derived['Armor'] = armor;
    delete derived['BonusArmor'];
    derived['ArmorReduction80'] = round2((armor / (armor + 15232.5)) * 100);
    derived['ArmorReduction83'] = round2((armor / (armor + 16635)) * 100);
  }

  // Every level-80 character starts at 400 defense.
  const defense = 400 + (derived['DefenseRating'] ?? 0) / RATING_CONVERSIONS.defense;
  derived['Defense'] = Math.floor(defense);
  derived['DefenseBonusPercent'] = round2((derived['Defense'] - 400) / 25);

  if (derived['DodgeRating']) derived['DodgePercent'] = round2(derived['DodgeRating'] / RATING_CONVERSIONS.dodge);
  if (derived['ParryRating']) derived['ParryPercent'] = round2(derived['ParryRating'] / RATING_CONVERSIONS.parry);
  if (derived['BlockRating']) derived['BlockPercent'] = round2(derived['BlockRating'] / RATING_CONVERSIONS.block);

  return derived;
}

/**
 * Computes every stat for a loadout in one pass:
 * items -> gems -> enchants -> socket bonuses -> multipliers -> derived values.
 */
export function computeStats(pieces: EquippedPiece[]): StatTotals {
  const stats: StatMap = {};
  const multipliers: StatMap = {};
  const activeSocketBonuses: number[] = [];

  for (const piece of pieces) {
    addStats(stats, piece.item.stats, multipliers);

    for (const gem of piece.gems ?? []) {
      if (gem) addStats(stats, gem.stats, multipliers);
    }

    if (piece.enchant) addStats(stats, piece.enchant.stats, multipliers);

    if (isSocketBonusActive(piece)) {
      addStats(stats, piece.item.socketBonus, multipliers);
      activeSocketBonuses.push(piece.item.itemId);
    }
  }

  applyMultipliers(stats, multipliers);

  return {
    stats: deriveSecondaryStats(stats),
    activeSocketBonuses,
    equippedCount: pieces.length,
  };
}

/** Average item level of the equipped gear — the number everyone asks for. */
export function averageItemLevel(pieces: EquippedPiece[]): number {
  if (pieces.length === 0) return 0;
  const total = pieces.reduce((sum, piece) => sum + piece.item.itemLevel, 0);
  return Math.round(total / pieces.length);
}
