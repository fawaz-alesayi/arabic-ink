import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToString as reactRender } from "react-dom/server";
import { createSSRApp, h } from "vue";
import { renderToString as vueRender } from "vue/server-renderer";
import { createRoot } from "solid-js";
import { compile } from "svelte/compiler";
import { render as svelteRender } from "svelte/server";
import { ArabicInk as ReactInk } from "../src/adapters/react";
import { ArabicInk as VueInk } from "../src/adapters/vue";
import { createArabicInk } from "../src/adapters/solid";
import type { InkAsset } from "../src";
const asset: InkAsset = {
  program: {
    schema: 1,
    algorithm: "topology-v1",
    text: "نكتب بالعربية",
    width: 1,
    height: 1,
    resolution: 96,
    texture: "unused-in-ssr.png",
    duration: 1000,
    strokes: 0,
    fontHash: "ssr-test",
    diagnostics: [],
  },
  pixels: new Uint8ClampedArray(4),
};
test("React SSR contains real fallback text and a hidden decorative canvas", () => {
  const html = reactRender(createElement(ReactInk, { asset }));
  expect(html).toContain(asset.program.text);
  expect(html).toContain('hidden=""');
  expect(html).toContain('aria-hidden="true"');
});
test("Vue SSR contains real fallback text without calling DOM APIs", async () => {
  const html = await vueRender(
    createSSRApp({ render: () => h(VueInk, { asset }) }),
  );
  expect(html).toContain(asset.program.text);
  expect(html).toContain("hidden");
});
test("Solid primitive is inert during SSR", () => {
  createRoot((dispose) => {
    const player = createArabicInk(
      () => undefined,
      () => undefined,
      () => asset,
    );
    expect(player()).toBeUndefined();
    dispose();
  });
});
test("Svelte example server-renders text; its attachment does not create a canvas context", async () => {
  const source = await Bun.file("site/examples/svelte/Example.svelte").text();
  const result = compile(source, {
    filename: "Example.svelte",
    generate: "server",
  });
  await Bun.write(".cache/svelte-ssr.mjs", result.js.code);
  const component = (
    await import(new URL("../.cache/svelte-ssr.mjs", import.meta.url).href)
  ).default;
  const html = svelteRender(component, {
    props: {
      initialAsset: asset,
      ready: () => {
        throw new Error("onReady ran during SSR");
      },
    },
  });
  expect(html.body).toContain(asset.program.text);
  expect(html.body).toContain("data-ink-fallback");
  expect(html.body).toContain("hidden");
});

test("element registration is safe on the server, including repeated imports", async () => {
  const { defineArabicInk } = await import("../src/adapters/element");
  expect(() => {
    defineArabicInk();
    defineArabicInk();
  }).not.toThrow();
});
