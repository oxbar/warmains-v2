import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { ModelViewerService } from '../services/model-viewer.service';
import type { ZamViewerInstance } from '../services/model-viewer.types';
import type { Appearance, Gender, PlayableRace } from '../../../core/wow/wow.models';
import type { ViewerItem } from '../services/model-viewer.mapping';

type ViewerState = 'idle' | 'loading' | 'ready' | 'error' | 'disabled';

const ANIMATIONS = ['Stand', 'Walk', 'Run', 'Attack1H', 'AttackUnarmed', 'ReadySpellDirected', 'Dance'];

@Component({
  selector: 'app-model-viewer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './model-viewer.component.html',
  styleUrl: './model-viewer.component.scss',
})
export class ModelViewerComponent {
  private readonly viewerService = inject(ModelViewerService);
  private readonly destroyRef = inject(DestroyRef);

  /** Nothing renders until a race is known — the model *is* the race. */
  readonly race = input<PlayableRace | null>(null);
  readonly gender = input<Gender>('male');
  readonly appearance = input<Appearance>({ skin: 0, face: 0, hairStyle: 0, hairColor: 0, facialStyle: 0 });
  readonly items = input<ViewerItem[]>([]);
  /** Embedded mode is used by the Warmane-style armory paperdoll. */
  readonly embedded = input(false);

  protected readonly canvasHost = viewChild<ElementRef<HTMLElement>>('host');

  protected readonly state = signal<ViewerState>('idle');
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly zoom = signal(0);
  protected readonly paused = signal(false);
  protected readonly animation = signal('Stand');
  protected readonly animations = ANIMATIONS;

  protected readonly isBusy = computed(() => this.state() === 'loading');

  private instance: ZamViewerInstance | null = null;
  private rebuildToken = 0;

  constructor() {
    if (!this.viewerService.enabled) this.state.set('disabled');

    // A change of race, gender, appearance or gear rebuilds the model.
    effect(() => {
      const race = this.race();
      const gender = this.gender();
      const appearance = this.appearance();
      const items = this.items();
      const host = this.canvasHost();

      if (!this.viewerService.enabled || !race || !host) return;
      void this.rebuild(host.nativeElement, race, gender, appearance, items);
    });

    this.destroyRef.onDestroy(() => this.teardown());
  }

  protected retry() {
    const race = this.race();
    const host = this.canvasHost();
    if (race && host) {
      void this.rebuild(host.nativeElement, race, this.gender(), this.appearance(), this.items());
    }
  }

  protected rotate(direction: -1 | 1) {
    const renderer = this.instance?.renderer;
    if (!renderer) return;
    renderer.azimuth = (renderer.azimuth ?? 0) + direction * 0.25;
  }

  protected applyZoom(value: number) {
    this.zoom.set(value);
    const renderer = this.instance?.renderer;
    if (!renderer) return;
    // The viewer's distance is inverse: smaller means closer.
    renderer.distance = Math.max(0.4, 1.6 - value / 100);
  }

  protected onZoomInput(event: Event) {
    this.applyZoom(Number((event.target as HTMLInputElement).value));
  }

  protected onAnimationChange(event: Event) {
    const name = (event.target as HTMLSelectElement).value;
    this.animation.set(name);
    try {
      this.instance?.renderer?.models?.[0]?.setAnimation(name);
    } catch {
      this.errorMessage.set('That animation is not available for this model.');
    }
  }

  protected togglePaused() {
    const next = !this.paused();
    this.paused.set(next);
    try {
      this.instance?.renderer?.models?.[0]?.setAnimPaused(next);
    } catch {
      /* animation control is best-effort with the third-party runtime */
    }
  }

  protected resetCamera() {
    const renderer = this.instance?.renderer;
    if (!renderer) return;
    renderer.azimuth = 0;
    renderer.zenith = 0;
    this.applyZoom(0);
  }

  private async rebuild(
    host: HTMLElement,
    race: PlayableRace,
    gender: Gender,
    appearance: Appearance,
    items: ViewerItem[],
  ) {
    const token = ++this.rebuildToken;
    this.state.set('loading');
    this.errorMessage.set(null);
    this.teardown();

    try {
      const instance = await this.viewerService.create({ container: host, race, gender, appearance, items });

      // A newer rebuild started while we were awaiting: discard this one.
      if (token !== this.rebuildToken) {
        this.viewerService.destroy(instance, null);
        return;
      }

      this.instance = instance;
      this.state.set('ready');
      this.applyZoom(this.zoom());
    } catch (error) {
      if (token !== this.rebuildToken) return;
      this.state.set('error');
      this.errorMessage.set(
        error instanceof Error ? error.message : 'The 3D viewer could not be loaded.',
      );
    }
  }

  private teardown() {
    this.viewerService.destroy(this.instance, this.canvasHost()?.nativeElement ?? null);
    this.instance = null;
  }
}
