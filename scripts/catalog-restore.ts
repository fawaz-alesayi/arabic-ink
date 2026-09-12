/** Restore the committed snapshot without silently advancing Google Fonts' revision. */
import { mkdir } from "node:fs/promises";
import type { CatalogFont } from "./catalog-sync";
const snapshot = (await Bun.file("site/public/catalog/index.json").json()) as {
  commit: string;
  fonts: CatalogFont[];
  [key: string]: unknown;
};
if (!/^[0-9a-f]{40}$/.test(snapshot.commit))
  throw new Error("Invalid pinned revision");
const fonts = snapshot.fonts;
for (const font of fonts) {
  if (!/^[a-z0-9]+$/.test(font.id)) throw new Error("Invalid family id");
  await mkdir(`.cache/fonts/${font.id}`, { recursive: true });
  for (const file of font.files) {
    if (file.filename.includes("/") || file.filename.includes(".."))
      throw new Error("Invalid font filename");
    file.path = `.cache/fonts/${font.id}/${file.filename}`;
    const local = Bun.file(file.path);
    const digest = (bytes: ArrayBuffer) =>
      new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
    if (
      (await local.exists()) &&
      digest(await local.arrayBuffer()) === file.sha256
    )
      continue;
    const url = `https://raw.githubusercontent.com/google/fonts/${snapshot.commit}/ofl/${font.id}/${encodeURIComponent(file.filename)}`;
    const response = await fetch(url);
    if (!response.ok)
      throw new Error(`${font.family}: HTTP ${response.status}`);
    const bytes = await response.arrayBuffer();
    if (digest(bytes) !== file.sha256)
      throw new Error(`${file.filename}: source checksum mismatch`);
    await Bun.write(local, bytes);
  }
  console.log(`Restored ${font.family}`);
}
await Bun.write(
  ".cache/catalog-source.json",
  JSON.stringify({ ...snapshot, fonts }, null, 2),
);
