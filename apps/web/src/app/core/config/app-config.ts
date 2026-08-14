import { InjectionToken, inject } from '@angular/core';

export interface ModelViewerConfig {
  /** Turn the 3D panel off entirely (air-gapped deployments). */
  enabled: boolean;
  /** Current ZamModelViewer runtime and assets live under /modelviewer/live/. */
  scriptUrl: string;
  /** Root the viewer resolves models, textures and metadata against. */
  contentPath: string;
  /** Same-origin endpoint that resolves and validates the final viewer slot/display-id pair. */
  wotlkDisplayIdApi: string;
  /** ZamModelViewer expects a jQuery container; loaded lazily, viewer-only. */
  jqueryUrl: string;
}

export interface AppConfig {
  apiBaseUrl: string;
  iconBaseUrl: string;
  modelViewer: ModelViewerConfig;
}

export const DEFAULT_CONFIG: AppConfig = {
  apiBaseUrl: '/api/v1',
  iconBaseUrl: 'https://wow.zamimg.com/images/wow/icons/large',
  modelViewer: {
    enabled: true,
    scriptUrl: '/modelviewer/live/viewer/viewer.min.js',
    contentPath: '/modelviewer/live/',
    wotlkDisplayIdApi: '/api/v1/game/model-viewer/display-id',
    jqueryUrl: 'https://code.jquery.com/jquery-3.7.1.min.js',
  },
};

export const APP_CONFIG = new InjectionToken<AppConfig>('APP_CONFIG');

/** Mutable holder filled by the app initializer before the first component renders. */
export const runtimeConfig: { value: AppConfig } = { value: DEFAULT_CONFIG };

/**
 * Configuration is fetched at runtime (not baked at build time) so a single
 * container image can be promoted across environments.
 */
export async function loadRuntimeConfig(): Promise<void> {
  try {
    const response = await fetch('config.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const loaded = (await response.json()) as Partial<AppConfig>;
    runtimeConfig.value = {
      ...DEFAULT_CONFIG,
      ...loaded,
      modelViewer: { ...DEFAULT_CONFIG.modelViewer, ...(loaded.modelViewer ?? {}) },
    };
  } catch {
    console.warn('[config] config.json unavailable, using build defaults');
  }
}

export const injectAppConfig = (): AppConfig => inject(APP_CONFIG);
