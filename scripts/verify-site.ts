import { rm } from "node:fs/promises";
import { verifySEO } from "./verify-seo";
await rm("site/dist/_test", { recursive: true, force: true });
await verifySEO();
const catalog = await Bun.file("site/dist/catalog/index.json").json();
const hero = await Bun.file("site/dist/ink/hero.json").json();
if (
  hero.text !== "حبر عربي" ||
  hero.algorithm !== "cursive-v2" ||
  !(await Bun.file("site/dist/ink/" + hero.texture).exists())
)
  throw Error("Missing or stale landing page handwriting");
for (const font of catalog.fonts)
  if (!(await Bun.file(`site/dist/ink/wall/${font.id}.png`).exists()))
    throw Error(`${font.id} is missing from the wall of fonts`);
for (const lang of ["en", "ar"]) {
  const folder = lang === "ar" ? "ar/" : "";
  for (const page of ["index", "fonts", "integrations"]) {
    const html = await Bun.file(`site/dist/${folder}${page}.html`).text();
    if (
      !html.includes(`lang="${lang}"`) ||
      !html.includes('class="language"') ||
      (lang === "ar" && !html.includes('dir="rtl"'))
    )
      throw Error(`Missing language switch or direction in ${folder}${page}`);
    if (
      page === "integrations" &&
      (!html.includes("arabic-ink/element") ||
        !html.includes("arabic-ink/angular"))
    )
      throw Error("Missing integration snippets");
    if (page === "fonts" && !html.includes('value="lam-lifted"'))
      throw Error("Missing pen style example");
    if (!html.includes('type="module"') || !html.includes("modulepreload"))
      throw Error(`${folder}${page} lost its script`);
  }
}
let assets = 0;
for (const font of catalog.fonts) {
  if (!font.verified) throw new Error(`${font.id} has not been audited`);
  for (const id of [
    "lam",
    "lam-lifted",
    "lam-isolated",
    "joins-lifted",
    "joins",
    "joins-early",
    "joins-glyph",
    "specimen",
    "extended",
    ...Array.from({ length: 5 }, (_, i) => `forms-${i}`),
  ]) {
    const base = `site/dist/catalog/${font.id}/${id}`;
    for (const suffix of [".json", ".png", ".debug.json", ".svg"])
      if (!(await Bun.file(base + suffix).exists()))
        throw new Error(
          `Missing ${base + suffix}; restore and compile the catalog first`,
        );
    assets++;
  }
  if (!(await Bun.file(`site/dist/licenses/${font.id}.txt`).exists()))
    throw new Error(`Missing ${font.id} license`);
}
console.log(
  `Site verified: ${catalog.fonts.length} families, ${assets} specimens, licenses present, local test fixtures excluded.`,
);
