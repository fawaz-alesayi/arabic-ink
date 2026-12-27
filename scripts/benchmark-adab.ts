// Reads local data only. Never emits labels, writer IDs or samples.
import { createCompiler } from "../src/compiler";
type Point = [number, number];
type Row = {
  label: string;
  writer: number;
  split: string;
  points: Point[][];
  dur: number[];
};
const file = process.argv[2];
if (!file)
  throw Error("Pass a deduplicated ADAB JSON file; see docs/motion.md");
const rows: Row[] = await Bun.file(file).json();
const mean = (a: number[]) => a.reduce((a, b) => a + b, 0) / a.length;
const median = (a: number[]) =>
  a.sort((a, b) => a - b)[Math.floor(a.length / 2)]!;
const clean = (s: string) => s.normalize("NFKC").replace(/[ـ\p{M}]/gu, "");
const eligible = rows.filter(
  (r) =>
    !clean(r.label).includes("نك") && /^[ء-غف-ي]{3,}$/.test(clean(r.label)),
);
const labels = [...new Set(eligible.map((r) => clean(r.label)))].sort();
const held = new Set(labels.filter((_, i) => i % 3 === 0));
const calibration = eligible.filter(
  (r) => r.split !== "set_3" && !held.has(clean(r.label)),
);
const multi = rows.filter(
  (r) =>
    r.split === "set_3" &&
    !clean(r.label).includes("نك") &&
    /^[ء-غف-ي]+( [ء-غف-ي]+)+$/.test(r.label),
);
const extra = new Set(
  [...new Set(multi.map((r) => r.label))].sort().filter((_, i) => i % 5 === 0),
);
const fresh = process.argv.includes("--confirm");
const phrases = fresh || process.argv.includes("--phrases");
const test = phrases
  ? multi.filter((r) => extra.has(r.label) !== fresh)
  : eligible.filter((r) => r.split === "set_3" && held.has(clean(r.label)));
const ids = (a: Row[]) => new Set(a.map((r) => r.writer));
if ([...ids(test)].some((w) => ids(calibration).has(w)))
  throw Error("Writer leakage");
const extent = (p: Point[], axis: 0 | 1 = 0) => {
  const a = p.map((q) => q[axis]);
  return Math.max(...a) - Math.min(...a);
};
// Match normalized horizontal pen position at 64 equal intervals of
// pen-down time. Ignore lifts (no comparable ADAB flight timing). Within
// each contact both paths advance at uniform arc length.
function positions(p: Point[][], dur: number[], width: number) {
  const min = Math.min(...p.flat().map((pt) => pt[0]));
  const total = dur.reduce((a, b) => a + b, 0);
  const lengths = p.map((stroke) => {
    let length = 0;
    return stroke.map(([x, y], i) => {
      if (i) length += Math.hypot(x - stroke[i - 1]![0], y - stroke[i - 1]![1]);
      return length;
    });
  });
  let stroke = 0,
    start = 0;
  return Array.from({ length: 64 }, (_, i) => {
    const t = (total * (i + 0.5)) / 64;
    while (stroke < p.length - 1 && start + dur[stroke]! <= t)
      start += dur[stroke++]!;
    const xs = p[stroke]!,
      arc = lengths[stroke]!;
    const d = (arc.at(-1)! * (t - start)) / dur[stroke]!;
    const k = arc.findIndex((v) => v >= d);
    let x = xs[0]![0];
    if (k > 0) {
      const f = (d - arc[k - 1]!) / (arc[k]! - arc[k - 1]!);
      x = xs[k - 1]![0] * (1 - f) + xs[k]![0] * f;
    }
    return (x - min) / width;
  });
}
function summarize(p: Point[][], dur: number[]) {
  const width = extent(p.flat());
  if (!width || !dur.some((d) => d > 0)) throw Error("Degenerate trace");
  return {
    xs: positions(p, dur, width),
    span: Math.max(...p.map((s) => extent(s))) / width,
    count: p.length,
  };
}
function byWriter(a: Row[], score: (r: Row) => number, reduce = mean) {
  const groups = new Map<number, number[]>();
  for (const r of a) {
    const n = score(r);
    if (!Number.isFinite(n)) continue;
    if (!groups.has(r.writer)) groups.set(r.writer, []);
    groups.get(r.writer)!.push(n);
  }
  return reduce([...groups.values()].map(reduce));
}
for (const sample of [calibration, test])
  console.log(
    sample.length,
    "samples",
    ids(sample).size,
    "writers",
    new Set(sample.map((r) => clean(r.label))).size,
    "labels",
  );
function contacts(r: Row) {
  const n = clean(r.label).length;
  const size = extent(r.points.flat()) / n;
  const small = r.points.map(
    (p) => Math.hypot(extent(p), extent(p, 1)) < 0.45 * size,
  );
  const body = r.dur.reduce((s, d, i) => (small[i] ? s : s + d), 0);
  const dots = r.dur.filter((_, i) => small[i]);
  return {
    interleaved: dots.length
      ? Number(small.indexOf(true) < small.lastIndexOf(false))
      : NaN,
    ratio: (median(dots) * n) / body,
    last: dots.length ? Number(small.at(-1)) : NaN,
    first: dots.length ? Number(small[0]) : NaN,
  };
}
for (const k of ["ratio", "first", "last", "interleaved"] as const)
  console.log(
    k,
    byWriter(calibration, (r) => contacts(r)[k], k === "ratio" ? median : mean),
  );
if (process.argv.includes("--calibrate")) process.exit(0);
console.log("font mode samples writers labels spanMAE countMAE positionMAE");
for (const font of [
  "Amiri-Regular",
  "IBMPlexSansArabic-Regular",
  "ReemKufi[wght]",
]) {
  const compiler = await createCompiler(
    await Bun.file("tests/fixtures/fonts/" + font + ".ttf").bytes(),
    { resolution: 160 },
  );
  for (const motion of ["glyph", "cursive"] as const) {
    const predictions = new Map<string, ReturnType<typeof summarize>>();
    for (const label of new Set(test.map((r) => r.label))) {
      const { debug } = await compiler.compile(label, { motion });
      predictions.set(
        label,
        summarize(
          debug.strokes.map((s) => s.points),
          debug.strokes.map((s) => s.end - s.start),
        ),
      );
    }
    for (const sample of phrases
      ? [test]
      : [
          test,
          test.filter((r) =>
            /^[بتثجحخسشصضطظعغفقكلمنهيئى]+[ء-ي]$/.test(clean(r.label)),
          ),
        ]) {
      const errors = (["span", "count"] as const).map((key) =>
        byWriter(sample, (r) =>
          Math.abs(
            predictions.get(r.label)![key] - summarize(r.points, r.dur)[key],
          ),
        ),
      );
      errors.push(
        byWriter(sample, (r) => {
          const x = predictions.get(r.label)!.xs;
          return mean(
            summarize(r.points, r.dur).xs.map((v, i) => Math.abs(x[i]! - v)),
          );
        }),
      );
      console.log(
        font,
        motion,
        sample.length,
        ids(sample).size,
        new Set(sample.map((r) => r.label)).size,
        ...errors,
      );
    }
  }
}
