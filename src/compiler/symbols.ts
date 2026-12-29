import type { GlyphAnalysis } from "./glyph";
import type { Point, Trail } from "./topology";

// A crossing is not a pen turn. Find the two uprights and the three
// oblique bars from the *actual* ink, not font units or a glyph index.
export function riyal(a: Pick<GlyphAnalysis, "width" | "height" | "alpha">) {
  const { width: w, height: h, alpha } = a;
  let left = w,
    right = 0,
    top = h,
    bottom = 0;
  for (let p = 0; p < alpha.length; p++)
    if (alpha[p]! > 100) {
      const x = p % w,
        y = Math.floor(p / w);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  const width = right - left,
    height = bottom - top;
  if (width < 24 || height < 24) return;
  const runs = (start: number, step: number, n: number) => {
    const out: number[] = [];
    for (let i = 0; i < n; ) {
      if (alpha[start + i * step]! <= 100) {
        i++;
        continue;
      }
      const first = i++;
      while (i < n && alpha[start + i * step]! > 100) i++;
      out.push((first + i - 1) / 2);
    }
    return out;
  };
  // In bold faces the upper bar can reach the scan line on the right.
  let scan = Math.round(top + 0.24 * height) * w;
  let stems = runs(scan, 1, w);
  if (stems.length > 2) {
    scan = Math.round(top + 0.19 * height) * w;
    stems = runs(scan, 1, w);
  }
  const x1 = Math.round(left + 0.2 * width),
    x2 = Math.round(left + 0.84 * width);
  const west = runs(x1, w, h),
    east = runs(x2, w, h);
  if (stems.length !== 2 || west.length !== 2 || east.length !== 3) return;
  const l = stems[0]!,
    r = stems[1]!;
  const slope = (west[0]! - east[0]!) / (x2 - x1);
  const [bar, arm, base] = east.map((y) => y + slope * x2) as [
    number,
    number,
    number,
  ];
  const foot = west[1]! + slope * x1;
  if (
    l <= x1 ||
    r >= x2 ||
    r - l < width * 0.1 ||
    slope < 0 ||
    slope > 0.5 ||
    arm - bar < height * 0.1 ||
    base - arm < height * 0.1 ||
    Math.abs(foot - arm) > height * 0.12
  )
    return;

  // Each stem owns its crossings. Project the remaining ink along the
  // sloping nib lines; disconnected pixels must not seed a second stroke.
  const owner = new Int32Array(alpha.length).fill(-1);
  const progress = new Float32Array(alpha.length);
  const from = Array<number>(5).fill(Infinity),
    to = Array<number>(5).fill(-Infinity);
  const areas = Array<number>(5).fill(0);
  const unit = Math.hypot(1, slope);
  const bend = foot - slope * l;
  const inStem = (x: number) => alpha[scan + x]! > 0;
  const divider = (l + r) / 2;
  for (let p = 0; p < alpha.length; p++)
    if (alpha[p]) {
      const x = p % w,
        y = Math.floor(p / w),
        v = y + slope * x;
      const westSide = x < divider;
      const end = westSide ? foot : arm;
      let i: number, t: number;
      if (!westSide && v > (arm + base) / 2) {
        i = 4;
        t = -x;
      } else if (inStem(x)) {
        i = westSide ? 1 : 0;
        t = westSide ? Math.min(y, bend) : y;
      } else if (v < (bar + end) / 2) {
        i = 2;
        t = -x;
      } else if (westSide) {
        i = 1;
        t = bend + Math.max(0, l - x) * unit;
      } else {
        i = 3;
        t = -x;
      }
      owner[p] = i;
      progress[p] = t;
      areas[i]!++;
      from[i] = Math.min(from[i]!, t);
      to[i] = Math.max(to[i]!, t);
    }
  if (bend <= from[1]! || to[1]! <= bend) return;
  if (from.some((v, i) => to[i]! - v < width * 0.08)) return;
  for (let p = 0; p < owner.length; p++) {
    const i = owner[p]!;
    if (i >= 0) progress[p] = (progress[p]! - from[i]!) / (to[i]! - from[i]!);
  }
  const at = (x: number, v: number): Point => [x, v - slope * x];
  const routes: Point[][] = [
    [
      [r, from[0]!],
      [r, to[0]!],
    ],
    [[l, from[1]!], [l, bend], at(l - (to[1]! - bend) / unit, foot)],
    ...[bar, arm, base].map((v, i) => [
      at(-from[i + 2]!, v),
      at(-to[i + 2]!, v),
    ]),
  ];
  const trails = routes.map((points, i) => ({
    points,
    component: i === 4 ? 1 : 0,
    area: areas[i]!,
    cyclic: false,
    length: (to[i]! - from[i]!) * (i < 2 ? 1 : unit),
  }));
  return { ...a, owner, progress, trails };
}

// Contextual letter pairs have a single connected body. Their detached
// dots and hamzas must not lead just because they protrude to the right.
export function letterOrder(trails: Trail[], cp: number) {
  const components = new Map<number, { right: number; length: number }>();
  for (const t of trails) {
    const c = components.get(t.component) ?? { right: 0, length: 0 };
    for (const [x] of t.points) c.right = Math.max(c.right, x);
    c.length += t.length;
    components.set(t.component, c);
  }
  const pairs =
    (cp >= 0xfbea && cp <= 0xfc5d) ||
    (cp >= 0xfc64 && cp <= 0xfcf1) ||
    (cp >= 0xfcf5 && cp <= 0xfd3d) ||
    (cp >= 0xfd50 && cp <= 0xfdc7);
  const largest = Math.max(...Array.from(components.values(), (c) => c.length));
  const order: number[] = [];
  const detached = trails.map(
    (t) => pairs && components.get(t.component)!.length < largest * 0.68,
  );
  trails
    .map((t, i) => ({ i, right: components.get(t.component)!.right }))
    .sort((a, b) => b.right - a.right || a.i - b.i)
    .forEach((b, i) => (order[b.i] = i));
  return { order, detached };
}
