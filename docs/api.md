# From a font file to a working player

[First heading](../README.md#quick-start) · [Browser controls](#control-an-existing-heading) · [Shared canvas](#many-copies-on-one-canvas) · [Frameworks](frameworks.md)

**What do you want to change?** If it's the words, typeface, line breaks or order of strokes, make new files. If it's the color, size, speed or current frame, change the player. The browser doesn't need the compiler.

## Make the files from the command line

Run this in your project, replacing `./font.ttf` with your font:

```sh
npx arabic-ink --font ./font.ttf --text "سلام" --out ./public/salam --debug
```

`--out` is the start of a filename. This writes `salam.json` and `salam.png`. Publish both together. With `--debug` you also get `salam.svg` (the finished outlines) and `salam.debug.json` (paths and timing). You can leave those two inspection files out of the site.

| Goal                                        | Setting                                                                                                                                         |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Use several lines                           | Replace `--text "سلام"` with `--text-file ./title.txt`. Use UTF-8 and put each line break where you want it.                                    |
| Sharpen a large title                       | `--resolution 256` is the default. Start with the largest intended font size in CSS pixels multiplied by the screen's pixel ratio.              |
| Set a variable font's weight                | `--axis wght=500`. Repeat `--axis` for other axes your font offers.                                                                             |
| Lift before tall strokes                    | `--pen-style lifted` instead of `flowing`. [Compare the two](motion.md).                                                                        |
| Change when dots appear                     | `--mark-timing stroke`, `part` (default) or `word`. [See the difference](../README.md#choose-how-the-pen-moves).                                |
| Reproduce the old letter-by-letter movement | `--motion glyph` instead of `cursive`. Omit `--pen-style` and `--mark-timing`. In this mode the pen waits until the end of a word to add marks. |

Check `npx arabic-ink --help` for the choices in your installation.

## Compile from TypeScript

Run this in a build script, not in the browser. It writes the same two playback files as the command above.

```ts
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { compileText } from "arabic-ink/compiler";

const font = await readFile("./font.ttf");
const result = await compileText(font, "سلام", {
  texture: "salam.png",
  resolution: 256,
  motion: "cursive",
  penStyle: "flowing",
  markTiming: "part",
});

await mkdir("./public", { recursive: true });
await writeFile("./public/salam.json", JSON.stringify(result.program));
await writeFile("./public/salam.png", result.png);
```

`texture` must match the name you give the PNG. If you leave it out, the player looks for `ink.png`. The result also includes `svg` and `debug`.

### Make several phrases with one font

Reuse a compiler so it can remember shapes it has already analyzed. Create another compiler if you change the font, face, axes or resolution.

```ts
import { createCompiler } from "arabic-ink/compiler";

// Reuse font and writeFile from the previous example.
const compiler = await createCompiler(font, { resolution: 256 });
for (const [name, text] of Object.entries({ welcome: "أهلًا", end: "تمّت" })) {
  const { program, png } = await compiler.compile(text, {
    texture: name + ".png",
  });
  await writeFile("./public/" + name + ".json", JSON.stringify(program));
  await writeFile("./public/" + name + ".png", png);
}
compiler.clearCache();
```

### Choose settings

`compileText(font, text, options)` accepts both groups of settings. With a reusable compiler, put the first group in `createCompiler` and the second in `compiler.compile`.

- **Font:** `resolution` is pixels per em, from 64 to 1024. Use `faceIndex` to pick a face in a collection and `axes: { wght: 500 }` for a variable font.
- **Phrase:** Use `direction` (`"rtl"` or `"ltr"`), `language` (for example `"ar"`) and `features` (for example `{ liga: 1 }`) to control text shaping. `lineHeight` defaults to 1.8 em (range 0.5–5). `penLift` sets the gap between strokes in em of pen travel (default 0.035, range 0–1). `duration` overrides the estimated playback time in milliseconds (1–600,000). `allowMissingGlyphs: true` lets you inspect a partial result; check `program.diagnostics` for omissions.

Use trusted TTF, OTF, TTC, WOFF or WOFF2 files. Keep untrusted font uploads isolated from your build system. The compiler's size checks don't protect native font and image libraries from malicious files.

Each phrase is limited to 4,096 UTF-16 code units. The image can be at most 8,192 pixels on either side and 16,777,216 pixels in total. Some devices allow smaller textures. Split long passages or lower the resolution if you hit a limit. [Other font and layout limits](architecture.md#what-can-go-wrong).

## Control an existing heading

Use this instead of the custom tag when you want direct control. Put `<h1 id="greeting" lang="ar" dir="rtl">سلام</h1>` in your page, then run this in a browser module after the heading exists:

```js
import { loadInk, mountInk } from "arabic-ink";

const asset = await loadInk("/salam.json");
const host = document.querySelector("#greeting");
const view = mountInk(host, asset, { duration: 3000 });
const controller = view.controller;
```

`loadInk` fetches the JSON and decodes the PNG relative to the JSON's URL. Pass `{ signal: request.signal }` as the second argument to cancel with an `AbortController`. Keep the returned asset if you want to show it again.

`mountInk` manages the heading's contents until you call `view.destroy()`. It restores the original children on cleanup. If your framework owns those children, use its [adapter](frameworks.md) or `bindInk(canvas, fallback, asset, options)` with a hidden canvas marked `aria-hidden="true"` and a separate element containing readable text.

| To…                                                  | Use                                                                                                                   |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Show the finished heading until someone presses Play | Pass `autoplay: false` to `mountInk`. To start blank instead, pass `progress: 0`.                                     |
| Jump to a frame                                      | `controller.seek(0.5)` pauses halfway. Finite values are limited to 0–1.                                              |
| Pause or check the position                          | `controller.pause()`, `controller.playing` and `controller.progress`                                                  |
| Resume or replay a finished phrase                   | `controller.play({ duration: 3000 })`. Duration describes the **whole** phrase. From halfway, this takes 1.5 seconds. |
| Repeat                                               | `controller.play({ duration: 3000, loop: true })`                                                                     |
| Change color                                         | `controller.setColor([0, 0, 1, 1])` for opaque blue. Red, green, blue and opacity each run from 0 to 1.               |
| Get updates                                          | Pass `onUpdate(progress)` and `onComplete()` to `play`. A manual seek also reports progress.                          |
| Stop using the heading                               | Dispose any external animation first, then call `view.destroy()`.                                                     |

`mountInk` and `bindInk` return the controller, scene and cleanup function. Their options include `color`, `onReady(controller)` and the playback and scene settings. Framework wrappers accept `onError(error)`. With direct calls, catch loading or setup errors in your own code. Native playback honors reduced motion unless you pass `ignoreReducedMotion: true`.

## Many copies on one canvas

For a pattern of repeated words, add one `<canvas id="pattern" width="960" height="540" aria-hidden="true"></canvas>`. Give meaningful text a separate readable equivalent. This example treats the pattern as decoration.

```js
import { createInkScene, loadInk } from "arabic-ink";

const canvas = document.querySelector("#pattern");
const asset = await loadInk("/salam.json");
const scene = createInkScene(canvas, { pixelRatio: 1 });
scene.resize(960, 540);
const scale = Math.min(110 / asset.program.width, 80 / asset.program.height);

for (let i = 0; i < 48; i++) {
  const word = scene.add(asset, {
    rect: {
      x: (i % 8) * 120,
      y: Math.floor(i / 8) * 90,
      width: asset.program.width * scale,
      height: asset.program.height * scale,
    },
    progress: i / 48,
  });
  word.play({ duration: 2400, loop: true });
}
```

Leave the scene alive while the pattern is visible. Call `scene.destroy()` **when you remove it**, not at the end of the setup code.

- `createInkScene(canvas, { renderer: "auto" })` tries WebGL2 and falls back to Canvas2D. Use `"webgl"` or `"canvas"` to require a particular renderer.
- `scene.add(asset, { rect, color, progress })` returns a controller. Without options, the phrase fills the scene and is already complete. Use `setRect(rect)` to move it and `destroy()` to remove just that copy.
- `scene.resize(width, height, pixelRatio?)` uses CSS pixels. Update your rectangles when the layout changes. Keep the original width-to-height ratio.
- Changes normally appear together on the next frame. `scene.render()` draws immediately. `scene.stats` reports the backend, instance count, texture bytes and most recent draw-call count.
- WebGL draws visible copies of the same asset together. If you add A, B, A, both copies of A draw before B. Don't rely on interleaved layering.
- Cleanup is safe to repeat. Don't reuse a destroyed controller. [Memory and performance](architecture.md#how-much-memory-does-it-use).
