import { animate } from "motion";
import type { InkController } from "../types";
import { observeMotion, recipeDuration, type RecipeOptions } from "./shared";
/** Numeric Motion animation; no DOM measurement or per-letter components. */
export function motionInk(
  controller: InkController,
  options: RecipeOptions = {},
) {
  controller.seek(0);
  const animation = animate(0, 1, {
    duration: recipeDuration(options),
    ease: "linear",
    onUpdate: (p) => controller.seek(p),
  });
  if (options.paused) animation.pause();
  const unobserve = observeMotion(
    controller,
    // A paused Motion animation still reports its first frame later, which would
    // rewind the finished text to blank. Completing it leaves nothing pending.
    () => animation.complete(),
    options.ignoreReducedMotion,
  );
  return {
    animation,
    dispose() {
      unobserve();
      animation.stop();
    },
  };
}
