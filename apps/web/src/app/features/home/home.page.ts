import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="hero container">
      <p class="eyebrow">Wrath of the Lich King · 3.3.5</p>
      <h1>Plan your character.<br />See it in 3D.</h1>
      <p class="hero__lead">
        Build a full loadout — gear, gems, enchants, talents and glyphs — watch every stat update live,
        and preview the result on an interactive armory model.
      </p>
      <div class="hero__actions">
        @if (isAuthenticated()) {
          <a class="btn btn-primary" routerLink="/characters">Open my characters</a>
        } @else {
          <a class="btn btn-primary" routerLink="/register">Create a free account</a>
          <a class="btn" routerLink="/login">Sign in</a>
        }
        <a class="btn btn-ghost" routerLink="/search">Browse public builds</a>
      </div>
    </section>

    <section class="container features">
      @for (feature of features; track feature.title) {
        <article class="card feature">
          <h3>{{ feature.title }}</h3>
          <p class="muted">{{ feature.body }}</p>
        </article>
      }
    </section>
  `,
  styles: `
    .hero {
      display: grid;
      gap: var(--sp-4);
      padding-block: clamp(2rem, 8vw, 5rem);
      max-width: 900px;
      text-align: center;
      justify-items: center;
    }
    .hero__lead { font-size: var(--fs-lg); color: var(--text-muted); max-width: 60ch; }
    .hero__actions { display: flex; flex-wrap: wrap; gap: var(--sp-3); justify-content: center; }
    .features {
      display: grid;
      gap: var(--sp-4);
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      margin-block-start: var(--sp-6);
    }
    .feature { padding: var(--sp-5); display: grid; gap: var(--sp-2); }
  `,
})
export class HomePage {
  protected readonly isAuthenticated = inject(AuthService).isAuthenticated;

  protected readonly features = [
    {
      title: 'Full paperdoll',
      body: 'Seventeen slots with class-aware filtering, sockets, socket bonuses and enchants — exactly what your class can wield.',
    },
    {
      title: 'Live stat engine',
      body: 'Every equip recalculates attributes, ratings and their percentage conversions at level 80, including multipliers and socket bonuses.',
    },
    {
      title: 'Talents & glyphs',
      body: 'All three trees per class with prerequisites, rank tooltips, point tracking and automatic specialization detection.',
    },
    {
      title: '3D armory preview',
      body: 'Your equipped display IDs feed a rotatable, zoomable character model with animation control — the way the in-game armory shows it.',
    },
  ];
}
