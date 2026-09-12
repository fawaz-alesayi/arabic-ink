import { mkdir } from "node:fs/promises";
import type { CatalogFont } from "./catalog-sync";
const source = (await Bun.file(".cache/catalog-source.json").json()) as {
  fonts: CatalogFont[];
  [key: string]: unknown;
};
const selected = process.argv.slice(2).filter((x) => !x.startsWith("--"));
const queue = source.fonts.filter(
  (f) => !selected.length || selected.includes(f.id),
);
await mkdir(".cache/audit-logs", { recursive: true });
const failures: string[] = [];
await Promise.all(
  Array.from({ length: 3 }, async () => {
    while (queue.length) {
      const family = queue.shift()!;
      if (
        process.argv.includes("--resume") &&
        (await Bun.file(
          `site/public/catalog/${family.id}/report.json`,
        ).exists())
      )
        continue;
      const child = Bun.spawn(["bun", "scripts/catalog-family.ts", family.id], {
        stdout: "pipe",
        stderr: "pipe",
      });
      const [out, err, exit] = await Promise.all([
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
        child.exited,
      ]);
      await Bun.write(`.cache/audit-logs/${family.id}.log`, out + err);
      if (exit) {
        failures.push(family.id);
        console.error(`${family.family}: FAILED ${err.slice(-1200)}`);
      } else console.log(out.trim());
    }
  }),
);
const fonts = await Promise.all(
  source.fonts.map(async ({ files, ...font }) => {
    const file = Bun.file(`site/public/catalog/${font.id}/report.json`),
      report = (await file.exists()) ? await file.json() : undefined;
    return {
      ...font,
      files: files.map(({ path: _path, ...f }) => f),
      verified: !!report,
      summary: report
        ? {
            cases: report.cases.length,
            glyphChecks: report.cases.reduce(
              (n: number, c: { glyphs: number }) => n + c.glyphs,
              0,
            ),
            minimumCoverage: Math.min(
              ...report.cases.map(
                (c: { minimumCoverage: number }) => c.minimumCoverage,
              ),
            ),
            uncovered: report.cases.reduce(
              (n: number, c: { uncovered: unknown[] }) =>
                n + c.uncovered.length,
              0,
            ),
            noOutline: report.cases.reduce(
              (n: number, c: { noOutline: number[] }) => n + c.noOutline.length,
              0,
            ),
          }
        : null,
    };
  }),
);
await Bun.write(
  "site/public/catalog/index.json",
  JSON.stringify({ ...source, fonts, auditedAt: new Date().toISOString() }),
);
if (failures.length) {
  console.error(`Failed families: ${failures.join(", ")}`);
  process.exitCode = 1;
}
