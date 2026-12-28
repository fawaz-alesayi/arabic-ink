import { createComponent } from "@angular/core";
import { createApplication } from "@angular/platform-browser";
import { ArabicInk } from "arabic-ink/angular";
import type { ExampleMount } from "./types";

// One application for all remounts; each instance owns only its view.
const app = await createApplication();
export const mountExample: ExampleMount = (host, asset, ready) => {
  const node = document.createElement("arabic-ink-player");
  host.append(node);
  const component = createComponent(ArabicInk, {
    environmentInjector: app.injector,
    hostElement: node,
  });
  component.setInput("options", { autoplay: false, onReady: ready });
  component.setInput("asset", asset);
  app.attachView(component.hostView);
  app.tick();
  return {
    update(next) {
      component.setInput("asset", next);
      app.tick();
    },
    destroy() {
      app.detachView(component.hostView);
      component.destroy();
      node.remove();
    },
  };
};
