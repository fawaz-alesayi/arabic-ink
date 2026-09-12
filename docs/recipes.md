# Animation recipes

Native playback is the smallest option. No engine is needed:

```ts
controller.seek(0);
controller.play({ duration: 3000 }); // milliseconds
```

The optional recipes below use **seconds** consistently, including the Anime.js wrapper. They return the real engine handle plus `dispose()`. Each recipe respects reduced motion at start and when the preference changes. Dispose its listener and animation before destroying the controller.

## GSAP

```ts
import { gsapInk } from "arabic-ink/recipes/gsap";

const recipe = gsapInk(controller, { duration: 3, paused: true, ease: "none" });
recipe.animation.progress(0.4);
recipe.animation.play();
// Or add recipe.animation to your existing GSAP timeline.
recipe.dispose();
```

## Motion

```ts
import { motionInk } from "arabic-ink/recipes/motion";

const recipe = motionInk(controller, { duration: 3, paused: true });
recipe.animation.time = 1.2;
recipe.animation.play();
recipe.dispose();
```

## Anime.js

```ts
import { animeInk } from "arabic-ink/recipes/anime";

const recipe = animeInk(controller, { duration: 3, paused: true });
recipe.animation.seek(1200); // Native Anime.js handle uses milliseconds.
recipe.animation.play();
recipe.dispose();
```

## Scroll, hover or another engine

Any animation library can control `seek(0…1)`. Pause native playback first. Do not run two owners against the same playhead.

```ts
controller.pause();
slider.addEventListener("input", () =>
  controller.seek(Number(slider.value) / 100),
);
```

For scroll-driven progress, use the timeline/scroll system already present in your application, throttle DOM measurement, and pass its normalized progress to `seek`. Respect reduced motion and retain readable text; do not delay navigation or form controls behind handwriting.

An engine may use its own clock, visibility policy or ticker. The native player's shared-RAF measurements do not measure third-party engine overhead. GSAP, Motion and Anime.js remain governed by their own licenses; the MIT package does not relicense them.
