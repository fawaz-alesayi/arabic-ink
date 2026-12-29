import { mkdir } from "node:fs/promises";
import { createCompiler, openFont } from "../src/compiler";
import { hasOutline, supportedLigatures } from "./ligatures";
import type { CatalogFont } from "./catalog-sync";

const root = "site/public/catalog";
const catalog = (await Bun.file(root + "/index.json").json()) as {
  fonts: CatalogFont[];
};
const manifest: Record<string, { ligatures: string[]; currencies: string[] }> =
  {};
const queue = [...catalog.fonts];
const currencyCodes = [0x20c1, 0x20c3, 0x20c4, 0xfdfc, 0x0890, 0x0891, 0x060b];
const compile = async () => {
  while (queue.length) {
    const font = queue.shift()!;
    const bytes = await Bun.file(
      `.cache/fonts/${font.id}/${font.defaultFile}`,
    ).bytes();
    const face = await openFont(bytes);
    const compiler = await createCompiler(bytes, { resolution: 256 });
    const samples = {
      ligatures: supportedLigatures(face),
      currencies: currencyCodes.filter((cp) => hasOutline(face, cp)),
    };
    const lists = { ligatures: [] as string[], currencies: [] as string[] };
    for (const group of ["ligatures", "currencies"] as const) {
      const folder = `${root}/${font.id}/${group}`;
      await mkdir(folder, { recursive: true });
      for (const cp of samples[group]) {
        const id = cp.toString(16).padStart(4, "0");
        const { program, debug, png, svg } = await compiler.compile(
          String.fromCodePoint(cp),
          { texture: id + ".png" },
        );
        if (
          !program.strokes ||
          debug.glyphs.length !== 1 ||
          debug.coverage < 0.999
        )
          throw Error(
            `${font.family} U+${id}: ${program.strokes} strokes, ${debug.coverage} coverage`,
          );
        const base = folder + "/" + id;
        await Promise.all([
          Bun.write(base + ".json", JSON.stringify(program)),
          Bun.write(base + ".png", png),
          Bun.write(base + ".debug.json", JSON.stringify(debug)),
          Bun.write(base + ".svg", svg),
        ]);
        lists[group].push(id);
        compiler.clearCache();
      }
    }
    manifest[font.id] = lists;
    console.log(font.id, lists.ligatures.length, lists.currencies.length);
  }
};
await Promise.all([compile(), compile(), compile()]);
await Bun.write(
  root + "/unicode.json",
  JSON.stringify(
    Object.fromEntries(catalog.fonts.map((f) => [f.id, manifest[f.id]])),
  ),
);
