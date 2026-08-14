import type { EquipmentSlot, PlayableClass, PlayableRace, StatMap } from './wow.models';

/** Slot in the UI -> slot name used by the item catalogue. */
export const SLOT_TO_CATALOGUE: Record<EquipmentSlot, string> = {
  head: 'Head', neck: 'Neck', shoulders: 'Shoulders', back: 'Back', chest: 'Chest',
  wrist: 'Wrist', hands: 'Hands', waist: 'Waist', legs: 'Legs', feet: 'Feet',
  finger1: 'Finger', finger2: 'Finger', trinket1: 'Trinket', trinket2: 'Trinket',
  mainhand: 'MainHand', offhand: 'OffHand', ranged: 'Ranged',
};

export const SLOT_LABELS: Record<EquipmentSlot, string> = {
  head: 'Head', neck: 'Neck', shoulders: 'Shoulders', back: 'Back', chest: 'Chest',
  wrist: 'Wrist', hands: 'Hands', waist: 'Waist', legs: 'Legs', feet: 'Feet',
  finger1: 'Ring 1', finger2: 'Ring 2', trinket1: 'Trinket 1', trinket2: 'Trinket 2',
  mainhand: 'Main hand', offhand: 'Off hand', ranged: 'Ranged / Relic',
};

/** Placeholder art shipped with the app for every empty slot. */
export const SLOT_PLACEHOLDER: Record<EquipmentSlot, string> = {
  head: 'UI-EmptyHead', neck: 'UI-EmptyNeck', shoulders: 'UI-EmptyShoulders',
  back: 'UI-EmptyBack', chest: 'UI-EmptyChest', wrist: 'UI-EmptyWrist',
  hands: 'UI-EmptyHands', waist: 'UI-EmptyWaist', legs: 'UI-EmptyLegs',
  feet: 'UI-EmptyFeet', finger1: 'UI-EmptyFinger', finger2: 'UI-EmptyFinger',
  trinket1: 'UI-EmptyTrinket', trinket2: 'UI-EmptyTrinket',
  mainhand: 'UI-EmptyMainHand', offhand: 'UI-EmptyOffHand',
  ranged: 'UI-EmptyRanged',
};

/** Socket artwork shipped in public/images/empty-slots. */
export const SOCKET_ART: Record<string, string> = {
  Red: 'UI-RedSocket', Blue: 'UI-BlueSocket', Yellow: 'UI-YellowSocket',
  Meta: 'UI-MetaSocket', Prismatic: 'UI-PrismaticSocket',
};

export const GEMMABLE_SLOTS: ReadonlySet<EquipmentSlot> = new Set<EquipmentSlot>([
  'head', 'neck', 'shoulders', 'back', 'chest', 'wrist', 'hands', 'waist', 'legs', 'feet',
  'finger1', 'finger2', 'mainhand', 'offhand', 'ranged',
]);

export const ENCHANTABLE_SLOTS: ReadonlySet<EquipmentSlot> = new Set<EquipmentSlot>([
  'head', 'shoulders', 'back', 'chest', 'wrist', 'hands', 'legs', 'feet',
  'finger1', 'finger2', 'mainhand', 'offhand', 'ranged',
]);

export const CLASS_LABELS: Record<PlayableClass, string> = {
  deathknight: 'Death Knight', druid: 'Druid', hunter: 'Hunter', mage: 'Mage',
  paladin: 'Paladin', priest: 'Priest', rogue: 'Rogue', shaman: 'Shaman',
  warlock: 'Warlock', warrior: 'Warrior',
};

export const RACE_LABELS: Record<PlayableRace, string> = {
  human: 'Human', dwarf: 'Dwarf', nightelf: 'Night Elf', gnome: 'Gnome', draenei: 'Draenei',
  orc: 'Orc', undead: 'Undead', tauren: 'Tauren', troll: 'Troll', bloodelf: 'Blood Elf',
};

export const ALLIANCE_RACES: readonly PlayableRace[] = ['human', 'dwarf', 'nightelf', 'gnome', 'draenei'];

export const CLASS_RACES: Record<PlayableClass, readonly PlayableRace[]> = {
  deathknight: [...(Object.keys(RACE_LABELS) as PlayableRace[])],
  druid: ['tauren', 'nightelf'],
  hunter: ['dwarf', 'nightelf', 'draenei', 'orc', 'tauren', 'troll', 'bloodelf'],
  mage: ['human', 'gnome', 'undead', 'troll', 'bloodelf', 'draenei'],
  paladin: ['human', 'dwarf', 'draenei', 'bloodelf'],
  priest: ['human', 'dwarf', 'nightelf', 'draenei', 'undead', 'troll', 'bloodelf'],
  rogue: ['human', 'dwarf', 'nightelf', 'gnome', 'orc', 'undead', 'troll', 'bloodelf'],
  shaman: ['draenei', 'orc', 'tauren', 'troll'],
  warlock: ['human', 'gnome', 'orc', 'undead', 'bloodelf'],
  warrior: ['human', 'dwarf', 'nightelf', 'gnome', 'draenei', 'orc', 'undead', 'tauren', 'troll'],
};

