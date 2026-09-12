import { createSignal } from "solid-js";
import { render } from "solid-js/web";
import { createArabicInk } from "arabic-ink/solid";
import type { InkAsset } from "arabic-ink";
import type { ExampleMount } from "../types";
export const mountExample: ExampleMount = (host, initial, ready) => {
  let update: (asset: InkAsset) => void = () => {};
  const dispose = render(() => {
    const [asset, setAsset] = createSignal(initial);
    update = (next) => setAsset(next);
    let canvas: HTMLCanvasElement | undefined,
      fallback: HTMLSpanElement | undefined;
    createArabicInk(
      () => canvas,
      () => fallback,
      asset,
      () => ({ autoplay: false, onReady: ready }),
    );
    return (
      <span style={{ display: "block" }}>
        <span ref={fallback} dir="auto" style={{ "white-space": "pre-wrap" }}>
          {asset().program.text}
        </span>
        <canvas ref={canvas} hidden aria-hidden="true" />
      </span>
    );
  }, host);
  return { update: (next) => update(next), destroy: dispose };
};
