import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { GameApiService } from '../../core/api/game-api.service';
import { IconService } from '../../core/wow/icon.service';
import { CLASS_LABELS, GEMMABLE_SLOTS, ENCHANTABLE_SLOTS, RACE_LABELS, SLOT_LABELS } from '../../core/wow/wow-rules';
import type { EquipmentSlot, Glyph, TalentTree, WowItem } from '../../core/wow/wow.models';
import { AppearancePanelComponent } from './components/appearance-panel.component';
import { GlyphPanelComponent } from './components/glyph-panel.component';
import { ItemPickerComponent, type PickerMode } from './components/item-picker.component';
import { ModelViewerComponent } from './components/model-viewer.component';
import { PaperdollComponent } from './components/paperdoll.component';
import { StatsPanelComponent } from './components/stats-panel.component';
import { TalentTreeComponent } from './components/talent-tree.component';
import { PlannerStore } from './planner.store';

type PlannerTab = 'gear' | 'talents' | 'glyphs' | 'character';

interface PickerTarget {
  mode: PickerMode;
  socketIndex: number;
}

@Component({
  selector: 'app-planner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [PlannerStore],
  imports: [
    RouterLink,
    TitleCasePipe,
    PaperdollComponent,
    ItemPickerComponent,
    StatsPanelComponent,
    ModelViewerComponent,
    TalentTreeComponent,
    GlyphPanelComponent,
    AppearancePanelComponent,
  ],
  templateUrl: './planner.page.html',
  styleUrl: './planner.page.scss',
})
export class PlannerPage {
  protected readonly store = inject(PlannerStore);
  private readonly gameApi = inject(GameApiService);
  private readonly router = inject(Router);
  protected readonly icons = inject(IconService);

  /** Bound from the route: either /characters/:id or /armory/:owner/:name. */
  readonly id = input<string | undefined>();
  readonly owner = input<string | undefined>();
  readonly name = input<string | undefined>();

  protected readonly tab = signal<PlannerTab>('gear');
  protected readonly selectedSlot = signal<EquipmentSlot | null>(null);
  protected readonly picker = signal<PickerTarget>({ mode: 'item', socketIndex: 0 });
  protected readonly talents = signal<TalentTree | null>(null);
  protected readonly glyphs = signal<Glyph[]>([]);
  protected readonly cloneName = signal('');
  protected readonly cloneOpen = signal(false);

  protected readonly classLabels = CLASS_LABELS;
  protected readonly raceLabels = RACE_LABELS;
  protected readonly slotLabels = SLOT_LABELS;

  protected readonly character = this.store.character;
  protected readonly canEdit = this.store.canEdit;

  protected readonly selectedItem = computed<WowItem | undefined>(() => {
    const slot = this.selectedSlot();
    if (!slot) return undefined;
    return this.store.item(this.store.equipmentBySlot().get(slot)?.itemId);
  });

  protected readonly sockets = computed(() => this.selectedItem()?.socketColors ?? []);

  protected readonly canGem = computed(() => {
    const slot = this.selectedSlot();
    return !!slot && GEMMABLE_SLOTS.has(slot) && this.sockets().length > 0;
  });

  protected readonly canEnchant = computed(() => {
    const slot = this.selectedSlot();
    return !!slot && ENCHANTABLE_SLOTS.has(slot) && !!this.selectedItem();
  });

  protected readonly socketColor = computed(() => {
    const target = this.picker();
    return target.mode === 'gem' ? (this.sockets()[target.socketIndex] ?? null) : null;
  });

  constructor() {
    // Route params arrive as signals; load whichever addressing mode is used.
    effect(() => {
      const id = this.id();
      const owner = this.owner();
      const name = this.name();

      if (id) void this.store.loadById(id);
      else if (owner && name) void this.store.loadByName(owner, name);
    });

    // Reference data follows the character's class.
    effect(() => {
      const character = this.store.character();
      if (!character) return;
      void this.loadReferenceData(character.class);
    });
  }

  private async loadReferenceData(playableClass: TalentTree['class']) {
    try {
      const [talents, glyphs] = await Promise.all([
        firstValueFrom(this.gameApi.talents(playableClass)),
        firstValueFrom(this.gameApi.glyphs(playableClass)),
      ]);
      this.talents.set(talents);
      this.glyphs.set(glyphs);
    } catch {
      /* the error interceptor already surfaced this */
    }
  }

  protected selectTab(tab: PlannerTab) {
    this.tab.set(tab);
  }

  protected onSlotSelected(slot: EquipmentSlot) {
    this.selectedSlot.set(slot);
    this.picker.set({ mode: 'item', socketIndex: 0 });
  }

  protected onSlotCleared(slot: EquipmentSlot) {
    if (!this.canEdit()) return;
    this.store.unequip(slot);
  }

  protected setPickerMode(mode: PickerMode, socketIndex = 0) {
    this.picker.set({ mode, socketIndex });
  }

  protected onPicked(item: WowItem) {
    const slot = this.selectedSlot();
    if (!slot || !this.canEdit()) return;

    const target = this.picker();
    if (target.mode === 'gem') this.store.setGem(slot, target.socketIndex, item);
    else if (target.mode === 'enchant') this.store.setEnchant(slot, item);
    else this.store.equip(slot, item);
  }

  protected onCleared() {
    const slot = this.selectedSlot();
    if (!slot || !this.canEdit()) return;

    const target = this.picker();
    if (target.mode === 'gem') this.store.setGem(slot, target.socketIndex, null);
    else if (target.mode === 'enchant') this.store.setEnchant(slot, null);
    else this.store.unequip(slot);
  }

  protected async save() {
    await this.store.save();
  }

  protected onCloneNameInput(event: Event) {
    this.cloneName.set((event.target as HTMLInputElement).value);
  }

  protected toggleClone() {
    this.cloneOpen.update((open) => !open);
  }

  protected async clone() {
    const name = this.cloneName().trim();
    if (!name) return;

    const copy = await this.store.clone(name);
    if (copy) {
      this.cloneOpen.set(false);
      this.cloneName.set('');
      await this.router.navigate(['/characters', copy.id]);
    }
  }
}
