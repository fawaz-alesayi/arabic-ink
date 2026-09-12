import type {
  InkColor,
  InkController,
  InkRect,
  PlaybackOptions,
} from "../types";
import { scheduler } from "./scheduler";
export const clampProgress = (p: number) => {
  if (!Number.isFinite(p)) throw new TypeError("Progress must be finite");
  return Math.min(1, Math.max(0, p));
};
export function validRect(rect: InkRect) {
  if (
    ![rect.x, rect.y, rect.width, rect.height].every(Number.isFinite) ||
    rect.width < 0 ||
    rect.height < 0
  )
    throw new TypeError("Invalid ink rectangle");
  return { ...rect };
}
export function validColor(color: InkColor): InkColor {
  if (
    color.length !== 4 ||
    !color.every((v) => Number.isFinite(v) && v >= 0 && v <= 1)
  )
    throw new TypeError("Use four color channels in the range 0–1");
  return [...color];
}
export interface Instance {
  progress: number;
  rect: InkRect;
  color: InkColor;
}
export function makeController(
  instance: Instance,
  defaultDuration: number,
  dirty: () => void,
  remove: () => void,
): InkController {
  let alive = true,
    stop: (() => void) | undefined,
    options: PlaybackOptions = {};
  let media: MediaQueryList | undefined;
  const assertAlive = () => {
    if (!alive) throw new Error("Ink controller has been destroyed");
  };
  const pause = () => {
    stop?.();
    stop = undefined;
    media?.removeEventListener("change", motion);
    media = undefined;
  };
  const finish = () => {
    pause();
    options.onComplete?.();
  };
  const update = (p: number) => {
    instance.progress = p;
    dirty();
    options.onUpdate?.(p);
  };
  const motion = () => {
    if (media?.matches) {
      update(1);
      finish();
    }
  };
  const tick = (delta: number) => {
    const next =
      instance.progress + delta / (options.duration ?? defaultDuration);
    if (next >= 1) {
      if (options.loop) update(next % 1);
      else {
        update(1);
        finish();
      }
    } else update(next);
  };
  return {
    get progress() {
      return instance.progress;
    },
    get playing() {
      return !!stop;
    },
    play(next = {}) {
      assertAlive();
      pause();
      options = { ...next };
      if (
        !Number.isFinite(options.duration ?? defaultDuration) ||
        (options.duration ?? defaultDuration) <= 0
      )
        throw new TypeError("Duration must be positive");
      if (!options.ignoreReducedMotion && typeof matchMedia === "function") {
        media = matchMedia("(prefers-reduced-motion: reduce)");
        media.addEventListener("change", motion);
        if (media.matches) {
          motion();
          return;
        }
      }
      if (instance.progress >= 1) update(0);
      stop = scheduler.subscribe(tick);
    },
    pause,
    seek(p) {
      assertAlive();
      const progress = clampProgress(p);
      pause();
      update(progress);
    },
    setRect(rect) {
      assertAlive();
      instance.rect = validRect(rect);
      dirty();
    },
    setColor(color) {
      assertAlive();
      instance.color = validColor(color);
      dirty();
    },
    destroy() {
      if (!alive) return;
      pause();
      alive = false;
      remove();
    },
  };
}
