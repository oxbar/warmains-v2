import { TitleCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { IconService } from '../../../core/wow/icon.service';
import type { PlayableClass, Talent, TalentTree } from '../../../core/wow/wow.models';
import {
  TOTAL_TALENT_POINTS,
  canLearn,
  canUnlearn,
  detectSpec,
  pointsRemaining,
  rankOf,
  summarise,
  type TalentRanks,
  type TreeKey,
} from '../domain/talent-rules';
import { PlannerStore } from '../planner.store';

interface TalentCell {
  talent: Talent;
  rank: number;
  learnable: boolean;
  unlearnable: boolean;
  maxed: boolean;
  locked: boolean;
  tooltip: string;
}

const TREE_KEYS: TreeKey[] = ['left', 'center', 'right'];
const GRID_ROWS = 11;
const GRID_COLS = 4;

@Component({
  selector: 'app-talent-tree',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TitleCasePipe],
  templateUrl: './talent-tree.component.html',
  styleUrl: './talent-tree.component.scss',
})
export class TalentTreeComponent {
  private readonly store = inject(PlannerStore);
  protected readonly icons = inject(IconService);

  readonly tree = input.required<TalentTree | null>();
  readonly characterClass = input.required<PlayableClass>();
  readonly editable = input(false);

  protected readonly activeTree = signal<TreeKey>('left');
  protected readonly treeKeys = TREE_KEYS;
  protected readonly rows = Array.from({ length: GRID_ROWS }, (_, i) => i);
  protected readonly cols = Array.from({ length: GRID_COLS }, (_, i) => i);

  private readonly ranks = computed<TalentRanks>(() => this.store.character()?.talents ?? {});

  protected readonly remaining = computed(() => pointsRemaining(this.ranks()));
  protected readonly totalPoints = TOTAL_TALENT_POINTS;

  protected readonly summary = computed(() => {
    const tree = this.tree();
    return tree ? summarise(tree, this.ranks()) : [];
  });

  protected readonly spec = computed(() => {
    const tree = this.tree();
    return tree ? detectSpec(tree, this.ranks()) : null;
  });

  /** Talents of the visible tree indexed by "row:col" for the grid. */
  protected readonly cells = computed<ReadonlyMap<string, TalentCell>>(() => {
    const tree = this.tree();
    const map = new Map<string, TalentCell>();
    if (!tree) return map;

    const ranks = this.ranks();
    const activeKey = this.activeTree();

    for (const talent of tree.talents) {
      if (talent.tree !== activeKey) continue;

      const rank = rankOf(ranks, talent.index);
      const learnable = canLearn(tree, ranks, talent);
      map.set(`${talent.row}:${talent.col}`, {
        talent,
        rank,
        learnable,
        unlearnable: canUnlearn(tree, ranks, talent),
        maxed: rank >= talent.maxRank,
        locked: rank === 0 && !learnable,
        tooltip: talent.ranks[Math.max(0, rank - 1)] ?? talent.ranks[0] ?? '',
      });
    }

    return map;
  });

  protected cell(row: number, col: number): TalentCell | undefined {
    return this.cells().get(`${row}:${col}`);
  }

  protected treeName(key: TreeKey): string {
    return this.tree()?.trees[key] ?? key;
  }

  protected treePoints(key: TreeKey): number {
    return this.summary().find((entry) => entry.key === key)?.points ?? 0;
  }

  protected selectTree(key: TreeKey) {
    this.activeTree.set(key);
  }

  protected learn(cell: TalentCell) {
    if (!this.editable() || !cell.learnable) return;
    this.store.setTalentRank(cell.talent.index, cell.rank + 1);
    this.syncSummary();
  }

  protected unlearn(event: Event, cell: TalentCell) {
    event.preventDefault();
    if (!this.editable() || !cell.unlearnable) return;
    this.store.setTalentRank(cell.talent.index, cell.rank - 1);
    this.syncSummary();
  }

  protected reset() {
    if (!this.editable()) return;
    this.store.resetTalents();
  }

  /** Keeps the per-tree totals and detected spec in the saved document. */
  private syncSummary() {
    const tree = this.tree();
    if (!tree) return;

    const ranks = this.store.character()?.talents ?? {};
    const points = Object.fromEntries(
      summarise(tree, ranks).map((entry) => [entry.name, entry.points]),
    );
    this.store.setTalentPoints(points, detectSpec(tree, ranks));
  }
}
