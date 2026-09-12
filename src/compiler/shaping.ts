import {
  Buffer as HbBuffer,
  Direction,
  Feature,
  shape,
  type Font,
} from "harfbuzzjs";
import bidiFactory from "bidi-js";
const bidi = bidiFactory();
export interface PositionedGlyph {
  id: number;
  cluster: number;
  x: number;
  y: number;
  word: number;
  line: number;
  mark: boolean;
}
export interface ShapeOptions {
  direction?: "rtl" | "ltr";
  language?: string;
  features?: Readonly<Record<string, number>>;
  lineHeight?: number;
}
/** Resolve bidi before shaping, preserving logical clusters and visual glyph positions. */
export function shapeText(
  font: Font,
  text: string,
  options: ShapeOptions = {},
) {
  const glyphs: PositionedGlyph[] = [],
    lines: { start: number; end: number; width: number }[] = [];
  const features = Object.entries(options.features ?? {}).map(
    ([tag, value]) => new Feature(tag, value),
  );
  let clusterOffset = 0;
  const lineHeight = (options.lineHeight ?? 1.8) * font.face.upem;
  for (const [line, source] of text.split("\n").entries()) {
    const levels = bidi.getEmbeddingLevels(source, options.direction ?? "rtl");
    const visual = bidi.getReorderedIndices(source, levels);
    const runs: { start: number; end: number; level: number; rank: number }[] =
      [];
    for (let start = 0; start < source.length; ) {
      const level = levels.levels[start]!;
      let end = start + 1;
      while (end < source.length && levels.levels[end] === level) end++;
      runs.push({
        start,
        end,
        level,
        rank: Math.min(
          ...visual.map((v, i) => (v >= start && v < end ? i : Infinity)),
        ),
      });
      start = end;
    }
    const start = glyphs.length;
    let pen = 0;
    for (const run of runs.sort((a, b) => a.rank - b.rank)) {
      const buffer = new HbBuffer();
      buffer.addText(source.slice(run.start, run.end));
      buffer.guessSegmentProperties();
      buffer.setDirection(run.level % 2 ? Direction.RTL : Direction.LTR);
      buffer.setLanguage(options.language ?? "ar");
      shape(font, buffer, features);
      for (const g of buffer.getGlyphInfosAndPositions()) {
        const local = run.start + g.cluster;
        const before = source.slice(0, local),
          word = before.lastIndexOf(" ") + 1;
        glyphs.push({
          id: g.codepoint,
          cluster: clusterOffset + local,
          x: pen + (g.xOffset ?? 0),
          y: line * lineHeight - (g.yOffset ?? 0),
          word: clusterOffset + word,
          line,
          mark: font.face.getGlyphClass(g.codepoint) === 3,
        });
        pen += g.xAdvance ?? 0;
      }
    }
    lines.push({ start, end: glyphs.length, width: pen });
    clusterOffset += source.length + 1;
  }
  const width = Math.max(0, ...lines.map((l) => l.width));
  if ((options.direction ?? "rtl") === "rtl")
    for (const line of lines)
      for (let i = line.start; i < line.end; i++)
        glyphs[i]!.x += width - line.width;
  return { glyphs, width, lineHeight, lines };
}
