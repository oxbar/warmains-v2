import { Injectable, inject } from '@angular/core';
import { APP_CONFIG } from '../config/app-config';

/**
 * Item/spell icons come from the public Wowhead icon CDN, which keeps ~5.8k
 * icons out of the bundle. Local art is only used for slots and UI chrome.
 */
@Injectable({ providedIn: 'root' })
export class IconService {
  private readonly base = inject(APP_CONFIG).iconBaseUrl;

  readonly fallback = 'images/WoWUnknownItem01.png';

  item(iconPath: string | null | undefined): string {
    if (!iconPath) return this.fallback;
    return `${this.base}/${iconPath.toLowerCase()}.jpg`;
  }

  emptySlot(art: string): string {
    return `images/empty-slots/${art}.png`;
  }

  socket(art: string): string {
    return `images/empty-slots/${art}.png`;
  }

  classIcon(playableClass: string): string {
    return `images/class-icons/${playableClass}.png`;
  }

  raceIcon(race: string): string {
    return `images/race-icons/${race}.png`;
  }

  specIcon(playableClass: string, spec: string): string {
    return `images/spec-icons/${playableClass}/${spec}.jpg`;
  }

  talentIcon(playableClass: string, tree: string, index: number): string {
    return `images/talents/${playableClass}/${tree}/${index}.jpg`;
  }

  profession(profession: string): string {
    return `images/trade/${profession}.jpg`;
  }
}
