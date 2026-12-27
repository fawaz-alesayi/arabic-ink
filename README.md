# Arabic Ink

Arabic handwriting-like animation from font outlines. **Compile once, play anywhere.**

Arabic Ink shapes text with HarfBuzz, infers strokes with one geometry-based algorithm, and compiles the result into a reveal-time texture. The browser player has no runtime dependencies. It supports seeking, reverse scrubbing, pause/resume, looping, reduced motion and shared-canvas batching.

**Experimental 0.2.1** · [GitHub release](https://github.com/fawaz-alesayi/arabic-ink/releases/tag/v0.2.1) · MIT · distributed on GitHub, not npm.

```sh
bun add https://github.com/fawaz-alesayi/arabic-ink/releases/download/v0.2.1/arabic-ink-0.2.1.tgz
```

[Compare نكتب in Amiri](https://ink.accelerate.sa/?font=amiri&sample=joins#inspector). The pen follows ن into the upper arm of ك, lifts, then resumes at the fork and continues through ت and ب. Use the specimen menu to try earlier dots or compare the old glyph-by-glyph motion. [Watch the comparison](https://github.com/fawaz-alesayi/arabic-ink/releases/download/v0.2.1/arabic-ink-motion.mp4) · [ADAB measurements and limitations](docs/motion.md).

The live [font inspector](https://ink.accelerate.sa/) includes a pinned Google Fonts Arabic catalog, connected text, systematic joining-form sheets, stroke overlays, zoom and a concurrency benchmark. [Working integrations](https://ink.accelerate.sa/integrations.html) cover React, Solid, Svelte, Vue, GSAP, Motion and Anime.js.

## Important limit

An outline does not store pen order. This package produces an **inferred handwriting-like reveal**, not a guaranteed reconstruction of a calligrapher's strokes. It uses no hand-authored font profiles, but one shared algorithm does not make every decorative font's motion correct. Inspect the result before shipping it.

TTF, OTF, TTC, WOFF and WOFF2 vector fonts are accepted. Contextual forms, positioning and ligatures are shaped before inference. Color paints and bitmap-only glyphs are not reconstructed; color fonts use their single-color base outlines when available. Missing glyphs are errors by default, not silent font substitution.

## Source checkout

Use Bun 1.4 or newer:

```sh
bun install --frozen-lockfile
bun run check
# First run only: restore the pinned fonts and generate the inspector assets.
bun run catalog:restore
bun run catalog:compile
bun run dev
```

Catalog compilation takes several minutes and needs the font downloads. Ordinary unit tests and the small browser test runner do not need the full catalog.

The source package exports become usable after `bun run build`. A publish-ready local archive can be created with `bun pm pack`; this does not publish it.

## 1. Compile your text

```sh
bunx arabic-ink \
  --font ./fonts/YourFont.ttf \
  --text "نكتب بالعربية" \
  --out ./public/hello \
  --resolution 256 \
  --debug
```

From a built source checkout, substitute `bun dist/compiler/cli.js` for `bunx arabic-ink`. This creates `hello.json`, `hello.png`, and optional `hello.debug.json` / `hello.svg`. Only the first two are needed for playback. Keep the font's license with assets you redistribute. Do not assume that owning a font file grants redistribution rights.

The default is `--motion cursive --mark-timing part`. Use `--mark-timing stroke` for earlier marks or `word` to delay them until the word body is complete. Use `--motion glyph` for legacy word-level, glyph-local planning. The 0.2 player reads both formats; upgrade the player before serving new `cursive-v2` assets.

Use `--text-file` for multiline UTF-8 text and `--axis wght=500` for a variable font. The output is a **filename prefix**, not a directory.

```ts
import { readFile, writeFile } from "node:fs/promises";
import { compileText, createCompiler } from "arabic-ink/compiler";

const bytes = await readFile("./font.ttf");
const result = await compileText(bytes, "نكتب بالعربية", {
  resolution: 256,
  texture: "hello.png",
  motion: "cursive",
  markTiming: "part",
  axes: { wght: 500 }, // omit for a non-variable font
  language: "ar",
  direction: "rtl",
  features: { liga: 1 },
});
await writeFile("./public/hello.json", JSON.stringify(result.program));
await writeFile("./public/hello.png", result.png);

// Reuse analysis when compiling many strings in the same font:
const compiler = await createCompiler(bytes, { resolution: 256 });
const another = await compiler.compile("أثر القلم", { texture: "another.png" });
compiler.clearCache();
```

Compile trusted fonts in a build process. The input limits are not a sandbox for native font/image dependencies. Isolate compilation if accepting untrusted uploads.

## 2. Play it

```html
<div id="hello">نكتب بالعربية</div>
```

```ts
import { loadInk, mountInk } from "arabic-ink";

const host = document.querySelector<HTMLElement>("#hello");
if (!host) throw new Error("Missing host");
const asset = await loadInk("/hello.json"); // load once, share the result
const view = mountInk(host, asset, { autoplay: false });

view.controller.seek(0.35); // immediate, reversible, normalized 0–1
view.controller.play({ duration: 3000 }); // native duration: milliseconds
view.controller.pause();
view.controller.play({ duration: 3000, loop: true });

// On teardown: stops playback, releases GPU resources and restores host children.
view.destroy();
```

`mountInk()` owns the host's children while mounted. For framework-owned markup, use a framework adapter or `bindInk(canvas, fallback, asset, options)` instead. The fallback remains real text in the accessibility tree. Do not put a live region around animated text.

## Many concurrent instances

Use **one scene**, not hundreds of canvas components:

```ts
import { createInkScene, loadInk } from "arabic-ink";

const canvas = document.querySelector<HTMLCanvasElement>("#scene");
if (!canvas) throw new Error("Missing canvas");
const scene = createInkScene(canvas, { pixelRatio: 1 });
scene.resize(960, 540);
const asset = await loadInk("/hello.json");

for (let i = 0; i < 1000; i++) {
  const player = scene.add(asset, {
    rect: {
      x: (i % 40) * 24,
      y: Math.floor(i / 40) * 20,
      width: 22,
      height: 18,
    },
    progress: (i % 97) / 97,
  });
  player.play({ duration: 2400, loop: true });
}
// One texture and one instanced draw call for this shared asset.
scene.destroy();
```

All controllers share one animation scheduler. It stops when idle and pauses elapsed time while the document is hidden. WebGL2 batches by asset and culls offscreen rectangles. Cross-asset drawing order follows first asset insertion, not interleaved per-instance z-order. Canvas2D is a functional fallback, but its CPU cost is unsuitable for massive concurrency.

Texture memory is approximately `width × height × 4` bytes on the CPU and again on the GPU, per distinct asset. Asset bytes are separate from JavaScript bundle size. Share loaded assets; keep resolutions appropriate; split long text into smaller programs. A physical low-end device still needs its own performance test.

## Frameworks and animation engines

| Import                      | API                                              |
| --------------------------- | ------------------------------------------------ |
| `arabic-ink/react`          | `ArabicInk` component, `useArabicInk` hook       |
| `arabic-ink/solid`          | `createArabicInk` lifecycle primitive            |
| `arabic-ink/svelte`         | `arabicInk` action                               |
| `arabic-ink/vue`            | `ArabicInk` component, `useArabicInk` composable |
| `arabic-ink/recipes/gsap`   | `gsapInk`                                        |
| `arabic-ink/recipes/motion` | `motionInk`                                      |
| `arabic-ink/recipes/anime`  | `animeInk`                                       |

These are optional peer dependencies. The core never imports them. Install only the framework/engine you use. See [framework examples](docs/frameworks.md) and [animation recipes](docs/recipes.md).

## Data and control API

- `loadInk(url, { signal? })`: fetch and decode a compiled asset. It validates schema/dimensions and supports fetch cancellation. Cache its return value at your application level.
- `createInkScene(canvas, { renderer?, pixelRatio? })`: `renderer` is `auto`, `webgl` or `canvas`.
- `scene.add(asset, { rect?, color?, progress? })`: returns an `InkController`. Default progress is 1.
- `scene.resize(width, height, pixelRatio?)`: CSS-pixel coordinate space; backing-store dimensions reflect DPR.
- `scene.render()`: synchronously submit a frame. Normal controller changes coalesce into the next shared RAF.
- `scene.stats`: instance count, latest draw-call count, texture bytes and backend.
- `controller.seek(p)`: clamp finite progress to 0–1, pause native playback, schedule the requested frame.
- `controller.play({ duration?, loop?, ignoreReducedMotion?, onUpdate?, onComplete? })`: resume from the current position; replay from zero when already complete.
- `controller.setRect(rect)` / `setColor([r,g,b,a])`: normalized color channels, 0–1.
- `controller.destroy()` / `scene.destroy()`: idempotent cleanup. Do not operate a destroyed controller.

`InkProgram`, `InkAsset`, `InkController`, `InkScene`, `InkViewOptions`, compiler options and recipe options have TypeScript declarations. Browser imports are SSR-safe; actual scene creation requires the DOM.

## Layout and resolution

The compiler freezes text, line breaks, font axes and OpenType features. It does not reproduce browser line wrapping. Recompile when those inputs change. Scale the resulting rectangle uniformly to preserve proportions.

`resolution` is pixels per em. A value of 256 is appropriate for about 128 CSS-pixel text at 2× DPR. The debug SVG is vector; the animation field is not. High zoom exposes the field's pixels, not new stroke detail. Programs are limited to 4096 UTF-16 code units, 8192 pixels per dimension, and 16 megapixels. A GPU can impose a lower maximum texture dimension.

The bidi resolver uses Unicode 13 data from bidi-js. This is separate from HarfBuzz's shaping version. Vertical writing, dynamic reflow, multi-font fallback, color-layer reconstruction and continuous variable-axis animation are not supported.

## Tests and Google Fonts audit

```sh
bun run test               # Compiler, font formats, topology and playback units
bun run typecheck
bun run build              # ESM, declarations, dependency and gzip-size gate
bun run test:package       # Fresh Bun install, strict declarations, exports and CLI
bun run test:browser       # Local runner; use an isolated test browser
bun run catalog:restore   # Restore the committed snapshot, validating SHA-256
bun run catalog:sync      # Refresh and pin Google Fonts metadata/font sources
bun run catalog:compile   # Full catalog audit + verifier assets
bun run site:build
```

The September 12, 2026 snapshot includes 57 Arabic families, 106 source files and 168 default/individual-axis-endpoint cases. The audit checks Arabic cmap characters, joining contexts and selected contextual/mark/ligature fixtures. It does **not** enumerate every GSUB sequence or every combination of continuous variation axes. Mechanical coverage and visually acceptable motion are different outcomes.

See [architecture and limits](docs/architecture.md) and [verification results](docs/verification.md). Generated Google Fonts assets carry links to their upstream revision and OFL license. Catalog regeneration needs network access; ordinary unit tests use small checked-in, licensed font fixtures.

## License

MIT for this package. Font licenses and animation-engine licenses remain separate. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
