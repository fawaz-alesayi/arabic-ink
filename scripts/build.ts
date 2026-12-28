import {
  mkdir,
  readdir,
  readFile,
  writeFile,
  rm,
  chmod,
  copyFile,
} from "node:fs/promises";
import { resolve, dirname, relative } from "node:path";
import { gzipSync } from "node:zlib";
await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });
// Preserve the module graph: every adapter imports the same scheduler/renderer,
// and downstream bundlers can tree-shake optional entry points independently.
const transpiler = new Bun.Transpiler({
  loader: "ts",
  target: "browser",
  minifyWhitespace: true,
});
const extensions = (text: string) =>
  text.replace(
    /(from\s*["'])(\.[^"']+)(["'])/g,
    (_, before: string, specifier: string, after: string) =>
      `${before}${/\.[cm]?js$/.test(specifier) ? specifier : specifier + ".js"}${after}`,
  );
async function emit(directory: string) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) {
      await emit(path);
      continue;
    }
    if (!path.endsWith(".ts") || path.endsWith(".d.ts")) continue;
    const target = `dist/${relative("src", path).replace(/\.ts$/, ".js")}`;
    await mkdir(dirname(target), { recursive: true });
    await writeFile(
      target,
      extensions(transpiler.transformSync(await readFile(path, "utf8"))),
    );
  }
}
await emit("src");
const types = Bun.spawn(
  ["bun", "node_modules/typescript/bin/tsc", "-p", "tsconfig.build.json"],
  { stdout: "inherit", stderr: "inherit" },
);
if (await types.exited) throw new Error("Declaration build failed");
async function fixDeclarations(directory: string) {
  for (const file of await readdir(directory, { withFileTypes: true })) {
    const path = `${directory}/${file.name}`;
    if (file.isDirectory()) await fixDeclarations(path);
    else if (file.name.endsWith(".d.ts")) {
      const text = await readFile(path, "utf8");
      await writeFile(
        path,
        text.replace(
          /(from\s+['"])(\.[^'"]+)(['"])/g,
          (_, before: string, specifier: string, after: string) =>
            `${before}${/\.[cm]?js$/.test(specifier) ? specifier : specifier + ".js"}${after}`,
        ),
      );
    }
  }
}
// Ship partial Ivy metadata for the consuming Angular application's linker.
// Keep the shared runtime emitted above rather than bundling a second copy.
const ngc = Bun.spawn(
  ["node", "node_modules/.bin/ngc", "-p", "tsconfig.angular.json"],
  { stdout: "inherit", stderr: "inherit" },
);
if (await ngc.exited) throw Error("Angular compilation failed");
for (const ext of ["js", "d.ts"])
  await copyFile(
    `.cache/angular/adapters/angular.${ext}`,
    `dist/adapters/angular.${ext}`,
  );
await fixDeclarations("dist");
// Bun.Transpiler drops the hashbang. Restore it for executable bin links,
// including bunx, not just direct "bun path/to/cli.js" invocations.
const cli = "dist/compiler/cli.js";
const entry = await readFile(cli, "utf8");
if (!entry.startsWith("#!"))
  await writeFile(cli, "#!/usr/bin/env node\n" + entry);
await chmod(cli, 0o755);
const files = new Map<string, string>();
async function visit(path: string) {
  if (files.has(path)) return;
  const text = await readFile(path, "utf8");
  files.set(path, text);
  for (const match of text.matchAll(/(?:from|import)\s*["'](\.[^"']+)["']/g))
    await visit(resolve(dirname(path), match[1]!));
}
await visit(resolve("dist/index.js"));
const source = [...files.values()].join("\n");
for (const dependency of [
  "harfbuzzjs",
  "sharp",
  "bidi-js",
  "wawoff2",
  "@angular/core",
  "react",
  "solid-js",
  "svelte",
  "vue",
  "gsap",
  "animejs",
  "motion",
])
  if (new RegExp(`(?:from|import)\\s*["']${dependency}["']`).test(source))
    throw new Error(`Core unexpectedly imports ${dependency}`);
const sizes = [...files].map(([path, contents]) => ({
  file: relative(resolve("dist"), path),
  bytes: Buffer.byteLength(contents),
  gzipBytes: gzipSync(contents).length,
}));
await mkdir(".cache", { recursive: true });
await writeFile(
  ".cache/measure-runtime.ts",
  'import * as ink from "../dist/index.js"; console.log(ink);',
);
const bundled = await Bun.build({
  entrypoints: [".cache/measure-runtime.ts"],
  target: "browser",
  format: "esm",
  minify: true,
});
if (!bundled.success)
  throw new AggregateError(bundled.logs, "Consumer bundle failed");
const bundledSource = await bundled.outputs[0]!.text();
if (
  !bundledSource.includes("webgl2") ||
  !bundledSource.includes("requestAnimationFrame")
)
  throw new Error("Consumer bundle omitted the renderer");
const report = {
  runtimeDependencies: 0,
  measurement:
    "All core exports retained in a small namespace consumer; includes the harness overhead.",
  files: sizes,
  moduleBytes: sizes.reduce((n, f) => n + f.bytes, 0),
  bytes: Buffer.byteLength(bundledSource),
  gzipBytes: gzipSync(bundledSource).length,
  assetsIncluded: false,
};
await mkdir(".cache", { recursive: true });
await writeFile(".cache/bundle-size.json", JSON.stringify(report, null, 2));
if (report.gzipBytes > 8192)
  throw new Error(`Core exceeded its 8 KiB gzip budget: ${report.gzipBytes}`);
const smoke = await import(new URL("../dist/index.js", import.meta.url).href);
if (
  typeof smoke.createInkScene !== "function" ||
  typeof smoke.loadInk !== "function"
)
  throw new Error("Built entry point is unusable");
console.log(
  `Built ESM + declarations. Core: ${report.bytes} bytes / ${report.gzipBytes} gzip bytes, zero runtime dependencies. Asset bytes are separate.`,
);
