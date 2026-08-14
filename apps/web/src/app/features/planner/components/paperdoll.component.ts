import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { IconService } from '../../../core/wow/icon.service';
import { SLOT_LABELS, SLOT_PLACEHOLDER, SOCKET_ART } from '../../../core/wow/wow-rules';
import { EQUIPMENT_SLOTS, type EquipmentSlot, type WowItem } from '../../../core/wow/wow.models';
import { PlannerStore } from '../planner.store';
import { ItemTooltipComponent } from './item-tooltip.component';

interface SlotView {
  slot: EquipmentSlot;
  label: string;
  item: WowItem | undefined;
  placeholder: string;
  gems: { art: string; icon: string | null }[];
  hasEnchant: boolean;
}

/** Column layout mirrors the in-game character sheet. */
const LEFT_COLUMN: EquipmentSlot[] = ['head', 'neck', 'shoulders', 'back', 'chest', 'wrist'];
const RIGHT_COLUMN: EquipmentSlot[] = ['hands', 'waist', 'legs', 'feet', 'finger1', 'finger2', 'trinket1', 'trinket2'];
const WEAPON_ROW: EquipmentSlot[] = ['mainhand', 'offhand', 'ranged'];

@Component({
  selector: 'app-paperdoll',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ItemTooltipComponent, NgTemplateOutlet],
  templateUrl: './paperdoll.component.html',
  styleUrl: './paperdoll.component.scss',
})
export class PaperdollComponent {
  private readonly store = inject(PlannerStore);
  protected readonly icons = inject(IconService);

  readonly selectedSlot = input<EquipmentSlot | null>(null);
  readonly slotSelected = output<EquipmentSlot>();
  readonly slotCleared = output<EquipmentSlot>();

  protected readonly labels = SLOT_LABELS;
  protected readonly leftColumn = LEFT_COLUMN;
  protected readonly rightColumn = RIGHT_COLUMN;
  protected readonly weaponRow = WEAPON_ROW;

  private readonly views = computed<ReadonlyMap<EquipmentSlot, SlotView>>(() => {
    const equipment = this.store.equipmentBySlot();
    const map = new Map<EquipmentSlot, SlotView>();

    for (const slot of EQUIPMENT_SLOTS) {
      const equipped = equipment.get(slot);
      const item = this.store.item(equipped?.itemId);

      map.set(slot, {
        slot,
        label: SLOT_LABELS[slot],
        item,
        placeholder: SLOT_PLACEHOLDER[slot],
        hasEnchant: !!equipped?.enchantId,
        gems: (item?.socketColors ?? []).map((color, index) => {
          const gem = this.store.item(equipped?.gems[index]);
          return {
            art: SOCKET_ART[color] ?? 'UI-PrismaticSocket',
            icon: gem ? this.icons.item(gem.iconPath) : null,
          };
        }),
      });
    }

    return map;
  });

  protected view(slot: EquipmentSlot): SlotView {
    return this.views().get(slot) as SlotView;
  }

  protected select(slot: EquipmentSlot) {
    this.slotSelected.emit(slot);
  }

  protected clear(event: Event, slot: EquipmentSlot) {
    event.preventDefault();
    this.slotCleared.emit(slot);
  }

  protected qualityClass(item: WowItem | undefined): string {
    return item ? `bq-${item.quality.toLowerCase()}` : '';
  }
}
