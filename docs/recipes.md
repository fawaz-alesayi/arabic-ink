# Play, pause and sync handwriting

[Try the controls](https://ink.accelerate.sa/integrations#recipes-heading) · [Create a controller](api.md#control-an-existing-heading)

Use the built-in player for a heading that writes itself. Use an animation library when the writing needs to follow something else, such as a title sequence.

The examples below are alternatives. They use `controller` from `view.controller` or your component's `onReady` callback.

## Play for three seconds

```js
controller.seek(0);
controller.play({ duration: 3000 });
```

`seek(0)` hides the ink. `seek(0.5)` pauses halfway. `seek(1)` shows the whole phrase. Calling `play` on a finished phrase starts it again.

## Let the reader drag the pen

Add `<input id="pen" type="range" min="0" max="100" value="100" dir="rtl" aria-label="Writing progress">`. The right edge is the start of the phrase.

```js
const slider = document.querySelector("#pen");
function scrub() {
  controller.seek(slider.valueAsNumber / 100);
}
scrub();
slider.addEventListener("input", scrub);
```

Remove the listener with `slider.removeEventListener("input", scrub)` when you remove the control. For scrolling, pass the fraction of the section already scrolled to `seek`. Show the finished words instead of requiring a scroll when the reader prefers reduced motion.

## Follow an animation timeline

Install just the engine you use. Each helper returns `recipe.animation`, the engine's own controls, and `recipe.dispose()`, which stops it and removes its listener. The helpers start at zero and play immediately unless you pass `paused: true`.

**Watch the units:** the built-in player takes **milliseconds**. All three helpers take **seconds**.

### GSAP

Install with `npm install gsap`. Use a linear stroke or pass a GSAP easing curve.

```js
import { gsapInk } from "arabic-ink/recipes/gsap";

const recipe = gsapInk(controller, { duration: 3, ease: "none" });
```

For an existing timeline, add `recipe.animation` to it. To jump to 40%, call `recipe.animation.progress(0.4)`.

### Motion

Install with `npm install motion`.

```js
import { motionInk } from "arabic-ink/recipes/motion";

const recipe = motionInk(controller, { duration: 3 });
```

Jump to 1.2 seconds with `recipe.animation.time = 1.2`. A custom spring that bounces past the end can erase strokes on the way back. If you're driving `seek` yourself with Motion, use `bounce: 0` for forward-only writing.

**Using npm 0.4.0?** A delayed Motion frame can clear the word after reduced motion has shown it. Use the built-in player if this affects your page. The development version fixes that late frame.

### Anime.js

Install with `npm install animejs`.

```js
import { animeInk } from "arabic-ink/recipes/anime";

const recipe = animeInk(controller, { duration: 3 });
```

The helper takes seconds, but the Anime.js handle takes milliseconds: `recipe.animation.seek(1200)` jumps to 1.2 seconds.

## When you change or remove the animation

Only one thing should control the pen at a time. Calling `controller.pause()` stops native playback, not an external timeline. Dispose the old recipe before starting another one or handing control to a slider.

In your page or component's cleanup callback, run these in order:

```js
recipe.dispose();
view.destroy(); // Only if you created the view with mountInk or bindInk.
```

Framework components clean up their own views. You still own any recipe you created. Each engine has its own clock and [license](../THIRD_PARTY_NOTICES.md). The [native playback measurements](verification.md#shared-scene-benchmark) don't include those engines.
