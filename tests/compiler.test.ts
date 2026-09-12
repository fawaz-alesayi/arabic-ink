import { expect, test } from "bun:test";
import sharp from "sharp";
import {
  compileText,
  createCompiler,
  openFont,
  shapeText,
  arabicLetters,
  formRows,
  joiningForms,
  specimen,
} from "../src/compiler";
const amiri = new Uint8Array(
  await Bun.file(
    new URL("./fixtures/fonts/Amiri-Regular.ttf", import.meta.url),
  ).arrayBuffer(),
);
const plex = new Uint8Array(
  await Bun.file(
    new URL("./fixtures/fonts/IBMPlexSansArabic-Regular.ttf", import.meta.url),
  ).arrayBuffer(),
);
test("specimen contains all 28 core letters and the fixture covers applicable joining forms", () => {
  expect(arabicLetters).toHaveLength(28);
  for (const letter of arabicLetters)
    expect(specimen.normalize("NFD")).toContain(letter);
  expect(formRows).toHaveLength(37);
  expect(joiningForms("ب").map((f) => f.name)).toEqual([
    "isolated",
    "initial",
    "medial",
    "final",
  ]);
  expect(joiningForms("و").map((f) => f.name)).toEqual(["isolated", "final"]);
  expect(joiningForms("ء")).toHaveLength(1);
  expect(joiningForms("ى")).toHaveLength(4);
});
test("HarfBuzz retains contextual forms, marks, ligatures, RTL placement and logical clusters", async () => {
  const font = await openFont(plex),
    shaped = shapeText(font, "ببب لا بُ");
  const letters = shaped.glyphs.filter((g) => g.cluster < 3);
  expect(new Set(letters.map((g) => g.id)).size).toBe(3);
  expect(letters.find((g) => g.cluster === 0)!.x).toBeGreaterThan(
    letters.find((g) => g.cluster === 2)!.x,
  );
  expect(shaped.glyphs.some((g) => g.mark)).toBe(true);
  expect(shaped.glyphs.length).toBeLessThan([..."ببب لا بُ"].length);
});
test("mixed bidi keeps digit and Latin runs LTR without reversing their glyphs", async () => {
  const font = await openFont(amiri),
    s = shapeText(font, "باب 123 abc");
  for (const clusters of [
    [4, 5, 6],
    [8, 9, 10],
  ]) {
    const positions = clusters.map(
      (c) => s.glyphs.find((g) => g.cluster === c)!.x,
    );
    expect(positions[0]!).toBeLessThan(positions[1]!);
    expect(positions[1]!).toBeLessThan(positions[2]!);
  }
  expect(s.glyphs.every((g) => g.id > 0)).toBe(true);
});
test("compiled final alpha exactly matches a fresh raster of the original shaped SVG", async () => {
  const r = await compileText(amiri, "و م ص ك بُ", { resolution: 160 });
  const texture = await sharp(r.png).raw().toBuffer(),
    original = await sharp(Buffer.from(r.svg)).ensureAlpha().raw().toBuffer();
  expect(texture.length).toBe(original.length);
  let ink = 0,
    incorrect = 0,
    atZero = 0;
  for (let p = 0; p < texture.length; p += 4) {
    if (texture[p + 2] !== original[p + 3]) incorrect++;
    if (texture[p + 2]) ink++;
    if (texture[p + 2] && texture[p] === 0 && texture[p + 1] === 0) atZero++;
    expect(texture[p + 3]).toBe(255);
  }
  expect(ink).toBeGreaterThan(100);
  expect(incorrect).toBe(0);
  expect(atZero).toBe(0);
  expect(r.debug.coverage).toBe(1);
  expect(r.program.diagnostics).toEqual([]);
});
test("word bodies precede their detached marks; timeline intervals and points are finite", async () => {
  const r = await compileText(plex, "بُبُ", { resolution: 128 });
  const kinds = r.debug.strokes.map((s) => s.kind),
    firstMark = kinds.indexOf("mark");
  expect(firstMark).toBeGreaterThan(0);
  expect(kinds.slice(firstMark).every((k) => k === "mark")).toBe(true);
  let end = 0;
  for (const s of r.debug.strokes) {
    expect(s.start).toBeGreaterThanOrEqual(end);
    expect(s.end).toBeGreaterThan(s.start);
    expect(s.end).toBeLessThanOrEqual(1);
    expect(s.points.flat().every(Number.isFinite)).toBe(true);
    end = s.end;
  }
});
test("compilation is deterministic and cached compiler outputs are independent", async () => {
  const compiler = await createCompiler(amiri, { resolution: 96 });
  const a = await compiler.compile("و م"),
    b = await compiler.compile("و م");
  expect(a.png).toEqual(b.png);
  expect(a.program).toEqual(b.program);
  expect(a.debug).toEqual(b.debug);
  compiler.clearCache();
  expect((await compiler.compile("و م")).png).toEqual(a.png);
});
test("missing glyphs fail explicitly; reporting mode does not animate tofu", async () => {
  await expect(compileText(amiri, "漢")).rejects.toThrow("missing");
  const r = await compileText(amiri, "漢", { allowMissingGlyphs: true });
  expect(r.debug.missingGlyphs).toBe(1);
  expect(r.program.strokes).toBe(0);
  expect(r.program.diagnostics[0]?.code).toBe("missing-glyph");
});
test("empty text is transparent and invalid inputs are bounded", async () => {
  const r = await compileText(amiri, "");
  expect(r.program.strokes).toBe(0);
  const raw = await sharp(r.png).raw().toBuffer();
  expect([...raw].filter((_, i) => i % 4 === 2).every((v) => v === 0)).toBe(
    true,
  );
  await expect(compileText(amiri, "a".repeat(4097))).rejects.toThrow("4096");
  await expect(
    compileText(amiri, "و", { resolution: Infinity }),
  ).rejects.toThrow("resolution");
  await expect(compileText(amiri, "و", { lineHeight: -1 })).rejects.toThrow(
    "lineHeight",
  );
  await expect(compileText(amiri, "و", { axes: { fake: 10 } })).rejects.toThrow(
    "variation",
  );
});
