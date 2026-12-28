# Arabic Ink

[العربية](README.ar.md)

Animate Arabic text on the web using your own font. Arabic Ink draws from right to left, follows joins across letters, and lets you choose when the dots appear.

[Try 57 fonts](https://ink.accelerate.sa/#inspector) · [See framework examples](https://ink.accelerate.sa/integrations.html) · [Download v0.4.0](https://github.com/fawaz-alesayi/arabic-ink/releases/tag/v0.4.0)

## When to use it

Use Arabic Ink for a heading, invitation, title sequence or other short text you know in advance. You compile the font and text locally with Node.js or Bun. Your site serves two files: a JSON description and a PNG that tells the player when to reveal each pixel. You don’t need to ship the font or install an animation library for playback.

The layout is fixed. If the wording, font settings or line breaks change, compile it again. For editable text or paragraphs that need to wrap as the screen changes, use ordinary HTML text.

**The strokes are estimates.** Fonts describe the finished shapes, not how a person wrote them. Inspect the motion before shipping, especially with decorative letters and overlapping strokes.

## Quick start

Use Node.js 22.22.3 or newer and a browser project with a bundler such as Vite. Only the build step needs Node. You can also compile with Bun 1.4+ using `bunx --bun arabic-ink`.

### 1. Install and compile

Replace `./font.ttf` with a font that covers the text.

```sh
npm install https://github.com/fawaz-alesayi/arabic-ink/releases/download/v0.4.0/arabic-ink-0.4.0.tgz
npx arabic-ink --font ./font.ttf \
  --text "نكتب بالعربية" --out ./public/hello
```

Keep `hello.json` and `hello.png` together. The `--out` argument is a filename prefix. Use `--debug` to also save the original outlines as SVG and the estimated paths as debug JSON.

### 2. Keep the text in your HTML

```html
<h1 id="hello" lang="ar" dir="rtl">نكتب بالعربية</h1>
```

### 3. Play the animation

Run this in your browser entry module after the heading exists:

```js
import { loadInk, mountInk } from "arabic-ink";

const asset = await loadInk("/hello.json");
const host = document.querySelector("#hello");
const view = mountInk(host, asset, { duration: 3000 });
```

The heading stays readable while the files load. The player keeps text available to screen readers and shows the finished phrase immediately for visitors who prefer reduced motion. Call `view.destroy()` when removing the heading.

To build timeline controls, use `view.controller.pause()`, `view.controller.seek(0.5)` and `view.controller.play({ duration: 3000 })`. Seeking pauses playback; progress runs from 0 to 1. Durations in the native player are milliseconds.

`mountInk()` manages the host’s children while mounted. If your framework owns the markup, use a [framework adapter](#frameworks-and-animation-engines) or `bindInk(canvas, fallback, asset, options)`.

## Choose how the pen moves

Compare **سلام** in Amiri: [continue into the lām](https://ink.accelerate.sa/?font=amiri&sample=lam#inspector) or [lift before it](https://ink.accelerate.sa/?font=amiri&sample=lam-lifted#inspector). In both versions the alif starts from above. Try [لا on its own](https://ink.accelerate.sa/?font=amiri&sample=lam-isolated#inspector) too.

- `--pen-style flowing` (default) follows the join up the lām and retraces it to finish the bowl.
- `--pen-style lifted` lifts at the junction and starts the lām from above. It also changes how the pen enters some long branches, such as the arm of ك in [نكتب](https://ink.accelerate.sa/?font=amiri&sample=joins-lifted#inspector).

The styles can look identical if the font has no clear fork. Choose the style and dot timing independently when compiling. To offer a switch during playback, compile two versions with different output names and load the one you want. The player and file format haven’t changed.

### Choose when to add dots

[Step through نكتب in Amiri with the default style](https://ink.accelerate.sa/?font=amiri&sample=joins#inspector). The first stroke carries ن into the upper arm of ك. The pen lifts and returns to the fork, then continues through ت and ب. The connected word takes more than one stroke.

| CLI flag                       | When the pen adds marks                                      |
| ------------------------------ | ------------------------------------------------------------ |
| `--mark-timing part` (default) | After each connected group of letters                        |
| `--mark-timing stroke`         | After the first stroke that touches the corresponding letter |
| `--mark-timing word`           | After the body of the whole word                             |

[Watch both styles alongside 0.2.1](https://github.com/fawaz-alesayi/arabic-ink/releases/download/v0.3.0/arabic-ink-0.3.0.mp4) or [read how we used ADAB recordings to calibrate timing](docs/motion.md). These choices describe different writing habits, not a single correct order.

The default `--motion cursive` plans across glyph boundaries. Use `--motion glyph` to reproduce the 0.1 behavior. Omit `--pen-style` in glyph mode. Players from 0.2 onward read both formats.

## Compile from TypeScript

Use a trusted TTF, OTF, TTC, WOFF or WOFF2 file. The compiler shapes contextual letters and ligatures with HarfBuzz. Missing glyphs cause an error by default. Color fonts use their single-color base outlines; bitmap-only glyphs aren’t supported. Check your font license before publishing.

In the CLI, use `--text-file` for multiline UTF-8 input or `--axis wght=500` for a variable font. The equivalent compiler options are shown below.

```ts
import { readFile, writeFile } from "node:fs/promises";
import { compileText, createCompiler } from "arabic-ink/compiler";

const bytes = await readFile("./font.ttf");
const result = await compileText(bytes, "نكتب بالعربية", {
  resolution: 256,
  texture: "hello.png",
  motion: "cursive",
  penStyle: "lifted",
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

Use the native adapter for React (including Next.js), Vue (Nuxt), Svelte (SvelteKit), Solid (SolidStart) or Angular. For plain HTML, Astro and other frameworks that support custom elements, register the Web Component once in your browser entry point:

```js
import { defineArabicInk } from "arabic-ink/element";
defineArabicInk();
```

```html
<arabic-ink src="/hello.json" duration="3000" lang="ar" dir="rtl">
  نكتب بالعربية
</arabic-ink>
```

The text is readable before the player loads and if loading fails. Set `progress="0.5"` to pause halfway, or add `loop` to repeat. See the [live examples](https://ink.accelerate.sa/integrations.html) and [SSR patterns](docs/frameworks.md#server-rendering-and-hydration).

| Import                      | API                                                     |
| --------------------------- | ------------------------------------------------------- |
| `arabic-ink/angular`        | Standalone `ArabicInk` component                        |
| `arabic-ink/element`        | `defineArabicInk()` registers `<arabic-ink>`            |
| `arabic-ink/react`          | `ArabicInk` component, `useArabicInk` hook              |
| `arabic-ink/solid`          | `createArabicInk` lifecycle primitive                   |
| `arabic-ink/svelte`         | `attachArabicInk` attachment, legacy `arabicInk` action |
| `arabic-ink/vue`            | `ArabicInk` component, `useArabicInk` composable        |
| `arabic-ink/recipes/gsap`   | `gsapInk`                                               |
| `arabic-ink/recipes/motion` | `motionInk`                                             |
| `arabic-ink/recipes/anime`  | `animeInk`                                              |

The frameworks and animation engines are optional peer dependencies. The core never imports them. Install only the framework/engine you use. See [framework examples](docs/frameworks.md) and [animation recipes](docs/recipes.md).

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

## Run the source checkout

Building the library itself uses Bun 1.4+ and the Angular compiler. We test the checkout on Node 24.21.0 with npm. Consumers do not need the Angular compiler to use the core player.

```sh
bun install --frozen-lockfile
bun run check
# To run the full site, restore the pinned fonts and build the samples:
bun run catalog:restore
bun run catalog:compile
bun run dev
```

The catalog takes several minutes to compile. Unit tests use the licensed fonts in this repository and don’t need the full catalog. To use the CLI from a built checkout, replace `npx arabic-ink` with `bun dist/compiler/cli.js`.

## Tests and Google Fonts audit

```sh
bun run test               # Compiler, font formats, topology and playback units
bun run typecheck
bun run build              # ESM, declarations, dependency and gzip-size gate
bun run test:package       # Fresh npm and Bun installs, declarations, exports and CLI
bun run test:browser       # Local runner; use an isolated test browser
node integration/check.mjs # Optional packed-app tests; see integration/README.md
bun run catalog:restore   # Restore the committed snapshot, validating SHA-256
bun run catalog:sync      # Refresh and pin Google Fonts metadata/font sources
bun run catalog:compile   # Full catalog audit + verifier assets
bun run site:build
```

The September 12, 2026 snapshot includes 57 Arabic families, 106 source files and 168 default/individual-axis-endpoint cases. The audit checks Arabic cmap characters, joining contexts and selected contextual/mark/ligature fixtures. It does **not** enumerate every GSUB sequence or every combination of continuous variation axes. Mechanical coverage and visually acceptable motion are different outcomes.

See [architecture and limits](docs/architecture.md) and [verification results](docs/verification.md). Generated Google Fonts assets carry links to their upstream revision and OFL license. Catalog regeneration needs network access; ordinary unit tests use small checked-in, licensed font fixtures.

## License

MIT for this package. Font licenses and animation-engine licenses remain separate. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
