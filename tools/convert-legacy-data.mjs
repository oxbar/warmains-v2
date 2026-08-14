/**
 * One-off migration tool: converts the legacy AngularJS data files
 * (public/js/charEdit/*.js and public/wowdata/*.json) into normalised JSON
 * documents consumed by the API seeder.
 *
 * Usage: node tools/convert-legacy-data.mjs <path-to-legacy-project> <out-dir>
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const legacy = process.argv[2];
const out = process.argv[3];
mkdirSync(out, { recursive: true });

const runInSandbox = (file, globals = {}) => {
  const ctx = vm.createContext({ window: {}, console, jQuery: () => {}, Array, ...globals });
  vm.runInContext(readFileSync(file, 'utf8'), ctx);
  return ctx;
};

/* ---------- items / gems / enchants ---------- */
const dataDir = join(legacy, 'public/wowdata');
const slotFiles = ['Head','Neck','Shoulders','Back','Chest','Wrist','Hands','Waist','Legs','Feet','Finger','Trinket','MainHand','OffHand','Ranged'];

const num = (v) => (v === undefined || v === null || v === '' ? undefined : Number(v));
const normaliseStats = (stats) => {
  if (!stats || typeof stats !== 'object') return {};
  const o = {};
  for (const [k, v] of Object.entries(stats)) {
    if (k === 'SpecialEffects' || k === 'SpecialEffectCount') continue;
    const n = Number(v);
    o[k] = Number.isNaN(n) ? v : n;
  }
  return o;
};

/**
 * The legacy files contain exact duplicate rows (116 in MainHand.json alone),
 * and the same enchant is listed once per eligible slot. Both are collapsed
 * here into one document per real entity, with every slot it applies to kept
 * in `slots` — so a single id stays a single row, and slot filtering still works.
 */
const mergeById = (rows) => {
  const byId = new Map();

  for (const row of rows) {
    const existing = byId.get(row.itemId);
    if (existing) {
      for (const slot of row.slots) {
        if (!existing.slots.includes(slot)) existing.slots.push(slot);
      }
      continue;
    }
    byId.set(row.itemId, row);
  }

  return [...byId.values()];
};

const rawItems = [];
for (const slot of slotFiles) {
  const raw = JSON.parse(readFileSync(join(dataDir, `${slot}.json`), 'utf8'));
  for (const it of raw.items) {
    // `Slot` describes the item ("OneHand", "TwoHand"), while the file it came
    // from tells us which paperdoll slot it can go in. Both are kept so the
    // picker can ask for "MainHand" and get one- and two-handers back.
    const itemSlot = it.Slot || slot;
    rawItems.push({
      itemId: num(it.Id),
      name: it.Name,
      slot: itemSlot,
      slots: [...new Set([itemSlot, slot])],
      category: 'item',
      itemLevel: num(it.ItemLevel) ?? 0,
      quality: it.Quality || 'Common',
      type: it.Type || 'None',
      faction: it.Faction || 'Neutral',
      bind: it.Bind || null,
      unique: it.Unique === 'true' || it.Unique === true,
      iconPath: it.IconPath || 'inv_misc_questionmark',
      displayId: num(it.DisplayId) ?? 0,
      displaySlot: num(it.DisplaySlot) ?? 0,
      stats: normaliseStats(it.Stats),
      socketColors: [it.SocketColor1, it.SocketColor2, it.SocketColor3].filter(Boolean),
      socketBonus: it.SocketBonus && it.SocketBonus !== 'none' ? normaliseStats(it.SocketBonus) : null,
      requirements: it.Requirements || null,
      specialEffects: it.Stats?.SpecialEffects ?? null,
    });
  }
}
const items = mergeById(rawItems.filter((i) => Number.isFinite(i.itemId)));

const gemsRaw = JSON.parse(readFileSync(join(dataDir, 'Gems.json'), 'utf8')).items;
const gems = mergeById(
  gemsRaw.map((g) => ({
    itemId: num(g.Id),
    name: g.Name,
    slot: g.Slot,           // gem colour
    slots: [g.Slot],
    category: 'gem',
    itemLevel: num(g.ItemLevel) ?? 0,
    quality: g.Quality || 'Common',
    type: 'Gem',
    faction: g.Faction || 'Neutral',
    bind: g.Bind || null,
    unique: g.Unique === 'true' || g.Unique === true,
    iconPath: g.IconPath || 'inv_misc_questionmark',
    displayId: 0,
    displaySlot: 0,
    stats: normaliseStats(g.Stats),
    socketColors: [],
    socketBonus: null,
    requirements: g.Requirements || null,
    enchantId: num(g.enchantId) ?? null,
  })).filter((g) => Number.isFinite(g.itemId)),
);

