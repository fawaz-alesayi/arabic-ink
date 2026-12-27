/** A compile-time asset. All coordinates use the raster's pixel grid. */
export interface InkProgram {
  schema: 1;
  algorithm: "topology-v1" | "cursive-v2";
  text: string;
  width: number;
  height: number;
  /** Pixels per em at compilation; choose for the largest intended display size. */
  resolution: number;
  /** Relative to the JSON URL. RGB = time-high, time-low, ink-alpha. A is opaque. */
  texture: string;
  duration: number;
  strokes: number;
  fontHash: string;
  diagnostics: InkDiagnostic[];
}
export interface InkDiagnostic {
  code:
    | "missing-glyph"
    | "empty-outline"
    | "unassigned-ink"
    | "complex-topology"
    | "color-flattened";
  message: string;
  glyph?: number;
  cluster?: number;
}
export interface InkStroke {
  /** Logical UTF-16 clusters visited in pen order, when available. */
  clusters?: number[];
  /** Glyph and cluster at pen-down, not necessarily the whole stroke. */
  glyph: number;
  cluster: number;
  component: number;
  kind: "body" | "mark";
  start: number;
  end: number;
  cyclic: boolean;
  points: [number, number][];
}
export interface InkDebug {
  strokes: InkStroke[];
  glyphs: {
    id: number;
    cluster: number;
    x: number;
    y: number;
    path: string;
    scale: number;
  }[];
  coverage: number;
  missingGlyphs: number;
}
export type InkColor = readonly [
  red: number,
  green: number,
  blue: number,
  alpha: number,
];
export interface InkRect {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface PlaybackOptions {
  /** Milliseconds. Defaults to the asset's suggested duration. */
  duration?: number;
  loop?: boolean;
  /** False respects the user's preference, including preference changes. */
  ignoreReducedMotion?: boolean;
  onUpdate?: (progress: number) => void;
  onComplete?: () => void;
}
export interface InkController {
  readonly progress: number;
  readonly playing: boolean;
  play(options?: PlaybackOptions): void;
  pause(): void;
  seek(progress: number): void;
  setRect(rect: InkRect): void;
  setColor(color: InkColor): void;
  destroy(): void;
}
