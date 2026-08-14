import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { CharacterApiService, type CharacterSummary } from '../../core/api/character-api.service';
import { toErrorMessage } from '../../core/http/api-error';
import { IconService } from '../../core/wow/icon.service';
import { CLASS_LABELS, RACE_LABELS } from '../../core/wow/wow-rules';

@Component({
  selector: 'app-search',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="container search">
      <header>
        <h1>Search builds</h1>
        <p class="muted">Find public characters by name, owner, class or specialization.</p>
      </header>

      <form class="search__form" [formGroup]="form" (ngSubmit)="submit()">
        <input
          class="input"
          type="search"
          formControlName="term"
          placeholder="e.g. frost, mage, thrall…"
          aria-label="Search characters"
        />
        <button class="btn btn-primary" type="submit" [disabled]="loading()">
          {{ loading() ? 'Searching…' : 'Search' }}
        </button>
      </form>

      @if (error(); as message) {
        <p class="form-error" role="alert">{{ message }}</p>
      }

      @if (searched() && !loading() && results().length === 0) {
        <div class="card empty-state">
          <h3>No matches</h3>
          <p>Nothing public matched that term.</p>
        </div>
      }

      @if (results().length > 0) {
        <p class="muted">{{ total() }} result{{ total() === 1 ? '' : 's' }}</p>
        <ul class="search__results">
          @for (result of results(); track result.id) {
            <li class="card result">
              <img [src]="icons.classIcon(result.class)" [alt]="result.class" width="44" height="44" />
              <div>
                <a [routerLink]="['/armory', result.ownerName, result.name]" [class]="'class-' + result.class">
                  {{ result.name }}
                </a>
                <p class="muted">
                  {{ result.race ? raceLabels[result.race] + ' · ' : '' }}{{ classLabels[result.class] }}
                  · by {{ result.ownerName }}
                </p>
              </div>
            </li>
          }
        </ul>
      }
    </div>
  `,
  styles: `
    .search { display: grid; gap: var(--sp-4); max-width: 900px; }
    .search__form { display: flex; gap: var(--sp-3); }
    .search__form .input { flex: 1; }
    .search__results { display: grid; gap: var(--sp-3); list-style: none; padding: 0; }
    .result { display: flex; align-items: center; gap: var(--sp-4); padding: var(--sp-3) var(--sp-4); }
    .result img { border-radius: var(--radius-sm); }
    .result a { font-weight: var(--fw-bold); font-size: var(--fs-lg); }
  `,
})
export class SearchPage {
  private readonly api = inject(CharacterApiService);
  private readonly fb = inject(FormBuilder);
  protected readonly icons = inject(IconService);

  protected readonly classLabels = CLASS_LABELS;
  protected readonly raceLabels = RACE_LABELS;

  protected readonly results = signal<CharacterSummary[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly searched = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({ term: [''] });

  protected async submit() {
    const term = this.form.controls.term.value.trim();
    if (!term) return;

    this.loading.set(true);
    this.error.set(null);

    try {
      const page = await firstValueFrom(this.api.search(term));
      this.results.set(page.data);
      this.total.set(page.meta.total);
    } catch (err) {
      this.error.set(toErrorMessage(err, 'Search failed'));
      this.results.set([]);
    } finally {
      this.loading.set(false);
      this.searched.set(true);
    }
  }
}
