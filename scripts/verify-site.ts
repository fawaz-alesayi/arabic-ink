import { rm } from "node:fs/promises";
await rm("site/dist/_test", { recursive: true, force: true });
const catalog = await Bun.file("site/dist/catalog/index.json").json();
const hero = await Bun.file("site/dist/examples/demo.json").json();
if (
  hero.text !== "نكتب" ||
  hero.algorithm !== "cursive-v2" ||
  !(await Bun.file("site/dist/examples/" + hero.texture).exists()) ||
  !(await Bun.file("site/dist/examples/demo.svg").exists())
)
  throw Error("Missing or stale handwriting demo");
for (const lang of ["en", "ar"]) {
  const folder = lang === "ar" ? "ar/" : "";
  for (const page of ["index", "integrations"]) {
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
    if (page === "index" && !html.includes('value="lam-lifted"'))
      throw Error("Missing pen style example");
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
