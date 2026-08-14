import { describe, expect, it } from 'vitest';
import {
  buildSignature,
  canLearn,
  canUnlearn,
  detectSpec,
  pointsRemaining,
  pointsSpentInTree,
} from './talent-rules';
import type { Talent, TalentTree } from '../../../core/wow/wow.models';

const talent = (overrides: Partial<Talent> & Pick<Talent, 'index' | 'row'>): Talent => ({
  name: `Talent ${overrides.index}`,
  maxRank: 5,
  col: 0,
  tree: 'left',
  treeName: 'balance',
  requires: null,
  allows: [],
  ranks: [],
  ...overrides,
});

const tree: TalentTree = {
  class: 'druid',
  trees: { left: 'balance', center: 'feral', right: 'restoration' },
  talents: [
    talent({ index: 0, row: 0 }),
    talent({ index: 1, row: 1 }),
    talent({ index: 2, row: 2, maxRank: 1, requires: 1 }),
    talent({ index: 10, row: 0, tree: 'center', treeName: 'feral' }),
  ],
};

const find = (index: number): Talent => tree.talents.find((t) => t.index === index) as Talent;

describe('talent budgeting', () => {
  it('tracks points per tree and overall', () => {
    const ranks = { '0': 5, '10': 3 };
    expect(pointsSpentInTree(tree, ranks, 'left')).toBe(5);
    expect(pointsSpentInTree(tree, ranks, 'center')).toBe(3);
    expect(pointsRemaining(ranks)).toBe(63);
  });
});

describe('canLearn', () => {
  it('allows the first row immediately', () => {
    expect(canLearn(tree, {}, find(0))).toBe(true);
  });

  it('locks a row until enough points are spent in that tree', () => {
    expect(canLearn(tree, {}, find(1))).toBe(false);
    expect(canLearn(tree, { '0': 5 }, find(1))).toBe(true);
  });

  it('does not count points from a different tree', () => {
    expect(canLearn(tree, { '10': 5 }, find(1))).toBe(false);
  });

  it('requires the prerequisite talent to be maxed', () => {
    expect(canLearn(tree, { '0': 5, '1': 4 }, find(2))).toBe(false);
    expect(canLearn(tree, { '0': 5, '1': 5 }, find(2))).toBe(true);
  });

  it('refuses past the max rank or the 71 point budget', () => {
    expect(canLearn(tree, { '0': 5 }, find(0))).toBe(false);
    expect(canLearn(tree, { '0': 5, '10': 66 }, find(1))).toBe(false);
  });
});

describe('canUnlearn', () => {
  it('refuses when a dependent talent would break', () => {
    expect(canUnlearn(tree, { '0': 5, '1': 5, '2': 1 }, find(1))).toBe(false);
  });

  it('refuses when it would drop a deeper tier below its threshold', () => {
    expect(canUnlearn(tree, { '0': 5, '1': 1 }, find(0))).toBe(false);
  });

  it('allows removing the deepest point', () => {
    expect(canUnlearn(tree, { '0': 5, '1': 1 }, find(1))).toBe(true);
    expect(canUnlearn(tree, {}, find(0))).toBe(false);
  });
});

describe('spec detection', () => {
  it('names the tree with the most points and formats the signature', () => {
    const ranks = { '0': 5, '1': 5, '10': 3 };
    expect(detectSpec(tree, ranks)).toBe('balance');
    expect(buildSignature(tree, ranks)).toBe('10/3/0');
    expect(detectSpec(tree, {})).toBeNull();
  });
});
