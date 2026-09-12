import { createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ArabicInk } from "arabic-ink/react";
import type { ExampleMount } from "../types";
export const mountExample: ExampleMount = (host, asset, ready) => {
  const root = createRoot(host),
    render = (next: typeof asset) =>
      root.render(
        createElement(
          StrictMode,
          {},
          createElement(ArabicInk, {
            asset: next,
            options: { autoplay: false, onReady: ready },
          }),
        ),
      );
  render(asset);
  return { update: render, destroy: () => root.unmount() };
};
