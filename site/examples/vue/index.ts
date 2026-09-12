import { createApp, h, shallowRef } from "vue";
import { ArabicInk } from "arabic-ink/vue";
import type { ExampleMount } from "../types";
export const mountExample: ExampleMount = (host, initial, ready) => {
  const asset = shallowRef(initial),
    options = { autoplay: false, onReady: ready };
  const app = createApp({
    setup: () => () => h(ArabicInk, { asset: asset.value, options }),
  });
  app.mount(host);
  return {
    update: (next) => {
      asset.value = next;
    },
    destroy: () => app.unmount(),
  };
};
