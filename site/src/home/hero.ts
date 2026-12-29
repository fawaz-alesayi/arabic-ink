// The first thing on the page: only the Arabic Ink player, no other library.
import { createInkScene } from "arabic-ink";
import { $, Quill, blend, fit, gold, ink, moveNib, pen, white } from "./quill";

const time = $<HTMLInputElement>("#hero-time");
export type Hero = {
  host: HTMLElement;
  seek(t: number): void;
  readonly at: number;
};

async function open(): Promise<Hero> {
  const host = $(
    matchMedia("(min-width: 700px)").matches
      ? ".hero-ink.wide"
      : ".hero-ink.tall",
  );
  const name = host.dataset.ink!,
    canvas = $<HTMLCanvasElement>("canvas", host),
    nib = $(".nib", host);
  const [asset, strokes] = await Promise.all([
    ink(`/ink/${name}.json`),
    pen(name),
  ]);
  const scene = createInkScene(canvas);
  const quill = new Quill(
    scene,
    asset,
    { x: 0, y: 0, width: 1, height: 1 },
    [gold, blend(gold, white, 0.55), white],
    0.022,
  );
  fit(scene, canvas, asset, (rect) => quill.setRect(rect));
  let at = 0;
  const show = (p: number) => {
    at = p;
    time.value = `${p * 1000}`;
    time.style.setProperty("--at", `${p}`);
    moveNib(nib, strokes, p, asset);
  };
  const seek = (t: number) => {
    quill.seek(t);
    show(t);
  };
  time.addEventListener("input", () => seek(time.valueAsNumber / 1000));
  host.classList.add("ready");
  quill.play(3600, show);
  return {
    host,
    seek,
    get at() {
      return at;
    },
  };
}

const hero = open();
hero.catch(() => {
  // Leave the finished outline on the page.
  document.documentElement.classList.add("no-ink");
});
const rest = () =>
  import("./page").then((page) => page.start(hero.catch(() => undefined)));
// Everything below the fold waits until the first strokes are on screen.
void hero
  .catch(() => undefined)
  .then(() => {
    if ("requestIdleCallback" in window)
      requestIdleCallback(rest, { timeout: 700 });
    else setTimeout(rest, 200);
  });
