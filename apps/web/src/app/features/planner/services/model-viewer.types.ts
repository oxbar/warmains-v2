/** Minimal typings for the third-party ZamModelViewer global. */
export interface ZamModelOptions {
  type: number;
  contentPath: string;
  container: unknown;
  aspect: number;
  hd: boolean;
  models: { id: number; type: number };
  items?: [number, number][];
  charCustomization?: { options: { optionId: number; choiceId: number | undefined }[] };
}

export interface ZamRenderer {
  azimuth: number;
  zenith: number;
  distance: number;
  models?: { setAnimation(name: string): void; setAnimPaused(paused: boolean): void }[];
}

export interface ZamViewerInstance {
  renderer?: ZamRenderer;
  destroy?: () => void;
}

export type ZamViewerConstructor = new (options: ZamModelOptions) => ZamViewerInstance;

export interface CustomizationChoice {
  Id: number;
}

export interface CustomizationOption {
  Id: number;
  Name: string;
  Choices: CustomizationChoice[];
}

export interface CustomizationPayload {
  Options: CustomizationOption[];
}

declare global {
  interface Window {
    ZamModelViewer?: ZamViewerConstructor;
    WH?: Record<string, unknown>;
    CONTENT_PATH?: string;
    jQuery?: (selector: unknown) => unknown;
  }
}
