# Add Arabic Ink to your app

[Try all six players](https://ink.accelerate.sa/integrations) · [Prepare your text](../README.md#quick-start) · [Control playback](recipes.md)

Start with `hello.json` and `hello.png` in the same public folder. If your browser can open `/hello.json`, you're ready to use the examples below.

| I use…                                              | Start here                                                                                          |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| HTML, Astro or a framework that accepts custom tags | [Web Component](#web-component)                                                                     |
| A client-rendered app                               | [React](#react) · [Vue](#vue) · [Svelte 5](#svelte-5) · [Solid](#solid) · [Angular](#angular)       |
| A server-rendered app                               | [Next.js](#nextjs-app-router) · [Nuxt](#nuxt) · [SvelteKit](#sveltekit) · [SolidStart](#solidstart) |

## Web Component

This is the shortest path. The tag loads the files for you. In Astro, paste the following into your page. The script runs in the browser; you don't need a framework component.

```html
<arabic-ink src="/hello.json" duration="3000" lang="ar" dir="rtl">
  نكتب بالعربية
</arabic-ink>
<script>
  import { defineArabicInk } from "arabic-ink/element";
  defineArabicInk();
</script>
```

In plain HTML, put the registration code in a JavaScript module that your bundler processes. See the [Vite example](../README.md#quick-start). Call `defineArabicInk()` once. Repeating it is harmless.

**Keep the words inside the tag.** Readers see them before the animation loads and if it fails. Once the canvas is ready, screen readers get the text from the JSON, so the two strings should match.

| Want to…                   | What to do                                                                                       |
| -------------------------- | ------------------------------------------------------------------------------------------------ |
| Play for three seconds     | Set `duration="3000"`. The player respects reduced motion.                                       |
| Repeat                     | Add `loop`. To turn it off, remove the attribute; `loop="false"` still counts as present.        |
| Pause halfway              | Set `progress="0.5"`. Remove it to restart playback.                                             |
| Change phrases             | Change the words and `src` together. The element cancels the old request.                        |
| Reuse a file you've loaded | Set `element.asset` to the result of `loadInk`. Set it to `undefined` to use `src` again.        |
| Get the controls           | Read `element.controller` or listen for `ink-ready`. The event's `detail` is the new controller. |
| Handle a failure           | Listen for `ink-error` and inspect `event.detail`.                                               |

Changing `duration` or `loop` rebuilds the player without downloading the files again. Don't keep using an old controller after a change. Removing the tag releases the player. Putting it back loads it again.

Lit and Preact can pass string attributes. In Alpine, bind the URL with `x-bind:src`. In HTMX, register the tag on the outer page so it works in swapped fragments too. For Qwik, register it in browser code. The [application checks](verification.md) covered Qwik's DOM renderer, not Qwik City or resumability.

## Load a phrase for a component

The next five examples take an `asset`: the text and decoded image returned by `loadInk`. Load it in your browser entry module or a parent component, then pass it to the example as a prop or input.

```js
import { loadInk } from "arabic-ink";

const asset = await loadInk("/hello.json");
```

Load once if several components use the same phrase. If your page starts on the server, [keep the words on screen while loading](#server-rendering-and-hydration).

The first four examples show a finished phrase with a Play button. Press it to write the phrase again. Remove `autoplay: false` if you want the pen to start on its own.

## React

```tsx
import { ArabicInk } from "arabic-ink/react";
import type { InkAsset, InkController } from "arabic-ink";
import { useRef } from "react";

export function Heading({ asset }: { asset: InkAsset }) {
  const player = useRef<InkController | undefined>(undefined);
  return (
    <>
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
      <button type="button" onClick={() => player.current?.play()}>
        Play
      </button>
    </>
  );
}
```

For custom markup, pass your own refs to `useArabicInk(canvasRef, fallbackRef, asset, options)`. For a slider, set `options.progress` to a number from 0 to 1. Each update pauses playback at that point.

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

For your own markup, call `useArabicInk(canvasRef, fallbackRef, assetGetter, optionsGetter)`. To change a phrase or its settings, replace the object that the getter returns. A change inside a plain object may go unnoticed.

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

The attachment looks for both `data-ink-fallback` and `data-ink-canvas`. It runs in the browser and cleans up when its inputs change or its host disappears. Older code can keep using the `use:arabicInk` action.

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

Call `createArabicInk` inside the component so Solid can release the player when the component goes away. `player()` returns the current controller after the canvas is ready.

## Angular

Add the standalone component to `imports`. Use `<arabic-ink-player>`, not the custom tag `<arabic-ink>`. No custom element registration or schema override is needed.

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

This example starts automatically. Angular renders the words first and creates the player in the browser. Keep `options` stable and use `onReady` if you need controls. The Angular CLI links the component during the build.

## Server rendering and hydration

The reader should see the heading even before JavaScript runs. Send the text and the file URL from the server. Render the same text on the first browser pass, then call `loadInk` after the component mounts. If it fails, keep the text. If the reader leaves early, cancel the request.

### Next.js App Router

Put the loading code in a client component. The initial heading is still present in the server response.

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

Use `onMounted` for the download. A shallow ref holds the asset without making every pixel reactive.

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

Run the attachment only after the file is ready. The `else` branch supplies the initial heading.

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

Save the [Solid example](#solid) as `Heading.tsx` next to the page. Mount it once the asset is ready so the canvas exists when the player starts.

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

## Cleanup and scale

- The components release their players on removal. If you added a [timeline](recipes.md), dispose it **before** the component goes away.
- For continuous scrubbing, call `controller.seek` rather than rebuilding the player every frame.
- A few headings can each have their own canvas. For a wall of repeated words, [share one canvas](api.md#many-copies-on-one-canvas).

See the [version-by-version test record](verification.md) for the combinations we tried.
