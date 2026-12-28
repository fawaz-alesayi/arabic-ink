<script lang="ts">
  import type { InkAsset, InkController } from 'arabic-ink';
  import { untrack } from 'svelte';
  import { attachArabicInk } from 'arabic-ink/svelte';
  let { initialAsset, ready }: { initialAsset: InkAsset; ready: (controller: InkController) => void } = $props();
  let asset = $state(untrack(() => initialAsset));
  export function update(next: InkAsset) { asset = next; }
</script>
<span style="display:block" {@attach attachArabicInk({asset, options:{autoplay:false,onReady:ready}})}>
  <span data-ink-fallback dir="auto" style="white-space:pre-wrap">{asset.program.text}</span>
  <canvas data-ink-canvas hidden aria-hidden="true"></canvas>
</span>
