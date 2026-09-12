import { animate } from "animejs";
import type { InkController } from "../types";
import { observeMotion, recipeDuration, type RecipeOptions } from "./shared";
/** Recipe duration is seconds; Anime.js receives milliseconds. */
export function animeInk(
  controller: InkController,
  options: RecipeOptions = {},
) {
  const state = { progress: 0 };
  controller.seek(0);
  const animation = animate(state, {
    progress: 1,
    duration: recipeDuration(options) * 1000,
    ease: "linear",
    autoplay: !options.paused,
    onUpdate: () => controller.seek(state.progress),
  });
  const unobserve = observeMotion(
    controller,
    () => animation.pause(),
    options.ignoreReducedMotion,
  );
  return {
    animation,
    dispose() {
      unobserve();
      animation.cancel();
    },
  };
}
