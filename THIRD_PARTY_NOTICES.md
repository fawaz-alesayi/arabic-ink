# Third-party notices

[MIT](LICENSE) covers Arabic Ink’s own code. It does not grant rights to the fonts, handwriting recordings or third-party libraries you use with it.

## Compiler dependencies

These tools run when you turn text into animation files. They aren’t part of the browser player.

- [harfbuzzjs 1.4.0](https://github.com/harfbuzz/harfbuzzjs) shapes text and reads letter outlines. The wrapper uses MIT. Bundled HarfBuzz retains its upstream notices.
- [sharp 0.35.4](https://github.com/lovell/sharp) converts SVG outlines to pixels and writes PNG files. It uses Apache-2.0. libvips and its dependencies have separate licenses.
- [bidi-js 1.0.3](https://github.com/lojjic/bidi-js) puts mixed right-to-left and left-to-right text in display order using Unicode 13. MIT.
- [wawoff2 2.0.1](https://github.com/fontello/wawoff2) decompresses WOFF2 fonts. The MIT wrapper includes Google’s WOFF2 implementation and its upstream notices.

Each package includes its own license files. Read those notices before redistributing a combined compiler binary.

## Fonts

- **Font previews:** `site/public/catalog/index.json` identifies the exact Google Fonts sources for the 57 families. All declare the SIL Open Font License (OFL). The preview links to each family’s license in `site/public/licenses/`. We use the fonts to generate samples, not to distribute renamed or modified installable fonts.
- **Website text:** the site serves Alyamama in WOFF2 format. Its license is in `site/public/licenses/alyamama.txt`.
- **Tests:** `tests/fixtures/fonts/` contains unmodified Amiri, IBM Plex Sans Arabic and Reem Kufi files alongside their OFL texts.

The npm package excludes the site catalog and test fonts. Check the license of any font you supply yourself.

## Optional integrations

React, Solid, Svelte, Vue and Angular are optional peer dependencies. So are GSAP, Motion and Anime.js. Only the corresponding recipe imports each animation engine. None is bundled into the core player. Each retains its own terms; in particular, Arabic Ink’s MIT license does not apply to GSAP.

## Handwriting data

We used [ADAB](https://doi.org/10.21227/wpf8-dk19) from [George Kour’s historical research archive](https://github.com/kourgeorge/arabic-icr/tree/2989a6fc1c71baa53ca8b6cebb7ca6af06437272/Data) to calibrate and check pen timing. We paired each recording with its metadata, removed duplicate coordinate sequences, normalized labels and gave each writer equal weight in the summaries. We distribute neither recordings nor writer records. The dataset is not covered by MIT.

- H. El Abed et al., “On-line Arabic handwriting recognition competition: ADAB database and participating systems,” IJDAR 13 (2010).
- M. Kherallah et al., “Online Arabic handwriting recognition competition,” ICDAR (2011).
- H. Boubaker et al., “Online Arabic Databases and Applications,” Guide to OCR for Arabic Scripts (2012).

## Algorithms and character data

Arabic Ink implements its own connected-component analysis, Zhang–Suen-style thinning, graph compression, cycle-aware trail planning and ink-constrained arrival fields. It includes neither Tegaki code nor hand-authored font profiles.

We checked how characters in the test set join against [Unicode ArabicShaping 17.0](https://www.unicode.org/Public/17.0.0/ucd/ArabicShaping.txt). The repository does not include the full Unicode data file.
