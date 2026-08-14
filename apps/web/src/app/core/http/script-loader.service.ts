import { Injectable } from '@angular/core';

/**
 * Loads third-party scripts on demand, once. Used to keep the (large,
 * jQuery-dependent) 3D viewer bundle out of the main application chunk —
 * it is only fetched when a planner page actually shows the model panel.
 */
@Injectable({ providedIn: 'root' })
export class ScriptLoaderService {
  private readonly loaded = new Map<string, Promise<void>>();

  load(url: string): Promise<void> {
    const existing = this.loaded.get(url);
    if (existing) return existing;

    const promise = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = url;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        this.loaded.delete(url);
        reject(new Error(`Failed to load script: ${url}`));
      };
      document.head.appendChild(script);
    });

    this.loaded.set(url, promise);
    return promise;
  }

  /** Loads scripts strictly in order — required when one depends on another. */
  async loadSequential(urls: string[]): Promise<void> {
    for (const url of urls) await this.load(url);
  }
}
