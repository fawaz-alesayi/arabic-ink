import { expect, test } from "bun:test";
import { createCompiler, openFont } from "../src/compiler";
import {
  hasOutline,
  ligatureCodes,
  supportedLigatures,
} from "../scripts/ligatures";

test("Unicode ligatures include supplementary forms but not unrelated signs", () => {
  expect(new Set(ligatureCodes).size).toBe(527);
  expect(ligatureCodes).toContain(0x10ed8);
  expect(ligatureCodes).toContain(0xfefb);
  expect(ligatureCodes).not.toContain(0xfdfc);
  expect(ligatureCodes).not.toContain(0xfd3e);
});

test("the inspector keeps a single encoded glyph, not its spelling or a fallback", async () => {
  const bytes = await Bun.file(
    new URL("./fixtures/fonts/Amiri-Regular.ttf", import.meta.url),
  ).bytes();
  const font = await openFont(bytes);
  const supported = supportedLigatures(font);
  expect(supported.slice(0, 2)).toEqual([0xfdfd, 0xfdfa]);
  expect(supported).not.toContain(0x10ed8);
  const compiler = await createCompiler(bytes, { resolution: 128 });
  for (const text of ["﷽", "ﷺ", "ﷲ", "ﻻ"]) {
    const cp = text.codePointAt(0)!;
    expect(supported).toContain(cp);
    const { program, debug } = await compiler.compile(text);
    expect(program.text).toBe(text);
    expect(program.strokes).toBeGreaterThan(0);
    expect(debug.missingGlyphs).toBe(0);
    expect(debug.glyphs).toHaveLength(1);
    expect(debug.glyphs[0]!.path).toBe(
      font.glyphToPath(font.nominalGlyph(cp)!),
    );
    expect(debug.coverage).toBeGreaterThanOrEqual(0.999);
  }
});

test("the legacy rial sign never stands in for the Saudi riyal", async () => {
  const font = await openFont(
    await Bun.file(
      new URL("./fixtures/fonts/Amiri-Regular.ttf", import.meta.url),
    ).bytes(),
  );
  expect(hasOutline(font, 0xfdfc)).toBe(true);
  expect(hasOutline(font, 0x20c1)).toBe(false);
  expect(hasOutline(font, 0x20c3)).toBe(false);
  expect(hasOutline(font, 0x20c4)).toBe(false);
});
