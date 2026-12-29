import {
  loadInk,
  type InkAsset,
  type InkColor,
  type InkController,
  type InkRect,
  type InkScene,
} from "arabic-ink";

export const $ = <T extends Element = HTMLElement>(
  selector: string,
  root: ParentNode = document,
) => root.querySelector<T>(selector)!;
export const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
export const still = matchMedia("(prefers-reduced-motion: reduce)");

export const color = (hex: string, alpha = 1): InkColor => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, alpha];
};
export const blend = (a: InkColor, b: InkColor, t: number): InkColor => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
  a[3] + (b[3] - a[3]) * t,
];
export const lapis = color("#0618b8"),
  gold = color("#ffdf22"),
  white = color("#ffffff"),
  red = color("#e2341d");

const loaded = new Map<string, Promise<InkAsset>>();
export function ink(path: string) {
  let asset = loaded.get(path);
  if (!asset) {
    asset = loadInk(path).catch((error) => {
      loaded.delete(path);
      throw error;
    });
    loaded.set(path, asset);
  }
  return asset;
}

/** One pen-down: start, end, is it a mark, and its points as x, y, x, y… */
export type Stroke = { a: number; b: number; m: 0 | 1; p: number[] };
export const pen = (name: string): Promise<Stroke[]> =>
  fetch(`/ink/${name}.pen.json`).then((r) => r.json());
export function penAt(strokes: Stroke[], t: number): [number, number] {
  let s = strokes[0]!;
  for (const next of strokes) if (next.a <= t) s = next;
  const last = s.p.length / 2 - 1,
    at = clamp((t - s.a) / Math.max(1e-5, s.b - s.a)) * last,
    i = Math.min(last, Math.floor(at)),
    j = Math.min(last, i + 1),
    f = at - i;
  return [
    s.p[i * 2]! * (1 - f) + s.p[j * 2]! * f,
    s.p[i * 2 + 1]! * (1 - f) + s.p[j * 2 + 1]! * f,
  ];
}

/**
 * Fresh ink. The same asset is added two or three times: the lowest copy is wet
 * and slightly ahead, the copies above it follow in the dry color. They share a
 * texture and a draw call.
 */
export class Quill {
  readonly layers: InkController[];
  // Seeking also reports progress, so a finished or replaced run must go quiet.
  private run = 0;
  constructor(
    scene: InkScene,
    asset: InkAsset,
    rect: InkRect,
    colors: InkColor[],
    private lag = 0.03,
  ) {
    this.layers = colors.map((c) =>
      scene.add(asset, { rect, color: c, progress: 0 }),
    );
  }
  private follow(p: number) {
    this.layers.forEach((layer, i) => {
      if (i) layer.seek(clamp(p - this.lag * i));
    });
  }
  /** Track the actual pen tip rather than including drying time in the seek. */
  trace(p: number) {
    if (p >= 1) return this.seek(1);
    this.run++;
    this.layers[0]!.seek(p);
    this.follow(p);
  }
  /** 0 is a blank page, 1 is written and dry. */
  seek(t: number) {
    this.run++;
    const reach = 1 + this.lag * (this.layers.length - 1),
      p = clamp(t) * reach;
    // Once the top coat is complete the wet copies underneath are redundant.
    this.layers[0]!.seek(t >= 1 && this.layers.length > 1 ? 0 : clamp(p));
    this.follow(t >= 1 ? reach : p);
    if (t >= 1) this.layers.slice(0, -1).forEach((l) => l.seek(0));
  }
  play(
    duration: number,
    onUpdate?: (p: number) => void,
    onComplete?: () => void,
    ignoreReducedMotion = false,
  ) {
    const [wet, ...rest] = this.layers;
    this.seek(0);
    const run = this.run;
    wet!.play({
      duration,
      ignoreReducedMotion,
      onUpdate: (p) => {
        if (run !== this.run) return;
        this.follow(p);
        onUpdate?.(p);
      },
      onComplete: () => {
        if (run !== this.run) return;
        rest.forEach((layer, i) =>
          layer.play({
            duration,
            ignoreReducedMotion,
            onComplete: () => {
              if (run === this.run && i === rest.length - 1) this.seek(1);
            },
          }),
        );
        onComplete?.();
      },
    });
  }
  pause() {
    this.layers.forEach((l) => l.pause());
  }
  setRect(rect: InkRect) {
    this.layers.forEach((l) => l.setRect(rect));
  }
  setColors(colors: InkColor[]) {
    this.layers.forEach((l, i) => l.setColor(colors[i]!));
  }
  destroy() {
    this.layers.forEach((l) => l.destroy());
  }
}

/**
 * Draw at the asset's own resolution and let the compositor scale the canvas.
 * Every texel maps to one canvas pixel, so edges stay smooth at any size.
 */
export function fit(
  scene: InkScene,
  canvas: HTMLCanvasElement,
  asset: InkAsset,
  apply: (rect: InkRect) => void,
) {
  const size = () => {
    const width = canvas.clientWidth;
    if (!width) return;
    const { width: w, height: h } = asset.program;
    scene.resize(width, (width * h) / w, w / width);
    apply({ x: 0, y: 0, width, height: (width * h) / w });
  };
  size();
  new ResizeObserver(size).observe(canvas);
}
export function moveNib(
  nib: HTMLElement,
  strokes: Stroke[],
  p: number,
  asset: InkAsset,
) {
  const [x, y] = penAt(strokes, p),
    { width, height } = asset.program;
  nib.style.translate = `${(x / width) * nib.parentElement!.clientWidth}px ${(y / height) * nib.parentElement!.clientHeight}px`;
  nib.style.opacity = p > 0 && p < 1 ? "1" : "0";
}
