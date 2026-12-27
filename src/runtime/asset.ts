import type { InkProgram } from "../types";
export interface InkAsset {
  readonly program: InkProgram;
  /** Opaque RGBA bytes, NOT a visible-color image. Safe to reuse in multiple scenes. */
  readonly pixels: Uint8ClampedArray;
}
export function validateProgram(value: unknown): asserts value is InkProgram {
  if (!value || typeof value !== "object")
    throw new Error("Invalid Arabic Ink program");
  const p = value as Partial<InkProgram>;
  if (
    p.schema !== 1 ||
    (p.algorithm !== "topology-v1" && p.algorithm !== "cursive-v2") ||
    typeof p.text !== "string" ||
    typeof p.texture !== "string" ||
    typeof p.fontHash !== "string" ||
    !Array.isArray(p.diagnostics)
  )
    throw new Error("Unsupported Arabic Ink program");
  for (const key of [
    "width",
    "height",
    "resolution",
    "duration",
    "strokes",
  ] as const)
    if (
      typeof p[key] !== "number" ||
      !Number.isFinite(p[key]) ||
      p[key]! < (key === "strokes" ? 0 : 1)
    )
      throw new Error(`Invalid program ${key}`);
  if (
    !Number.isInteger(p.width) ||
    !Number.isInteger(p.height) ||
    p.width! > 8192 ||
    p.height! > 8192 ||
    p.width! * p.height! > 16_777_216
  )
    throw new Error("Ink texture exceeds supported dimensions");
}
/** Load once and share the returned asset. Aborts cancel fetches, not already-running native PNG decoding. */
export async function loadInk(
  url: string | URL,
  options: { signal?: AbortSignal } = {},
): Promise<InkAsset> {
  const response = await fetch(url, options);
  if (!response.ok)
    throw new Error(`Ink program request failed (${response.status})`);
  const program: unknown = await response.json();
  validateProgram(program);
  const textureUrl = new URL(
    program.texture,
    response.url || new URL(url, globalThis.location?.href).href,
  );
  if (!["https:", "http:", "blob:"].includes(textureUrl.protocol))
    throw new Error("Unsupported texture URL");
  const texture = await fetch(textureUrl, options);
  if (!texture.ok)
    throw new Error(`Ink texture request failed (${texture.status})`);
  const bitmap = await createImageBitmap(await texture.blob(), {
    premultiplyAlpha: "none",
    colorSpaceConversion: "none",
  });
  try {
    if (bitmap.width !== program.width || bitmap.height !== program.height)
      throw new Error("Texture dimensions do not match the program");
    options.signal?.throwIfAborted();
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Canvas is unavailable");
    ctx.drawImage(bitmap, 0, 0);
    return {
      program,
      pixels: ctx.getImageData(0, 0, bitmap.width, bitmap.height).data,
    };
  } finally {
    bitmap.close();
  }
}
