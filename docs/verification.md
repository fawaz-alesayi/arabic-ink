# Verification record

## 0.4.0 · December 28, 2026

- 36 unit and server-rendering tests passed. Fresh installs of the npm tarball with npm and Bun produced identical JSON and PNG files via the installed command on Node 24.21.0 and Bun 1.4.5. Strict NodeNext and Bundler declaration checks passed. The core bundle remained 5,067 bytes gzipped in the existing size harness.
- The browser suite checked React, Vue, Solid, Svelte, Angular and the Web Component with repeated mount, seek, replacement and teardown. The element also passed URL replacement, error recovery, disconnect and reconnect checks. Both languages of the built examples page passed swap, removal and remount tests with the site's content security policy. All 57 families were exercised and the site build verified 798 specimens.
- The [application suite](https://github.com/fawaz-alesayi/arabic-ink/tree/v0.4.0/integration) installs the tarball outside the checkout. Next.js 16, Nuxt 4, SvelteKit 3 and SolidStart 2 returned readable Arabic in the initial HTML, then mounted the canvas in an isolated Chromium browser without hydration errors. SolidStart ran in development mode. Angular 22 passed a production CLI build and client render. Astro 7 delivered static fallback text and mounted the element alongside Lit, Preact, Alpine and an HTMX fragment. Qwik was tested with its client DOM renderer, not Qwik City or resumability.
- These checks do not claim universal framework, browser or version coverage. See the individual fixture manifests for direct dependency versions. The isolated application tests resolve transitive dependencies at test time.

## 0.3.0 · December 28, 2026

The lam–alif regression tests exercise لا and سلام at 128, 160, 256 and 320 px/em in Amiri, IBM Plex Sans Arabic and Reem Kufi. They check stroke direction, the extra lift before the lām and identical final alpha between the two styles. Additional cases cover combining marks, explicit breaks, kāf and invalid options. [ADAB observations, measurements and limits](motion.md) are separate from these geometry tests.

All 798 specimens across 57 font families reported complete ink assignment. At 160 px/em, 43 of 57 families produced different PNG timing fields for the two styles of سلام. Identical motion in the remaining families is possible when the outline does not give the planner a suitable branch. Coverage measures assigned pixels, not stroke correctness.

The isolated Chromium suite passed, including reduced motion, WebGL2 and Canvas2D. The inspector ran through all 57 families. We checked both languages on the home and integrations pages at widths of 320, 390, 540, 768, 1024 and 1440 CSS pixels, including switching languages with a selected font, sample and letter-forms page. These are browser viewport tests, not physical device measurements.

## 0.2.1 · December 27, 2026

[ADAB benchmark, splits and limitations](motion.md). The release checks cover the compiler, cross-glyph motion on three licensed fonts at three resolutions, branch returns, retraces, boundaries, unchanged final alpha, mark timing, legacy asset loading, package installation and isolated Chromium playback. The inspector adds three motion comparisons for each of the 57 families (570 specimens total). The package is distributed via GitHub Releases only. Historical device and performance numbers below are not measurements of this version.

The 0.2.1 package restores the CLI hashbang removed by transpilation in 0.2.0. The smoke test now calls the installed executable via `bunx --no-install arabic-ink` instead of passing its JavaScript file directly to Bun. The motion algorithm is unchanged.

The 0.2 release run passed 31 unit tests, the fresh Bun package smoke test, and the isolated Chromium browser suite (WebGL2, Canvas2D, context restoration, integrations and reduced motion). The catalog check stepped through all 57 families. At 160 px/em the first two body paths in نكتب visited clusters [0,1] then [1,2,3] in 48 of 57 families. Several Kufi-style fonts split at more teeth; Blaka Hollow and Rakkas also differ at entry. This is a specific geometric check, not a grade for the other nine designs. All 570 specimens reported complete ink assignment.

## Historical baseline · September 12, 2026

Experimental Arabic Ink 0.1.0. These checks establish the tested behavior below, not universal calligraphic correctness or support for every device.

## Automated and browser checks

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

Browser checks used Brave (Chromium 152), on macOS 26.5. Framework versions: React 19.3.0, Solid 1.9.15, Svelte 5.57.0 and Vue 3.5.42. Engines: GSAP 3.15.0, Motion 13.2.0 and Anime.js 4.5.0. Tests use the compiled package entry points, not a second implementation. The real integration page's replace/unmount/remount/replay controls were also exercised.

Run `bun run check`, `bun run test:package` and `bun run test:browser`. The browser command prints a local test-runner URL and does not launch a different browser profile. The catalog-page test is `tests/browser/catalog.ts`; it runs on the real inspector and checks ink pixels while using the real controls. Reduced-motion browser checks require enabling that preference in browser emulation or the OS.

## Google Fonts audit

The pinned [Google Fonts source revision](https://github.com/google/fonts/tree/809e4d8b8d7e9364a914909bb777679606c178b8) contains the 57 families advertised for Arabic in the Google Fonts metadata snapshot. The audit includes:

- 106 source font files.
- 168 file/default/individual-axis-endpoint cases.
- 82,235 glyph checks across those cases.
- 100% assigned ink for glyphs with vector outlines at the audit's 160 pixels/em resolution.
- 109 no-outline occurrences across all cases, retained in the reports. These include font spacing/positioning behavior and must not be confused with ink assignment.
- 399 public specimens: connected text, an extended/marks/ligatures sheet, and five joining-form pages for each family.

The connected paragraph covers all 28 core letters. The sheets separately force every applicable joining form of 37 core/variant characters. Extended specimens can contain unsupported characters; those omissions and color-outline limitations are visible in their diagnostics. No replacement font hides them.

Coverage does not prove pen order. The audit does not enumerate every GSUB sequence, every continuous-axis combination, every language using Arabic script, or every possible string. Color paint layers are not reconstructed. Each public family has a `report.json`, source revision and OFL license link. Source downloads are checksum-verified by `bun run catalog:restore`; `catalog:sync` deliberately advances to a fresh snapshot.

## Bundle and asset size

The release build retains all core exports in a small Bun-bundled namespace consumer:

- 12,120 minified bytes; **5,052 gzip bytes**.
- Zero imported runtime dependencies in the core module graph.
- Separate typed optional framework and recipe entry points.
- Compiler dependencies, fonts, reveal textures and debug paths excluded from that measurement.

This is a conservative whole-core measurement including the tiny consumer harness, not a promise for every bundler. The build fails above an 8 KiB gzip budget. See the generated `.cache/bundle-size.json` for individual ESM module sizes.

The default Amiri connected specimen's PNG is 239,622 bytes and its texture is 2662 × 885. It requires 9,423,480 bytes of CPU pixel data and approximately that much GPU texture storage. This is shared across instances, not allocated per instance. Debug JSON and SVG are inspection-only costs. Compile shorter text and an appropriate resolution in applications.

## Shared-scene benchmark

Measured on an Apple M4 Mac with 24 GiB RAM, macOS 26.5, Brave/Chromium 152. Fixed visible canvas: 1358 × 338 CSS pixels, DPR 1; non-overlapping cells; one shared Amiri paragraph asset. Each run lasted eight seconds, with the first 500 ms excluded from frame statistics. Native player only; no external animation engine.

| Instances | CPU emulation | Samples | Median frame interval |     p95 | Frames over 50 ms | Draw calls |
| --------: | ------------- | ------: | --------------------: | ------: | ----------------: | ---------: |
|     1,024 | None          |     451 |               16.7 ms | 18.6 ms |                 0 |          1 |
|     4,096 | None          |     451 |               16.7 ms | 18.6 ms |                 0 |          1 |
|     1,024 | 4× slowdown   |     451 |               16.7 ms | 18.5 ms |                 0 |          1 |
|     4,096 | 4× slowdown   |     450 |               16.7 ms | 18.5 ms |                 0 |          1 |

These are RAF pacing measurements, not isolated GPU execution time. Tiny non-overlapping cells do not represent thousands of overlapping full-size headings. CPU emulation does not reduce GPU capability or memory, and is not physical low-end-device testing. The public inspector runs the same benchmark so it can be measured on actual target devices. Canvas2D is a correctness fallback, not a massive-concurrency recommendation.

## 0.1 release boundaries

The package is MIT-licensed and locally packaged for review. No GitHub repository or npm release was published. The package name was available when checked, but is not reserved. Only the static verification site is intended for public deployment.

Physical Android/iOS devices, Safari, Firefox, screen-reader audio output, long-duration memory stress, and a calligrapher's review of all glyphs remain unverified. Treat v0.1 as an experimental release. Outline-derived inference cannot supply a universal stroke-order guarantee.

## 0.1 deployment

The static verifier is live at [ink.accelerate.sa](https://ink.accelerate.sa/), deployed to the dedicated Cloudflare Worker `arabic-ink`. Accelerate's main worker/configuration was not changed.

The live domain serves the inspector, catalog and integrations over HTTPS. The production browser check exercised search, joining-form pages, zoom, stroke stepping, all four framework players and the three recipe controls with no live-origin console errors. The integration page also works after back navigation. Missing routes, the development test runner and local test fixtures return 404. CSP, frame restrictions and MIME-sniffing protection are present in the live responses.
