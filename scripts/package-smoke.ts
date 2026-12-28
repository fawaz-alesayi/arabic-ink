import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
const root = resolve(".");
const manifest = await Bun.file("package.json").json();
const tarball = resolve(".cache", `${manifest.name}-${manifest.version}.tgz`);
async function run(args: string[], cwd = root) {
  const child = Bun.spawn(args, { cwd, stdout: "inherit", stderr: "inherit" });
  if (await child.exited) throw new Error(`${args.join(" ")} failed`);
}
await run(["bun", "run", "check"]);
await run([
  "npm",
  "pack",
  "--ignore-scripts",
  "--pack-destination",
  ".cache",
  "--silent",
]);
const consumer = await mkdtemp(join(tmpdir(), "arabic-ink-consumer-"));
try {
  const source = manifest;
  await writeFile(
    join(consumer, "package.json"),
    JSON.stringify({
      name: "arabic-ink-smoke",
      private: true,
      type: "module",
      dependencies: {
        "arabic-ink": `file:${tarball}`,
        ...source.peerDependencies,
        "@angular/compiler": source.devDependencies["@angular/compiler"],
        "@angular/core": source.devDependencies["@angular/core"],
        rxjs: source.devDependencies.rxjs,
      },
      devDependencies: {
        "@types/node": "^25.5.0",
        "@types/react": source.devDependencies["@types/react"],
        typescript: source.devDependencies.typescript,
      },
    }),
  );
  await run(["bun", "install", "--ignore-scripts"], consumer);
  await writeFile(
    join(consumer, "smoke.ts"),
    `
import '@angular/compiler';
import * as angular from 'arabic-ink/angular';
import { defineArabicInk } from 'arabic-ink/element';
import * as core from 'arabic-ink';
import * as compiler from 'arabic-ink/compiler';
import * as react from 'arabic-ink/react';
import * as solid from 'arabic-ink/solid';
import * as svelte from 'arabic-ink/svelte';
import * as vue from 'arabic-ink/vue';
import * as gsap from 'arabic-ink/recipes/gsap';
import * as motion from 'arabic-ink/recipes/motion';
import * as anime from 'arabic-ink/recipes/anime';
import { readFile } from 'node:fs/promises';
const font = await readFile(${JSON.stringify(resolve("tests/fixtures/fonts/Amiri-Regular.ttf"))});
const result = await compiler.compileText(font, 'سلام', { resolution: 128, penStyle: 'lifted' });
const program: core.InkProgram = result.program;
if (!program.strokes || !result.png.length) throw new Error('Compiler did not emit ink');
defineArabicInk();
for (const value of [angular.ArabicInk, svelte.attachArabicInk,core.createInkScene, compiler.compileText, react.ArabicInk, solid.createArabicInk, svelte.arabicInk, vue.ArabicInk, gsap.gsapInk, motion.motionInk, anime.animeInk]) if (!value) throw new Error('Missing package export');
console.log('Fresh package: all entry points and compiler passed');
`,
  );
  const base = {
    target: "ES2022",
    lib: ["ES2023", "DOM", "DOM.Iterable"],
    strict: true,
    noEmit: true,
    skipLibCheck: false,
    types: ["node"],
  };
  for (const moduleResolution of ["Bundler", "NodeNext"]) {
    await writeFile(
      join(consumer, "tsconfig.json"),
      JSON.stringify({
        compilerOptions: {
          ...base,
          moduleResolution,
          module: moduleResolution === "NodeNext" ? "NodeNext" : "ESNext",
        },
        include: ["smoke.ts"],
      }),
    );
    await run(["bun", "run", "--bun", "tsc", "--noEmit"], consumer);
  }
  await run(["bun", "smoke.ts"], consumer);
  await run(
    [
      "bunx",
      "--bun",
      "--no-install",
      "arabic-ink",
      "--pen-style",
      "lifted",
      "--mark-timing",
      "stroke",
      "--font",
      resolve("tests/fixtures/fonts/Amiri-Regular.ttf"),
      "--text",
      "نكتب بالعربية",
      "--out",
      join(consumer, "public/hello"),
      "--debug",
    ],
    consumer,
  );
  const program = await Bun.file(join(consumer, "public/hello.json")).json();
  if (
    !program.strokes ||
    !(await Bun.file(join(consumer, "public/hello.png")).exists())
  )
    throw new Error("Installed CLI output is missing");
  const bare = await mkdtemp(join(tmpdir(), "arabic-ink-node-"));
  try {
    await Bun.write(
      join(bare, "package.json"),
      JSON.stringify({ name: "ink-node-smoke", private: true, type: "module" }),
    );
    await run(
      [
        "npm",
        "install",
        "--no-audit",
        "--no-fund",
        "--ignore-scripts",
        tarball,
      ],
      bare,
    );
    await run(
      [
        "npx",
        "--no-install",
        "arabic-ink",
        "--font",
        resolve("tests/fixtures/fonts/Amiri-Regular.ttf"),
        "--text",
        "نكتب بالعربية",
        "--mark-timing",
        "stroke",
        "--pen-style",
        "lifted",
        "--out",
        "hello",
      ],
      bare,
    );
    for (const ext of ["json", "png"]) {
      const a = await Bun.file(join(consumer, "public/hello." + ext)).bytes();
      const b = await Bun.file(join(bare, "hello." + ext)).bytes();
      if (!Buffer.from(a).equals(b))
        throw Error("Node and Bun output differs: " + ext);
    }
  } finally {
    await rm(bare, { recursive: true, force: true });
  }
  console.log(
    "Fresh npm and Bun installs, identical Node and Bun assets, strict Bundler/NodeNext declarations, all exports and CLI passed.",
  );
} finally {
  await rm(consumer, { recursive: true, force: true });
}
