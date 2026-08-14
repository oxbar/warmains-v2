import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { IconService } from '../../../core/wow/icon.service';
import { CLASS_RACES, RACE_LABELS } from '../../../core/wow/wow-rules';
import type { Appearance, Gender, PlayableClass, PlayableRace } from '../../../core/wow/wow.models';
import { PlannerStore } from '../planner.store';

const PROFESSIONS = [
  'alchemy', 'blacksmithing', 'enchanting', 'engineering',
  'inscription', 'jewelcrafting', 'leatherworking', 'tailoring',
] as const;

const APPEARANCE_FIELDS: { key: keyof Appearance; label: string }[] = [
  { key: 'skin', label: 'Skin' },
  { key: 'face', label: 'Face' },
  { key: 'hairStyle', label: 'Hair style' },
  { key: 'hairColor', label: 'Hair colour' },
  { key: 'facialStyle', label: 'Facial hair' },
];

@Component({
  selector: 'app-appearance-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TitleCasePipe],
  templateUrl: './appearance-panel.component.html',
  styleUrl: './appearance-panel.component.scss',
})
export class AppearancePanelComponent {
  private readonly store = inject(PlannerStore);
  protected readonly icons = inject(IconService);

  readonly characterClass = input.required<PlayableClass>();
  readonly editable = input(false);

  protected readonly professions = PROFESSIONS;
  protected readonly appearanceFields = APPEARANCE_FIELDS;
  protected readonly raceLabels = RACE_LABELS;

  protected readonly character = this.store.character;
  protected readonly races = computed(() => CLASS_RACES[this.characterClass()]);
  protected readonly appearance = computed<Appearance>(
    () => this.character()?.appearance ?? { skin: 0, face: 0, hairStyle: 0, hairColor: 0, facialStyle: 0 },
  );

  protected onRaceChange(event: Event) {
    const value = (event.target as HTMLSelectElement).value;
    this.store.setRace(value ? (value as PlayableRace) : null);
  }

  protected onGenderChange(event: Event) {
    this.store.setGender((event.target as HTMLSelectElement).value as Gender);
  }

  protected onAppearanceChange(field: keyof Appearance, event: Event) {
    const value = Number((event.target as HTMLInputElement).value);
    this.store.setAppearance({ ...this.appearance(), [field]: value });
  }

  protected onProfessionChange(index: number, event: Event) {
    const value = (event.target as HTMLSelectElement).value;
    const current = [...(this.character()?.professions ?? [])];
    while (current.length < 2) current.push('');
    current[index] = value;
    this.store.setProfessions(current.filter(Boolean));
  }

  protected professionAt(index: number): string {
    return this.character()?.professions[index] ?? '';
  }

  protected toggleVisibility() {
    const next = this.character()?.visibility === 'public' ? 'private' : 'public';
    this.store.setVisibility(next);
  }
}
