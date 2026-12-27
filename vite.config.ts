import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import vue from "@vitejs/plugin-vue";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import solid from "vite-plugin-solid";
import { resolve } from "node:path";
export default defineConfig({
  root: "site",
  plugins: [
    react({ include: /examples\/react\/.*\.[jt]sx$/ }),
    solid({ include: /examples\/solid\/.*\.[jt]sx$/ }),
    vue(),
    svelte(),
    {
      name: "local-browser-test-runner",
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url?.split("?")[0] !== "/__tests") return next();
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.setHeader("Cache-Control", "no-store");
          res.end(
            `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Arabic Ink browser checks</title><style>body{font:16px system-ui;max-width:900px;margin:40px auto;padding:20px}button{padding:12px;margin:8px 8px 8px 0}pre{white-space:pre-wrap}</style><h1>Arabic Ink browser checks</h1><p>Runs real compiled-package WebGL, Canvas2D, React, Solid, Svelte, Vue and animation-engine checks. Use an isolated test browser. Keep this tab visible.</p><button id="run">Run checks</button><button id="reduced">Check reduced motion</button><pre id="result">Ready.</pre><script type="module">import * as tests from '/@fs/${resolve("tests/browser/probe.ts")}';const out=document.querySelector('#result');document.querySelector('#run').onclick=async()=>{out.textContent='Running…';try{const result={core:await tests.runCoreChecks(),context:await tests.runContextRestoreCheck(),frameworks:await tests.runFrameworkChecks(),recipes:await tests.runRecipeChecks()};out.textContent=JSON.stringify(result,null,2);document.title='PASS — Arabic Ink browser checks';}catch(error){out.textContent=String(error.stack||error);document.title='FAIL — Arabic Ink browser checks';}};document.querySelector('#reduced').onclick=async()=>{try{out.textContent=JSON.stringify(await tests.runReducedMotionCheck(),null,2);}catch(error){out.textContent=String(error.message);}};</script></html>`,
          );
        });
      },
    },
  ],
  resolve: {
    alias: [
      { find: /^arabic-ink$/, replacement: resolve("dist/index.js") },
      ...["react", "solid", "svelte", "vue"].map((name) => ({
        find: `arabic-ink/${name}`,
        replacement: resolve(`dist/adapters/${name}.js`),
      })),
      ...["gsap", "motion", "anime"].map((name) => ({
        find: `arabic-ink/recipes/${name}`,
        replacement: resolve(`dist/recipes/${name}.js`),
      })),
    ],
  },
  optimizeDeps: {
    include: [
      "react",
      "react-dom/client",
      "solid-js",
      "solid-js/web",
      "svelte",
      "vue",
      "gsap",
      "motion",
      "animejs",
    ],
  },
  server: {
    host: "127.0.0.1",
    port: 4333,
    strictPort: true,
    fs: { allow: [resolve(".")] },
  },
  build: {
    outDir: "dist",
    sourcemap: false,
    rollupOptions: {
      input: {
        main: resolve("site/index.html"),
        arabic: resolve("site/ar/index.html"),
        arabicExamples: resolve("site/ar/integrations.html"),
        integrations: resolve("site/integrations.html"),
      },
    },
  },
});
