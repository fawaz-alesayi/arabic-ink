import {
  createElement,
  useEffect,
  useRef,
  type HTMLAttributes,
  type RefObject,
  type ReactElement,
} from "react";
import { bindInk, reportInkError, type InkViewOptions } from "../runtime/dom";
import type { InkAsset } from "../runtime/asset";
import type { InkController } from "../types";

/** Lifecycle hook for existing canvas + fallback markup. Asset changes dispose the old scene. */
export function useArabicInk(
  canvas: RefObject<HTMLCanvasElement | null>,
  fallback: RefObject<HTMLElement | null>,
  asset: InkAsset,
  options: InkViewOptions = {},
) {
  const controller = useRef<InkController | undefined>(undefined),
    latest = useRef(options);
  latest.current = options;
  useEffect(() => {
    if (!canvas.current || !fallback.current) return;
    try {
      const binding = bindInk(canvas.current, fallback.current, asset, {
        ...latest.current,
        onReady: (c) => latest.current.onReady?.(c),
        onUpdate: (p) => latest.current.onUpdate?.(p),
        onComplete: () => latest.current.onComplete?.(),
      });
      controller.current = binding.controller;
      return () => {
        controller.current = undefined;
        binding.destroy();
      };
    } catch (error) {
      reportInkError(error, latest.current);
    }
  }, [
    asset,
    canvas,
    fallback,
    options.autoplay,
    options.duration,
    options.loop,
    options.ignoreReducedMotion,
    options.renderer,
    options.pixelRatio,
  ]);
  useEffect(() => {
    if (options.progress !== undefined)
      controller.current?.seek(options.progress);
  }, [options.progress, asset]);
  useEffect(() => {
    if (options.color) controller.current?.setColor(options.color);
  }, [options.color, asset]);
  return controller;
}
export interface ArabicInkProps
  extends Omit<HTMLAttributes<HTMLSpanElement>, "children" | "onProgress"> {
  asset: InkAsset;
  options?: InkViewOptions;
}
/** SSR renders ordinary readable text; the same nodes hydrate into the canvas player. */
export function ArabicInk({
  asset,
  options,
  style,
  ...attributes
}: ArabicInkProps): ReactElement {
  const canvas = useRef<HTMLCanvasElement>(null),
    fallback = useRef<HTMLSpanElement>(null);
  useArabicInk(canvas, fallback, asset, options);
  return createElement(
    "span",
    { ...attributes, style: { display: "block", ...style } },
    createElement(
      "span",
      { ref: fallback, dir: "auto", style: { whiteSpace: "pre-wrap" } },
      asset.program.text,
    ),
    createElement("canvas", { ref: canvas, hidden: true, "aria-hidden": true }),
  );
}
