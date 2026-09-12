import {
  createEffect,
  createSignal,
  onCleanup,
  onMount,
  type Accessor,
} from "solid-js";
import { bindInk, reportInkError, type InkViewOptions } from "../runtime/dom";
import type { InkAsset } from "../runtime/asset";
import type { InkController } from "../types";
/** Solid primitive. Pass accessors; create it under a component owner, not outside the render tree. */
export function createArabicInk(
  canvas: Accessor<HTMLCanvasElement | undefined>,
  fallback: Accessor<HTMLElement | undefined>,
  asset: Accessor<InkAsset>,
  options: Accessor<InkViewOptions> = () => ({}),
): Accessor<InkController | undefined> {
  const [controller, setController] = createSignal<InkController>();
  onMount(() =>
    createEffect(() => {
      const c = canvas(),
        f = fallback(),
        a = asset(),
        settings = options();
      if (!c || !f) return;
      try {
        const binding = bindInk(c, f, a, settings);
        setController(() => binding.controller);
        onCleanup(() => {
          binding.destroy();
          setController(undefined);
        });
      } catch (error) {
        reportInkError(error, settings);
      }
    }),
  );
  return controller;
}
