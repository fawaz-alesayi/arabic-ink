<script>
import {onMount} from "svelte";
import {loadInk} from "arabic-ink";
import {attachArabicInk} from "arabic-ink/svelte";
let asset=$state.raw();
onMount(()=>{
 const c=new AbortController();
 loadInk("/primary.json",{signal:c.signal}).then(a=>asset=a).catch(e=>{if(!c.signal.aborted)throw e});
 return ()=>c.abort()
});
</script>
{#if asset}
<h1 {@attach attachArabicInk({asset,options:{progress:0.75}})}><span data-ink-fallback>{asset.program.text}</span><canvas hidden aria-hidden="true" data-ink-canvas></canvas></h1>
{:else}<h1>نكتب بالعربية</h1>{/if}
