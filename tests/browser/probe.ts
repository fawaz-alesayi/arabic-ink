import {
  createInkScene,
  loadInk,
  bindInk,
  type InkAsset,
  type InkController,
} from "arabic-ink";
import type { ExampleMount } from "../../site/examples/types";
import { gsapInk } from "arabic-ink/recipes/gsap";
import { motionInk } from "arabic-ink/recipes/motion";
import { animeInk } from "arabic-ink/recipes/anime";
function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const frame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
async function until(predicate: () => boolean) {
  const start = performance.now();
  while (!predicate()) {
    if (performance.now() - start > 5000)
      throw new Error("Browser assertion timed out");
    await frame();
  }
}
function pixels(canvas: HTMLCanvasElement, backend: string) {
  if (backend === "canvas2d")
    return canvas
      .getContext("2d")!
      .getImageData(0, 0, canvas.width, canvas.height).data;
  const gl = canvas.getContext("webgl2")!,
    bytes = new Uint8Array(canvas.width * canvas.height * 4);
  gl.readPixels(
    0,
    0,
    canvas.width,
    canvas.height,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    bytes,
  );
  return bytes;
}
const hash = (bytes: Uint8Array | Uint8ClampedArray) => {
  let h = 2166136261;
  for (const b of bytes) h = Math.imul(h ^ b, 16777619);
  return h >>> 0;
};
const alphaSum = (bytes: Uint8Array | Uint8ClampedArray) => {
  let sum = 0;
  for (let i = 3; i < bytes.length; i += 4) sum += bytes[i]!;
  return sum;
};
const ownCanvas = (host: HTMLElement, asset: InkAsset) => {
  const c = document.createElement("canvas");
  c.width = asset.program.width;
  c.height = asset.program.height;
  c.style.width = `${c.width}px`;
  c.style.height = `${c.height}px`;
  host.append(c);
  return c;
};
export async function runCoreChecks() {
  const asset = await loadInk("/_test/word.json"),
    host = document.createElement("div");
  host.style.cssText =
    "position:fixed;inset:0;background:white;z-index:1000;overflow:auto";
  document.body.append(host);
  const results: Record<string, unknown>[] = [];
  try {
    for (const renderer of ["webgl", "canvas"] as const) {
      const canvas = ownCanvas(host, asset),
        scene = createInkScene(canvas, { renderer, pixelRatio: 1 });
      scene.resize(asset.program.width, asset.program.height, 1);
      const c = scene.add(asset, { color: [0, 0, 0, 1] });
      let middle = 0,
        finalErrors = 0,
        emptyAlpha = -1,
        fullAlpha = 0;
      const sums: number[] = [];
      for (const phase of [0, 0.1, 0.5, 0.9, 1, 0.5, 0.1, 0.5]) {
        c.seek(phase);
        scene.render();
        const bytes = pixels(canvas, scene.backend),
          sum = alphaSum(bytes);
        sums.push(sum);
        if (phase === 0) {
          emptyAlpha = sum;
          assert(sum === 0, `${renderer}: seek(0) is not empty`);
        }
        if (phase === 0.5) {
          const h = hash(bytes);
          if (middle)
            assert(
              h === middle,
              `${renderer}: reverse seek changed the 50% pixels`,
            );
          middle = h;
        }
        if (phase === 1) {
          fullAlpha = sum;
          for (let y = 0; y < asset.program.height; y++)
            for (let x = 0; x < asset.program.width; x++) {
              const source = (y * asset.program.width + x) * 4 + 2,
                target =
                  ((renderer === "webgl" ? asset.program.height - 1 - y : y) *
                    asset.program.width +
                    x) *
                    4 +
                  3;
              if (bytes[target] !== asset.pixels[source]) finalErrors++;
            }
          assert(
            finalErrors === 0,
            `${renderer}: ${finalErrors} final alpha mismatches`,
          );
        }
      }
      for (let i = 1; i < 5; i++)
        assert(sums[i]! >= sums[i - 1]!, `${renderer}: ink is not monotonic`);
      assert(
        sums[2]! > sums[1]! && sums[3]! > sums[2]!,
        `${renderer}: partial phases are static`,
      );
      c.setRect({ x: -10000, y: -10000, width: 100, height: 100 });
      scene.render();
      assert(scene.stats.drawCalls === 0, "Offscreen instance was not culled");
      c.destroy();
      assert(
        scene.stats.instances === 0 && scene.stats.textureBytes === 0,
        "Asset was not released",
      );
      scene.destroy();
      scene.destroy();
      canvas.remove();
      results.push({
        renderer,
        emptyAlpha,
        fullAlpha,
        finalErrors,
        reverseSeekHash: middle,
        monotonic: true,
        cleanup: true,
      });
    }
    const canvas = ownCanvas(host, asset),
      scene = createInkScene(canvas, { pixelRatio: 1 });
    for (let i = 0; i < 1024; i++)
      scene.add(asset, {
        rect: {
          x: (i % 32) * 10,
          y: Math.floor(i / 32) * 5,
          width: 10,
          height: 5,
        },
        progress: 0.7,
      });
    scene.render();
    assert(scene.stats.drawCalls === 1, "Shared instances were not batched");
    assert(
      scene.stats.textureBytes === asset.pixels.byteLength,
      "Texture was duplicated per instance",
    );
    results.push({
      sharedInstances: scene.stats.instances,
      drawCalls: scene.stats.drawCalls,
      textureBytes: scene.stats.textureBytes,
    });
    scene.destroy();
    return results;
  } finally {
    host.remove();
  }
}
export async function runFrameworkChecks() {
  const asset = await loadInk("/_test/word.json"),
    alternate = await loadInk("/_test/alternate.json");
  const loaders: Record<string, () => Promise<{ mountExample: ExampleMount }>> =
    {
      angular: () => import("../../site/examples/angular"),
      element: () => import("../../site/examples/element"),
      react: () => import("../../site/examples/react"),
      solid: () => import("../../site/examples/solid"),
      svelte: () => import("../../site/examples/svelte"),
      vue: () => import("../../site/examples/vue"),
    };
  const results: Record<string, unknown>[] = [],
    host = document.createElement("div");
  host.style.cssText =
    "position:fixed;left:0;top:0;width:640px;background:white;z-index:1000";
  document.body.append(host);
  try {
    for (const [framework, loader] of Object.entries(loaders)) {
      const { mountExample } = await loader();
      for (let iteration = 0; iteration < 3; iteration++) {
        let controller: InkController | undefined;
        const example = mountExample(host, asset, (c) => {
          controller = c;
        });
        try {
          await until(() => !!controller);
          await frame();
          const surface = host.querySelector("arabic-ink")?.shadowRoot ?? host;
          const canvas = surface.querySelector("canvas");
          assert(canvas && !canvas.hidden, `${framework}: no mounted canvas`);
          assert(
            host.textContent?.includes(asset.program.text),
            `${framework}: accessible source text is missing`,
          );
          controller!.seek(0.35);
          const partial = await new Promise<number>((resolve) =>
            requestAnimationFrame(() =>
              resolve(alphaSum(pixels(canvas!, "webgl2"))),
            ),
          );
          controller!.seek(1);
          const full = await new Promise<number>((resolve) =>
            requestAnimationFrame(() =>
              resolve(alphaSum(pixels(canvas!, "webgl2"))),
            ),
          );
          assert(
            partial > 0 && partial < full,
            `${framework}: adapter did not render a partial frame`,
          );
          const previous = controller;
          example.update(alternate);
          await until(() => controller !== previous);
          await frame();
          assert(
            host.textContent?.includes(alternate.program.text),
            `${framework}: asset text did not update`,
          );
          let disposed = false;
          try {
            previous!.seek(0);
          } catch {
            disposed = true;
          }
          assert(disposed, `${framework}: old controller was not disposed`);
          results.push({
            framework,
            iteration,
            partialAlpha: partial,
            fullAlpha: full,
            assetReplacement: true,
          });
        } finally {
          example.destroy();
          await frame();
        }
        assert(
          !host.querySelector("canvas, arabic-ink, arabic-ink-player"),
          `${framework}: unmount left a canvas behind`,
        );
      }
    }
    return results;
  } finally {
    host.remove();
  }
}
export async function runRecipeChecks() {
  const asset = await loadInk("/_test/word.json"),
    host = document.createElement("div");
  host.style.width = "640px";
  document.body.append(host);
  const canvas = ownCanvas(host, asset),
    fallback = document.createElement("span");
  fallback.textContent = asset.program.text;
  host.append(fallback);
  const view = bindInk(canvas, fallback, asset, { autoplay: false }),
    results: Record<string, unknown>[] = [];
  try {
    const gsap = gsapInk(view.controller, { duration: 0.2, paused: true });
    gsap.animation.progress(0.4);
    assert(
      Math.abs(view.controller.progress - 0.4) < 0.001,
      "GSAP scrub did not synchronize",
    );
    gsap.animation.play();
    await until(() => view.controller.progress === 1);
    gsap.dispose();
    results.push({ engine: "GSAP", scrub: true, completed: true });
    const motion = motionInk(view.controller, { duration: 0.2, paused: true });
    motion.animation.time = 0.08;
    await frame();
    assert(
      Math.abs(view.controller.progress - 0.4) < 0.03,
      "Motion scrub did not synchronize",
    );
    motion.animation.play();
    await until(() => view.controller.progress === 1);
    motion.dispose();
    results.push({ engine: "Motion", scrub: true, completed: true });
    const anime = animeInk(view.controller, { duration: 0.2, paused: true });
    anime.animation.seek(80);
    assert(
      Math.abs(view.controller.progress - 0.4) < 0.001,
      "Anime.js scrub did not synchronize",
    );
    anime.animation.play();
    await until(() => view.controller.progress === 1);
    anime.dispose();
    results.push({ engine: "Anime.js", scrub: true, completed: true });
    return results;
  } finally {
    view.destroy();
    host.remove();
  }
}
export async function runReducedMotionCheck() {
  assert(
    matchMedia("(prefers-reduced-motion: reduce)").matches,
    "Enable reduced-motion emulation before this check",
  );
  const asset = await loadInk("/_test/word.json"),
    host = document.createElement("div");
  document.body.append(host);
  const canvas = ownCanvas(host, asset),
    scene = createInkScene(canvas),
    c = scene.add(asset, { progress: 0 });
  try {
    c.play();
    assert(
      c.progress === 1 && !c.playing,
      "Native reduced motion did not finish immediately",
    );
    for (const factory of [gsapInk, motionInk, animeInk]) {
      const recipe = factory(c);
      assert(c.progress === 1 && !c.playing, "Recipe ignored reduced motion");
      await new Promise((resolve) => setTimeout(resolve, 100));
      assert(c.progress === 1, "A late frame rewound the finished text");
      recipe.dispose();
    }
    return { native: true, gsap: true, motion: true, anime: true };
  } finally {
    scene.destroy();
    host.remove();
  }
}

