import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-about',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container prose">
      <h1>About Warmains</h1>
      <p>
        Warmains is a character planner for Wrath of the Lich King (patch 3.3.5). Pick a class, fill the
        paperdoll, spend talent points, then check the numbers before farming for the real thing.
      </p>

      <h2>What is in this release</h2>
      <ul>
        <li>Angular 22 front end (standalone components, signals, zoneless change detection).</li>
        <li>TypeScript REST API on Express 5 with MongoDB, JWT access tokens and rotating refresh sessions.</li>
        <li>Interactive 3D model preview driven by the display IDs of your equipped items.</li>
        <li>5,236 items, 113 gems, 155 enchants, 345 glyphs and all ten talent trees.</li>
      </ul>

      <h2>Data &amp; attribution</h2>
      <p>
        Game data was migrated from the original project's catalogue. Icons and character models are loaded
        from public Wowhead/Zam CDNs and remain the property of their respective owners. Warmains is a fan
        project and is not affiliated with or endorsed by Blizzard Entertainment.
      </p>
    </div>
  `,
  styles: `
    .prose { max-width: 70ch; display: grid; gap: var(--sp-4); }
    .prose h2 { margin-block-start: var(--sp-4); }
    .prose ul { display: grid; gap: var(--sp-2); padding-inline-start: 1.25rem; }
  `,
})
export class AboutPage {}
