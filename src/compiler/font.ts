/// <reference types="emscripten" preserve="true" />
import { inflateSync } from "node:zlib";
import { Blob, Face, Font, Variation } from "harfbuzzjs";

const MAX_FONT_BYTES = 64 * 1024 * 1024;
/** Decode OpenType/TrueType/WOFF/WOFF2. No browser or remote service is involved. */
export async function decodeFont(input: Uint8Array): Promise<Uint8Array> {
  if (input.length < 12 || input.length > MAX_FONT_BYTES)
    throw new Error("Invalid font size");
  const view = new DataView(input.buffer, input.byteOffset, input.byteLength);
  const tag = new TextDecoder().decode(input.subarray(0, 4));
  if (tag === "wOF2") {
    if (input.length < 48 || view.getUint32(16) > MAX_FONT_BYTES)
      throw new Error("Invalid WOFF2 size");
    const { decompress } = await import("wawoff2");
    const result = await decompress(input);
    if (result.length > MAX_FONT_BYTES)
      throw new Error("Decoded font exceeds 64 MiB");
    return result;
  }
  if (tag === "wOFF") {
    if (input.length < 44) throw new Error("Truncated WOFF");
    const count = view.getUint16(12),
      size = view.getUint32(16);
    if (
      !count ||
      count > 4096 ||
      size > MAX_FONT_BYTES ||
      size < 12 + count * 16 ||
      44 + count * 20 > input.length
    )
      throw new Error("Invalid WOFF header");
    const result = new Uint8Array(size),
      out = new DataView(result.buffer);
    result.set(input.subarray(4, 8));
    out.setUint16(4, count);
    const power = Math.floor(Math.log2(count));
    out.setUint16(6, 2 ** power * 16);
    out.setUint16(8, power);
    out.setUint16(10, count * 16 - 2 ** power * 16);
    let offset = 12 + count * 16;
    for (let i = 0; i < count; i++) {
      const at = 44 + i * 20,
        entry = 12 + i * 16;
      const start = view.getUint32(at + 4),
        length = view.getUint32(at + 8),
        original = view.getUint32(at + 12);
      if (
        start + length > input.length ||
        offset + original > size ||
        length > original
      )
        throw new Error("Invalid WOFF table");
      const bytes = input.subarray(start, start + length);
      const decoded =
        length === original
          ? bytes
          : inflateSync(bytes, { maxOutputLength: original });
      if (decoded.length !== original)
        throw new Error("Incorrect WOFF table size");
      result.set(input.subarray(at, at + 4), entry);
      out.setUint32(entry + 4, view.getUint32(at + 16));
      out.setUint32(entry + 8, offset);
      out.setUint32(entry + 12, original);
      result.set(decoded, offset);
      offset += (original + 3) & ~3;
    }
    return result;
  }
  if (
    tag !== "OTTO" &&
    tag !== "true" &&
    tag !== "ttcf" &&
    view.getUint32(0) !== 0x10000
  )
    throw new Error("Expected a TTF, OTF, TTC, WOFF, or WOFF2 font");
  return input;
}
export async function openFont(
  input: Uint8Array,
  axes: Readonly<Record<string, number>> = {},
  faceIndex = 0,
): Promise<Font> {
  const bytes = await decodeFont(input);
  const collection = new TextDecoder().decode(bytes.subarray(0, 4)) === "ttcf";
  const faces = collection
    ? new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(
        8,
      )
    : 1;
  if (!Number.isInteger(faceIndex) || faceIndex < 0 || faceIndex >= faces)
    throw new Error("Invalid font face index");
  const face = new Face(new Blob(bytes.slice().buffer), faceIndex),
    font = new Font(face);
  if (!face.upem || !face.referenceTable("maxp")?.length)
    throw new Error("Font has no usable face");
  const available = face.getAxisInfos();
  font.setVariations(
    Object.entries(axes).map(([tag, value]) => {
      const axis = available[tag];
      if (
        !axis ||
        !Number.isFinite(value) ||
        value < axis.min ||
        value > axis.max
      )
        throw new Error(`Invalid variation ${tag}=${value}`);
      return new Variation(tag, value);
    }),
  );
  return font;
}
