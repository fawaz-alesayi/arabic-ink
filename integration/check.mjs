// Run with Node 24 after test:package. Never uses a personal browser or user profile.
import { mkdtemp, rm, cp, readFile, mkdir } from "node:fs/promises";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { version } = JSON.parse(await readFile("package.json", "utf8"));
const tarball = resolve(`.cache/arabic-ink-${version}.tgz`);
const work = await mkdtemp(join(tmpdir(), "arabic-ink-hosts-"));
const env = {
  ...process.env,
  CI: "1",
  NG_CLI_ANALYTICS: "false",
  NUXT_TELEMETRY_DISABLED: "1",
  NEXT_TELEMETRY_DISABLED: "1",
  ASTRO_TELEMETRY_DISABLED: "1",
  HOST: "127.0.0.1",
};
async function run(cwd, ...args) {
  const job = spawn(args[0], args.slice(1), { cwd, env, stdio: "inherit" });
  const [code] = await once(job, "exit");
  assert.equal(code, 0, args.slice(0, 2).join(" "));
}
const hosts = [
  ["next", "next build --webpack", "next start -H 127.0.0.1 -p", true],
  ["nuxt", "nuxt build", "node .output/server/index.mjs", true],
  [
    "kit",
    "vite build",
    "vite preview --strictPort --host 127.0.0.1 --port",
    true,
  ],
  ["solid", "", "vite --strictPort --host 127.0.0.1 --port", true],
  [
    "angular",
    "ng build",
    "python3 -m http.server --bind 127.0.0.1 --directory dist/browser",
    false,
  ],
  [
    "misc",
    "astro build",
    "python3 -m http.server --bind 127.0.0.1 --directory dist",
    true,
  ],
  ["misc", "", "vite --strictPort --host 127.0.0.1 --port", false],
];
const install = [
  "npm",
  "install",
  "--ignore-scripts",
  "--no-audit",
  "--no-fund",
];
let browser;
try {
  await run(work, ...install, "playwright-core@1.66.1");
  const { chromium } = createRequire(join(work, "package.json"))(
    "playwright-core",
  );
  browser = await chromium.launch({
    executablePath: process.env.INK_CHROMIUM,
    args: ["--enable-unsafe-swiftshader"],
  });
  const installed = new Set();
  for (const [index, [name, build, command, ssr]] of hosts.entries()) {
    const cwd = join(work, name),
      port = Number(process.env.INK_PORT || 4710) + index;
    const dir = join(cwd, name === "kit" ? "static" : "public");
    if (!installed.has(name)) {
      await cp("integration/" + name, cwd, { recursive: true });
      await mkdir(dir, { recursive: true });
      await run(cwd, ...install, tarball);
      await run(
        cwd,
        "node",
        "node_modules/arabic-ink/dist/compiler/cli.js",
        "--font",
        resolve("tests/fixtures/fonts/Amiri-Regular.ttf"),
        "--text",
        "نكتب بالعربية",
        "--out",
        join(dir, "primary"),
      );
      installed.add(name);
    }
    if (build) await run(cwd, ...("node_modules/.bin/" + build).split(" "));
    const [exe, ...args] = command.split(" ");
    if (exe !== "node") args.push(String(port));
    const server = spawn(
      ["python3", "node"].includes(exe) ? exe : "node_modules/.bin/" + exe,
      args,
      { cwd, env: { ...env, PORT: String(port) }, stdio: "inherit" },
    );
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error" || /hydration (failed|mismatch)/i.test(m.text()))
        errors.push(m.text());
    });
    try {
      const url =
        `http://127.0.0.1:${port}/` +
        (name === "misc" && !ssr ? "qwik.html" : "");
      for (let i = 0; i < 100; i++) {
        assert.equal(server.exitCode, null, "Server exited");
        if (
          await fetch(url)
            .then((r) => r.ok)
            .catch(() => false)
        )
          break;
        await delay(100);
      }
      const response = await page.goto(url);
      assert(response.ok());
      if (ssr)
        assert(
          (await response.text()).includes("نكتب بالعربية"),
          name + " missing server text",
        );
      const canvases = page.locator("canvas:not([hidden])");
      const count = name === "misc" && ssr ? 5 : 1;
      await canvases
        .nth(count - 1)
        .waitFor({ state: "visible", timeout: 15000 });
      assert.equal(await canvases.count(), count);
      assert(
        await canvases.evaluateAll((nodes) =>
          nodes.every(
            (n) =>
              n.width > 0 &&
              n.height > 0 &&
              n.getAttribute("aria-hidden") === "true" &&
              n.parentElement.textContent.includes("نكتب بالعربية"),
          ),
        ),
      );
      assert.deepEqual(errors, []);
      console.log(
        "PASS:",
        name === "misc"
          ? ssr
            ? "Astro, Lit, Preact, Alpine, HTMX"
            : "Qwik"
          : name,
      );
    } finally {
      await page.close();
      server.kill();
      if (server.exitCode === null && server.signalCode === null)
        await once(server, "exit");
    }
  }
} finally {
  await browser?.close();
  await rm(work, { recursive: true, force: true });
}
