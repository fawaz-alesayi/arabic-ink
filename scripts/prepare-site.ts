// Compiles every piece of handwriting on the landing page. Run catalog:restore first.
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { createCompiler, type CompileOptions } from "../src/compiler";

const out = "site/public/ink";
await mkdir(out, { recursive: true });
const fonts = {
  gulzar: "gulzar/Gulzar-Regular.ttf",
  ruqaa: "arefruqaa/ArefRuqaa-Bold.ttf",
  amiri: "amiri/Amiri-Regular.ttf",
  rakkas: "rakkas/Rakkas-Regular.ttf",
  qahiri: "qahiri/Qahiri-Regular.ttf",
};
type Item = {
  name: string;
  font: keyof typeof fonts;
  text: string;
  resolution: number;
  options?: CompileOptions;
  color?: string;
};
const verse = [
  ["gulzar", "الخيل"],
  ["ruqaa", "والليل"],
  ["amiri", "والبيـــــــــــــــــداء"],
  ["amiri", "تعرفني"],
  ["rakkas", "والسيف"],
  ["qahiri", "والرمح"],
  ["amiri", "والقِرطاس"],
  ["ruqaa", "والقلم"],
] as const;
const items: Item[] = [
  { name: "hero", font: "gulzar", text: "حبر عربي", resolution: 800 },
  { name: "hero-tall", font: "gulzar", text: "حبر\nعربي", resolution: 640 },
  ...verse.map(([font, text], i) => ({
    name: `verse-${i}`,
    font,
    text,
    resolution: 512,
  })),
  { name: "nuqta", font: "amiri", text: ".", resolution: 256 },
  ...(["flowing", "lifted"] as const).flatMap((penStyle) =>
    (["part", "stroke", "word"] as const).map((markTiming) => ({
      name: `pens-${penStyle}-${markTiming}`,
      font: "amiri" as const,
      text: "أقلام",
      resolution: 480,
      options: { penStyle, markTiming },
    })),
  ),
  { name: "write", font: "ruqaa", text: "اكتب", resolution: 480 },
  { name: "mashq-0", font: "gulzar", text: "قلم", resolution: 224 },
  { name: "mashq-1", font: "gulzar", text: "حبر", resolution: 224 },
  { name: "mashq-2", font: "gulzar", text: "عشق", resolution: 224 },
  { name: "mashq-3", font: "gulzar", text: "ن", resolution: 224 },
  { name: "hello", font: "amiri", text: "نكتب بالعربية", resolution: 320 },
  { name: "end", font: "gulzar", text: "تمّت", resolution: 720 },
];

// 12 bits still give 4,096 distinct moments, far more than the frames in any of
// these animations, and compress to a fraction of the 16-bit field.
async function shrink(png: Uint8Array) {
  const { data, info } = await sharp(png)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 3) {
    data[i + 1]! &= 0xf0;
    if (!data[i + 2]) data[i] = data[i + 1] = 0;
  }
  // Not `effort`: it makes sharp write a lossy palette, which scrambles time.
  const small = await sharp(data, {
    raw: { width: info.width, height: info.height, channels: 3 },
  })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer();
  if (!data.equals(await sharp(small).raw().toBuffer()))
    throw Error("The time field did not survive compression");
  return small;
}
const round = (n: number) => Math.round(n * 10) / 10;

const index: Record<string, unknown> = {};
const compilers = new Map(
  await Promise.all(
    [...new Set(items.map((i) => `${i.font}:${i.resolution}`))].map(
      async (key) => {
        const [font, resolution] = key.split(":") as [
          keyof typeof fonts,
          string,
        ];
        return [
          key,
          await createCompiler(
            await Bun.file(`.cache/fonts/${fonts[font]}`).bytes(),
            { resolution: Number(resolution) },
          ),
        ] as const;
      },
    ),
  ),
);
let bytes = 0;
await Promise.all(
  items.map(async ({ name, font, text, resolution, options }) => {
    const r = await compilers
      .get(`${font}:${resolution}`)!
      .compile(text, { ...options, texture: `${name}.png` });
    if (r.debug.missingGlyphs || r.debug.coverage < 1)
      throw Error(`${name}: incomplete ink`);
    const png = await shrink(r.png);
    bytes += png.length;
    await writeFile(`${out}/${name}.json`, JSON.stringify(r.program));
    await writeFile(`${out}/${name}.png`, png);
    // The pen's own path, thinned to one point every few pixels.
    const step = resolution / 48;
    await writeFile(
      `${out}/${name}.pen.json`,
      JSON.stringify(
        r.debug.strokes.map((s) => {
          const points = s.points.filter(
            (_, i) => i % Math.max(1, Math.round(step)) === 0,
          );
          if (points.at(-1) !== s.points.at(-1)) points.push(s.points.at(-1)!);
          return {
            a: Number(s.start.toFixed(4)),
            b: Number(s.end.toFixed(4)),
            m: s.kind === "mark" ? 1 : 0,
            p: points.flat().map(Math.round),
          };
        }),
      ),
    );
    const { width, height } = r.program;
    const glyphs = r.debug.glyphs
      .filter((g) => g.path)
      .map(
        (g) =>
          `<path transform="translate(${round(g.x)} ${round(g.y)})scale(${Number(g.scale.toFixed(5))} ${-Number(g.scale.toFixed(5))})" d="${g.path}"/>`,
      )
      .join("");
    await writeFile(
      `${out}/${name}.svg`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" fill="#0618b8">${glyphs}</svg>`,
    );
    index[name] = { width, height, resolution, text, glyphs };
  }),
);
// The wall shows every family larger than the inspector's thumbnails do.
const catalog = (await Bun.file("site/public/catalog/index.json").json()) as {
  fonts: { id: string; defaultFile: string }[];
};
await mkdir(`${out}/wall`, { recursive: true });
const queue = [...catalog.fonts];
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let f = queue.pop(); f; f = queue.pop()) {
      const compiler = await createCompiler(
        await Bun.file(`.cache/fonts/${f.id}/${f.defaultFile}`).bytes(),
        { resolution: 256 },
      );
      const r = await compiler.compile("نكتب", { texture: `${f.id}.png` });
      const png = await shrink(r.png);
      bytes += png.length;
      await writeFile(`${out}/wall/${f.id}.json`, JSON.stringify(r.program));
      await writeFile(`${out}/wall/${f.id}.png`, png);
    }
  }),
);
// Read at build time by the Astro components for outlines and aspect ratios.
await mkdir("site/src/generated", { recursive: true });
await writeFile("site/src/generated/ink.json", JSON.stringify(index));
console.log(
  `Landing page: ${items.length + catalog.fonts.length} phrases, ${Math.round(bytes / 1024)} KB of time fields.`,
);
