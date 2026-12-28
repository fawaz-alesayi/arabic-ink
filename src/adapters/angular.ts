import {
  afterRenderEffect,
  Component,
  ElementRef,
  input,
  untracked,
  viewChild,
} from "@angular/core";
import {
  bindInk,
  reportInkError,
  type InkViewOptions,
} from "../runtime/dom.js";
import type { InkAsset } from "../runtime/asset.js";

/** Server-render readable text. Connect the player only after browser rendering. */
@Component({
  standalone: true,
  selector: "arabic-ink-player",
  host: { style: "display:block" },
  template: `<span #fallback dir="auto" style="white-space:pre-wrap">{{
      asset().program.text
    }}</span
    ><canvas #surface hidden aria-hidden="true"></canvas>`,
})
export class ArabicInk {
  readonly asset = input.required<InkAsset>();
  readonly options = input<InkViewOptions>({});
  private readonly surface =
    viewChild.required<ElementRef<HTMLCanvasElement>>("surface");
  private readonly fallback =
    viewChild.required<ElementRef<HTMLElement>>("fallback");

  constructor() {
    afterRenderEffect((cleanup) => {
      const canvas = this.surface().nativeElement,
        text = this.fallback().nativeElement;
      const asset = this.asset(),
        options = this.options();
      untracked(() => {
        try {
          const binding = bindInk(canvas, text, asset, options);
          cleanup(() => binding.destroy());
        } catch (error) {
          reportInkError(error, options);
        }
      });
    });
  }
}