/** Armour and weapon types each class may equip (mirrors the legacy rules). */
export const CLASS_WIELD: Record<PlayableClass, { armor: string[]; weapon: string[] }> = {
  paladin: {
    armor: ['Cloth', 'Leather', 'Mail', 'Plate', 'None'],
    weapon: ['None', 'Shield', 'Libram', 'OneHandAxe', 'TwoHandAxe', 'OneHandSword', 'TwoHandSword',
      'OneHandMace', 'TwoHandMace', 'Polearm'],
  },
  deathknight: {
    armor: ['Cloth', 'Leather', 'Mail', 'Plate', 'None'],
    weapon: ['None', 'OneHandAxe', 'TwoHandAxe', 'OneHandSword', 'TwoHandSword', 'OneHandMace',
      'TwoHandMace', 'Polearm', 'Sigil'],
  },
  warrior: {
    armor: ['Cloth', 'Leather', 'Mail', 'Plate', 'None'],
    weapon: ['None', 'Shield', 'OneHandAxe', 'TwoHandAxe', 'OneHandSword', 'TwoHandSword', 'OneHandMace',
      'TwoHandMace', 'Polearm', 'Staff', 'Dagger', 'FistWeapon', 'Bow', 'Crossbow', 'Gun', 'Thrown'],
  },
  shaman: {
    armor: ['Cloth', 'Leather', 'Mail', 'None'],
    weapon: ['None', 'Shield', 'Totem', 'OneHandAxe', 'TwoHandAxe', 'OneHandMace', 'TwoHandMace',
      'Dagger', 'Staff', 'FistWeapon'],
  },
  hunter: {
    armor: ['Cloth', 'Leather', 'Mail', 'None'],
    weapon: ['None', 'OneHandAxe', 'TwoHandAxe', 'OneHandSword', 'TwoHandSword', 'Polearm', 'Staff',
      'Dagger', 'FistWeapon', 'Bow', 'Crossbow', 'Gun'],
  },
  druid: {
    armor: ['Cloth', 'Leather', 'None'],
    weapon: ['None', 'Idol', 'FistWeapon', 'OneHandMace', 'TwoHandMace', 'Dagger', 'Polearm', 'Staff'],
  },
  rogue: {
    armor: ['Cloth', 'Leather', 'None'],
    weapon: ['None', 'Gun', 'Bow', 'Crossbow', 'Thrown', 'FistWeapon', 'Dagger', 'OneHandMace',
      'OneHandAxe', 'OneHandSword'],
  },
  mage: { armor: ['Cloth', 'None'], weapon: ['None', 'Wand', 'OneHandSword', 'Staff', 'Dagger'] },
  priest: { armor: ['Cloth', 'None'], weapon: ['None', 'Wand', 'OneHandMace', 'Staff', 'Dagger'] },
  warlock: { armor: ['Cloth', 'None'], weapon: ['None', 'Wand', 'OneHandSword', 'Staff', 'Dagger'] },
};

/** Multipliers found on gear map onto the stat they scale. */
export const MULTIPLIER_TO_STAT: Record<string, string | null> = {
  BonusBlockValueMultiplier: 'BlockValue',
  BonusIntellectMultiplier: 'Intellect',
  BaseArmorMultiplier: 'Armor',
  BonusStaminaMultiplier: 'Stamina',
  BonusCritMultiplier: null,
  BonusSpellCritMultiplier: null,
  BonusCritHealMultiplier: null,
  SpellDamageTakenMultiplier: null,
  BonusManaMultiplier: null,
  ThreatReductionMultiplier: null,
  ThreatIncreaseMultiplier: null,
  BonusStrengthMultiplier: null,
  BonusFrostDamageMultiplier: null,
};

export const STAT_LABELS: Record<string, string> = {
  Strength: 'Strength', Agility: 'Agility', Stamina: 'Stamina', Intellect: 'Intellect', Spirit: 'Spirit',
  Armor: 'Armor', BonusArmor: 'Bonus armor', AttackPower: 'Attack power',
  FeralAttackPower: 'Feral attack power', RangedAttackPower: 'Ranged attack power',
  SpellPower: 'Spell power', SpellPenetration: 'Spell penetration', Mp5: 'Mana per 5',
  CritRating: 'Crit rating', SpellCritRating: 'Spell crit rating', HitRating: 'Hit rating',
  SpellHitRating: 'Spell hit rating', HasteRating: 'Haste rating', SpellHasteRating: 'Spell haste rating',
  ExpertiseRating: 'Expertise rating', Expertise: 'Expertise', ArmorPenetrationRating: 'Armor penetration',
  DefenseRating: 'Defense rating', Defense: 'Defense', DodgeRating: 'Dodge rating', Dodge: 'Dodge',
  ParryRating: 'Parry rating', BlockRating: 'Block rating', BlockValue: 'Block value',
  ResilienceRating: 'Resilience', Health: 'Health', Mana: 'Mana',
  ArcaneResistance: 'Arcane resistance', FireResistance: 'Fire resistance',
  FrostResistance: 'Frost resistance', NatureResistance: 'Nature resistance',
  ShadowResistance: 'Shadow resistance',
};

/** Presentation order for the stat panel. */
export const STAT_GROUPS: { title: string; stats: string[] }[] = [
  { title: 'Attributes', stats: ['Strength', 'Agility', 'Stamina', 'Intellect', 'Spirit'] },
  { title: 'Melee & ranged', stats: ['AttackPower', 'FeralAttackPower', 'RangedAttackPower', 'ExpertiseRating', 'ArmorPenetrationRating'] },
  { title: 'Spell', stats: ['SpellPower', 'SpellPenetration', 'Mp5'] },
  { title: 'Ratings', stats: ['CritRating', 'HitRating', 'HasteRating', 'ResilienceRating'] },
  { title: 'Defense', stats: ['Armor', 'DefenseRating', 'DodgeRating', 'ParryRating', 'BlockRating', 'BlockValue'] },
  { title: 'Resistances', stats: ['ArcaneResistance', 'FireResistance', 'FrostResistance', 'NatureResistance', 'ShadowResistance'] },
];

export const isEmptyStats = (stats: StatMap): boolean => Object.keys(stats).length === 0;
