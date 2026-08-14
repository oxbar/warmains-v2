/**
 * Idempotent data seeder.
 *
 * Reads the normalised game data (produced by tools/convert-legacy-data.mjs)
 * and upserts it into MongoDB. Safe to run on every deploy: existing
 * characters and users are never touched.
 */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import type { AnyBulkWriteOperation } from 'mongoose';
import {
  Glyph,
  Item,
  TalentTree,
  type GlyphAttributes,
  type ItemAttributes,
  type TalentTreeAttributes,
} from '../modules/game/game.models.js';

const dataDir = resolve(process.cwd(), env.SEED_DATA_DIR);

const readJson = async <T>(file: string): Promise<T> =>
  JSON.parse(await readFile(resolve(dataDir, file), 'utf8')) as T;

async function seedItems() {
  const [items, gems, enchants] = await Promise.all([
    readJson<ItemAttributes[]>('items.json'),
    readJson<ItemAttributes[]>('gems.json'),
    readJson<ItemAttributes[]>('enchants.json'),
  ]);

  const all = [...items, ...gems, ...enchants];
  const operations: AnyBulkWriteOperation<ItemAttributes>[] = all.map((doc) => ({
    updateOne: {
      filter: { category: doc.category, itemId: doc.itemId },
      update: { $set: doc },
      upsert: true,
    },
  }));

  for (let i = 0; i < operations.length; i += 1000) {
    await Item.bulkWrite(operations.slice(i, i + 1000), { ordered: false });
  }
  logger.info(`Seeded ${items.length} items, ${gems.length} gems, ${enchants.length} enchants`);
}

async function seedTalents() {
  const trees = await readJson<TalentTreeAttributes[]>('talents.json');
  const operations: AnyBulkWriteOperation<TalentTreeAttributes>[] = trees.map((tree) => ({
    updateOne: { filter: { class: tree.class }, update: { $set: tree }, upsert: true },
  }));
  await TalentTree.bulkWrite(operations,
    { ordered: false },
  );
  logger.info(`Seeded ${trees.length} talent trees`);
}

async function seedGlyphs() {
  const glyphs = await readJson<GlyphAttributes[]>('glyphs.json');
  const operations: AnyBulkWriteOperation<GlyphAttributes>[] = glyphs.map((glyph) => ({
    updateOne: { filter: { glyphId: glyph.glyphId }, update: { $set: glyph }, upsert: true },
  }));
  await Glyph.bulkWrite(operations,
    { ordered: false },
  );
  logger.info(`Seeded ${glyphs.length} glyphs`);
}

async function main() {
  logger.info(`Seeding from ${dataDir}`);
  await connectDatabase();
  await seedItems();
  await seedTalents();
  await seedGlyphs();
  await Promise.all([Item.syncIndexes(), TalentTree.syncIndexes(), Glyph.syncIndexes()]);
  await disconnectDatabase();
  logger.info('Seed complete');
}

main().catch(async (err) => {
  logger.fatal({ err }, 'Seed failed');
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
