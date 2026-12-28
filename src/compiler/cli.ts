#!/usr/bin/env node
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, dirname, basename } from "node:path";
import { compileText, type CompileOptions } from "./index";

const args = process.argv.slice(2);
if (args.includes("--help") || !args.length) {
  console.log(
    'arabic-ink --font font.ttf --text "نكتب بالعربية" --out public/hello [--resolution 256] [--axis wght=500] [--motion cursive|glyph] [--pen-style flowing|lifted] [--mark-timing stroke|part|word] [--debug]\nUse --text-file for multiline UTF-8 text. --out is a filename prefix, not a directory.',
  );
} else {
  try {
    const known = new Set([
      "--font",
      "--text",
      "--text-file",
      "--out",
      "--resolution",
      "--axis",
      "--debug",
      "--motion",
      "--pen-style",
      "--mark-timing",
    ]);
    const values = new Map<string, string[]>();
    for (let i = 0; i < args.length; i++) {
      const key = args[i]!;
      if (!known.has(key)) throw new Error(`Unknown option ${key}`);
      const value = key === "--debug" ? "true" : args[++i];
      if (!value || value.startsWith("--"))
        throw new Error(`Missing value for ${key}`);
      values.set(key, [...(values.get(key) ?? []), value]);
    }
    const get = (key: string) => values.get(key)?.[0];
    const font = get("--font"),
      out = get("--out");
    if (!font || !out) throw new Error("--font and --out are required");
    if (get("--text") !== undefined && get("--text-file"))
      throw new Error("Choose --text or --text-file, not both");
    const text =
      get("--text") ??
      (get("--text-file")
        ? await readFile(get("--text-file")!, "utf8")
        : undefined);
    if (text === undefined)
      throw new Error("--text or --text-file is required");
    const prefix = resolve(out),
      axes: Record<string, number> = {};
    for (const axis of values.get("--axis") ?? []) {
      const [tag, value] = axis.split("=");
      if (!tag || value === undefined) throw new Error("Use --axis tag=value");
      axes[tag] = Number(value);
    }
    const result = await compileText(await readFile(font), text, {
      resolution: Number(get("--resolution") ?? 256),
      axes,
      motion: (get("--motion") ?? "cursive") as NonNullable<
        CompileOptions["motion"]
      >,
      ...(get("--pen-style")
        ? {
            penStyle: get("--pen-style") as NonNullable<
              CompileOptions["penStyle"]
            >,
          }
        : {}),
      ...(get("--mark-timing")
        ? {
            markTiming: get("--mark-timing") as NonNullable<
              CompileOptions["markTiming"]
            >,
          }
        : {}),
      texture: `${basename(prefix)}.png`,
    });
    await mkdir(dirname(prefix), { recursive: true });
    await writeFile(`${prefix}.json`, JSON.stringify(result.program));
    await writeFile(`${prefix}.png`, result.png);
    if (get("--debug")) {
      await writeFile(`${prefix}.debug.json`, JSON.stringify(result.debug));
      await writeFile(`${prefix}.svg`, result.svg);
    }
    console.log(
      `Compiled ${result.program.strokes} inferred strokes, ${result.program.width}×${result.program.height}, ${result.png.length} texture bytes.`,
    );
    for (const diagnostic of result.program.diagnostics)
      console.warn(`${diagnostic.code}: ${diagnostic.message}`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
