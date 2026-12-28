import type { Action } from "svelte/action";
import {
  bindInk,
  reportInkError,
  type InkBinding,
  type InkViewOptions,
} from "../runtime/dom";
import type { InkAsset } from "../runtime/asset";
export interface ArabicInkActionOptions {
  asset: InkAsset;
  options?: InkViewOptions;
}
/** Svelte 5 action. Mark its child nodes with data-ink-canvas and data-ink-fallback. */
export const arabicInk: Action<HTMLElement, ArabicInkActionOptions> = (
  host,
  parameters,
) => {
  const canvas = host.querySelector<HTMLCanvasElement>("[data-ink-canvas]"),
    fallback = host.querySelector<HTMLElement>("[data-ink-fallback]");
  if (!canvas || !fallback)
    throw new Error(
      "arabicInk needs [data-ink-canvas] and [data-ink-fallback] children",
    );
  let binding: InkBinding | undefined;
  const update = (next: ArabicInkActionOptions) => {
    binding?.destroy();
    binding = undefined;
    try {
      binding = bindInk(canvas, fallback, next.asset, next.options);
    } catch (error) {
      reportInkError(error, next.options ?? {});
    }
  };
  update(parameters);
  return {
    update,
    destroy() {
      binding?.destroy();
    },
  };
};

/** Svelte 5 attachment. Changes to the expression recreate the binding. */
export function attachArabicInk(parameters: ArabicInkActionOptions) {
  return (host: HTMLElement) => arabicInk(host, parameters)?.destroy;
}
