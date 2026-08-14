import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { STAT_GROUPS, STAT_LABELS } from '../../../core/wow/wow-rules';
import { PlannerStore } from '../planner.store';

interface StatRow {
  label: string;
  value: number;
  suffix?: string;
}

@Component({
  selector: 'app-stats-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe],
  template: `
    <section class="card stats">
      <header class="panel-title">
        <span>Stats</span>
        <span class="badge">ilvl {{ averageItemLevel() }}</span>
      </header>

      <div class="stats__summary">
        <div>
          <span class="stats__figure">{{ equipped() }}/17</span>
          <span class="muted">slots filled</span>
        </div>
        <div>
          <span class="stats__figure">{{ activeBonuses() }}</span>
          <span class="muted">socket bonuses</span>
        </div>
      </div>

      @if (groups().length === 0) {
        <div class="empty-state"><p class="muted">Equip something to see the numbers.</p></div>
      }

      @for (group of groups(); track group.title) {
        <div class="stats__group">
          <h4>{{ group.title }}</h4>
          <dl>
            @for (row of group.rows; track row.label) {
              <div class="stats__row">
                <dt>{{ row.label }}</dt>
                <dd>{{ row.value | number: '1.0-2' }}{{ row.suffix ?? '' }}</dd>
              </div>
            }
          </dl>
        </div>
      }
    </section>
  `,
  styles: `
    .stats { display: grid; align-content: start; }
    .stats__summary {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: var(--sp-3);
      padding: var(--sp-4);
      border-bottom: 1px solid var(--border);
      text-align: center;
    }
    .stats__summary > div { display: grid; gap: 2px; }
    .stats__figure { font-size: var(--fs-xl); font-weight: var(--fw-black); color: var(--text-strong); }
    .stats__summary .muted { font-size: var(--fs-xs); }
    .stats__group { padding: var(--sp-3) var(--sp-4); border-bottom: 1px solid var(--border); }
    .stats__group:last-child { border-bottom: 0; }
    .stats__group h4 { font-size: var(--fs-xs); text-transform: uppercase; letter-spacing: 0.1em; color: var(--accent-strong); margin-block-end: var(--sp-2); }
    .stats__row { display: flex; justify-content: space-between; gap: var(--sp-3); padding-block: 2px; }
    .stats__row dt { color: var(--text-muted); font-weight: var(--fw-medium); }
    .stats__row dd { color: var(--text-strong); font-weight: var(--fw-bold); font-variant-numeric: tabular-nums; }
  `,
})
export class StatsPanelComponent {
  private readonly store = inject(PlannerStore);

  protected readonly averageItemLevel = this.store.averageItemLevel;
  protected readonly equipped = computed(() => this.store.totals().equippedCount);
  protected readonly activeBonuses = computed(() => this.store.totals().activeSocketBonuses.length);

  /** Percentage companions rendered inline with their rating. */
  private readonly percentOf: Record<string, string> = {
    HitRating: 'HitPercent',
    CritRating: 'CritPercent',
    HasteRating: 'HastePercent',
    ExpertiseRating: 'ExpertisePercent',
    ArmorPenetrationRating: 'ArmorPenetrationPercent',
    ResilienceRating: 'ResiliencePercent',
    DefenseRating: 'DefenseBonusPercent',
    DodgeRating: 'DodgePercent',
    ParryRating: 'ParryPercent',
    BlockRating: 'BlockPercent',
    Armor: 'ArmorReduction80',
  };

  protected readonly groups = computed(() => {
    const stats = this.store.totals().stats;

    return STAT_GROUPS.map((group) => {
      const rows: StatRow[] = [];

      for (const key of group.stats) {
        const value = stats[key];
        if (!value) continue;

        rows.push({ label: STAT_LABELS[key] ?? key, value });

        const percentKey = this.percentOf[key];
        const percentValue = percentKey ? stats[percentKey] : undefined;
        if (percentValue) {
          rows.push({ label: `→ ${key === 'Armor' ? 'damage reduction' : 'converted'}`, value: percentValue, suffix: '%' });
        }
      }

      return { title: group.title, rows };
    }).filter((group) => group.rows.length > 0);
  });
}
