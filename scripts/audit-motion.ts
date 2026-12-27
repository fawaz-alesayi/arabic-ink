/** Reproducible local ADAB variation check. Publishes only aggregates. */
import { createCompiler } from "../src/compiler";
type Point = [number, number];
type RecordRow = { label: string; writer: number; points: Point[][] };
const file = process.argv[2];
if (!file) throw Error("Pass the private ADAB JSON file. See docs/motion.md.");
const rows: RecordRow[] = await Bun.file(file).json();
const groups = new Map<string, RecordRow[]>();
for (const r of rows) {
  const key = r.label.replace(/\p{M}/gu, "");
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key)!.push(r);
}
let seed = 271828;
function shuffle<T>(a: T[]) {
  for (let i = a.length - 1; i > 0; i--) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
const labels = [...groups.keys()].sort();
const random = shuffle(
  labels.filter((s) => /^[ء-ي]{3,8}$/.test(s) && !s.includes("لا")),
).slice(0, 64);
const lam = labels.filter((s) => s.includes("لا") && !s.includes(" "));
const span = (p: Point[]) =>
  Math.max(...p.map((q) => q[0])) - Math.min(...p.map((q) => q[0]));
function measure(points: Point[][]) {
  const width = span(points.flat());
  return {
    span: Math.max(...points.map((p) => span(p))) / width,
    count: points.length,
  };
}
const average = (values: number[]) =>
  values.reduce((a, b) => a + b, 0) / values.length;
const fonts = ["Amiri-Regular", "IBMPlexSansArabic-Regular", "ReemKufi[wght]"];
for (const sample of [random, lam]) {
  const selected = sample.flatMap((k) => groups.get(k)!);
  console.log(
    sample === lam ? "lam-alif" : "random",
    sample.length,
    "labels",
    selected.length,
    "recordings",
    new Set(selected.map((r) => r.writer)).size,
    "writers",
  );
  for (const name of fonts) {
    const compiler = await createCompiler(
      await Bun.file("tests/fixtures/fonts/" + name + ".ttf").bytes(),
      { resolution: 160 },
    );
    const scores = new Map<number, number[][]>();
    for (const label of sample) {
      const plans = await Promise.all(
        (["flowing", "lifted"] as const).map(async (penStyle) => {
          const { debug } = await compiler.compile(label, { penStyle });
          if (debug.coverage < 0.999) throw Error("Uncovered ink");
          return measure(debug.strokes.map((s) => s.points));
        }),
      );
      for (const r of groups.get(label)!) {
        const observed = measure(r.points);
        const error = plans.flatMap((p) => [
          Math.abs(observed.count - p.count),
          Math.abs(observed.span - p.span),
        ]);
        if (!scores.has(r.writer)) scores.set(r.writer, []);
        scores.get(r.writer)!.push(error);
      }
    }
    const mae = [0, 1, 2, 3].map((i) =>
      average(
        [...scores.values()].map((g) => average(g.map((row) => row[i]!))),
      ),
    );
    console.log(
      name,
      "flowing count/span, lifted count/span",
      mae.map((n) => n.toFixed(4)).join(" "),
    );
  }
}
