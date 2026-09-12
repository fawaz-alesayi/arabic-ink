# Framework integration

Load assets once, outside the repeated component tree. The examples below assume `asset: InkAsset` is already available. Keep a readable text fallback while loading. The included adapters are tested with React 19.3, Solid 1.9.15, Svelte 5.57 and Vue 3.5.42; this is not a claim about every past or future version.

## React

```tsx
import { ArabicInk } from "arabic-ink/react";
import type { InkAsset, InkController } from "arabic-ink";
import { useRef } from "react";

export function Heading({ asset }: { asset: InkAsset }) {
  const player = useRef<InkController | undefined>(undefined);
  return (
    <ArabicInk
      asset={asset}
      options={{
        autoplay: false,
        onReady: (controller) => {
          player.current = controller;
        },
        onError: (error) => console.warn(error.message),
      }}
    />
  );
}
```

`useArabicInk(canvasRef, fallbackRef, asset, options)` binds your own markup. `options.progress` is controlled: changing it seeks and pauses playback. The component renders ordinary text during SSR and cleans up under React Strict Mode. Do not replace its internal children.

## Solid

```tsx
import { createArabicInk } from "arabic-ink/solid";
import type { InkAsset } from "arabic-ink";

export function Heading(props: { asset: InkAsset }) {
  let canvas: HTMLCanvasElement | undefined;
  let fallback: HTMLSpanElement | undefined;
  const player = createArabicInk(
    () => canvas,
    () => fallback,
    () => props.asset,
    () => ({ autoplay: false }),
  );
  return (
    <div>
      <span ref={fallback} dir="auto">
        {props.asset.program.text}
      </span>
      <canvas ref={canvas} hidden aria-hidden="true" />
      <button onClick={() => player()?.play()}>Play</button>
    </div>
  );
}
```

Create the primitive under a component owner. Its accessors react to asset/options replacement. For per-frame control, call the returned controller rather than replacing the options object every frame.

## Svelte 5

```svelte
<script lang="ts">
  import { arabicInk } from 'arabic-ink/svelte';
  import type { InkAsset, InkController } from 'arabic-ink';
  let { asset }: { asset: InkAsset } = $props();
  let player: InkController | undefined;
</script>

<div use:arabicInk={{ asset, options: {
  autoplay: false,
  onReady: controller => { player = controller; },
}}}>
  <span data-ink-fallback dir="auto">{asset.program.text}</span>
  <canvas data-ink-canvas hidden aria-hidden="true"></canvas>
</div>
<button onclick={() => player?.play()}>Play</button>
```

The action's update replaces the binding, and destroy releases it. Use the controller for continuous scrubbing instead of changing the action's parameters on every frame. The action doesn't run during SSR.

## Vue

```vue
<script setup lang="ts">
import { ArabicInk } from "arabic-ink/vue";
import type { InkAsset, InkController } from "arabic-ink";
import { shallowRef } from "vue";
defineProps<{ asset: InkAsset }>();
const player = shallowRef<InkController>();
const options = {
  autoplay: false,
  onReady: (c: InkController) => {
    player.value = c;
  },
};
</script>

<template>
  <ArabicInk :asset="asset" :options="options" />
  <button @click="player?.play()">Play</button>
</template>
```

`useArabicInk(canvasRef, fallbackRef, assetGetter, optionsGetter)` is available for custom markup. Replace a referenced asset/options object to rebind. Mutating a plain options object in place is not a reactive update contract.

## Cleanup and scale

Every adapter owns a scene for its component. This is convenient for a few headings, not thousands of DOM nodes. For massive concurrency, render one canvas and bind `createInkScene` to your framework's mount/unmount lifecycle. Share assets and add multiple scene instances.

If you use an external animation recipe, dispose that recipe **before** destroying its controller or unmounting the component. The framework adapter cannot automatically discover and cancel third-party timelines you created elsewhere.
