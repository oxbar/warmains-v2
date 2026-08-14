import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { IconService } from '../../../core/wow/icon.service';
import type { Glyph } from '../../../core/wow/wow.models';
import { PlannerStore } from '../planner.store';

const SLOTS_PER_KIND = 3;

@Component({
  selector: 'app-glyph-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './glyph-panel.component.html',
  styleUrl: './glyph-panel.component.scss',
})
export class GlyphPanelComponent {
  private readonly store = inject(PlannerStore);
  protected readonly icons = inject(IconService);

  readonly glyphs = input.required<Glyph[]>();
  readonly editable = input(false);

  protected readonly slots = [0, 1, 2];
  protected readonly picking = signal<{ kind: 'major' | 'minor'; index: number } | null>(null);
  protected readonly filter = signal('');

  private readonly equipped = computed(() => this.store.character()?.glyphs ?? { major: [], minor: [] });

  protected readonly majors = computed(() => this.resolve('major'));
  protected readonly minors = computed(() => this.resolve('minor'));

  /** Glyphs of the kind being picked, minus the ones already slotted. */
  protected readonly options = computed(() => {
    const target = this.picking();
    if (!target) return [];

    const term = this.filter().trim().toLowerCase();
    const used = new Set(this.equipped()[target.kind]);

    return this.glyphs()
      .filter((glyph) => glyph.kind === target.kind)
      .filter((glyph) => !used.has(glyph.glyphId))
      .filter((glyph) => !term || glyph.name.toLowerCase().includes(term))
      .sort((a, b) => a.name.localeCompare(b.name));
  });

  protected openPicker(kind: 'major' | 'minor', index: number) {
    if (!this.editable()) return;
    this.filter.set('');
    this.picking.set({ kind, index });
  }

  protected closePicker() {
    this.picking.set(null);
  }

  protected onFilterInput(event: Event) {
    this.filter.set((event.target as HTMLInputElement).value);
  }

  protected choose(glyph: Glyph) {
    const target = this.picking();
    if (!target) return;

    const current = [...this.equipped()[target.kind]];
    while (current.length < SLOTS_PER_KIND) current.push(0);
    current[target.index] = glyph.glyphId;

    this.store.setGlyphs(target.kind, current.filter((id) => id > 0));
    this.closePicker();
  }

  protected remove(kind: 'major' | 'minor', index: number) {
    if (!this.editable()) return;
    const current = [...this.equipped()[kind]];
    current.splice(index, 1);
    this.store.setGlyphs(kind, current);
  }

  private resolve(kind: 'major' | 'minor'): (Glyph | null)[] {
    const ids = this.equipped()[kind];
    const byId = new Map(this.glyphs().map((glyph) => [glyph.glyphId, glyph]));
    return this.slots.map((index) => {
      const id = ids[index];
      return id ? (byId.get(id) ?? null) : null;
    });
  }
}
