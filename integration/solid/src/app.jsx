import { createSignal, onMount, onCleanup, Show } from "solid-js";
import { createArabicInk } from "arabic-ink/solid";
import { loadInk } from "arabic-ink";
function Heading(props) {
  let canvas, text;
  createArabicInk(
    () => canvas,
    () => text,
    () => props.asset,
    () => ({ progress: 0.75 }),
  );
  return (
    <h1>
      <span ref={text}>{props.asset.program.text}</span>
      <canvas ref={canvas} hidden aria-hidden="true" />
    </h1>
  );
}
export default function App() {
  const [asset, set] = createSignal();
  onMount(() => {
    const c = new AbortController();
    loadInk("/primary.json", { signal: c.signal })
      .then(set)
      .catch((e) => {
        if (!c.signal.aborted) throw e;
      });
    onCleanup(() => c.abort());
  });
  return (
    <Show when={asset()} fallback={<h1>نكتب بالعربية</h1>}>
      <Heading asset={asset()} />
    </Show>
  );
}
