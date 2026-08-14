import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { CharacterApiService } from '../../core/api/character-api.service';
import { toErrorMessage } from '../../core/http/api-error';
import { ToastService } from '../../core/notifications/toast.service';
import { IconService } from '../../core/wow/icon.service';
import { CLASS_LABELS, CLASS_RACES, RACE_LABELS } from '../../core/wow/wow-rules';
import { PLAYABLE_CLASSES, type Character, type PlayableClass } from '../../core/wow/wow.models';

@Component({
  selector: 'app-character-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, DatePipe, TitleCasePipe],
  templateUrl: './character-list.page.html',
  styleUrl: './character-list.page.scss',
})
export class CharacterListPage {
  private readonly api = inject(CharacterApiService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  protected readonly icons = inject(IconService);

  protected readonly characters = signal<Character[]>([]);
  protected readonly loading = signal(true);
  protected readonly creating = signal(false);
  protected readonly formOpen = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly classes = PLAYABLE_CLASSES;
  protected readonly classLabels = CLASS_LABELS;
  protected readonly raceLabels = RACE_LABELS;

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.pattern(/^[A-Za-z]{2,12}$/)]],
    class: ['warrior' as PlayableClass, [Validators.required]],
    race: [''],
    gender: ['male' as 'male' | 'female'],
    description: [''],
  });

  /** Races are constrained by the class currently selected in the form. */
  protected readonly availableRaces = computed(() => CLASS_RACES[this.selectedClass()]);
  private readonly selectedClass = signal<PlayableClass>('warrior');

  constructor() {
    this.form.controls.class.valueChanges.subscribe((value) => {
      this.selectedClass.set(value);
      this.form.controls.race.setValue('');
    });
    void this.load();
  }

  protected async load() {
    this.loading.set(true);
    try {
      this.characters.set(await firstValueFrom(this.api.list()));
    } catch (error) {
      this.toast.error(toErrorMessage(error, 'Could not load your characters'));
    } finally {
      this.loading.set(false);
    }
  }

  protected toggleForm() {
    this.formOpen.update((open) => !open);
    this.formError.set(null);
  }

  protected async create() {
    if (this.form.invalid || this.creating()) {
      this.form.markAllAsTouched();
      return;
    }

    this.creating.set(true);
    this.formError.set(null);
    const raw = this.form.getRawValue();

    try {
      const character = await firstValueFrom(
        this.api.create({
          name: raw.name,
          class: raw.class,
          race: raw.race ? (raw.race as Character['race']) : null,
          gender: raw.gender,
          description: raw.description,
        }),
      );
      this.characters.update((list) => [character, ...list]);
      this.form.reset({ name: '', class: raw.class, race: '', gender: 'male', description: '' });
      this.formOpen.set(false);
      this.toast.success(`${character.name} created.`);
    } catch (error) {
      this.formError.set(toErrorMessage(error, 'Could not create the character'));
    } finally {
      this.creating.set(false);
    }
  }

  protected async remove(character: Character) {
    if (!confirm(`Delete ${character.name}? This cannot be undone.`)) return;

    try {
      await firstValueFrom(this.api.remove(character.id));
      this.characters.update((list) => list.filter((c) => c.id !== character.id));
      this.toast.success(`${character.name} deleted.`);
    } catch (error) {
      this.toast.error(toErrorMessage(error, 'Could not delete the character'));
    }
  }

  protected itemCount(character: Character): number {
    return character.equipment.length;
  }
}
