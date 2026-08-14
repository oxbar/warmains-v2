export const EQUIPMENT_SLOTS = [
  'head', 'neck', 'shoulders', 'back', 'chest', 'wrist', 'hands', 'waist', 'legs', 'feet',
  'finger1', 'finger2', 'trinket1', 'trinket2', 'mainhand', 'offhand', 'ranged',
] as const;
export type EquipmentSlot = (typeof EQUIPMENT_SLOTS)[number];

export const PLAYABLE_CLASSES = [
  'deathknight', 'druid', 'hunter', 'mage', 'paladin', 'priest', 'rogue', 'shaman', 'warlock', 'warrior',
] as const;
export type PlayableClass = (typeof PLAYABLE_CLASSES)[number];

export const PLAYABLE_RACES = [
  'human', 'dwarf', 'nightelf', 'gnome', 'draenei', 'orc', 'undead', 'tauren', 'troll', 'bloodelf',
] as const;
export type PlayableRace = (typeof PLAYABLE_RACES)[number];

export type Gender = 'male' | 'female';
export type ItemQuality = 'Poor' | 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary' | 'Heirloom';
export type ItemCategory = 'item' | 'gem' | 'enchant';

export type StatMap = Record<string, number>;

export interface WowItem {
  itemId: number;
  name: string;
  slot: string;
  /** Every paperdoll slot this entry can be used in. */
  slots: string[];
  category: ItemCategory;
  itemLevel: number;
  quality: ItemQuality;
  type: string;
  faction: string;
  bind: string | null;
  unique: boolean;
  iconPath: string;
  displayId: number;
  displaySlot: number;
  stats: StatMap;
  socketColors: string[];
  socketBonus: StatMap | null;
  requirements: string | null;
  enchantId?: number | null;
  specialEffects?: unknown;
}

export interface EquippedSlot {
  slot: EquipmentSlot;
  itemId: number;
  enchantId: number | null;
  gems: number[];
}

export interface Appearance {
  skin: number;
  face: number;
  hairStyle: number;
  hairColor: number;
  facialStyle: number;
}

export interface Character {
  id: string;
  ownerName: string;
  name: string;
  slug: string;
  class: PlayableClass;
  race: PlayableRace | null;
  gender: Gender;
  level: number;
  description: string;
  spec: string | null;
  talents: Record<string, number>;
  talentPoints: Record<string, number>;
  glyphs: { major: number[]; minor: number[] };
  professions: string[];
  appearance: Appearance;
  equipment: EquippedSlot[];
  visibility: 'public' | 'private';
  createdAt: string;
  updatedAt: string;
}

export interface Talent {
  index: number;
  name: string;
  maxRank: number;
  col: number;
  row: number;
  tree: 'left' | 'center' | 'right';
  treeName: string;
  requires: number | null;
  allows: number[];
  ranks: string[];
}

export interface TalentTree {
  class: PlayableClass;
  trees: { left: string; center: string; right: string };
  talents: Talent[];
}

export interface Glyph {
  glyphId: number;
  name: string;
  description: string;
  icon: string;
  type: number;
  kind: 'major' | 'minor';
  class: PlayableClass | null;
  skill: number;
}

export interface Page<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; pages: number };
}
