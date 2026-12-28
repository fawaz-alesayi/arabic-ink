import { defineArabicInk } from "arabic-ink/element";
import type { ExampleMount } from "./types";

defineArabicInk();
export const mountExample: ExampleMount = (host, asset, ready) => {
  const node = document.createElement("arabic-ink");
  node.setAttribute("progress", "1");
  node.addEventListener("ink-ready", () => ready(node.controller!));
  const update = (next: typeof asset) => {
    node.textContent = next.program.text;
    node.asset = next;
  };
  update(asset);
  host.append(node);
  return { update, destroy: () => node.remove() };
};
