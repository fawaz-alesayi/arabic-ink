import { gsap } from "gsap";
import type { InkController } from "../types";
import { observeMotion, recipeDuration, type RecipeOptions } from "./shared";
export interface GsapInkOptions extends RecipeOptions {
  ease?: string | ((progress: number) => number);
}
/** Owns only the tween. Dispose it before destroying the controller. Add `animation` to a GSAP timeline. */
export interface GsapInkRecipe {
  animation: ReturnType<typeof gsap.to>;
  dispose(): void;
}
export function gsapInk(
  controller: InkController,
  options: GsapInkOptions = {},
): GsapInkRecipe {
  const state = { progress: 0 };
  controller.seek(0);
  const animation = gsap.to(state, {
    progress: 1,
    duration: recipeDuration(options),
    ease: options.ease ?? "none",
    paused: options.paused ?? false,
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
      animation.kill();
    },
  };
}
