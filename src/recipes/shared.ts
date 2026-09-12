import type { InkController } from "../types";
export interface RecipeOptions {
  /** Seconds for all three recipes. */ duration?: number;
  paused?: boolean;
  ignoreReducedMotion?: boolean;
}
export function recipeDuration(options: RecipeOptions) {
  const duration = options.duration ?? 3;
  if (!Number.isFinite(duration) || duration <= 0)
    throw new TypeError("Recipe duration must be positive seconds");
  return duration;
}
export function observeMotion(
  controller: InkController,
  pause: () => void,
  ignore = false,
) {
  if (ignore || typeof matchMedia !== "function") return () => {};
  const query = matchMedia("(prefers-reduced-motion: reduce)");
  const changed = () => {
    if (query.matches) {
      pause();
      controller.seek(1);
    }
  };
  query.addEventListener("change", changed);
  changed();
  return () => query.removeEventListener("change", changed);
}
