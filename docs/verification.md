# What we tested

**Will my text look right?** [Preview the font](https://ink.accelerate.sa/fonts) and step through your joins and dots. A coverage score of 100% means every ink pixel has a time to appear. It says nothing about whether the pen took a natural route. We [compare pen movement with recorded handwriting](motion.md) separately.

**Will it run smoothly?** [Run the eight-second test](https://ink.accelerate.sa/fonts#performance) on your target device. The [timings below](#shared-scene-benchmark) come from one Mac running version 0.1.0.

These are results from individual releases. Counts refer to the examples available at the time, not the current checkout.

## 0.4.0 · December 28, 2026

### Installation and playback

- All 36 unit and server-rendering tests passed. Fresh npm and Bun installs of the packaged library produced identical JSON and PNG files through the installed command (Node 24.21.0 and Bun 1.4.5).
- TypeScript accepted the published declarations under both NodeNext and Bundler with strict checking. The compressed core measured 5,067 bytes in the same size test used below.
- React, Vue, Solid, Svelte, Angular and the Web Component each handled repeated setup, seeking, replacement and removal. The Web Component also recovered from a failed load, a URL change and removal followed by reinsertion.
- On both language versions of the examples page, we switched phrases, removed players and added them back under the site’s content security policy. We tried all 57 families and verified 798 samples in the site build.

### Real applications

The [application tests](https://github.com/fawaz-alesayi/arabic-ink/tree/v0.4.0/integration) installed the package outside the repository and opened each app in isolated Chromium.

| App                                           | What worked                                                                                                                                   |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Next.js 16, Nuxt 4, SvelteKit 3, SolidStart 2 | The initial HTML contained readable Arabic. The browser added the canvas without hydration errors. SolidStart ran in development mode.        |
| Angular 22                                    | The production CLI build succeeded and the browser rendered the player.                                                                       |
| Astro 7                                       | The static page contained the words before JavaScript ran. The custom element worked alongside Lit, Preact, Alpine and an HTMX fragment swap. |
| Qwik                                          | The client renderer worked. We didn’t test Qwik City or resumability.                                                                         |

The app manifests specify direct versions. Dependencies of those packages resolve when the tests run. These results cover the examples above, not every combination of framework, version and browser.

## 0.3.0 · December 28, 2026

**Does lifting the pen change the finished letters?** For لا and سلام, we checked the stroke direction, the extra lift before ل and the opacity of every pixel in the finished word. The two styles ended with identical shapes. We tested Amiri, IBM Plex Sans Arabic and Reem Kufi at 128, 160, 256 and 320 pixels per em. Other cases covered combining marks, explicit breaks, ك and invalid settings.

**Will both styles look different in every font?** No. At 160 pixels per em, the timing for سلام differed in 43 of 57 families. Some letter shapes have no suitable branch for a lift. All 798 samples had complete ink coverage.

**What about smaller screens?** Both languages of the home and examples pages were checked at 320, 390, 540, 768, 1024 and 1440 CSS pixels. Switching languages preserved the chosen font, sample and letter-form page. Isolated Chromium passed the reduced-motion, WebGL2 and Canvas2D tests. We also tried every family in the inspector. These were browser window sizes, not physical devices.

## 0.2.1 · December 27, 2026

Version 0.2.0’s build dropped the first line that tells the system how to run the command. Version 0.2.1 restored it. The installation test now runs `bunx --no-install arabic-ink` instead of handing the JavaScript file directly to Bun. The pen movement didn’t change. At that time we distributed packages through GitHub Releases only.

The 0.2 run passed 31 unit tests, a fresh Bun install and the isolated Chromium suite. We checked both renderers, recovery after losing the graphics context, integrations, reduced motion and loading older files. Compiler tests covered joins in three licensed fonts at three resolutions, returns to branches, retracing, boundaries, dot timing and the final shape.

In نكتب at 160 pixels per em, 48 of 57 families followed the same route: ن into ك, then back to ك and on through ت and ب (clusters `[0,1]` then `[1,2,3]`). Some Kufi designs split at more teeth. Blaka Hollow and Rakkas start differently. That’s a comparison of routes, not a failure in the other nine fonts. All 570 samples had complete ink coverage, including three new movement comparisons per family.

## Historical baseline · September 12, 2026

Everything below describes the **0.1.0 experiment**. At this point we had a local MIT package and a public test site, but no published repository or npm release.

## Automated and browser checks

The tests used the compiled package in Brave (Chromium 152) on macOS 26.5. The table records the individual checks. “Alpha” means pixel opacity; “SSR” means the page contains the words before browser JavaScript runs.

| Area                   | Result                                                                                                                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bun unit/SSR tests     | 24 tests, 223,765 assertions, no failures                                                                                                                                    |
| TypeScript             | Strict project check; declaration generation; fresh-consumer Bundler and NodeNext checks with `skipLibCheck: false`                                                          |
| Fresh local package    | Bun tarball install outside the checkout; all nine entry points imported; compiler and installed CLI emitted usable JSON/PNG/debug data                                      |
| Font containers        | TTF, OTF with CFF outlines, TTC face selection, WOFF and WOFF2; malformed/truncated/oversized inputs rejected                                                                |
| Original geometry      | Final compiled alpha exactly matches a fresh raster of the original shaped outline                                                                                           |
| Topology               | Loop-before-tail regression, including Reem Kufi's branched waw; disconnected marks and no paths across blank space                                                          |
| Shaping                | Contextual joining, marks, ligatures, bidi digit/Latin runs, deterministic compilation, explicit missing glyphs                                                              |
| WebGL2 and Canvas2D    | Empty at zero; growing ink at partial phases; pixel-identical reverse seeking; zero final-alpha mismatches                                                                   |
| GPU lifecycle          | Real `WEBGL_lose_context` loss and restore preserves pixels; disposal releases instances and textures; offscreen rectangles culled                                           |
| Concurrency            | 1,024 instances share one texture and one draw call in the browser assertion suite                                                                                           |
| React/Solid/Svelte/Vue | Three mount/update/unmount cycles each; real partial ink; readable fallback text; asset replacement disposes the old controller; React Strict Mode enabled                   |
| GSAP/Motion/Anime.js   | Real engine seek at 40%, playback to completion and disposal                                                                                                                 |
| Reduced motion         | Native and all three recipes finish immediately; native preference changes and hidden-tab elapsed-time pause also have unit tests                                            |
| Inspector              | All 57 family selectors exercised on the actual page; distinct 0%, 35%, 70%, 100% rendered ink phases; connected specimen has no missing glyphs in any family                |
| Responsive UI          | Main inspector checked at 320, 390, 768, 1024 and desktop widths; no document overflow; zoom scrolls within the specimen; form pages, overlays and stroke stepping exercised |

The examples used React 19.3.0, Solid 1.9.15, Svelte 5.57.0, Vue 3.5.42, GSAP 3.15.0, Motion 13.2.0 and Anime.js 4.5.0. On the actual examples page we also replaced, removed, restored and replayed animations.

## Google Fonts audit

We took the 57 families listed for Arabic in a [specific Google Fonts snapshot](https://github.com/google/fonts/tree/809e4d8b8d7e9364a914909bb777679606c178b8). We tested 106 files in 168 configurations, counting defaults and the endpoints of individual variable-font axes.

- **82,235 glyph checks:** at 160 pixels per em, every pixel in the vector outlines had a time assigned.
- **109 cases with no outline:** some glyphs control spacing or positioning. We kept them in the reports rather than counting them as missing ink.
- **399 public examples:** each family had a paragraph covering the 28 core letters, an extended sample with marks and ligatures, and five pages showing the applicable joining forms of 37 letters and variants.

Extended samples show unsupported characters in their diagnostics. We didn’t substitute another font, rebuild color layers, or try every substitution, axis combination, language or string. Each family has a `report.json`, a source revision and an OFL license link. `bun run catalog:restore` checks downloaded files against the recorded checksums. `catalog:sync` changes the snapshot.

### Unicode ligatures and currency signs

Choose **Unicode ligatures** in the font inspector. The menu only appears for fonts that can draw at least one. Each tile uses the selected font’s own outline. For example, `/fonts?font=amiri&sample=ligatures&glyph=fdfa` opens ﷺ. The menu spells out the phrase for readability, but the compiler receives the original character.

Choose **Currencies** for native currency glyphs. For example, `/fonts?font=alyamama&sample=currencies&glyph=20c1` shows the Saudi riyal. It’s distinct from the older rial sign (U+FDFC). The inspector also checks for the Emirati dirham, Omani rial, Arabic pound and piastre marks, and the afghani. There are no letter abbreviations or substitute fonts.

Run `bun run catalog:restore` and `bun run catalog:unicode` to rebuild just this set. The full catalog build also generates it. The generator checks the 527 characters named `ARABIC LIGATURE` in [Unicode 18](https://www.unicode.org/Public/18.0.0/ucd/UnicodeData.txt) against each default font file. A character must have a direct mapping and shape to one glyph with an outline. This does not enumerate optional substitutions for letter sequences, other weights, or bitmap-only artwork.

The current snapshot has 498 distinct ligatures across 45 families (3,093 animations). The compiler estimates how the pen moved; even complete ink coverage doesn’t establish the original stroke order.

## Bundle and asset size

The 0.1 core plus a small Bun test that retained every core export measured **12,120 bytes minified, 5,052 bytes gzipped**. The core imported no runtime dependencies. This figure excludes the optional framework and animation helpers, compiler dependencies, fonts, PNGs and debug files. The build used an 8 KiB gzip limit; `.cache/bundle-size.json` lists individual modules.

The Amiri paragraph illustrates why download size and memory use differ. Its 239,622-byte PNG expands to 2,662 × 885 pixels, or 9,423,480 bytes in memory and about as much on the GPU. Copies in one scene share that image. For smaller files, shorten the phrase or reduce the resolution. Leave the debug JSON and SVG out of the page.

## Shared-scene benchmark

In this test, 4,096 small copies of the **same** paragraph used one draw call. The typical gap between frames was 16.7 ms. The p95 column gives the gap that 95% of measured intervals didn’t exceed.

| Instances | CPU emulation | Samples | Median frame interval |     p95 | Frames over 50 ms | Draw calls |
| --------: | ------------- | ------: | --------------------: | ------: | ----------------: | ---------: |
|     1,024 | None          |     451 |               16.7 ms | 18.6 ms |                 0 |          1 |
|     4,096 | None          |     451 |               16.7 ms | 18.6 ms |                 0 |          1 |
|     1,024 | 4× slowdown   |     451 |               16.7 ms | 18.5 ms |                 0 |          1 |
|     4,096 | 4× slowdown   |     450 |               16.7 ms | 18.5 ms |                 0 |          1 |

We used an Apple M4 Mac with 24 GiB RAM, macOS 26.5 and Brave/Chromium 152. Copies of one Amiri paragraph sat side by side on a visible 1358 × 338 CSS-pixel canvas at device pixel ratio 1. We used the built-in player and measured eight seconds per run, excluding the first 500 ms.

The numbers measure time between browser animation callbacks, not GPU execution time. Slowing the CPU doesn’t shrink GPU capacity or memory. Thousands of overlapping, full-size headings are a different workload. Canvas2D is a fallback, not a recommendation for this many copies.

## What we didn’t test in 0.1

We didn’t check physical Android or iOS devices, Safari, Firefox, spoken screen-reader output or long-running memory use. A calligrapher didn’t review every glyph.

## 0.1 deployment

We published the test site on [ink.accelerate.sa](https://ink.accelerate.sa/) through the dedicated `arabic-ink` Cloudflare Worker, without changing Accelerate’s main site. We checked HTTPS, search, letter forms, zoom, individual strokes, all four framework players, three timeline controls and back navigation. No console errors appeared. Missing pages and local test routes returned 404. The responses included a content security policy, framing restrictions and protection against MIME sniffing.
