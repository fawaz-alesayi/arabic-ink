# Arabic Ink

[العربية](README.ar.md) · [Try it](https://ink.accelerate.sa/) · [Browse 57 fonts](https://ink.accelerate.sa/fonts) · [npm](https://www.npmjs.com/package/arabic-ink) · [v0.4.0](https://github.com/fawaz-alesayi/arabic-ink/releases/tag/v0.4.0)

Arabic Ink is an open-source JavaScript library that animates Arabic handwriting on a web page. Give it a phrase and a font. You decide where the pen lifts, when it adds the dots and how long the writing takes.

Try it on a **heading, invitation or greeting**. The lettering scales to fit its container, but it won't break into new lines. For paragraphs that wrap or text your visitors edit, use ordinary HTML.

## Quick start

Let's make **نكتب بالعربية** appear over three seconds. You'll need a project that bundles browser JavaScript (this example uses Vite), Node.js 22.22.3 or newer, and a trusted Arabic font you have permission to use.

### 1. Make the animation files

Run these commands from your project folder. Replace `./font.ttf` with the path to your font.

```sh
npm install arabic-ink
npx arabic-ink --font ./font.ttf --text "نكتب بالعربية" --out ./public/hello
```

You should now have two files in `public/`. Keep them together:

- `hello.json` contains the text, its dimensions and the name of the PNG.
- `hello.png` tells the browser when to reveal each part of the lettering. Its odd colors are intentional. Don't resize it or let an image optimizer convert it.

The command runs on your computer. Visitors download the two files, not your font. **Run it again if you change the text, font, line breaks or stroke order.** Changing playback speed or ink color doesn't require new files.

Using Bun 1.4+? Use `bun add arabic-ink` and replace `npx arabic-ink` with `bunx --bun arabic-ink`.

### 2. Add the heading

In `index.html`, put the words inside the tag so people can read them before the animation loads or if it fails. If you already load an entry script, use that file instead of adding a second one.

```html
<h1 lang="ar" dir="rtl">
  <arabic-ink src="/hello.json" duration="3000">نكتب بالعربية</arabic-ink>
</h1>
<script type="module" src="/main.js"></script>
```

### 3. Register the tag

In `main.js`:

```js
import { defineArabicInk } from "arabic-ink/element";

defineArabicInk();
```

Start the project (`npm run dev` in Vite) and open the local URL. The heading should write itself once. People who prefer reduced motion see the complete heading immediately. The words remain available to screen readers.

Try `duration="6000"` for a slower hand, `loop` to repeat or `progress="0.5"` to pause halfway. Remove `progress` to resume automatic playback.

## Choose how the pen moves

A font shows the finished word. Arabic Ink estimates how a pen might have drawn it. **Watch the joins and dots before you publish**, especially with decorative fonts.

Compare [سلام with a continuous stroke](https://ink.accelerate.sa/fonts?font=amiri&sample=lam#inspector) and [سلام with a lift](https://ink.accelerate.sa/fonts?font=amiri&sample=lam-lifted#inspector). In the first, the pen travels up the tall ل and back down. In the second, it lifts and starts at the top. Some fonts look the same either way.

| When you want the pen to…                        | Add this to the command         |
| ------------------------------------------------ | ------------------------------- |
| Follow the join into a tall letter               | `--pen-style flowing` (default) |
| Lift and start from above where the shape allows | `--pen-style lifted`            |
| Dot each group of joined letters as it finishes  | `--mark-timing part` (default)  |
| Dot a letter at the first lift after reaching it | `--mark-timing stroke`          |
| Wait until the whole word is written             | `--mark-timing word`            |

You can combine one choice from each group. For example:

```sh
npx arabic-ink --font ./font.ttf --text "نكتب" --pen-style lifted --mark-timing stroke --out ./public/early
```

Use `src="/early.json"` and change the fallback text to **نكتب**. To let visitors switch styles, generate each version under a different name and switch `src`. [Try all six combinations](https://ink.accelerate.sa/#strokes).

## If something looks wrong

| What you see                               | First thing to check                                                                                                                |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Only plain text                            | Open `/hello.json` and `/hello.png` on your local site. Both must load as files, not an HTML error page. Check that `main.js` runs. |
| The whole word appears at once             | Check the device's reduced-motion setting and remove any `progress` attribute.                                                      |
| Missing letters                            | Use a font that contains every character in the phrase. The compiler doesn't silently switch fonts.                                 |
| A blurry heading                           | Try `--resolution 256` for roughly 128 px type on a 2× screen. Increase it for larger text.                                         |
| The right word, but the wrong pen movement | Add `--debug` to inspect the strokes, or [compare fonts](https://ink.accelerate.sa/fonts).                                          |

## Frameworks and animation engines

- **[React, Vue, Angular, Svelte, Solid and Astro](docs/frameworks.md)** · [Live examples](https://ink.accelerate.sa/integrations) · [Server rendering](docs/frameworks.md#server-rendering-and-hydration)
- **[Play, pause, scrub or sync with Motion, GSAP and Anime.js](docs/recipes.md)**. You don't need an extra library for normal playback.

## Data and control API

[Compiler and browser reference](docs/api.md) covers TypeScript, font settings, multiline text, custom controls, colors and cleanup.

## Many concurrent instances

For a repeated pattern, load the phrase once and draw many copies on one canvas. [Shared canvas example](docs/api.md#many-copies-on-one-canvas) · [Test your browser](https://ink.accelerate.sa/fonts#performance)

## How it works

[From font to animation](docs/architecture.md) · [Handwriting study](docs/motion.md) · [Test results](docs/verification.md)

## Report a problem

[Open an issue](https://github.com/fawaz-alesayi/arabic-ink/issues/new) and tell us what happened and what you expected. If a stroke looks wrong, include the phrase and font name. A screenshot or short video can help, but neither is required.

We welcome issue reports, but we don’t accept pull requests.

The code uses the [MIT license](LICENSE). Fonts, datasets and other libraries have [their own terms](THIRD_PARTY_NOTICES.md).
