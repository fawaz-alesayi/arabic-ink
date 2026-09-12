import { expect, test } from "bun:test";
import { deflateSync } from "node:zlib";
import { compress } from "wawoff2";
import { decodeFont, openFont, compileText } from "../src/compiler";
const bytes = new Uint8Array(
  await Bun.file(
    new URL("./fixtures/fonts/Amiri-Regular.ttf", import.meta.url),
  ).arrayBuffer(),
);
function woff(font: Uint8Array) {
  const view = new DataView(font.buffer),
    count = view.getUint16(4),
    tables: {
      tag: Uint8Array;
      checksum: number;
      original: number;
      bytes: Uint8Array;
    }[] = [];
  for (let i = 0; i < count; i++) {
    const p = 12 + i * 16,
      original = view.getUint32(p + 12),
      source = font.subarray(
        view.getUint32(p + 8),
        view.getUint32(p + 8) + original,
      ),
      packed = deflateSync(source);
    tables.push({
      tag: font.subarray(p, p + 4),
      checksum: view.getUint32(p + 4),
      original,
      bytes: packed.length < original ? packed : source,
    });
  }
  const size =
      44 +
      count * 20 +
      tables.reduce((n, t) => n + ((t.bytes.length + 3) & ~3), 0),
    out = new Uint8Array(size),
    data = new DataView(out.buffer);
  out.set(new TextEncoder().encode("wOFF"));
  out.set(font.subarray(0, 4), 4);
  data.setUint32(8, size);
  data.setUint16(12, count);
  data.setUint32(
    16,
    12 + count * 16 + tables.reduce((n, t) => n + ((t.original + 3) & ~3), 0),
  );
  let offset = 44 + count * 20;
  tables.forEach((t, i) => {
    const p = 44 + i * 20;
    out.set(t.tag, p);
    data.setUint32(p + 4, offset);
    data.setUint32(p + 8, t.bytes.length);
    data.setUint32(p + 12, t.original);
    data.setUint32(p + 16, t.checksum);
    out.set(t.bytes, offset);
    offset += (t.bytes.length + 3) & ~3;
  });
  return out;
}
test("TTF, WOFF and WOFF2 produce the same Arabic glyph outline", async () => {
  const normal = await openFont(bytes),
    compressed = await openFont(await compress(bytes)),
    legacy = await openFont(woff(bytes));
  const id = normal.nominalGlyph("و".codePointAt(0)!);
  expect(id).toBeDefined();
  expect(compressed.glyphToPath(id!)).toBe(normal.glyphToPath(id!));
  expect(legacy.glyphToPath(id!)).toBe(normal.glyphToPath(id!));
}, 10000);
test("reject malformed, truncated, inflated and unknown font files", async () => {
  await expect(decodeFont(new Uint8Array(5))).rejects.toThrow("size");
  await expect(decodeFont(new Uint8Array(30))).rejects.toThrow("Expected");
  const bad = new Uint8Array(48);
  bad.set(new TextEncoder().encode("wOFF"));
  new DataView(bad.buffer).setUint32(16, 0xffffffff);
  await expect(decodeFont(bad)).rejects.toThrow("header");
  await expect(openFont(bytes, {}, 99)).rejects.toThrow("face");
});
test("OpenType CFF Arabic outlines compile and TTC face selection is honored", async () => {
  const otf = new Uint8Array(
    await Bun.file(
      new URL(
        "./fixtures/fonts/IBMPlexSansArabic-Regular.otf",
        import.meta.url,
      ),
    ).arrayBuffer(),
  );
  const cff = await openFont(otf);
  expect(cff.face.referenceTable("CFF ")?.length).toBeGreaterThan(0);
  const ink = await compileText(otf, "و م ص", { resolution: 96 });
  expect(ink.debug.coverage).toBe(1);
  expect(ink.program.strokes).toBeGreaterThan(0);
  const fonts = [bytes, otf],
    header = 12 + fonts.length * 4,
    collection = new Uint8Array(
      header + fonts.reduce((n, f) => n + ((f.length + 3) & ~3), 0),
    );
  const data = new DataView(collection.buffer);
  collection.set(new TextEncoder().encode("ttcf"));
  data.setUint32(4, 0x10000);
  data.setUint32(8, fonts.length);
  let offset = header;
  fonts.forEach((font, i) => {
    collection.set(font, offset);
    data.setUint32(12 + i * 4, offset);
    const tables = data.getUint16(offset + 4);
    for (let t = 0; t < tables; t++) {
      const at = offset + 12 + t * 16 + 8;
      data.setUint32(at, data.getUint32(at) + offset);
    }
    offset += (font.length + 3) & ~3;
  });
  const first = await openFont(collection, {}, 0),
    second = await openFont(collection, {}, 1),
    original = await openFont(bytes);
  expect(first.glyphToPath(first.nominalGlyph(0x648)!)).toBe(
    original.glyphToPath(original.nominalGlyph(0x648)!),
  );
  expect(second.glyphToPath(second.nominalGlyph(0x648)!)).toBe(
    cff.glyphToPath(cff.nominalGlyph(0x648)!),
  );
  await expect(openFont(collection, {}, 2)).rejects.toThrow("face");
});
