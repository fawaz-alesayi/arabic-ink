# How Arabic Ink turns a font into handwriting

Open [نكتب in the inspector](https://ink.accelerate.sa/fonts?font=amiri&sample=joins#inspector) and drag the slider. The pen draws the first letter, climbs the arm of ك, lifts and returns to the fork. The letters touch, yet the word takes several strokes.

That distinction explains why Arabic Ink looks at joined letters together. It also explains the limit of the approach: **the font tells us where the ink belongs, but not when it got there.**

## What runs where?

| On your computer, before publishing                                     | In the visitor's browser                                               |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Read the font, lay out the text and estimate a path for the pen.        | Load two files: a description of the phrase and a PNG with the timing. |
| Decide which pixels belong to each stroke and when they appear.         | Compare each pixel's time with the current playback position.          |
| Rebuild when the words, font settings, line breaks or pen style change. | Change the size, color, speed or position without rebuilding.          |

The player doesn't fetch a font, run a handwriting model or contact a font service. The compiler's font and image tools stay out of the browser bundle.

## How the compiler finds a path

1. **Lay out the text.** The compiler decodes TTF, OTF, TTC, WOFF or WOFF2. It resolves the direction of mixed text and uses HarfBuzz to choose the right letter forms, ligatures and positions.
2. **Find joins.** It groups letters that can connect, then draws their outlines together on a pixel grid. It handles detached marks separately when the font identifies them as such.
3. **Find the middle of each line.** The compiler thins the filled letters down to paths. Think of a map: a fork is a junction, a loop is a route back to the same place, and an endpoint is a dead end.
4. **Plan a trip through the word.** It trims tiny spurs, follows loops before leaving them, doubles back over short teeth and may lift at a tall branch. It schedules dots and other marks according to the chosen timing. [See examples and exceptions](motion.md).
5. **Give each pixel a time.** The compiler spreads timing from the path through the ink, never straight across the white space inside a letter. It draws the original outlines separately to preserve the final shape and edge opacity.
6. **Save the result.** The PNG's red and green channels hold a 16-bit time. Blue holds 8-bit ink opacity. The PNG itself is opaque. Converting it to JPEG, changing its colors or resizing it damages the animation.

The same rules run on every font. The resulting files depend on the font, but the code doesn't contain a separate set of paths for each typeface.

## What can go wrong?

- **A path looks unnatural.** Two people can write the same shape in different orders. Overlaps can hide a stroke, and an ornament can look like a branch. A dot might be a short stroke or a single tap. Use the inspector's path and outline overlays to judge the result. Even 100% coverage means only that every ink pixel has a time.
- **A character is missing.** Compilation normally stops. The inspector reports omissions instead of borrowing another font. A glyph with no outline may simply add spacing or position another glyph. Check the text before treating an `empty-outline` or `noOutline` report as a bug.
- **A color font loses its colors.** The player uses one color and the base vector outlines. It doesn't reproduce color palettes, COLR or SVG paints, or bitmap-only letters.
- **The word looks soft at high zoom.** The inspector's SVG is a vector drawing. The animation uses a fixed grid. [Choose a resolution](api.md#make-the-files-from-the-command-line) for the largest intended size.
- **Text doesn't wrap.** The compiler respects explicit line breaks. It doesn't do automatic reflow, vertical writing, fallback across fonts or live changes to variable font axes. Text entered by a visitor needs a separate compilation step.
- **Mixed-direction text looks wrong.** The direction resolver uses Unicode 13 data from bidi-js. HarfBuzz handles letter shapes separately. Test newer directional characters with your own text.

## How much memory does it use?

Multiply the image width by its height and then by four. A 1,024 × 512 image needs 2 MiB once decoded and about another 2 MiB on the GPU. The compressed file size is not a measure of that memory.

For repeated lettering, [share one canvas and one loaded asset](api.md#many-copies-on-one-canvas). WebGL2 skips offscreen rectangles and draws visible copies of each asset together. Canvas2D can draw the same output but does more work on the CPU. Test large or overlapping artwork on the target device.

Native players share one frame loop. It stops when idle and stops counting elapsed time while the page is hidden. Each framework component normally owns a separate canvas, so thousands of components won't give you the savings of a shared scene.

## Why a standalone library?

The compiler needs to join outlines, change the number of strokes and decide which stroke reaches a shared pixel first. [Tegaki 1.1.0's plugin interface](https://github.com/gkurt/tegaki/blob/32654a4cfb0fa6a2873264cf693316acd59d1627/packages/renderer/src/core/types.ts#L376-L414) works on strokes that already exist. A custom painter would still need the compiler. It's simpler to let another timeline [drive the player's position](recipes.md).

React, Vue, Solid, Svelte and Angular manage their own HTML and use `bindInk`. The custom element manages a private shadow tree and calls `mountInk`. The Angular entry includes partial Ivy metadata for Angular's linker. Importing the core registers no tags and loads no framework or animation engine.

[What the tests show](verification.md) · [Report a problem](https://github.com/fawaz-alesayi/arabic-ink/issues/new)
