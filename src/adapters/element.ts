import { loadInk, type InkAsset } from "../runtime/asset";
import { mountInk, type InkBinding } from "../runtime/dom";
import type { InkController } from "../types";

export interface ArabicInkElement extends HTMLElement {
  /** A shared decoded asset takes priority over src. Clear it to resume URL loading. */
  asset: InkAsset | undefined;
  readonly controller: InkController | undefined;
}
declare global {
  interface HTMLElementTagNameMap {
    "arabic-ink": ArabicInkElement;
  }
}

/** Explicit, idempotent registration. Safe to import or call during SSR. */
export function defineArabicInk(): void {
  if (typeof customElements === "undefined" || customElements.get("arabic-ink"))
    return;
  class Player extends HTMLElement implements ArabicInkElement {
    static observedAttributes = ["src", "duration", "loop", "progress"];
    #connected = false;
    #asset: InkAsset | undefined;
    #loaded: InkAsset | undefined;
    #request: AbortController | undefined;
    #binding: InkBinding | undefined;
    #slot = document.createElement("slot");
    #host = document.createElement("span");
    #root = this.attachShadow({ mode: "open" });

    constructor() {
      super();
      const style = document.createElement("style");
      style.textContent = ":host{display:block}span{display:block}";
      this.#root.append(style, this.#slot);
      // A property set by a framework before upgrade shadows the setter.
      if (Object.hasOwn(this, "asset")) {
        const value = this.asset;
        Reflect.deleteProperty(this, "asset");
        this.asset = value;
      }
    }

    get asset() {
      return this.#asset;
    }
    set asset(value: InkAsset | undefined) {
      if (value === this.#asset) return;
      this.#asset = value;
      this.#load();
    }
    get controller() {
      return this.#binding?.controller;
    }
    connectedCallback() {
      this.#connected = true;
      this.#load();
    }
    disconnectedCallback() {
      this.#connected = false;
      this.#reset();
    }
    attributeChangedCallback(
      name: string,
      old: string | null,
      value: string | null,
    ) {
      if (old === value || !this.#connected) return;
      if (name === "src") {
        if (!this.#asset) this.#load();
      } else if (
        name === "progress" &&
        value !== null &&
        this.controller &&
        Number.isFinite(Number(value))
      ) {
        this.controller.seek(Number(value));
      } else if (this.#loaded) this.#render(this.#loaded);
    }

    #restore() {
      this.#binding?.destroy();
      this.#binding = undefined;
      this.#host.replaceWith(this.#slot);
    }
    #reset() {
      this.#request?.abort();
      this.#request = undefined;
      this.#loaded = undefined;
      this.#restore();
    }
    #error(detail: unknown) {
      this.#restore();
      this.dispatchEvent(
        new CustomEvent("ink-error", { detail, bubbles: true }),
      );
    }
    async #load() {
      this.#reset();
      if (!this.#connected) return;
      if (this.#asset) {
        this.#render(this.#asset);
        return;
      }
      const src = this.getAttribute("src")?.trim();
      if (!src) return;
      const request = (this.#request = new AbortController());
      try {
        const asset = await loadInk(src, { signal: request.signal });
        if (!request.signal.aborted) this.#render(asset);
      } catch (error) {
        if (!request.signal.aborted) this.#error(error);
      } finally {
        if (this.#request === request) this.#request = undefined;
      }
    }
    #render(asset: InkAsset) {
      this.#loaded = asset;
      this.#restore();
      const duration = this.getAttribute("duration"),
        progress = this.getAttribute("progress");
      try {
        if (
          duration !== null &&
          (!Number.isFinite(Number(duration)) || Number(duration) <= 0)
        )
          throw new TypeError("Duration must be positive");
        this.#slot.replaceWith(this.#host);
        this.#binding = mountInk(this.#host, asset, {
          ...(duration === null ? {} : { duration: Number(duration) }),
          ...(progress === null ? {} : { progress: Number(progress) }),
          loop: this.hasAttribute("loop"),
        });
      } catch (error) {
        this.#error(error);
        return;
      }
      this.dispatchEvent(
        new CustomEvent("ink-ready", {
          detail: this.controller,
          bubbles: true,
        }),
      );
    }
  }
  customElements.define("arabic-ink", Player);
}
