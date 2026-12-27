import type { PenStyle } from "./topology";
import { createHash } from "node:crypto";
import { motionLayers, sequence } from "./cursive";
import sharp from "sharp";
import type { InkProgram, InkDebug, InkDiagnostic, InkStroke } from "../types";
import { openFont } from "./font";
import { shapeText, type ShapeOptions } from "./shaping";
import { analyzeGlyph, type GlyphAnalysis } from "./glyph";
export type { PenStyle } from "./topology";
export { decodeFont, openFont } from "./font";
export { shapeText } from "./shaping";
export {
  specimen,
  formsCorpus,
  extendedCorpus,
  arabicLetters,
  formRows,
  joiningForms,
} from "./corpus";
export type { InkProgram, InkDebug, InkStroke, InkDiagnostic } from "../types";

export interface CompilerOptions {
  /** Analysis and output pixels per em. 256 is suitable up to approximately 128 CSS px at 2× DPR. */
  resolution?: number;
  axes?: Readonly<Record<string, number>>;
  faceIndex?: number;
}
export interface CompileOptions extends ShapeOptions {
  /** Throw on missing glyphs by default. The verification catalog opts in to reporting them. */
  allowMissingGlyphs?: boolean;
  texture?: string;
  duration?: number;
  /** Gap between pen strokes, in em of travel. */
  penLift?: number;
  /** Plan across cursive joins (default) or reproduce v1 glyph-local motion. */
  motion?: "glyph" | "cursive";
  /** Continue into tall strokes or lift before starting them from above. */
  penStyle?: PenStyle;
  /** Release marks after their first supporting stroke, joined part (default), or word. */
  markTiming?: "stroke" | "part" | "word";
}
export interface CompiledInk {
  program: InkProgram;
  png: Uint8Array;
  svg: string;
  debug: InkDebug;
}
export interface InkCompiler {
  readonly resolution: number;
  compile(text: string, options?: CompileOptions): Promise<CompiledInk>;
  /** Releases cached analysis; existing compiled assets remain independent. */
  clearCache(): void;
}
const finiteRange = (n: number, min: number, max: number, name: string) => {
  if (!Number.isFinite(n) || n < min || n > max)
    throw new Error(`${name} must be between ${min} and ${max}`);
  return n;
};
const round = (n: number) => Math.round(n * 100) / 100;
/** Create once per font/axis/resolution combination to reuse expensive glyph analysis. */
export async function createCompiler(
  input: Uint8Array,
  settings: CompilerOptions = {},
): Promise<InkCompiler> {
  const resolution = finiteRange(
    settings.resolution ?? 256,
    64,
    1024,
    "resolution",
  );
  const font = await openFont(input, settings.axes, settings.faceIndex),
    scale = resolution / font.face.upem;
  const hash = createHash("sha256")
    .update(input)
    .update(
      JSON.stringify(
        Object.fromEntries(
          Object.entries(settings.axes ?? {}).sort(([a], [b]) =>
            a.localeCompare(b),
          ),
        ),
      ),
    )
    .digest("hex");
  const cache = new Map<number, Promise<GlyphAnalysis | undefined>>();
  const analyze = (id: number) => {
    if (!cache.has(id)) cache.set(id, analyzeGlyph(font, id, resolution));
    return cache.get(id)!;
  };
  return {
    resolution,
    clearCache: () => cache.clear(),
    async compile(text, options = {}) {
      if (typeof text !== "string" || text.length > 4096)
        throw new Error("Text must be at most 4096 UTF-16 code units");
      finiteRange(options.lineHeight ?? 1.8, 0.5, 5, "lineHeight");
      const legacy = options.motion === "glyph";
      if (
        options.motion !== undefined &&
        !legacy &&
        options.motion !== "cursive"
      )
        throw Error("Invalid motion");
      const style = options.penStyle ?? "flowing";
      if (
        (style !== "flowing" && style !== "lifted") ||
        (legacy && options.penStyle !== undefined)
      )
        throw Error("Invalid penStyle for motion");
      const policy = options.markTiming ?? (legacy ? "word" : "part");
      if (
        !["stroke", "part", "word"].includes(policy) ||
        (legacy && policy !== "word")
      )
        throw Error("Invalid markTiming for motion");
      const lift =
        finiteRange(options.penLift ?? 0.035, 0, 1, "penLift") * resolution;
      const shaped = shapeText(font, text, options),
        diagnostics: InkDiagnostic[] = [];
      let missingGlyphs = 0;
      for (const g of shaped.glyphs)
        if (!g.id) {
          missingGlyphs++;
          diagnostics.push({
            code: "missing-glyph",
            message: `No glyph for cluster ${g.cluster}`,
            glyph: 0,
            cluster: g.cluster,
          });
        }
      if (missingGlyphs && !options.allowMissingGlyphs)
        throw new Error(
          `Font is missing ${missingGlyphs} glyph(s). Provide a covering font or use allowMissingGlyphs to inspect diagnostics.`,
        );
      if (
        font.face.referenceTable("COLR")?.length ||
        font.face.referenceTable("SVG ")?.length
      )
        diagnostics.push({
          code: "color-flattened",
          message:
            "Single-color base outlines only; color paints and SVG layers are not reproduced.",
        });
      // Serial, cached analysis bounds memory and avoids flooding libvips with thousands of glyphs.
      const instances: {
        g: (typeof shaped.glyphs)[number];
        a: GlyphAnalysis;
      }[] = [];
      for (const g of shaped.glyphs) {
        if (!g.id) continue; // Never animate tofu as if it were supported Arabic.
        const a = await analyze(g.id);
        if (a) {
          instances.push({ g, a });
          for (const warning of a.warnings)
            diagnostics.push({
              code: warning.startsWith("unassigned")
                ? "unassigned-ink"
                : "complex-topology",
              message: warning,
              glyph: g.id,
            });
        } else if (
          g.id !== font.nominalGlyph(32) &&
          !/[\s\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/u.test(
            text[g.cluster] ?? "",
          )
        )
          diagnostics.push({
            code: "empty-outline",
            message: "Glyph has no supported vector outline",
            glyph: g.id,
            cluster: g.cluster,
          });
      }
      const pad = 4;
      const minX =
        Math.floor(
          Math.min(
            0,
            ...instances.map(({ g, a }) => (g.x + a.bounds.x) * scale),
          ),
        ) - pad;
      const minY =
        Math.floor(
          Math.min(
            0,
            ...instances.map(({ g, a }) => (g.y + a.bounds.y) * scale),
          ),
        ) - pad;
      const maxX =
        Math.ceil(
          Math.max(
            shaped.width * scale,
            ...instances.map(
              ({ g, a }) => (g.x + a.bounds.x + a.bounds.width) * scale,
            ),
          ),
        ) + pad;
      const maxY =
        Math.ceil(
          Math.max(
            1,
            ...instances.map(
              ({ g, a }) => (g.y + a.bounds.y + a.bounds.height) * scale,
            ),
          ),
        ) + pad;
      const width = maxX - minX,
        height = maxY - minY;
      if (width > 8192 || height > 8192 || width * height > 16_777_216)
        throw new Error(
          `Asset ${width}×${height} is too large. Add explicit line breaks, split the text, or lower resolution.`,
        );
      const layers = await motionLayers(
        instances,
        text,
        scale,
        resolution,
        new Set(shaped.glyphs.filter((g) => !g.id).map((g) => g.cluster)),
        legacy,
        style,
      );
      const plans = sequence(layers, policy, resolution, legacy, text);
      let travel = 0;
      for (const p of plans) {
        p.start = travel;
        travel += p.distance;
        p.end = travel;
        travel += lift;
      }
      const total = Math.max(1, travel - lift),
        strokes: InkStroke[] = [],
        timings = new Map<string, (typeof plans)[number]>();
      for (const p of plans) {
        const { a, ox, oy, sources } = layers[p.instance]!,
          g = p.g,
          t = a.trails[p.trail]!;
        p.start /= total;
        p.end /= total;
        timings.set(`${p.instance}:${p.trail}`, p);
        // Keep debug paths out of the playback asset. Simplify collinear pixel points without changing corners.
        const points = t.points
          .filter((q, i, all) => {
            const prev = all[i - 1],
              next = all[i + 1];
            return (
              !prev ||
              !next ||
              (!legacy &&
                (q[0] - prev[0]) * (next[0] - q[0]) +
                  (q[1] - prev[1]) * (next[1] - q[1]) <
                  0) ||
              (q[0] - prev[0]) * (next[1] - q[1]) !==
                (q[1] - prev[1]) * (next[0] - q[0])
            );
          })
          .map(
            (q) =>
              [round(q[0] + ox - minX), round(q[1] + oy - minY)] as [
                number,
                number,
              ],
          );
        strokes.push({
          glyph: g.id,
          cluster: g.cluster,
          ...(!legacy
            ? {
                clusters: [...new Set(sources[p.trail]!.map((g) => g.cluster))],
              }
            : {}),
          component: t.component,
          kind: p.kind,
          start: p.start,
          end: p.end,
          cyclic: t.cyclic,
          points,
        });
      }
      const debugGlyphs = instances.map(({ g, a }) => ({
        id: g.id,
        cluster: g.cluster,
        x: g.x * scale - minX,
        y: g.y * scale - minY,
        path: a.path,
        scale,
      }));
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><g fill="currentColor">${debugGlyphs.map((g) => `<path transform="translate(${g.x} ${g.y}) scale(${scale} ${-scale})" d="${g.path}"/>`).join("")}</g></svg>`;
      const raw = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
      const time = new Float32Array(width * height);
      time.fill(Infinity);
      for (const [i, layer] of layers.entries()) {
        const { a } = layer,
          ox = Math.round(layer.ox - minX),
          oy = Math.round(layer.oy - minY);
        for (let p = 0; p < a.alpha.length; p++) {
          if (!a.alpha[p]) continue;
          const plan = timings.get(`${i}:${a.owner[p]}`);
          if (!plan) continue;
          const x = ox + (p % a.width),
            y = oy + Math.floor(p / a.width);
          if (x < 0 || y < 0 || x >= width || y >= height) continue;
          const at = plan.start + a.progress[p]! * (plan.end - plan.start),
            q = y * width + x;
          time[q] = Math.min(time[q]!, at);
        }
      }
      let ink = 0,
        covered = 0;
      const packed = new Uint8Array(width * height * 4);
      for (let p = 0; p < time.length; p++) {
        const alpha = raw[p * 4 + 3]!;
        ink += alpha;
        if (alpha && !Number.isFinite(time[p])) {
          const x = p % width,
            y = Math.floor(p / width);
          let best = Infinity,
            nearest = Infinity;
          for (let dy = -2; dy <= 2; dy++)
            for (let dx = -2; dx <= 2; dx++) {
              const nx = x + dx,
                ny = y + dy;
              if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
              const t = time[ny * width + nx]!,
                d = dx * dx + dy * dy;
              if (Number.isFinite(t) && d < nearest) {
                best = t;
                nearest = d;
              }
            }
          time[p] = best;
        }
        if (Number.isFinite(time[p])) covered += alpha;
        // Reserve zero so seek(0) is guaranteed empty. Unassigned ink appears at completion and is reported.
        const value = Number.isFinite(time[p])
          ? Math.min(65535, Math.max(1, Math.round(time[p]! * 65534 + 1)))
          : 65535;
        packed[p * 4] = value >> 8;
        packed[p * 4 + 1] = value & 255;
        packed[p * 4 + 2] = alpha;
        packed[p * 4 + 3] = 255;
      }
      const coverage = ink ? covered / ink : 1;
      if (coverage < 0.999)
        diagnostics.push({
          code: "unassigned-ink",
          message: `${((1 - coverage) * 100).toFixed(3)}% of ink has no inferred stroke and appears at completion.`,
        });
      const png = await sharp(packed, { raw: { width, height, channels: 4 } })
        .png({ compressionLevel: 9 })
        .toBuffer();
      const program: InkProgram = {
        schema: 1,
        algorithm: legacy ? "topology-v1" : "cursive-v2",
        text,
        width,
        height,
        resolution,
        texture: options.texture ?? "ink.png",
        duration: finiteRange(
          options.duration ?? Math.max(1200, (total / resolution) * 110),
          1,
          600_000,
          "duration",
        ),
        strokes: strokes.length,
        fontHash: hash,
        diagnostics,
      };
      return {
        program,
        png,
        svg,
        debug: { strokes, glyphs: debugGlyphs, coverage, missingGlyphs },
      };
    },
  };
}
/** One-shot convenience; use createCompiler when compiling multiple texts in the same font. */
export async function compileText(
  font: Uint8Array,
  text: string,
  options: CompilerOptions & CompileOptions = {},
): Promise<CompiledInk> {
  return (await createCompiler(font, options)).compile(text, options);
}
