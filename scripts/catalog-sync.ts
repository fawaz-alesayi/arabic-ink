import { mkdir } from "node:fs/promises";
import { join } from "node:path";

type Family = {
  family: string;
  subsets: string[];
  category: string;
  designers: string[];
  axes: { tag: string; min: number; max: number; defaultValue: number }[];
  lastModified: string;
  fonts: Record<string, unknown>;
  colorCapabilities: string[];
};
export type CatalogFont = {
  id: string;
  family: string;
  category: string;
  designers: string[];
  lastModified: string;
  color: boolean;
  axes: Family["axes"];
  license: string;
  source: string;
  defaultFile: string;
  files: {
    filename: string;
    style: string;
    weight: number;
    path: string;
    sha256: string;
  }[];
};
const metadataUrl = "https://fonts.google.com/metadata/fonts";
const metadata = (await (await fetch(metadataUrl)).json()) as {
  familyMetadataList: Family[];
};
const families = metadata.familyMetadataList.filter((f) =>
  f.subsets.includes("arabic"),
);
const commit = (
  (await (
    await fetch("https://api.github.com/repos/google/fonts/commits/main", {
      headers: { "User-Agent": "arabic-ink-font-verifier" },
    })
  ).json()) as { sha: string }
).sha;
if (!commit) throw new Error("Could not pin the Google Fonts source revision");
await mkdir(".cache/fonts", { recursive: true });
await mkdir("site/public/licenses", { recursive: true });
const fonts: CatalogFont[] = [];
const queue = [...families];
await Promise.all(
  Array.from({ length: 6 }, async () => {
    while (queue.length) {
      const f = queue.shift();
      if (!f) break;
      const id = f.family.toLowerCase().replace(/[^a-z0-9]/g, "");
      const base = `https://raw.githubusercontent.com/google/fonts/${commit}/ofl/${id}`;
      const response = await fetch(`${base}/METADATA.pb`);
      if (!response.ok)
        throw new Error(`${f.family}: metadata ${response.status}`);
      const pb = await response.text();
      const license = /license: "([^"]+)"/.exec(pb)?.[1] ?? "unknown";
      if (license !== "OFL")
        throw new Error(`Review ${f.family} license: ${license}`);
      const licenseResponse = await fetch(`${base}/OFL.txt`);
      if (!licenseResponse.ok)
        throw new Error(`Missing license for ${f.family}`);
      await Bun.write(
        `site/public/licenses/${id}.txt`,
        await licenseResponse.text(),
      );
      await mkdir(`.cache/fonts/${id}`, { recursive: true });
      const files: CatalogFont["files"] = [];
      for (const match of pb.matchAll(/fonts \{([\s\S]*?)\n\}/g)) {
        const block = match[1] ?? "";
        const filename = /filename: "([^"]+)"/.exec(block)?.[1];
        if (!filename) throw new Error(`Missing filename for ${f.family}`);
        const weight = Number(/weight: (\d+)/.exec(block)?.[1] ?? 400);
        const style = /style: "([^"]+)"/.exec(block)?.[1] ?? "normal";
        const path = join(".cache/fonts", id, filename);
        {
          // Refresh bytes at the newly pinned revision; do not reuse a different revision’s cache.
          const r = await fetch(`${base}/${encodeURIComponent(filename)}`);
          if (!r.ok) throw new Error(`${filename}: ${r.status}`);
          await Bun.write(path, await r.arrayBuffer());
        }
        const sha256 = new Bun.CryptoHasher("sha256")
          .update(await Bun.file(path).arrayBuffer())
          .digest("hex");
        files.push({ filename, weight, style, path, sha256 });
      }
      const normal = files
        .filter((file) => file.style === "normal")
        .sort((a, b) => Math.abs(a.weight - 400) - Math.abs(b.weight - 400));
      const defaultFile = normal[0]?.filename ?? files[0]?.filename;
      if (!defaultFile) throw new Error(`No fonts for ${f.family}`);
      fonts.push({
        id,
        family: f.family,
        category: f.category,
        designers: f.designers,
        lastModified: f.lastModified,
        color: !!f.colorCapabilities.length,
        axes: f.axes,
        license,
        source: `https://github.com/google/fonts/tree/${commit}/ofl/${id}`,
        defaultFile,
        files,
      });
      console.log(
        `${fonts.length}/${families.length} ${f.family}: ${files.length} font files`,
      );
    }
  }),
);
fonts.sort((a, b) => a.family.localeCompare(b.family));
const result = {
  schema: 1,
  fetchedAt: new Date().toISOString(),
  source: metadataUrl,
  commit,
  count: fonts.length,
  fonts,
};
await Bun.write(".cache/catalog-source.json", JSON.stringify(result, null, 2));
await Bun.write("site/public/catalog/index.json", JSON.stringify(result));
console.log(
  `Pinned ${fonts.length} Arabic families, ${fonts.reduce((n, f) => n + f.files.length, 0)} font files at ${commit}`,
);
