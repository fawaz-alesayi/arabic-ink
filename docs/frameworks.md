# Framework integration

Load assets once, outside the repeated component tree. Unless loading by URL, these examples assume `asset: InkAsset` is already available. Keep a readable text fallback while loading. The included adapters are tested with React 19.3, Solid 1.9.15, Svelte 5.57 Vue 3.5.42 and Angular 22.3.4; this is not a claim about every past or future version.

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
  import { attachArabicInk } from 'arabic-ink/svelte';
  import type { InkAsset, InkController } from 'arabic-ink';
  let { asset }: { asset: InkAsset } = $props();
  let player: InkController | undefined;
</script>

<div {@attach attachArabicInk({ asset, options: {
  autoplay: false,
  onReady: controller => { player = controller; },
}})}>
  <span data-ink-fallback dir="auto">{asset.program.text}</span>
  <canvas data-ink-canvas hidden aria-hidden="true"></canvas>
</div>
<button onclick={() => player?.play()}>Play</button>
```

The attachment releases its binding on update and removal. The original `use:arabicInk` action remains available for existing projects. Use the controller for continuous scrubbing instead of changing the attachment parameters on every frame. The attachment doesn't run during SSR.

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

## Angular

Use the standalone component in an Angular 22.3.4 app. The Angular CLI links the partial Ivy component during the application build. The selector is deliberately different from the optional custom element; no schema override or custom-element registration is needed.

```ts
import { Component, input } from "@angular/core";
import { ArabicInk } from "arabic-ink/angular";
import type { InkAsset } from "arabic-ink";

@Component({
  standalone: true,
  selector: "app-heading",
  imports: [ArabicInk],
  template: `<h1 dir="rtl">
    <arabic-ink-player [asset]="asset()" [options]="options" />
  </h1>`,
})
export class Heading {
  readonly asset = input.required<InkAsset>();
  readonly options = { duration: 3000 };
}
```

The component renders the source text and a hidden canvas. An Angular render effect creates the player in the browser, cleans up on replacement and releases it on destruction. Pass stable options, and use `onReady` to capture a controller for per-frame changes.

## Web Component

For ordinary HTML or Astro, put the markup in your page and the registration in a bundled browser script. An Astro page can use this directly without a framework island:

```html
<arabic-ink src="/hello.json" duration="3000" lang="ar" dir="rtl">
  نكتب بالعربية
</arabic-ink>
<script>
  import { defineArabicInk } from "arabic-ink/element";
  defineArabicInk();
</script>
```

The function registers once and does nothing on the server. The element keeps framework-owned children intact. It displays them through a slot while loading and after errors, then shows a canvas with an accessible copy of the compiled text. Set the child text to match the file. Changing `src` cancels the old request. Removing the element also destroys its scene. Reinsertion loads it again.

- `duration` is in milliseconds; `loop` is a boolean attribute (remove it to turn looping off). Autoplay honors reduced motion.
- `progress` from 0 to 1 pauses playback and seeks. Removing it restarts playback. Changing duration or loop recreates the player without refetching.
- Set the JavaScript property `element.asset` to share a decoded asset instead of fetching it again. Set it to `undefined` to resume using `src`.
- Listen for `ink-ready` (controller in `event.detail`) or `ink-error` (error in `event.detail`). Read `element.controller` for an already-mounted element. A replaced controller must not be reused.

Lit and Preact can render the tag with string attributes. In Alpine use `x-bind:src`. With HTMX register once in the outer page, not in each fragment. In Qwik register in browser code; the compatibility check used Qwik's DOM renderer, not Qwik City or resumability.

## Server rendering and hydration

Don't decode textures on the server. Render the same text in the server response and the initial browser render. Load the asset after mounting. Keep the fallback if loading fails. A URL and text are enough to cross the server/client boundary.

### Next.js App Router

```jsx
"use client";
import { useEffect, useState } from "react";
import { loadInk } from "arabic-ink";
import { ArabicInk } from "arabic-ink/react";

export default function Heading() {
  const [asset, setAsset] = useState(null);
  useEffect(() => {
    const request = new AbortController();
    loadInk("/hello.json", { signal: request.signal })
      .then(setAsset)
      .catch((e) => {
        if (!request.signal.aborted) console.warn(e);
      });
    return () => request.abort();
  }, []);
  return (
    <h1 dir="rtl">{asset ? <ArabicInk asset={asset} /> : "نكتب بالعربية"}</h1>
  );
}
```

### Nuxt

```vue
<script setup>
import { loadInk } from "arabic-ink";
import { ArabicInk } from "arabic-ink/vue";
const asset = shallowRef();
const request = new AbortController();
onMounted(async () => {
  try {
    asset.value = await loadInk("/hello.json", { signal: request.signal });
  } catch (e) {
    if (!request.signal.aborted) console.warn(e);
  }
});
onBeforeUnmount(() => request.abort());
</script>

<template>
  <h1 dir="rtl">
    <ArabicInk v-if="asset" :asset="asset" />
    <span v-else>نكتب بالعربية</span>
  </h1>
</template>
```

### SvelteKit

```svelte
<script>
  import { onMount } from "svelte";
  import { loadInk } from "arabic-ink";
  import { attachArabicInk } from "arabic-ink/svelte";
  let asset = $state.raw();
  onMount(() => {
    const request = new AbortController();
    loadInk("/hello.json", { signal: request.signal })
      .then(a => asset = a)
      .catch(e => { if (!request.signal.aborted) console.warn(e); });
    return () => request.abort();
  });
</script>
{#if asset}
  <h1 dir="rtl" {@attach attachArabicInk({ asset })}>
    <span data-ink-fallback>{asset.program.text}</span>
    <canvas data-ink-canvas hidden aria-hidden="true"></canvas>
  </h1>
{:else}
  <h1 dir="rtl">نكتب بالعربية</h1>
{/if}
```

### SolidStart

Use the Solid `Heading` above as a child, so the canvas refs exist when the primitive mounts.

```jsx
import { createSignal, onCleanup, onMount, Show } from "solid-js";
import { loadInk } from "arabic-ink";
import { Heading } from "./Heading";

export default function Page() {
  const [asset, setAsset] = createSignal();
  onMount(() => {
    const request = new AbortController();
    loadInk("/hello.json", { signal: request.signal })
      .then(setAsset)
      .catch((e) => {
        if (!request.signal.aborted) console.warn(e);
      });
    onCleanup(() => request.abort());
  });
  return (
    <Show when={asset()} fallback={<p dir="rtl">نكتب بالعربية</p>}>
      <Heading asset={asset()} />
    </Show>
  );
}
```
