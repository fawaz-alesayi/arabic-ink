# Third-party notices

Arabic Ink's implementation is MIT-licensed. It contains an original implementation of connected-component analysis, Zhang–Suen-style thinning, graph compression, cycle-aware trail planning and ink-constrained arrival fields. It does not vendor Tegaki code or authored font profiles.

## Compiler dependencies

- **harfbuzzjs 1.4.0 / HarfBuzz**: shaping and outline access. MIT; bundled HarfBuzz carries its upstream notices. [Source](https://github.com/harfbuzz/harfbuzzjs).
- **sharp 0.35.4 / libvips**: build-time SVG rasterization and PNG encoding. sharp uses Apache-2.0; libvips and its dependencies have separate upstream licenses. These packages are external dependencies, not copied into the browser runtime. [Source](https://github.com/lovell/sharp).
- **bidi-js 1.0.3**: Unicode 13 bidi resolution, MIT. [Source](https://github.com/lojjic/bidi-js).
- **wawoff2 2.0.1**: WOFF2 decompression, MIT package wrapping Google's WOFF2 implementation with its upstream notices. [Source](https://github.com/fontello/wawoff2).

Installed dependencies retain their license files in their own packages. Check those notices if redistributing a combined compiler binary.

## Fonts

The verification catalog uses Google Fonts source files pinned in `site/public/catalog/index.json`. All 57 selected families declare the SIL Open Font License. Each family's exact license is preserved under `site/public/licenses/` and linked in the verifier. The fonts are used to produce specimen artwork, not renamed or redistributed as modified installable fonts.

Unit-test fixtures include unmodified Amiri, IBM Plex Sans Arabic and Reem Kufi source files, with their respective OFL texts beside them under `tests/fixtures/fonts/`. These fixtures and the website catalog are excluded from the npm archive.

Unicode joining-type facts used in the finite test corpus were verified against [ArabicShaping 17.0](https://www.unicode.org/Public/17.0.0/ucd/ArabicShaping.txt). No complete Unicode data file is vendored.

## Optional integrations

React, Solid, Svelte and Vue are optional peer dependencies. GSAP, Motion and Anime.js are also optional peers, loaded only by their recipe entry points. They keep their own licenses. In particular, do not infer that GSAP is MIT merely because Arabic Ink is. No engine implementation is bundled into the published core.
