import { expect, test } from "bun:test";
import sharp from "sharp";
import { createCompiler } from "../src/compiler";
import { partStarts } from "../src/compiler/cursive";
import { validateProgram } from "../src/runtime/asset";
import { planTrails } from "../src/compiler/topology";

const fonts = ["Amiri-Regular", "IBMPlexSansArabic-Regular", "ReemKufi[wght]"];
const compiler = async (name = fonts[0]!, resolution = 160) =>
  createCompiler(
    await Bun.file(
      new URL(`./fixtures/fonts/${name}.ttf`, import.meta.url),
    ).bytes(),
    { resolution },
  );

test("logical parts allow marks and join controls but cannot bridge separators, missing letters or right joiners", () => {
  expect(partStarts("نَكْتُبُ")).toEqual(Array(8).fill(0));
  expect(partStarts("بـب\u200dب")).toEqual([0, 0, 0, 0, 0]);
  expect(partStarts("پیکرژ")).toEqual([0, 0, 0, 0, 4]);
  expect(partStarts("بابور")).toEqual([0, 0, 2, 2, 4]);
  expect(partStarts("بببب", new Set([1]))).toEqual([0, 1, 2, 2]);
  for (const ch of ["\u200c", " ", "\n", "،", "1", "A"])
    expect(partStarts("ب" + ch + "ب")).toEqual([0, 1, 2]);
});
test("a tooth is retraced; a tall branch requires a lift and a restart on ink", () => {
  const width = 100,
    height = 72;
  for (const rise of [10, 45]) {
    const mask = new Uint8Array(width * height);
    for (let x = 5; x <= 95; x++) mask[60 * width + x] = 1;
    for (let y = 60 - rise; y < 60; y++) mask[y * width + 50] = 1;
    const trails = planTrails(mask, width, height, 80);
    expect(trails.length).toBe(rise === 10 ? 1 : 2);
    expect(trails[0]!.points).toContainEqual([50, 60 - rise]);
    expect(trails.at(-1)!.points.at(-1)).toEqual([5, 60]);
    if (rise === 45) {
      expect(trails[0]!.points.at(-1)).toEqual([50, 15]);
      expect(trails[1]!.points[0]).toEqual([50, 60]);
    }
    for (const t of trails)
      for (const [i, [x, y]] of t.points.entries()) {
        expect(mask[y * width + x]).toBe(1);
        if (i) {
          const prev = t.points[i - 1]!;
          expect(Math.hypot(x - prev[0], y - prev[1])).toBeLessThan(1.5);
        }
      }
  }
});
for (const name of fonts)
  test(`${name}: نكتب crosses the first join, lifts and returns to the fork`, async () => {
    for (const resolution of [128, 160, 256]) {
      const c = await compiler(name, resolution);
      const r = await c.compile("نكتب");
      expect(r.debug.coverage).toBe(1);
      const [first, second, ...rest] = r.debug.strokes;
      expect(first!.clusters).toEqual([0, 1]);
      expect(second!.clusters).toEqual([1, 2, 3]);
      expect(first!.points.at(-1)![1]).toBeLessThan(
        first!.points[0]![1] - 0.2 * resolution,
      );
      const [x, y] = second!.points[0]!;
      expect(first!.points.some(([a, b]) => Math.hypot(x - a, y - b) < 2)).toBe(
        true,
      );
      expect(second!.start).toBeGreaterThan(first!.end);
      expect(rest.map((s) => s.cluster)).toContain(0);
      expect(rest.every((s) => s.kind === "mark")).toBe(true);
      const mask = await sharp(r.png).extractChannel(2).raw().toBuffer();
      for (const s of r.debug.strokes) {
        for (const [i, [x, y]] of s.points.entries()) {
          const prev = s.points[i - 1] ?? [x, y];
          const n = Math.max(1, Math.abs(x - prev[0]), Math.abs(y - prev[1]));
          for (let j = 0; j <= n; j++) {
            const p =
              Math.round(prev[1] + ((y - prev[1]) * j) / n) * r.program.width +
              Math.round(prev[0] + ((x - prev[0]) * j) / n);
            expect(mask[p]).toBeGreaterThan(0);
          }
        }
      }
    }
  });
