import { readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import vite from "./vite.config";

// Preload each page's modules, and hash inline scripts into the response header.
const finish = {
  name: "preload-and-hash",
  hooks: {
    "astro:build:done": async ({ dir }: { dir: URL }) => {
      const root = fileURLToPath(dir);
      const hashes = new Set<string>();
      for (const file of await readdir(root, { recursive: true })) {
        if (!file.endsWith(".html")) continue;
        let html = await readFile(root + file, "utf8");
        // Fetch the whole static import graph at once instead of level by level.
        const modules = new Set<string>();
        const visit = async (path: string) => {
          if (modules.has(path)) return;
          modules.add(path);
          const code = await readFile(root + path.slice(1), "utf8");
          for (const [, next] of code.matchAll(/from"\.\/([^"]+)"/g))
            await visit(`/assets/${next}`);
        };
        for (const [, src] of html.matchAll(
          /<script type="module" src="([^"]+)"/g,
        ))
          await visit(src!);
        html = html.replace(
          "</title>",
          `</title>${[...modules].map((m) => `<link rel="modulepreload" href="${m}">`).join("")}`,
        );
        await writeFile(root + file, html);
        for (const [, attributes, body] of html.matchAll(
          /<script([^>]*)>([\s\S]*?)<\/script>/g,
        ))
          if (body && !/\bsrc=|ld\+json/.test(attributes!))
            hashes.add(
              `'sha256-${createHash("sha256").update(body).digest("base64")}'`,
            );
      }
      const headers = await readFile(root + "_headers", "utf8");
      await writeFile(
        root + "_headers",
        headers.replace(
          "script-src 'self'",
          ["script-src 'self'", ...hashes].join(" "),
        ),
      );
    },
  },
};

export default defineConfig({
  root: "site",
  site: "https://ink.accelerate.sa",
  outDir: "site/dist",
  srcDir: "site/src",
  publicDir: "site/public",
  cacheDir: "node_modules/.astro",
  devToolbar: { enabled: false },
  // Emit integrations.html and ar/index.html for Cloudflare’s /integrations and /ar/ routes.
  build: { format: "preserve", assets: "assets", inlineStylesheets: "always" },
  server: { host: "127.0.0.1", port: 4333 },
  integrations: [finish],
  vite,
});