/** Exercise the browser's real context-loss extension, not mocked GL calls. */
export async function runContextRestoreCheck() {
  const asset = await loadInk("/_test/word.json"),
    host = document.createElement("div");
  document.body.append(host);
  const canvas = ownCanvas(host, asset),
    scene = createInkScene(canvas, { renderer: "webgl", pixelRatio: 1 });
  scene.resize(asset.program.width, asset.program.height, 1);
  const controller = scene.add(asset, { progress: 0.5 }),
    gl = canvas.getContext("webgl2")!,
    extension = gl.getExtension("WEBGL_lose_context");
  assert(extension, "Context-loss extension is unavailable");
  try {
    scene.render();
    const before = hash(pixels(canvas, "webgl2"));
    let lost = false,
      restored = false;
    canvas.addEventListener(
      "webglcontextlost",
      () => {
        lost = true;
      },
      { once: true },
    );
    canvas.addEventListener(
      "webglcontextrestored",
      () => {
        restored = true;
      },
      { once: true },
    );
    extension.loseContext();
    await until(() => lost);
    await frame();
    extension.restoreContext();
    await until(() => restored);
    controller.seek(0.5);
    scene.render();
    assert(
      hash(pixels(canvas, "webgl2")) === before,
      "Restored context changed the ink pixels",
    );
    return { contextRestored: true, pixelsPreserved: true };
  } finally {
    scene.destroy();
    host.remove();
  }
}

