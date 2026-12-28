# Arabic Ink: architecture and verification boundaries

## Product decision

Compile font data and text ahead of time. Ship a small, dependency-free player and a PNG arrival-time field, not HarfBuzz, font parsing, rasterization, or skeletonization. Use one WebGL2 scene to batch many simultaneous instances. The React, Solid, Svelte and Vue integrations reuse that player; the animation recipes control the same normalized playhead.

This targets known text in headings, illustrations and motion design. Arbitrary user-entered text requires a server/build compilation step. Layout is baked: change text, font axes, OpenType features or line breaks and recompile. There is no runtime font download and no automatic CSS reflow.

**Keep Arabic Ink standalone.** In [Tegaki 1.1.0's plugin contract](https://github.com/gkurt/tegaki/blob/32654a4cfb0fa6a2873264cf693316acd59d1627/packages/renderer/src/core/types.ts#L376-L414), geometry operates on one stroke and timing returns one entry per existing stroke. Arabic Ink has to join outlines before either of those stages, change stroke count and compute shared pixel ownership. A custom painter could host another renderer, but would still require this compiler and duplicate playback responsibilities. An adapter can drive progress without making the compiler a plugin.

## Shared inference, not font profiles

1. Decode TTF/OTF/TTC/WOFF/WOFF2. Resolve Unicode bidi runs and shape them with HarfBuzz.
2. Group eligible Arabic clusters into joined parts. Rasterize positioned base outlines together at the chosen pixels-per-em resolution; keep unjoined glyphs and GDEF marks separate.
3. Thin the ink into a connected skeleton, compress it to a graph, prune short outline-induced twigs and traverse its edges. Prefer available cycles over bridge edges, retrace short teeth, lift at tall arms and resume at their forks.
4. Infer body/mark order from component area and GDEF classes. Release detached marks by joined part, supporting stroke or word. See [motion and calibration](motion.md). The same rules apply to every font.
5. Propagate path arrival times through the actual ink, not across blank counters. Rasterize the whole original shaped outline separately so the final alpha mask remains the font's original geometry at the chosen resolution.
6. Encode 16-bit reveal time and 8-bit ink alpha in an opaque PNG. Runtime frames change per-instance progress, rectangle and color. The shader reveals the already-computed ink.

Generated assets are font-specific **data**, not hand-authored font-specific algorithms or profiles. No ML model, remote font service, per-letter lookup of pen paths, or glyph-name exception is used.

## What this can and cannot recover

A filled font outline does not contain a unique pen trajectory. A graph can preserve connectivity and loops; it cannot prove which stroke the original calligrapher made first, distinguish every decorative branch from a stroke, or recover strokes hidden by overlapping ink. Arabic writing traditions and display designs also differ.

The result is an **inferred handwriting-like reveal**, not a calligraphy tutor or an authenticated reconstruction. The verifier shows the inferred centerlines and original outlines for that reason. Coverage alone must never be labeled “correct stroke order.” A complete stroke-order guarantee for every Arabic font is not achievable from outlines alone.

- Single-color vector base outlines are supported. COLR/SVG color paints, bitmap-only glyphs and color palettes are not reconstructed. Color fonts are cataloged and labeled as flattened.
- Unsupported characters are errors by default. The verifier explicitly opts into diagnostics and omits missing glyphs; it never substitutes another font without saying so.
- Fonts may contain intentional blank spacing or positioning glyphs. `empty-outline` and audit `noOutline` entries need interpretation, not an automatic failure verdict.
- A dot may be a short stroke or a point-like stamp. There is no artificial outline tracing to make a dot look handwritten.
- The field is raster data. Compile for the largest intended display size. The debug SVG stays vector-sharp at arbitrary zoom, but zoom cannot create new animation detail.
- Bidi resolution uses bidi-js's Unicode 13 implementation. HarfBuzz's current shaping tables do not upgrade that dependency's bidi data. Newly introduced bidi characters outside that version need separate validation.
- Explicit line breaks only. Multi-font fallback, vertical writing, cursive reflow, continuous variable-axis animation and arbitrary dynamic text are not v0.1 features.

## Runtime costs

The core has no runtime dependencies. Compiler dependencies are optional package dependencies and remain outside the browser bundle. Frameworks and animation engines are optional peers loaded only by their respective entry points.

Each distinct asset uses `width × height × 4` bytes of CPU pixel data and approximately the same GPU texture storage. Share a loaded asset and one scene. A scene issues one instanced draw call per distinct asset with visible instances. Controller advancement uses a shared RAF, stops when idle, pauses while the document is hidden, and respects reduced motion. Canvas2D is a functional CPU fallback, not the recommended backend for massive concurrency.

Many independent DOM components still mean many canvas contexts. Do not render a thousand React components with separate WebGL contexts. Use one `createInkScene()` and add a thousand instances. Fill rate, resolution, texture memory and surrounding application work still limit real devices; desktop CPU throttling is not a substitute for testing a physical low-end phone.

## Verification site brief

Audience: Arabic readers, font designers, and developers deciding whether the inferred motion is acceptable. Primary job: enable inspection, not sell a claim. First action: choose a font and scrub the playhead. Next: zoom into a stroke, compare its centerline with the original outline, inspect diagnostics, and run the shared-scene benchmark.

Visual direction: a working typography inspector, using Accelerate's paper, ink and blue palette. Real font specimens are the visual content. The font list, playhead, zoom and geometry overlays take priority over branding. The site is standalone; it does not alter Accelerate's application primitives or quote flow.

| Claim                                   | Evidence                                                       | Limit                                                                |
| --------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------- |
| 57 current Google Fonts Arabic families | Pinned catalog metadata and repository revision                | Snapshot date, not an evergreen count                                |
| One inference algorithm                 | Shared compiler source; no family/glyph-name branches          | A heuristic does not imply universal calligraphic correctness        |
| Final ink coverage                      | Per-font/file/axis reports and pixel checks                    | Does not validate pen order                                          |
| Framework integrations work             | Real compiled examples, lifecycle and browser checks           | Tested framework versions are recorded, not every historical release |
| Shared-scene performance                | Reproducible benchmark with dimensions, DPR and instance count | Hardware-specific measurements, no blanket low-end claim             |

## Framework boundaries in 0.4

React, Vue, Solid, Svelte and Angular own their own markup and bind it through `bindInk`. The Web Component owns a shadow subtree, uses `mountInk` and exposes a fallback slot. Each adapter maps its host's update and disposal rules onto the same runtime. Angular ships partial Ivy metadata in its optional subpath; the demo runs the linker at build time. There is no Angular compiler, framework generator or automatic custom element registration in the main entry. Next.js, Nuxt, SvelteKit and SolidStart use the corresponding framework adapter rather than a second wrapper.
