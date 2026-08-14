import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { STAT_LABELS } from '../../../core/wow/wow-rules';
import type { WowItem } from '../../../core/wow/wow.models';

interface StatLine {
  label: string;
  value: number;
}

@Component({
  selector: 'app-item-tooltip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (item(); as entry) {
      <div class="tooltip" role="tooltip">
        <p class="tooltip__name" [class]="'q-' + entry.quality.toLowerCase()">{{ entry.name }}</p>

        <p class="tooltip__meta muted">
          Item level {{ entry.itemLevel }}
          @if (entry.bind) { · {{ entry.bind }} }
          @if (entry.unique) { · Unique }
        </p>

        @if (entry.type !== 'None') {
          <p class="tooltip__meta muted">{{ entry.slot }} · {{ entry.type }}</p>
        }

        @for (line of statLines(); track line.label) {
          <p class="tooltip__stat">+{{ line.value }} {{ line.label }}</p>
        }

        @if (entry.socketColors.length) {
          <p class="tooltip__sockets muted">Sockets: {{ entry.socketColors.join(', ') }}</p>
        }

        @if (socketBonusLines().length) {
          <p class="tooltip__bonus">
            Socket bonus:
            @for (line of socketBonusLines(); track line.label) {
              {{ line.value }} {{ line.label }}
            }
          </p>
        }

        @if (entry.requirements) {
          <p class="tooltip__req">Requires {{ entry.requirements }}</p>
        }
      </div>
    }
  `,
  styles: `
    .tooltip {
      display: grid;
      gap: 2px;
      padding: var(--sp-3) var(--sp-4);
      min-width: 220px;
      max-width: 320px;
      background: #05070c;
      border: 1px solid var(--border-strong);
      border-radius: var(--radius);
      box-shadow: var(--shadow-3);
      font-size: var(--fs-sm);
      font-weight: var(--fw-medium);
    }
    .tooltip__name { font-weight: var(--fw-black); font-size: var(--fs-base); }
    .tooltip__meta { font-size: var(--fs-xs); }
    .tooltip__stat { color: var(--text-strong); }
    .tooltip__bonus, .tooltip__sockets { color: var(--q-uncommon); font-size: var(--fs-xs); }
    .tooltip__req { color: var(--text-faint); font-size: var(--fs-xs); }
  `,
})
export class ItemTooltipComponent {
  readonly item = input.required<WowItem | null | undefined>();

  private readonly toLines = (stats: Record<string, number> | null | undefined): StatLine[] =>
    Object.entries(stats ?? {})
      .filter(([key]) => !key.includes('Multiplier'))
      .map(([key, value]) => ({ label: STAT_LABELS[key] ?? key, value }));

  protected readonly statLines = computed(() => this.toLines(this.item()?.stats));
  protected readonly socketBonusLines = computed(() => this.toLines(this.item()?.socketBonus));
}
