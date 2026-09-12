import type { InkColor, InkController, PlaybackOptions } from "../types";
import type { InkAsset } from "./asset";
import { createInkScene, type InkScene, type SceneOptions } from "./scene";
export interface InkViewOptions extends PlaybackOptions, SceneOptions {
  autoplay?: boolean;
  progress?: number;
  color?: InkColor;
  onReady?: (controller: InkController) => void;
  onError?: (error: Error) => void;
}
export function reportInkError(error: unknown, options: InkViewOptions) {
  const value = error instanceof Error ? error : new Error(String(error));
  if (options.onError) options.onError(value);
  else console.warn("Arabic Ink kept its text fallback:", value.message);
}
export interface InkBinding {
  controller: InkController;
  scene: InkScene;
  destroy(): void;
}
/** Bind framework-owned markup. Plain text remains visible if setup fails or JavaScript is disabled. */
export function bindInk(
  canvas: HTMLCanvasElement,
  fallback: HTMLElement,
  asset: InkAsset,
  options: InkViewOptions = {},
): InkBinding {
  const oldStyle = canvas.getAttribute("style"),
    oldFallback = fallback.getAttribute("style"),
    oldHidden = canvas.hidden;
  const restore = () => {
    canvas.hidden = oldHidden;
    if (oldStyle === null) canvas.removeAttribute("style");
    else canvas.setAttribute("style", oldStyle);
    if (oldFallback === null) fallback.removeAttribute("style");
    else fallback.setAttribute("style", oldFallback);
  };
  let scene: InkScene;
  canvas.style.width = "100%";
  canvas.style.height = "auto";
  canvas.style.aspectRatio = `${asset.program.width}/${asset.program.height}`;
  canvas.hidden = false;
  try {
    scene = createInkScene(canvas, options);
  } catch (error) {
    restore();
    throw error;
  }
  let controller: InkController;
  try {
    controller = scene.add(asset, {
      ...(options.color ? { color: options.color } : {}),
      progress: options.progress ?? (options.autoplay === false ? 1 : 0),
    });
  } catch (error) {
    scene.destroy();
    restore();
    throw error;
  }
  // Keep the real string in the accessibility tree. The canvas is decorative, never a live region.
  fallback.style.cssText =
    "position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:pre;border:0;";
  let oldWidth = 0;
  const resize = () => {
    const width =
      canvas.getBoundingClientRect().width ||
      canvas.parentElement?.clientWidth ||
      asset.program.width;
    if (Math.abs(width - oldWidth) < 0.1) return;
    oldWidth = width;
    const height = (width * asset.program.height) / asset.program.width;
    scene.resize(width, height);
    controller.setRect({ x: 0, y: 0, width, height });
  };
  const observer =
    typeof ResizeObserver === "function"
      ? new ResizeObserver(resize)
      : undefined;
  try {
    resize();
    observer?.observe(canvas);
    if (options.autoplay !== false && options.progress === undefined)
      controller.play(options);
    options.onReady?.(controller);
  } catch (error) {
    observer?.disconnect();
    scene.destroy();
    restore();
    throw error;
  }
  let alive = true;
  return {
    scene,
    controller,
    destroy() {
      if (!alive) return;
      alive = false;
      observer?.disconnect();
      scene.destroy();
      restore();
    },
  };
}
/** Vanilla convenience. This function owns the host's children until destroy(). */
export function mountInk(
  host: HTMLElement,
  asset: InkAsset,
  options: InkViewOptions = {},
): InkBinding {
  const previous = [...host.childNodes],
    fallback = document.createElement("span"),
    canvas = document.createElement("canvas");
  fallback.textContent = asset.program.text;
  fallback.dir = "auto";
  canvas.hidden = true;
  canvas.setAttribute("aria-hidden", "true");
  host.replaceChildren(fallback, canvas);
  let binding: InkBinding;
  try {
    binding = bindInk(canvas, fallback, asset, options);
  } catch (error) {
    host.replaceChildren(...previous);
    throw error;
  }
  return {
    ...binding,
    destroy() {
      binding.destroy();
      host.replaceChildren(...previous);
    },
  };
}
