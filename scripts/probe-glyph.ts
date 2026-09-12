import { Blob, Face, Font, Buffer as HbBuffer, shape } from "harfbuzzjs";
import sharp from "sharp";
import { analyzeGlyph } from "../src/compiler/glyph";
import type { CatalogFont } from "./catalog-sync";
const catalog = (await Bun.file(".cache/catalog-source.json").json()) as {
  fonts: CatalogFont[];
};
const families = process.argv.slice(2).length
  ? process.argv.slice(2)
  : [
      "Amiri",
      "IBM Plex Sans Arabic",
      "Noto Sans Arabic",
      "Aref Ruqaa",
      "Reem Kufi",
      "Playpen Sans Arabic",
    ];
const cells: Buffer[] = [];
for (const family of families) {
  const f = catalog.fonts.find((f) => f.family === family)!;
  const file = f.files.find((file) => file.filename === f.defaultFile)!;
  const font = new Font(
    new Face(new Blob(await Bun.file(file.path).arrayBuffer())),
  );
  const buf = new HbBuffer();
  buf.addText("و");
  buf.guessSegmentProperties();
  shape(font, buf);
  const id = buf.getGlyphInfosAndPositions()[0]!.codepoint;
  const g = await analyzeGlyph(font, id, 384);
  if (!g) throw new Error("Empty glyph");
  const sorted = g.trails
      .map((t, i) => ({ t, i }))
      .sort((a, b) => b.t.area - a.t.area),
    offsets = new Map<number, number>();
  let total = 0;
  for (const { i, t } of sorted) {
    offsets.set(i, total);
    total += t.length;
  }
  console.log(family, {
    glyph: id,
    trails: g.trails.map((t) => ({
      points: t.points.length,
      length: Math.round(t.length),
      cycle: t.cyclic,
    })),
    coverage: g.coverage,
    warnings: g.warnings,
  });
  for (const progress of [0.1, 0.25, 0.4, 0.55, 0.7, 1]) {
    const rgba = Buffer.alloc(g.width * g.height * 4);
    for (let p = 0; p < g.alpha.length; p++) {
      const id = g.owner[p]!,
        t = g.trails[id];
      const at = t
        ? (offsets.get(id)! + g.progress[p]! * t.length) / total
        : Infinity;
      rgba[p * 4 + 3] = at <= progress ? g.alpha[p]! : 0;
    }
    const scaled = await sharp(rgba, {
      raw: { width: g.width, height: g.height, channels: 4 },
    })
      .resize({ width: 170, height: 220, fit: "inside" })
      .png()
      .toBuffer();
    const label = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="210" height="280"><rect width="100%" height="100%" fill="#f7f5ed"/><text x="10" y="20" font-size="12">${family}</text><text x="10" y="40" font-size="12">${Math.round(progress * 100)}%</text></svg>`,
    );
    cells.push(
      await sharp(label)
        .composite([{ input: scaled, top: 55, left: 20 }])
        .png()
        .toBuffer(),
    );
  }
}
const image = sharp({
  create: {
    width: 1260,
    height: families.length * 280,
    channels: 4,
    background: "#f7f5ed",
  },
});
await image
  .composite(
    cells.map((input, i) => ({
      input,
      left: (i % 6) * 210,
      top: Math.floor(i / 6) * 280,
    })),
  )
  .png()
  .toFile(".cache/waw-topology-probe.png");