test("joined motion preserves final pixels, supports earlier marks and plays both formats", async () => {
  const c = await compiler();
  const a = await c.compile("نكتب"),
    b = await c.compile("نكتب", { markTiming: "stroke" }),
    old = await c.compile("نكتب", { motion: "glyph" });
  expect(old.program.algorithm).toBe("topology-v1");
  expect(a.program.algorithm).toBe("cursive-v2");
  for (const r of [a, b, old]) validateProgram(r.program);
  expect(b.debug.strokes[1]).toMatchObject({ cluster: 0, kind: "mark" });
  expect(b.debug.strokes[2]!.clusters).toEqual([1, 2, 3]);
  expect(old.program.strokes).toBeGreaterThan(a.program.strokes);
  expect(a.png).not.toEqual(b.png);
  const alpha = (png: Uint8Array) =>
    sharp(png).extractChannel(2).raw().toBuffer();
  expect(await alpha(a.png)).toEqual(await alpha(old.png));
  expect(await alpha(b.png)).toEqual(await alpha(old.png));
  await expect(
    c.compile("ب", { motion: "glyph", markTiming: "stroke" }),
  ).rejects.toThrow("markTiming");
  await expect(c.compile("ب", { motion: "bad" as "glyph" })).rejects.toThrow(
    "motion",
  );
});
test("loop entries, unbroken runs, diacritics and distinct mark release boundaries", async () => {
  const c = await compiler();
  const loop = (await c.compile("مكتب")).debug.strokes[0]!;
  expect(loop.cyclic).toBe(true);
  expect(loop.clusters).toEqual([0, 1]);
  expect((await c.compile("بيت")).debug.strokes[0]!.clusters).toEqual([
    0, 1, 2,
  ]);
  const vowel = await c.compile("نَكْتُبُ");
  expect(vowel.debug.strokes[0]!.clusters).toEqual([0, 2]);
  expect(vowel.debug.strokes[1]!.clusters).toEqual([2, 4, 6]);
  const local = await c.compile("ببربب"),
    late = await c.compile("ببربب", { markTiming: "word" });
  expect(local.debug.strokes[1]!.kind).toBe("mark");
  expect(late.debug.strokes[1]!.clusters).toEqual([3, 4]);
  for (const text of ["ب\u200cب", "ب ب", "ب\nب", "ب،ب", "ب1ب"]) {
    expect(
      (await c.compile(text)).debug.strokes.every(
        (s) => s.clusters!.length === 1,
      ),
    ).toBe(true);
  }
});

for (const name of fonts)
  test(`${name}: لا starts from above; lifting before the lām in سلام preserves the final ink`, async () => {
    for (const resolution of [128, 160, 256, 320]) {
      const c = await compiler(name, resolution);
      const alone = await c.compile("لا");
      const flow = await c.compile("سلام");
      const lift = await c.compile("سلام", { penStyle: "lifted" });
      for (const result of [alone, flow, lift]) {
        expect(result.debug.coverage).toBe(1);
        validateProgram(result.program);
      }
      expect(alone.debug.strokes).toHaveLength(2);
      // The final م is a separate part and may itself take several strokes.
      const a = flow.debug.strokes.filter((s) => s.cluster !== 3),
        b = lift.debug.strokes.filter((s) => s.cluster !== 3);
      expect(a).toHaveLength(2);
      expect(b).toHaveLength(3);
      const top = (s: (typeof a)[number]) =>
        Math.min(...s.points.map((p) => p[1]));
      expect(top(a[0]!)).toBeLessThan(top(b[0]!) - 0.12 * resolution);
      for (const s of [...alone.debug.strokes, a[1]!, b[1]!, b[2]!]) {
        const start = s.points[0]![1];
        expect(start - top(s)).toBeLessThan(0.03 * resolution);
        expect(s.points.at(-1)![1] - start).toBeGreaterThan(resolution * 0.18);
      }
      expect(a[1]!.points).toEqual(b[2]!.points);
      const alpha = (png: Uint8Array) =>
        sharp(png).extractChannel(2).raw().toBuffer();
      expect(await alpha(flow.png)).toEqual(await alpha(lift.png));
    }
  });

test("pen style composes with mark timing and respects breaks", async () => {
  const c = await compiler();
  const lift = await c.compile("نكتب", {
    penStyle: "lifted",
    markTiming: "stroke",
  });
  expect(lift.debug.strokes[1]).toMatchObject({ kind: "mark", cluster: 0 });
  expect(lift.debug.strokes[2]!.points[0]![1]).toBeLessThan(
    lift.debug.strokes[0]!.points.at(-1)![1] - 32,
  );
  for (const text of ["ل\u200cا", "ل ا", "ل\nا"]) {
    const r = await c.compile(text, { penStyle: "lifted" });
    expect(r.debug.strokes.every((s) => s.clusters!.length === 1)).toBe(true);
  }
  for (const text of ["لَا", "بلا", "لأ", "لإ", "لآ"]) {
    expect((await c.compile(text, { penStyle: "lifted" })).debug.coverage).toBe(
      1,
    );
  }
  await expect(
    c.compile("سلام", { penStyle: "other" as "flowing" }),
  ).rejects.toThrow("penStyle");
  await expect(
    c.compile("لا", { penStyle: "lifted", motion: "glyph" }),
  ).rejects.toThrow("penStyle");
});