const enchantsRaw = JSON.parse(readFileSync(join(dataDir, 'Enchants.json'), 'utf8')).items;
const enchants = mergeById(
  enchantsRaw
    .map((e) => {
      // 39 enchants ship without an item id, and item ids repeat across slots.
      // The spell enchantId is the stable identity, so it becomes the lookup key.
      const enchantId = num(e.enchantId);
      const itemId = enchantId ?? num(e.Id);
      return {
        itemId,
        name: e.Name,
        slot: e.Slot,
        slots: [e.Slot],
        category: 'enchant',
        itemLevel: 0,
        quality: 'Uncommon',
        type: 'Enchant',
        faction: 'Neutral',
        bind: null,
        unique: false,
        iconPath: e.IconPath || 'inv_misc_questionmark',
        displayId: 0,
        displaySlot: 0,
        stats: normaliseStats(e.Stats),
        socketColors: [],
        socketBonus: null,
        requirements: e.Requirements || null,
        enchantId,
      };
    })
    .filter((e) => Number.isFinite(e.itemId)),
);

/* ---------- talents ---------- */
const talentsCtx = runInSandbox(join(legacy, 'public/js/charEdit/vars_talents.js'));
const allTalents = talentsCtx.all_talents;

const tooltipDir = join(legacy, 'public/js/charEdit/talent_tooltips');
const ranksByClass = {};
// Each tooltip file exports `<class>_ranks` — except the death knight one,
// which uses the `dk_` prefix.
const RANK_VARIABLE = { deathknight: 'dk_ranks' };

for (const f of readdirSync(tooltipDir)) {
  const klass = f.replace('.js', '');
  const ctx = runInSandbox(join(tooltipDir, f));
  const variable = RANK_VARIABLE[klass] ?? `${klass}_ranks`;
  ranksByClass[klass] = ctx[variable] ?? [];

  if (ranksByClass[klass].length === 0) {
    console.warn(`WARNING: no rank tooltips found for ${klass} (expected global "${variable}")`);
  }
}

const TREE_NAMES = {
  deathknight: { left: 'blood', center: 'frost', right: 'unholy' },
  druid: { left: 'balance', center: 'feral', right: 'restoration' },
  hunter: { left: 'beastmastery', center: 'marksmanship', right: 'survival' },
  mage: { left: 'arcane', center: 'fire', right: 'frost' },
  paladin: { left: 'holy', center: 'protection', right: 'retribution' },
  priest: { left: 'discipline', center: 'holy', right: 'shadow' },
  rogue: { left: 'assassination', center: 'combat', right: 'subtlety' },
  shaman: { left: 'elemental', center: 'enhancement', right: 'restoration' },
  warlock: { left: 'affliction', center: 'demonology', right: 'destruction' },
  warrior: { left: 'arms', center: 'fury', right: 'protection' },
};

// The legacy data spells death knight with a space; every other layer of the
// stack (routes, icon folders, class enums) uses the slug form.
const slugClass = (name) => name.replace(/\s+/g, '');

const talents = Object.entries(allTalents).map(([rawClass, tree]) => {
  const klass = slugClass(rawClass);
  return {
  class: klass,
  trees: TREE_NAMES[klass],
  talents: Object.entries(tree).map(([index, t]) => ({
    index: Number(index),
    name: t.name,
    maxRank: t.max_rank,
    col: t.col,
    row: t.row,
    tree: t.tree,
    treeName: TREE_NAMES[klass]?.[t.tree] ?? t.tree,
    requires: t.requires ?? null,
    allows: t.allows ?? [],
    ranks: ranksByClass[klass]?.[Number(index)] ?? [],
  })),
  };
});

/* ---------- glyphs ---------- */
const glyphCtx = runInSandbox(join(legacy, 'public/js/charEdit/glyphs.js'));
const CLASS_BY_ID = { 1: 'warrior', 2: 'paladin', 3: 'hunter', 4: 'rogue', 5: 'priest', 6: 'deathknight', 7: 'shaman', 8: 'mage', 9: 'warlock', 11: 'druid' };
const glyphs = Object.entries(glyphCtx.g_glyphs).map(([id, g]) => ({
  glyphId: Number(id),
  name: g.name,
  description: g.description,
  icon: g.icon,
  type: g.type,            // 1 = major, 2 = minor
  kind: g.type === 1 ? 'major' : 'minor',
  class: CLASS_BY_ID[g.classs] ?? null,
  skill: g.skill,
}));

/* ---------- game rules ---------- */
const varsCtx = runInSandbox(join(legacy, 'public/js/charEdit/vars.js'), {
  window: { location: { href: 'http://x/a/b' } },
});
const rules = {
  classWieldType: varsCtx.class_wield_type,
  classToRace: varsCtx.class_to_race,
  multiplierToStat: varsCtx.multiplier_to_stat,
};

const write = (name, payload) => {
  writeFileSync(join(out, name), JSON.stringify(payload, null, 0));
  console.log(`${name}: ${Array.isArray(payload) ? payload.length : Object.keys(payload).length} entries`);
};

write('items.json', items);
write('gems.json', gems);
write('enchants.json', enchants);
write('talents.json', talents);
write('glyphs.json', glyphs);
write('game-rules.json', rules);
