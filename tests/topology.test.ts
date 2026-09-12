import { expect, test } from "bun:test";
import {
  arrivalField,
  components,
  planTrails,
  skeletonize,
} from "../src/compiler/topology";
import { openFont } from "../src/compiler/font";
import { analyzeGlyph } from "../src/compiler/glyph";
function loopTail() {
  const w = 50,
    h = 70,
    m = new Uint8Array(w * h);
  for (let y = 5; y < 40; y++)
    for (let x = 8; x < 40; x++) {
      const d = Math.hypot(x - 24, y - 22);
      if (d < 15 && d > 8) m[y * w + x] = 1;
    }
  for (let y = 22; y < 60; y++) for (let x = 35; x < 40; x++) m[y * w + x] = 1;
  return { w, h, m };
}
test("thinning preserves a loop and its connected descender", () => {
  const { w, h, m } = loopTail(),
    s = skeletonize(m, w, h);
  expect(components(s, w, h).groups.length).toBe(1);
  expect(s[22 * w + 24]).toBe(0);
  expect(s.reduce((a, b) => a + b, 0)).toBeLessThan(
    m.reduce((a, b) => a + b, 0),
  );
});
test("shared planner traverses a cycle before the tail without crossing blank space", () => {
  const { w, h, m } = loopTail(),
    trails = planTrails(m, w, h);
  expect(trails.some((t) => t.cyclic)).toBe(true);
  for (const t of trails)
    for (let i = 1; i < t.points.length; i++) {
      const p = t.points[i]!,
        q = t.points[i - 1]!;
      expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeLessThanOrEqual(
        Math.SQRT2 + 0.001,
      );
      expect(m[p[1] * w + p[0]]).toBe(1);
    }
  const f = arrivalField(m, w, h, trails);
  for (let i = 0; i < m.length; i++) {
    if (m[i]) expect(f.owner[i]).toBeGreaterThanOrEqual(0);
    else expect(f.owner[i]).toBe(-1);
  }
});
test("disconnected marks remain distinct trails", () => {
  const w = 30,
    h = 30,
    m = new Uint8Array(w * h);
  for (let y = 3; y < 8; y++) for (let x = 3; x < 8; x++) m[y * w + x] = 1;
  for (let x = 5; x < 25; x++) for (let y = 20; y < 25; y++) m[y * w + x] = 1;
  const ts = planTrails(m, w, h);
  expect(new Set(ts.map((t) => t.component)).size).toBe(2);
});
test("four odd vertices do not send Reem Kufi’s waw down its tail before closing its counter", async () => {
  const bytes = new Uint8Array(
    await Bun.file(
      new URL("./fixtures/fonts/ReemKufi[wght].ttf", import.meta.url),
    ).arrayBuffer(),
  );
  const font = await openFont(bytes),
    g = await analyzeGlyph(font, font.nominalGlyph(0x648)!, 384);
  expect(g).toBeDefined();
  const first = g!.trails[0]!,
    last = g!.trails.at(-1)!;
  // This used to choose the straight right stem, then its tail, leaving the
  // entire outer loop for a second stroke. The assertions fail on that planner.
  expect(first.cyclic).toBe(true);
  expect(Math.min(...first.points.map((p) => p[0]))).toBeLessThan(
    g!.width * 0.3,
  );
  expect(Math.max(...first.points.map((p) => p[1]))).toBeLessThan(
    g!.height * 0.7,
  );
  expect(Math.max(...last.points.map((p) => p[1]))).toBeGreaterThan(
    g!.height * 0.85,
  );
});
