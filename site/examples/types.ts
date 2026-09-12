import type { InkAsset, InkController } from "arabic-ink";
export interface MountedExample {
  update(asset: InkAsset): void;
  destroy(): void;
}
export type ExampleMount = (
  host: HTMLElement,
  asset: InkAsset,
  ready: (controller: InkController) => void,
) => MountedExample;
