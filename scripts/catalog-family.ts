import { mkdir, writeFile } from "node:fs/promises";
import {
  createCompiler,
  specimen,
  formsCorpus,
  extendedCorpus,
  shapeText,
  openFont,
} from "../src/compiler";
import { analyzeGlyph } from "../src/compiler/glyph";
import type { CatalogFont } from "./catalog-sync";
const catalog = (await Bun.file(".cache/catalog-source.json").json()) as {
  fonts: CatalogFont[];
};
const family = catalog.fonts.find((f) => f.id === process.argv[2]);
if (!family) throw new Error("Unknown family");
const output = `site/public/catalog/${family.id}`;
await mkdir(output, { recursive: true });
const started = performance.now(),
  file = family.files.find((f) => f.filename === family.defaultFile)!;
const data = new Uint8Array(await Bun.file(file.path).arrayBuffer());
const mainCompiler = await createCompiler(data, { resolution: 160 });
const formCompiler = await createCompiler(data, { resolution: 128 });
const formLines = formsCorpus.split("\n");
const assets: {
  id: string;
  text: string;
  width: number;
  height: number;
  strokes: number;
  coverage: number;
  bytes: number;
  diagnostics: unknown[];
}[] = [];
const specimens = [
  { id: "lam", text: "سلام" },
  { id: "lam-lifted", text: "سلام" },
  { id: "lam-isolated", text: "لا" },
  { id: "joins-lifted", text: "نكتب" },
  ...["joins", "joins-early", "joins-glyph"].map((id) => ({
    id,
    text: "نكتب",
  })),
  { id: "specimen", text: specimen },
  { id: "extended", text: extendedCorpus },
  ...Array.from({ length: Math.ceil(formLines.length / 4) }, (_, i) => ({
    id: `forms-${i}`,
    text: formLines.slice(i * 4, i * 4 + 4).join("\n"),
  })),
];
for (const sample of specimens) {
  const compiler = sample.id.startsWith("forms") ? formCompiler : mainCompiler;
  const r = await compiler.compile(sample.text, {
    texture: `${sample.id}.png`,
    allowMissingGlyphs: true,
    ...(sample.id.endsWith("-lifted") ? { penStyle: "lifted" as const } : {}),
    motion: sample.id === "joins-glyph" ? "glyph" : "cursive",
    markTiming:
      sample.id === "joins-early"
        ? "stroke"
        : sample.id === "joins-glyph"
          ? "word"
          : "part",
  });
  await writeFile(`${output}/${sample.id}.json`, JSON.stringify(r.program));
  await writeFile(`${output}/${sample.id}.png`, r.png);
  await writeFile(`${output}/${sample.id}.debug.json`, JSON.stringify(r.debug));
  await writeFile(`${output}/${sample.id}.svg`, r.svg);
  assets.push({
    ...sample,
    width: r.program.width,
    height: r.program.height,
    strokes: r.program.strokes,
    coverage: r.debug.coverage,
    bytes: r.png.length,
    diagnostics: r.program.diagnostics,
  });
}
mainCompiler.clearCache();
formCompiler.clearCache();
const cases: {
  filename: string;
  axes: Record<string, number>;
  glyphs: number;
  noOutline: number[];
  uncovered: { id: number; coverage: number }[];
  complex: number[];
  minimumCoverage: number;
  ms: number;
}[] = [];
const arabic = (cp: number) =>
  (cp >= 0x600 && cp <= 0x6ff) ||
  (cp >= 0x750 && cp <= 0x77f) ||
  (cp >= 0x870 && cp <= 0x8ff) ||
  (cp >= 0xfb50 && cp <= 0xfdff) ||
  (cp >= 0xfe70 && cp <= 0xfefc) ||
  (cp >= 0x1ee00 && cp <= 0x1eeff);
for (const file of family.files) {
  const bytes = new Uint8Array(await Bun.file(file.path).arrayBuffer());
  const base = await openFont(bytes),
    variants: Record<string, number>[] = [{}];
  for (const [tag, axis] of Object.entries(base.face.getAxisInfos()))
    for (const value of [axis.min, axis.max])
      if (value !== axis.default) variants.push({ [tag]: value });
  for (const axes of variants) {
    const start = performance.now(),
      font = Object.keys(axes).length ? await openFont(bytes, axes) : base;
    const repertoire = [...font.face.collectUnicodes()].filter(arabic);
    const glyphs = new Set<number>();
    const fixture = `${specimen}\n${formsCorpus}\n${extendedCorpus}`;
    for (const g of shapeText(font, fixture).glyphs) if (g.id) glyphs.add(g.id);
    for (const cp of repertoire) {
      const char = String.fromCodePoint(cp),
        text = /\p{Letter}/u.test(char)
          ? `${char} ${char}\u200d \u200d${char}\u200d \u200d${char}`
          : char;
      for (const g of shapeText(font, text).glyphs) if (g.id) glyphs.add(g.id);
    }
    glyphs.delete(font.nominalGlyph(32) ?? -1);
    const noOutline: number[] = [],
      uncovered: { id: number; coverage: number }[] = [],
      complex: number[] = [];
    let minimumCoverage = 1;
    for (const id of glyphs) {
      const a = await analyzeGlyph(font, id, 160);
      if (!a) {
        noOutline.push(id);
        continue;
      }
      minimumCoverage = Math.min(minimumCoverage, a.coverage);
      if (a.coverage < 0.999) uncovered.push({ id, coverage: a.coverage });
      if (a.warnings.some((w) => w.startsWith("complex"))) complex.push(id);
    }
    cases.push({
      filename: file.filename,
      axes,
      glyphs: glyphs.size,
      noOutline,
      uncovered,
      complex,
      minimumCoverage,
      ms: Math.round(performance.now() - start),
    });
  }
}
const report = {
  id: family.id,
  family: family.family,
  testedAt: new Date().toISOString(),
  analysisResolution: 160,
  cases,
  assets,
  ms: Math.round(performance.now() - started),
  scope:
    "Every Arabic cmap code point, forced joining contexts, specimen/mark/ligature fixtures; each file and each variable axis endpoint individually, not every axis combination or every possible GSUB sequence. Coverage is not proof of calligraphic pen order.",
};
await writeFile(`${output}/report.json`, JSON.stringify(report));
console.log(
  `${family.family}: ${cases.length} instances, ${cases.reduce((n, c) => n + c.glyphs, 0)} glyph checks, ${Math.round(report.ms / 1000)}s`,
);
