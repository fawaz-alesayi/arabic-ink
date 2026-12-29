import { expect, test } from "bun:test";
import { createCompiler } from "../src/compiler";
import { inscription, separateLines } from "../src/compiler/inscriptions";
import { letterOrder, riyal } from "../src/compiler/symbols";
import type { Trail } from "../src/compiler/topology";

function sign(size: number, thickness: number) {
  const alpha = new Uint8Array(size * size);
  for (let p = 0; p < alpha.length; p++) {
    const x = (p % size) / size,
      y = Math.floor(p / size) / size,
      v = y + 0.2 * x;
    if (
      (Math.abs(x - 0.65) < thickness && y > 0.09 && v < 0.86) ||
      (Math.abs(x - 0.4) < thickness && y > 0.04 && v < 0.86) ||
      (Math.abs(v - 0.62) < thickness && x > 0.1 && x < 0.96) ||
      (Math.abs(v - 0.82) < thickness &&
        ((x > 0.04 && x < 0.4) || (x > 0.65 && x < 0.96))) ||
      (Math.abs(v - 1.02) < thickness && x > 0.65 && x < 0.96)
    )
      alpha[p] = 255;
  }
  return { width: size, height: size, alpha };
}

test("riyal crossings stay on their stems, with a continuous left foot and three RTL bars", () => {
  for (const size of [64, 160, 256, 720])
    for (const thickness of [0.035, 0.055]) {
      const mask = sign(size, thickness);
      const result = riyal(mask)!;
      expect(result.trails.map((t) => t.points.length)).toEqual([
        2, 3, 2, 2, 2,
      ]);
      const at = (x: number, y: number) =>
        Math.round(x * size) + size * Math.round(y * size);
      for (const [x, i] of [
        [0.65, 0],
        [0.4, 1],
      ] as const) {
        const crossing = 0.62 - 0.2 * x;
        for (const y of [
          0.19,
          crossing - 0.02,
          crossing,
          crossing + 0.02,
          0.66,
        ]) {
          expect(result.owner[at(x, y)]).toBe(i);
        }
        expect(result.progress[at(x, 0.19)]).toBeLessThan(
          result.progress[at(x, 0.66)]!,
        );
      }
      expect(result.owner[at(0.2, 0.78)]).toBe(1);
      expect(result.progress[at(0.2, 0.78)]).toBeGreaterThan(
        result.progress[at(0.4, 0.66)]!,
      );
      for (const [i, v] of [
        [2, 0.62],
        [3, 0.82],
        [4, 1.02],
      ] as const) {
        const a = at(0.9, v - 0.18),
          b = at(0.75, v - 0.15);
        expect(result.owner[a]).toBe(i);
        expect(result.owner[b]).toBe(i);
        expect(result.progress[a]).toBeLessThan(result.progress[b]!);
      }
      expect(
        mask.alpha.every(
          (v, p) =>
            !v ||
            (result.owner[p]! >= 0 &&
              result.progress[p]! >= 0 &&
              result.progress[p]! <= 1),
        ),
      ).toBe(true);
    }
});
test("a high bar tip in a bold riyal is not a third stem", () => {
  const mask = sign(100, 0.07);
  for (let y = 24; y < 40; y++)
    mask.alpha.fill(255, y * 100 + 85, y * 100 + 95);
  const result = riyal(mask)!;
  expect(result.trails.length).toBe(5);
  expect(result.owner[26 * 100 + 90]).toBe(2);
});
test("a different silhouette falls back instead of inventing riyal strokes", () => {
  const mask = sign(128, 0.04);
  mask.alpha.fill(255);
  expect(riyal(mask)).toBeUndefined();
});
function trail(x: number, y: number, component: number, length = 40): Trail {
  return {
    points: [
      [x, y],
      [x - length, y],
    ],
    component,
    area: 800,
    length,
    cyclic: false,
  };
}
test("the lower line of عليه السلام and قدس سره precedes the upper line", () => {
  const trails = [trail(80, 80, 0), trail(45, 20, 1), trail(90, 20, 2)];
  for (const cp of [0xfd47, 0xfd4b, 0xfd4d, 0xfd4e]) {
    expect(inscription(trails, 100, 100, cp).order).toEqual([0, 2, 1]);
  }
  expect(inscription(trails, 100, 100, 0xfdff).order).toEqual([2, 1, 0]);
});
test("a protruding detached hamza or dot is not the first letter", () => {
  const trails = [trail(85, 80, 0), trail(91, 20, 1, 12)];
  expect(letterOrder(trails, 0xfbec).detached).toEqual([false, true]);
  expect(letterOrder(trails, 0xfdf2).detached).toEqual([false, false]);
});
test("wide Amiri basmalah completes بسم، الله، الرحمن، الرحيم in order", async () => {
  const font = await Bun.file(
    new URL("./fixtures/fonts/Amiri-Regular.ttf", import.meta.url),
  ).bytes();
  for (const resolution of [128, 256, 400]) {
    const c = await createCompiler(font, { resolution });
    const { program, debug, svg } = await c.compile("﷽");
    const strokes = debug.strokes;
    // Find the strokes passing through the main letter bodies, not the
    // long terminal curve of الرحمن which extends below الرحيم.
    const at = (x: number, y: number) =>
      strokes.findIndex(
        (s) =>
          s.kind === "body" &&
          s.points.some(
            ([a, b]) =>
              Math.abs(a / program.width - x) < 0.013 &&
              Math.abs(b / program.height - y) < 0.085,
          ),
      );
    const indices = [
      at(0.8, 0.78),
      at(0.404, 0.34),
      at(0.36, 0.6),
      at(0.315, 0.41),
      at(0.28, 0.53),
      at(0.19, 0.36),
      at(0.16, 0.48),
      at(0.085, 0.56),
    ];
    expect(indices.every((i) => i >= 0)).toBe(true);
    expect(indices).toEqual([...indices].sort((a, b) => a - b));
    expect(svg).toBe((await c.compile("﷽", { motion: "glyph" })).svg);
    expect(debug.coverage).toBeGreaterThan(0.999);
  }
});
test("Amiri ﷺ starts above the middle, retains the outline and leaves legacy rendering unchanged", async () => {
  const font = await Bun.file(
    new URL("./fixtures/fonts/Amiri-Regular.ttf", import.meta.url),
  ).bytes();
  for (const resolution of [160, 256]) {
    const compiler = await createCompiler(font, { resolution });
    const before = await compiler.compile("ﷺ", { motion: "glyph" });
    const current = await compiler.compile("ﷺ");
    expect(current.debug.strokes[0]!.points[0]![1]).toBeLessThan(
      current.program.height / 2,
    );
    expect(current.svg).toBe(before.svg);
    expect(current.debug.coverage).toBeGreaterThan(0.999);
    expect((await compiler.compile("ﷺ", { motion: "glyph" })).png).toEqual(
      before.png,
    );
  }
});

test("a connected second line restarts at the right without mutating the cached mask", () => {
  const points: Trail["points"] = [];
  for (let x = 90; x >= 10; x--) points.push([x, 20]);
  for (let y = 21; y <= 55; y++) points.push([10, y]);
  for (let x = 11; x <= 90; x++) points.push([x, 55]);
  const a = {
    width: 100,
    height: 100,
    alpha: new Uint8Array(10000),
    owner: new Int32Array(10000).fill(-1),
    progress: new Float32Array(10000),
    trails: [{ ...trail(90, 20, 0), points, length: points.length - 1 }],
  };
  points.forEach(([x, y], i) => {
    const p = y * 100 + x;
    a.alpha[p] = 255;
    a.owner[p] = 0;
    a.progress[p] = i / (points.length - 1);
  });
  const out = separateLines(a, 0xfd4a);
  expect(out.trails).toHaveLength(2);
  expect(out.trails[1]!.points[0]).toEqual([90, 55]);
  expect(out.progress[5590]).toBeLessThan(out.progress[5510]!);
  expect(a.progress[5590]).toBe(1);
  expect(a.trails[0]!.points.at(-1)).toEqual([90, 55]);
});
