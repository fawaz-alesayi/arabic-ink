import { mount, unmount } from "svelte";
import Example from "./Example.svelte";
import type { ExampleMount } from "../types";
export const mountExample: ExampleMount = (host, initialAsset, ready) => {
  const component = mount(Example, {
    target: host,
    props: { initialAsset, ready },
  });
  return {
    update: (next) => component.update(next),
    destroy: () => {
      void unmount(component);
    },
  };
};
