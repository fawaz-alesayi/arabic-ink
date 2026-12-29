import { defineConfig } from "vite";
import { transformAsync } from "@babel/core";
import linker from "@angular/compiler-cli/linker/babel";
import react from "@vitejs/plugin-react";
import vue from "@vitejs/plugin-vue";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import solid from "vite-plugin-solid";
import { resolve } from "node:path";
export default defineConfig({
  // Shared by the Astro site, its framework examples and the browser checks.
  plugins: [
    // package.json marks the library free of side effects. The site’s own
    // entry scripts are nothing but side effects, so keep them.
    {
      name: "keep-site-scripts",
      transform(_, id) {
        if (id.startsWith(resolve("site/src")) && /\.ts(\?|$)/.test(id))
          return { moduleSideEffects: true };
        return undefined;
      },
    },
    // The demo, unlike an Angular CLI app, must run the Angular linker itself.
    {
      name: "link-angular",
      enforce: "pre",
      async transform(code, id) {
        if (
          !(id.includes("/@angular/") || id.endsWith("/adapters/angular.js")) ||
          !code.includes("ɵɵngDeclare")
        )
          return;
        const result = await transformAsync(code, {
          filename: id,
          configFile: false,
          babelrc: false,
          plugins: [linker],
        });
        return result?.code;
      },
    },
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
            `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Arabic Ink browser checks</title><style>body{font:16px system-ui;max-width:900px;margin:40px auto;padding:20px}button{padding:12px;margin:8px 8px 8px 0}pre{white-space:pre-wrap}</style><h1>Arabic Ink browser checks</h1><p>Runs real compiled-package WebGL, Canvas2D, React, Angular, Solid, Svelte, Vue, custom element and animation-engine checks. Use an isolated test browser. Keep this tab visible.</p><button id="run">Run checks</button><button id="reduced">Check reduced motion</button><pre id="result">Ready.</pre><script type="module">import * as tests from '/@fs/${resolve("tests/browser/probe.ts")}';const out=document.querySelector('#result');document.querySelector('#run').onclick=async()=>{out.textContent='Running…';try{const result={core:await tests.runCoreChecks(),context:await tests.runContextRestoreCheck(),frameworks:await tests.runFrameworkChecks(),element:await tests.runElementChecks(),recipes:await tests.runRecipeChecks()};out.textContent=JSON.stringify(result,null,2);document.title='PASS — Arabic Ink browser checks';}catch(error){out.textContent=String(error.stack||error);document.title='FAIL — Arabic Ink browser checks';}};document.querySelector('#reduced').onclick=async()=>{try{out.textContent=JSON.stringify(await tests.runReducedMotionCheck(),null,2);}catch(error){out.textContent=String(error.message);}};</script></html>`,
          );
        });
      },
    },
  ],
  resolve: {
    alias: [
      { find: /^arabic-ink$/, replacement: resolve("dist/index.js") },
      ...["react", "solid", "svelte", "vue", "angular", "element"].map(
        (name) => ({
          find: `arabic-ink/${name}`,
          replacement: resolve(`dist/adapters/${name}.js`),
        }),
      ),
      ...["gsap", "motion", "anime"].map((name) => ({
        find: `arabic-ink/recipes/${name}`,
        replacement: resolve(`dist/recipes/${name}.js`),
      })),
    ],
  },
  optimizeDeps: {
    exclude: ["@angular/core", "@angular/platform-browser", "@angular/common"],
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
  server: { strictPort: true, fs: { allow: [resolve(".")] } },
});
