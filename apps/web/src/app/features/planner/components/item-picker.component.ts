import { ScrollingModule } from '@angular/cdk/scrolling';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { GameApiService, type ItemQuery } from '../../../core/api/game-api.service';
import { toErrorMessage } from '../../../core/http/api-error';
import { IconService } from '../../../core/wow/icon.service';
import { CLASS_WIELD, SLOT_LABELS, SLOT_TO_CATALOGUE } from '../../../core/wow/wow-rules';
import type { EquipmentSlot, PlayableClass, WowItem } from '../../../core/wow/wow.models';
import { ItemTooltipComponent } from './item-tooltip.component';

export type PickerMode = 'item' | 'gem' | 'enchant';

@Component({
  selector: 'app-item-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, ScrollingModule, ItemTooltipComponent],
  templateUrl: './item-picker.component.html',
  styleUrl: './item-picker.component.scss',
})
export class ItemPickerComponent {
  private readonly api = inject(GameApiService);
  protected readonly icons = inject(IconService);

  readonly slot = input.required<EquipmentSlot | null>();
  readonly mode = input<PickerMode>('item');
  readonly characterClass = input.required<PlayableClass>();
  readonly socketColor = input<string | null>(null);
  readonly disabled = input(false);

  readonly picked = output<WowItem>();
  readonly cleared = output<void>();

  protected readonly search = signal('');
  protected readonly onlyUsable = signal(true);
  protected readonly results = signal<WowItem[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly slotLabels = SLOT_LABELS;

  protected readonly title = computed(() => {
    const slot = this.slot();
    if (!slot) return 'Pick a slot';
    const label = SLOT_LABELS[slot];
    switch (this.mode()) {
      case 'gem': return `Gems · ${label}`;
      case 'enchant': return `Enchants · ${label}`;
      default: return `Items · ${label}`;
    }
  });

  /** Weapon and armour types the current class may actually use. */
  private readonly allowedTypes = computed<string[] | null>(() => {
    if (this.mode() !== 'item' || !this.onlyUsable()) return null;
    const rules = CLASS_WIELD[this.characterClass()];
    return [...new Set([...rules.armor, ...rules.weapon])];
  });

  constructor() {
    // Any change to slot, mode, search or filters re-queries the catalogue.
    effect(() => {
      const slot = this.slot();
      const mode = this.mode();
      const term = this.search();
      const types = this.allowedTypes();
      const color = this.socketColor();

      if (!slot) {
        this.results.set([]);
        return;
      }
      void this.fetch(slot, mode, term, types, color);
    });
  }

  protected readonly trackById = (_index: number, item: WowItem): number => item.itemId;

  protected onSearchInput(event: Event) {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected toggleUsable() {
    this.onlyUsable.update((value) => !value);
  }

  protected choose(item: WowItem) {
    this.picked.emit(item);
  }

  protected clear() {
    this.cleared.emit();
  }

  private async fetch(
    slot: EquipmentSlot,
    mode: PickerMode,
    term: string,
    types: string[] | null,
    socketColor: string | null,
  ) {
    this.loading.set(true);
    this.error.set(null);

    const query: ItemQuery = {
      search: term || undefined,
      limit: 200,
      sort: 'itemLevel',
      order: 'desc',
    };

    try {
      if (mode === 'gem') {
        const page = await firstValueFrom(this.api.gems({ ...query, sort: 'name', order: 'asc' }));
        this.results.set(this.filterGems(page.data, socketColor));
        this.total.set(page.meta.total);
      } else if (mode === 'enchant') {
        const page = await firstValueFrom(
          this.api.enchants({ ...query, slot: SLOT_TO_CATALOGUE[slot], sort: 'name', order: 'asc' }),
        );
        this.results.set(page.data);
        this.total.set(page.meta.total);
      } else {
        const page = await firstValueFrom(
          this.api.items({ ...query, slot: SLOT_TO_CATALOGUE[slot], type: types?.join(',') }),
        );
        this.results.set(page.data);
        this.total.set(page.meta.total);
      }
    } catch (error) {
      this.error.set(toErrorMessage(error, 'Could not load the catalogue'));
      this.results.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  /** Matching gems first — never hide the others, they are still legal. */
  private filterGems(gems: WowItem[], socketColor: string | null): WowItem[] {
    if (!socketColor) return gems;
    const matching = gems.filter((gem) => gem.slot === socketColor);
    const rest = gems.filter((gem) => gem.slot !== socketColor);
    return [...matching, ...rest];
  }
}
