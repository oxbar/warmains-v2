import type { Talent, TalentTree } from '../../../core/wow/wow.models';

export const TOTAL_TALENT_POINTS = 71;
/** A tier opens after five points spent in the tiers above it. */
export const POINTS_PER_ROW = 5;

export type TalentRanks = Record<string, number>;
export type TreeKey = 'left' | 'center' | 'right';

export const rankOf = (ranks: TalentRanks, index: number): number => ranks[String(index)] ?? 0;

export const pointsSpentInTree = (tree: TalentTree, ranks: TalentRanks, key: TreeKey): number =>
  tree.talents
    .filter((talent) => talent.tree === key)
    .reduce((sum, talent) => sum + rankOf(ranks, talent.index), 0);

/**
 * Points spent in the tiers *above* a row. Using this (rather than the whole
 * tree total) keeps every reachable state reachable: a build can never be
 * edited into a shape you could not have levelled into.
 */
const pointsAboveRow = (tree: TalentTree, ranks: TalentRanks, key: TreeKey, row: number): number =>
  tree.talents
    .filter((talent) => talent.tree === key && talent.row < row)
    .reduce((sum, talent) => sum + rankOf(ranks, talent.index), 0);

export const totalPointsSpent = (ranks: TalentRanks): number =>
  Object.values(ranks).reduce((sum, rank) => sum + rank, 0);

export const pointsRemaining = (ranks: TalentRanks): number =>
  TOTAL_TALENT_POINTS - totalPointsSpent(ranks);

const prerequisiteMet = (tree: TalentTree, ranks: TalentRanks, talent: Talent): boolean => {
  if (talent.requires === null) return true;
  const parent = tree.talents.find((candidate) => candidate.index === talent.requires);
  return !parent || rankOf(ranks, parent.index) >= parent.maxRank;
};

const tierUnlocked = (tree: TalentTree, ranks: TalentRanks, talent: Talent): boolean =>
  pointsAboveRow(tree, ranks, talent.tree, talent.row) >= talent.row * POINTS_PER_ROW;

/** True when every learned talent still satisfies its tier and prerequisite. */
export function isValidBuild(tree: TalentTree, ranks: TalentRanks): boolean {
  return tree.talents
    .filter((talent) => rankOf(ranks, talent.index) > 0)
    .every((talent) => tierUnlocked(tree, ranks, talent) && prerequisiteMet(tree, ranks, talent));
}

/**
 * A talent takes another point when points are left, it is not maxed, its tier
 * is unlocked and its prerequisite is fully trained.
 */
export function canLearn(tree: TalentTree, ranks: TalentRanks, talent: Talent): boolean {
  if (rankOf(ranks, talent.index) >= talent.maxRank) return false;
  if (pointsRemaining(ranks) <= 0) return false;
  return tierUnlocked(tree, ranks, talent) && prerequisiteMet(tree, ranks, talent);
}

/** A point may be removed only if the resulting build is still legal. */
export function canUnlearn(tree: TalentTree, ranks: TalentRanks, talent: Talent): boolean {
  const current = rankOf(ranks, talent.index);
  if (current <= 0) return false;

  const next: TalentRanks = { ...ranks, [String(talent.index)]: current - 1 };
  if (next[String(talent.index)] === 0) delete next[String(talent.index)];

  return isValidBuild(tree, next);
}

export interface TreeSummary {
  key: TreeKey;
  name: string;
  points: number;
}

export function summarise(tree: TalentTree, ranks: TalentRanks): TreeSummary[] {
  return (['left', 'center', 'right'] as TreeKey[]).map((key) => ({
    key,
    name: tree.trees[key],
    points: pointsSpentInTree(tree, ranks, key),
  }));
}

/** The specialization is simply the tree holding the most points. */
export function detectSpec(tree: TalentTree, ranks: TalentRanks): string | null {
  const summary = summarise(tree, ranks).sort((a, b) => b.points - a.points);
  const top = summary[0];
  return top && top.points > 0 ? top.name : null;
}

export const buildSignature = (tree: TalentTree, ranks: TalentRanks): string =>
  summarise(tree, ranks)
    .map((entry) => entry.points)
    .join('/');
