import sharp from "sharp";
import type { Font } from "harfbuzzjs";
import { arrivalField, planTrails, type Trail, type Routing } from "./topology";
export type GlyphAnalysis = {
  id: number;
  path: string;
  bounds: { x: number; y: number; width: number; height: number };
  width: number;
  height: number;
  scale: number;
  alpha: Uint8Array;
  trails: Trail[];
  owner: Int32Array;
  progress: Float32Array;
  coverage: number;
  warnings: string[];
};
export async function analyzeGlyph(
  font: Font,
  id: number,
  resolution = 320,
): Promise<GlyphAnalysis | undefined> {
  const path = font.glyphToPath(id),
    ext = font.glyphExtents(id);
  if (!path || !ext) return;
  const padding = 3,
    scale = resolution / font.face.upem;
  const x = Math.floor(ext.xBearing * scale) - padding,
    y = Math.floor(-ext.yBearing * scale) - padding;
  const width = Math.ceil((ext.xBearing + ext.width) * scale) - x + padding;
  const height = Math.ceil((-ext.yBearing - ext.height) * scale) - y + padding;
  if (width < 1 || height < 1 || width * height > 4_000_000)
    throw new Error(`Glyph ${id} exceeds analysis limits`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x / scale} ${y / scale} ${width / scale} ${height / scale}"><path transform="scale(1,-1)" d="${path}" fill="black"/></svg>`;
  const raw = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
  const alpha = Uint8Array.from(
    { length: width * height },
    (_, i) => raw[i * 4 + 3]!,
  );
  return {
    id,
    path,
    bounds: {
      x: x / scale,
      y: y / scale,
      width: width / scale,
      height: height / scale,
    },
    width,
    height,
    scale,
    ...analyzeMask(alpha, width, height),
  };
}

export function analyzeMask(
  alpha: Uint8Array,
  width: number,
  height: number,
  em?: number,
  initial?: (p: number) => boolean,
  routing?: Routing,
) {
  const mask = Uint8Array.from(alpha, (a) => (a > 100 ? 1 : 0)),
    fieldMask = Uint8Array.from(alpha, (a) => (a ? 1 : 0));
  const trails = planTrails(mask, width, height, em, initial, routing),
    field = arrivalField(fieldMask, width, height, trails),
    warnings: string[] = [];
  // Anti-aliased edge pixels can form isolated islands below the skeleton threshold.
  // Attach only within a three-pixel fringe; report anything else instead of inventing a path.
  for (let p = 0; p < alpha.length; p++)
    if (alpha[p] && field.owner[p] === -1) {
      const px = p % width,
        py = Math.floor(p / width);
      let best = -1,
        distance = Infinity;
      for (let dy = -3; dy <= 3; dy++)
        for (let dx = -3; dx <= 3; dx++) {
          const nx = px + dx,
            ny = py + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const q = ny * width + nx;
          if (field.owner[q] !== -1 && dx * dx + dy * dy < distance) {
            best = q;
            distance = dx * dx + dy * dy;
          }
        }
      if (best !== -1) {
        field.owner[p] = field.owner[best]!;
        field.progress[p] = field.progress[best]!;
      }
    }
  let total = 0,
    covered = 0;
  for (let i = 0; i < alpha.length; i++) {
    total += alpha[i]!;
    if (field.owner[i] !== -1) covered += alpha[i]!;
  }
  const coverage = total ? covered / total : 1;
  if (coverage < 0.999)
    warnings.push(`unassigned-ink:${(1 - coverage).toFixed(5)}`);
  if (trails.length > 16)
    warnings.push(`complex-topology:${trails.length}-trails`);
  return {
    alpha,
    trails,
    ...field,
    coverage,
    warnings,
  };
}
