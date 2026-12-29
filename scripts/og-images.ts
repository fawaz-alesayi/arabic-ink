// Draws the two social preview cards from the library's own time fields: white
// where the ink has dried, gold where the pen has just been. Not part of the
// site build. Run catalog:restore first, then: bun scripts/og-images.ts
import sharp from "sharp";
import { createCompiler, openFont, shapeText } from "../src/compiler";

const out = process.argv[2] ?? "site/public";
const W = 1200,
  H = 630,
  // Drawn at twice the size, then reduced, so hard time edges come out smooth.
  S = 2;
type RGB = [number, number, number];
const lapis: RGB = [6, 24, 184],
  echoInk: RGB = [70, 92, 255],
  white: RGB = [255, 255, 255],
  gold: RGB = [255, 223, 34];
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));

const gulzar = await createCompiler(
  await Bun.file(".cache/fonts/gulzar/Gulzar-Regular.ttf").bytes(),
  { resolution: 1024 },
);
const face = await Bun.file(".cache/fonts/alyamama/Alyamama[wght].ttf").bytes();

/** Outlined text, so the card never depends on an installed font. */
async function line(
  text: string,
  size: number,
  x: number,
  y: number,
  anchor: "left" | "right",
  options: { wght?: number; tracking?: number } = {},
) {
  const font = await openFont(face, { wght: options.wght ?? 600 }),
    rtl = anchor === "right",
    k = size / font.face.upem;
  const { glyphs, width } = shapeText(font, text, {
    direction: rtl ? "rtl" : "ltr",
    language: rtl ? "ar" : "en",
  });
  const track = (options.tracking ?? 0) * size,
    left = rtl ? x - width * k : x;
  return glyphs
    .map(
      (g, i) =>
        `<path transform="translate(${left + g.x * k + i * track} ${y + g.y * k}) scale(${k} ${-k})" d="${font.glyphToPath(g.id)}"/>`,
    )
    .join("");
}

type Card = {
  file: string;
  text: string;
  /** Left, top and width of the lettering on the card. */
  x: number;
  y: number;
  width: number;
  /** Part of the writing that is still wet. */
  wet: [from: number, to: number];
  /** Earlier moments of the same stroke, fanned out behind it. */
  echoes: { count: number; dx: number; dy: number; lag: number };
  type: string;
};
async function draw(card: Card) {
  const { png, debug } = await gulzar.compile(card.text);
  if (debug.missingGlyphs || debug.coverage < 1)
    throw Error(`${card.text}: incomplete ink`);
  const { data, info } = await sharp(png)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const w = W * S,
    h = H * S,
    k = info.width / (card.width * S),
    pixels = Buffer.alloc(w * h * 3);
  for (let i = 0; i < pixels.length; i += 3) pixels.set(lapis, i);
  // A dot is a single touch of the pen: echoes repeat it whole or not at all.
  const marks = debug.strokes.filter((s) => s.kind === "mark"),
    isMark = (t: number) =>
      marks.some((s) => t >= s.start - 1e-4 && t <= s.end + 1e-4);
  const stamp = (
    dx: number,
    dy: number,
    until: number,
    ink: (t: number) => RGB,
    alpha: number,
  ) => {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const u = (x + 0.5 - (card.x + dx) * S) * k - 0.5,
          v = (y + 0.5 - (card.y + dy) * S) * k - 0.5,
          x0 = Math.floor(u),
          y0 = Math.floor(v);
        if (x0 < 0 || y0 < 0 || x0 >= info.width - 1 || y0 >= info.height - 1)
          continue;
        // Coverage is interpolated; time is weighted by it so edges keep their hue.
        let a = 0,
          t = 0;
        for (let j = 0; j < 4; j++) {
          const p = ((y0 + (j >> 1)) * info.width + x0 + (j & 1)) * 3,
            f =
              (j & 1 ? u - x0 : 1 - u + x0) *
              (j >> 1 ? v - y0 : 1 - v + y0) *
              (data[p + 2]! / 255);
          a += f;
          t += (f * (data[p]! * 256 + data[p + 1]!)) / 65535;
        }
        if (!a || (t / a > until && !isMark(t / a))) continue;
        const color = ink(t / a),
          at = (y * w + x) * 3;
        a = Math.min(1, a) * alpha;
        for (let c = 0; c < 3; c++)
          pixels[at + c] = pixels[at + c]! * (1 - a) + color[c]! * a;
      }
  };
  const { count, dx, dy, lag } = card.echoes;
  for (let n = count; n; n--)
    stamp(
      dx * n,
      dy * n,
      1 - lag * n,
      () => echoInk,
      0.5 * (1 - (n - 1) / count) ** 1.3,
    );
  const [from, to] = card.wet;
  stamp(
    0,
    0,
    1,
    (t) => {
      const wet = smooth((t - from) / (to - from));
      return white.map((c, i) => c + (gold[i]! - c) * wet) as RGB;
    },
    1,
  );
  const type = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${W} ${H}" fill="#fff">${card.type}</svg>`,
  );
  const composed = await sharp(pixels, {
    raw: { width: w, height: h, channels: 3 },
  })
    .composite([{ input: type }])
    .removeAlpha()
    .png()
    .toBuffer();
  const result = await sharp(composed)
    .resize(W, H, { kernel: "lanczos3" })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toFile(`${out}/${card.file}`);
  console.log(
    `${card.file}: ${result.width}x${result.height}, ${result.size} bytes`,
  );
}

await draw({
  file: "og.png",
  text: "حبر عربي",
  x: 150,
  y: 34,
  width: 880,
  wet: [0.52, 0.86],
  echoes: { count: 7, dx: 15, dy: 0, lag: 0.03 },
  type:
    (await line("Arabic", 96, 592, 508, "left", {
      wght: 700,
      tracking: -0.02,
    })) +
    (await line("Ink", 96, 592, 594, "left", { wght: 700, tracking: -0.02 })),
});
await draw({
  file: "og-ar.png",
  text: "حبر",
  x: 210,
  y: 26,
  width: 680,
  wet: [0.42, 0.9],
  echoes: { count: 9, dx: 24, dy: 0, lag: 0.03 },
  type:
    (await line("العربيّة", 70, 1144, 424, "right")) +
    (await line("كما يجري", 70, 1144, 502, "right")) +
    (await line("بها القلم", 70, 1144, 580, "right")),
});