export async function runElementChecks() {
  const { defineArabicInk } = await import("arabic-ink/element");
  defineArabicInk();
  defineArabicInk();
  const node = document.createElement("arabic-ink");
  node.textContent = "بديل";
  node.setAttribute("src", "/_test/word.json");
  node.setAttribute("progress", "0.25");
  const events: string[] = [];
  for (const event of ["ink-ready", "ink-error"])
    node.addEventListener(event, () => events.push(event));
  try {
    document.body.append(node);
    node.setAttribute("src", "/_test/alternate.json");
    await until(() => events.length > 0);
    assert(events.join() === "ink-ready", "stale load or error");
    assert(
      node.controller?.progress === 0.25 &&
        node.shadowRoot?.textContent?.includes("نكتب بالعربية"),
      "wrong source or progress",
    );
    const old = node.controller;
    node.setAttribute("progress", "0.6");
    assert(
      node.controller === old && Number(old.progress) === 0.6,
      "seek recreated scene",
    );
    node.remove();
    assert(
      !node.controller && !node.shadowRoot?.querySelector("canvas"),
      "disconnect leaked view",
    );
    document.body.append(node);
    await until(() => events.length === 2);
    node.setAttribute("src", "/_test/word.png");
    await until(() => events.length === 3);
    assert(
      events[2] === "ink-error" &&
        node.shadowRoot?.querySelector("slot")?.assignedNodes()[0]
          ?.textContent === "بديل",
      "load error lost fallback",
    );
    node.setAttribute("src", "/_test/word.json");
    await until(() => events.length === 4);
    assert(events[3] === "ink-ready", "did not recover");
    return events;
  } finally {
    node.remove();
  }
}
