import { createInkScene, loadInk } from "arabic-ink";
import { defineArabicInk, type ArabicInkElement } from "arabic-ink/element";
import { motionInk } from "arabic-ink/recipes/motion";
import { animate, inView, motionValue } from "motion";
import type { Hero } from "./hero";
import {
  $,
  Quill,
  blend,
  clamp,
  color,
  fit,
  gold,
  ink,
  lapis,
  moveNib,
  pen,
  red,
  still,
  type Stroke,
} from "./quill";
import { labTiming } from "./lab-timing";
import { verse } from "./verse";

const unit = { x: 0, y: 0, width: 1, height: 1 };
const ar = document.documentElement.lang === "ar";

/** Run once when the element is close to the viewport. */
const near = (selector: string, run: () => Promise<void> | void) => {
  const stop = inView(
    selector,
    () => {
      stop();
      Promise.resolve(run()).catch((error) =>
        console.warn("Arabic Ink kept the outline:", error),
      );
    },
    { margin: "80% 0px 80% 0px" },
  );
};

/** Drag across the hero word. Let go and the pen keeps its momentum. */
function dragHero(hero: Hero) {
  const value = motionValue(hero.at);
  let from = 0,
    start = 0,
    held = false,
    glide: { stop(): void } | undefined;
  value.on("change", (v) => hero.seek(clamp(v)));
  hero.host.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    glide?.stop();
    held = true;
    hero.host.setPointerCapture(e.pointerId);
    from = e.clientX;
    // A finished word starts over from the right edge.
    start = hero.at >= 1 ? 0 : hero.at;
    value.jump(start);
    hero.seek(start);
  });
  hero.host.addEventListener("pointermove", (e) => {
    if (held)
      value.set(clamp(start + (from - e.clientX) / hero.host.clientWidth));
  });
  const release = (e: PointerEvent) => {
    if (!held) return;
    held = false;
    const moved = Math.abs(e.clientX - from) > 6;
    glide = moved
      ? animate(value, 1, {
          type: "inertia",
          velocity: value.getVelocity(),
          power: 0.6,
          timeConstant: 420,
          min: 0,
          max: 1,
          bounceStiffness: 200,
          bounceDamping: 40,
        })
      : animate(value, 1, { duration: 3.2, ease: "linear" });
  };
  hero.host.addEventListener("pointerup", release);
  hero.host.addEventListener("pointercancel", release);
}

async function lab() {
  const host = $(".lab-ink"),
    canvas = $<HTMLCanvasElement>("canvas", host),
    routes = $<SVGSVGElement>(".routes", host),
    nib = $(".nib", host),
    time = $<HTMLInputElement>("#lab-time"),
    segments = $(".segments");
  const scene = createInkScene(canvas);
  const load = (name: string) =>
    Promise.all([ink(`/ink/${name}.json`), pen(name)]);
  const cache = new Map<string, ReturnType<typeof load>>();
  const variant = (name: string) => {
    let result = cache.get(name);
    if (!result) {
      result = load(name).catch((error) => {
        cache.delete(name);
        throw error;
      });
      cache.set(name, result);
    }
    return result;
  };
  let quill: Quill | undefined,
    turn = 0,
    stop = () => {},
    show = (_t: number) => {},
    current = "",
    manual: number | "replay" | undefined;
  const play = (from = 0) => {
    stop();
    show(from);
    const motion = animate(from, 1, {
      ease: "linear",
      duration: 5.2 * (1 - from),
      onUpdate: show,
    });
    stop = () => motion.stop();
  };
  const choose = async (focus?: string) => {
    const mine = ++turn;
    manual = undefined;
    stop();
    const value = (name: string) =>
      $<HTMLInputElement>(`.lab input[name=${name}]:checked`).value;
    const style = value("pen"),
      dots = value("dots");
    const name = `pens-${style}-${dots}`;
    const result = await variant(name).catch((error) => {
      if (mine !== turn) return;
      // Restore the selection that actually drew if the new files failed.
      if (current) {
        const [, pen, timing] = current.split("-");
        $<HTMLInputElement>(`.lab input[value="${pen}"]`).checked = true;
        $<HTMLInputElement>(`.lab input[value="${timing}"]`).checked = true;
        show(1);
      }
      console.warn("Could not load pen strokes:", error);
    });
    if (mine !== turn || !result) return;
    const [asset, strokes] = result;
    const mark = strokes.find((s) => s.m)!;
    const { toTime, toInk } = labTiming(mark);
    // The first third draws the initial alif and the bowl of qaf in both
    // styles. Jump to the change; Replay always writes the complete word.
    const from = focus === "dots" ? toTime(mark.a) - 0.065 : toTime(0.36);
    const preview = () => {
      if (typeof manual === "number") show(manual);
      else play(manual === "replay" ? 0 : from);
    };
    if (current === name) return preview();
    current = name;
    $("#lab-flags").textContent = `--pen-style ${style} --mark-timing ${dots}`;
    if (!quill) fit(scene, canvas, asset, (rect) => quill?.setRect(rect));
    quill?.destroy();
    const box = canvas.clientWidth;
    quill = new Quill(
      scene,
      asset,
      {
        x: 0,
        y: 0,
        width: box,
        height: (box * asset.program.height) / asset.program.width,
      },
      [red, blend(red, lapis, 0.6), lapis],
      0.02,
    );
    show = (t) => {
      const p = toInk(t);
      time.value = String(Math.round(t * 1000));
      quill!.trace(p);
      moveNib(nib, strokes, p, asset);
      strokes.forEach((s, i) => {
        const on = p >= s.a && p < (strokes[i + 1]?.a ?? 1);
        routes.children[i]!.classList.toggle("on", on);
        segments.children[i]!.classList.toggle("on", on);
      });
    };
    routes.replaceChildren();
    segments.replaceChildren();
    strokes.forEach((s, i) => {
      const ns = "http://www.w3.org/2000/svg";
      const group = document.createElementNS(ns, "g");
      const path = document.createElementNS(ns, "polyline");
      path.setAttribute("points", s.p.join(" "));
      const text = document.createElementNS(ns, "text");
      const next = s.p.slice(2, 4);
      // Stand the number just behind the point where the pen lands.
      const dx = s.p[0]! - (next[0] ?? s.p[0]!),
        dy = s.p[1]! - (next[1] ?? s.p[1]! + 1),
        d = Math.hypot(dx, dy) || 1;
      text.setAttribute("x", `${s.p[0]! + (dx / d) * 34}`);
      text.setAttribute("y", `${s.p[1]! + (dy / d) * 34 + 9}`);
      text.textContent = `${i + 1}`;
      group.classList.toggle("mark", !!s.m);
      group.append(path, text);
      routes.append(group);
      const bar = document.createElement("i");
      bar.style.insetInlineStart = `${100 * toTime(s.a)}%`;
      bar.style.width = `${100 * (toTime(strokes[i + 1]?.a ?? 1) - toTime(s.a))}%`;
      bar.classList.toggle("mark", !!s.m);
      segments.append(bar);
    });
    host.classList.add("ready");
    if (focus || manual !== undefined) preview();
    else {
      show(still.matches ? 1 : 0);
      const unwatch = inView(
        host,
        () => {
          unwatch();
          if (turn === mine && manual === undefined && !still.matches) play();
        },
        { amount: 0.5 },
      );
    }
  };
  // Click also replays an already selected option. Never let a late load
  // or the first in-view callback undo a deliberate scrub or replay.
  document
    .querySelectorAll<HTMLInputElement>(".lab input[type=radio]")
    .forEach((input) =>
      input.addEventListener("click", () => void choose(input.name)),
    );
  $("#lab-replay").addEventListener("click", () => {
    manual = "replay";
    if (quill) play();
  });
  time.addEventListener("input", () => {
    manual = time.valueAsNumber / 1000;
    stop();
    show(manual);
  });
  await choose();
  // Only warm these six small demos when the lab approaches the viewport.
  for (const style of ["flowing", "lifted"])
    for (const dots of ["part", "stroke", "word"])
      void variant(`pens-${style}-${dots}`).catch(() => {});
}

async function clock() {
  const host = $(".clock-ink"),
    canvas = $<HTMLCanvasElement>("canvas", host),
    curve = $<SVGPolylineElement>(".curve"),
    dot = $<SVGRectElement>(".graph .dot");
  const asset = await ink("/ink/write.json"),
    scene = createInkScene(canvas),
    one = scene.add(asset, { color: lapis, progress: 0 });
  fit(scene, canvas, asset, (rect) => one.setRect(rect));
  host.classList.add("ready");
  let stop = () => {},
    chosen = false;
  const run = (kind: number, asked = false) => {
    stop();
    document.querySelectorAll<HTMLElement>("[data-clock]").forEach((b, i) => {
      b.setAttribute("aria-pressed", `${i === kind}`);
      $(`[data-clock-code="${i}"]`).hidden = i !== kind;
    });
    const began = performance.now(),
      points: string[] = [];
    const span = 2400;
    const plot = (p: number) => {
      const x = clamp((performance.now() - began) / span) * 100,
        y = 50 - p * 50;
      points.push(`${x.toFixed(2)},${y.toFixed(2)}`);
      curve.setAttribute("points", points.join(" "));
      dot.setAttribute("transform", `translate(${x} ${y})rotate(45)`);
    };
    const ignoreReducedMotion = asked;
    curve.closest("svg")!.toggleAttribute("hidden", still.matches && !asked);
    if (still.matches && !asked) return one.seek(1);
    one.seek(0);
    if (kind === 0) {
      // seek() also calls the previous playback callback. Retire its
      // graph before Motion starts driving the same controller.
      let active = true;
      one.play({
        duration: span,
        ignoreReducedMotion,
        onUpdate: (p) => {
          if (active) plot(p);
        },
      });
      stop = () => {
        active = false;
        one.pause();
      };
      return;
    }
    // A bouncing spring would erase the final strokes on every rebound.
    const motion = animate(0, 1, {
      duration: span / 1000,
      ...(kind === 1
        ? { ease: [0.8, 0, 0.1, 1] as const }
        : { type: "spring" as const, bounce: 0 }),
      onUpdate: (p) => {
        one.seek(p);
        plot(p);
      },
    });
    stop = () => motion.stop();
  };
  document.querySelectorAll<HTMLElement>("[data-clock]").forEach((b, i) =>
    b.addEventListener("click", () => {
      chosen = true;
      run(i, true);
    }),
  );
  const seen = inView(
    host,
    () => {
      seen();
      if (!chosen) run(1);
    },
    { amount: 0.5 },
  );
}

async function wall() {
  const grid = $(".wall-grid"),
    canvas = $<HTMLCanvasElement>("canvas", grid),
    cells = [...grid.querySelectorAll<HTMLElement>("a")],
    scene = createInkScene(canvas),
    pale = color("#dfe3ff");
  const quills = new Map<HTMLElement, Quill>(),
    sizes = new Map<HTMLElement, { w: number; h: number }>();
  const layout = () => {
    const cell = cells[0]!,
      room = cell.clientWidth * 0.72,
      tall = cell.clientHeight * 0.62;
    // One scale for all 57, so each texel lands on one canvas pixel. Only the
    // few extra-wide families are reduced to fit.
    const widths = [...sizes.values()].map((s) => s.w).sort((a, b) => a - b);
    const ratio = Math.max(1, widths[Math.floor(widths.length * 0.7)]! / room);
    scene.resize(grid.clientWidth, grid.clientHeight, ratio);
    for (const [a, quill] of quills) {
      const size = sizes.get(a)!,
        squeeze = Math.min(
          1,
          (room * 1.1 * ratio) / size.w,
          (tall * ratio) / size.h,
        ),
        w = size.w * squeeze,
        h = size.h * squeeze;
      const snap = (n: number) => Math.round(n * ratio) / ratio;
      quill.setRect({
        x: snap(a.offsetLeft + (a.clientWidth - w / ratio) / 2),
        y: snap(a.offsetTop + (a.clientHeight * 0.86 - h / ratio) / 2),
        width: w / ratio,
        height: h / ratio,
      });
    }
  };
  await Promise.all(
    cells.map(async (a) => {
      const asset = await loadInk(`/ink/wall/${a.dataset.font}.json`).catch(
        () => undefined,
      );
      if (!asset) return;
      const { width: w, height: h } = asset.program;
      sizes.set(a, { w, h });
      const quill = new Quill(scene, asset, unit, [gold, pale], 0.06);
      quills.set(a, quill);
      const again = () => quill.play(1500);
      a.addEventListener("pointerenter", again);
      a.addEventListener("focus", again);
    }),
  );
  layout();
  new ResizeObserver(layout).observe(grid);
  // Rows start as they arrive; inside a row the wave runs right to left.
  inView(".wall-grid a", (element) => {
    const quill = quills.get(element as HTMLElement);
    if (!quill || element.hasAttribute("data-written")) return;
    element.setAttribute("data-written", "");
    const box = element.getBoundingClientRect();
    const column = Math.round((innerWidth - box.right) / box.width);
    setTimeout(() => quill.play(1900), still.matches ? 0 : 90 * column);
  });
}

async function mashq() {
  const section = $(".mashq"),
    canvas = $<HTMLCanvasElement>("canvas", section);
  const assets = await Promise.all(
    [0, 1, 2, 3].map((i) => ink(`/ink/mashq-${i}.json`)),
  );
  const scene = createInkScene(canvas);
  type Word = {
    c: ReturnType<typeof scene.add>;
    x: number;
    y: number;
    dry: ReturnType<typeof color>;
  };
  let words: Word[] = [];
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const build = () => {
    seed = 7;
    words.forEach((w) => w.c.destroy());
    words = [];
    const width = section.clientWidth,
      height = section.clientHeight,
      ratio = width < 700 ? 3 : 2;
    scene.resize(width, height, ratio);
    const row = 46 / ratio;
    for (let y = -40; y < height; y += row)
      for (let x = width + 40 * random(); x > -30; ) {
        const asset = assets[Math.floor(random() ** 1.3 * 4)]!,
          scale = [1, 1, 0.75, 0.5][Math.floor(random() * 4)]! / ratio,
          w = asset.program.width * scale,
          h = asset.program.height * scale;
        x -= w * 0.74;
        const dry = blend(lapis, color("#04072b"), random());
        const at = {
          x: Math.round(x * ratio) / ratio,
          y: Math.round((y + (random() - 0.5) * row) * ratio) / ratio,
        };
        words.push({
          c: scene.add(asset, {
            rect: { ...at, width: w, height: h },
            color: dry,
            progress: written ? 1 : 0,
          }),
          x: at.x + w / 2,
          y: at.y + h / 2,
          dry,
        });
      }
  };
  let written = still.matches;
  build();
  const write = (word: Word, duration: number, wet = red) => {
    if (word.c.playing) return;
    word.c.setColor(wet);
    word.c.seek(0);
    word.c.play({ duration, onComplete: () => word.c.setColor(word.dry) });
  };
  const seen = inView(
    section,
    () => {
      seen();
      if (written) return;
      written = true;
      const width = section.clientWidth;
      const queue = [...words].sort((a, b) => b.x - a.x + (a.y - b.y) * 0.35);
      let next = 0;
      animate(width * 1.6, -width * 0.6, {
        duration: 3.4,
        ease: [0.3, 0, 0.6, 1],
        onUpdate: (front: number) => {
          while (
            next < queue.length &&
            queue[next]!.x - queue[next]!.y * 0.35 > front - width * 0.2
          ) {
            const word = queue[next++]!;
            word.c.play({ duration: 900 + (word.y % 7) * 90 });
          }
        },
        onComplete: () => {
          while (next < queue.length) queue[next++]!.c.play({ duration: 900 });
        },
      });
    },
    { amount: 0.35 },
  );
  section.addEventListener("pointermove", (e) => {
    if (!written || still.matches) return;
    const box = section.getBoundingClientRect(),
      x = e.clientX - box.x,
      y = e.clientY - box.y;
    for (const word of words)
      if ((word.x - x) ** 2 + (word.y - y) ** 2 < 5200) write(word, 1100);
  });
  let width = section.clientWidth;
  new ResizeObserver(() => {
    if (section.clientWidth === width) return;
    width = section.clientWidth;
    build();
  }).observe(section);
}

async function hello() {
  defineArabicInk();
  const element = $<ArabicInkElement>(".hello arabic-ink");
  const seen = inView(
    ".hello",
    () => {
      seen();
      element.setAttribute("src", "/ink/hello.json");
    },
    { amount: 0.6 },
  );
  $(".hello").addEventListener("pointerenter", () => {
    element.controller?.seek(0);
    element.controller?.play({ duration: 3000 });
  });
}

async function end() {
  const host = $(".end-ink"),
    canvas = $<HTMLCanvasElement>("canvas", host),
    asset = await ink("/ink/end.json"),
    scene = createInkScene(canvas),
    last = scene.add(asset, { color: gold, progress: 0 });
  fit(scene, canvas, asset, (rect) => last.setRect(rect));
  host.classList.add("ready");
  const seen = inView(
    host,
    () => {
      seen();
      motionInk(last, { duration: 2.8 });
    },
    { amount: 0.6 },
  );
}

function copyButtons() {
  document
    .querySelectorAll<HTMLButtonElement>("[data-copy-text]")
    .forEach((button) => {
      const label = $("span", button),
        before = label.textContent;
      button.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(button.dataset.copyText!);
          label.textContent = ar ? "نُسخ" : "Copied";
        } catch {
          label.textContent = ar ? "تعذّر النسخ" : "Couldn’t copy";
        }
        setTimeout(() => (label.textContent = before), 1800);
      });
    });
}

export function start(hero: Promise<Hero | undefined>) {
  copyButtons();
  void hero.then((h) => h && dragHero(h));
  if (!still.matches) near("#verse", verse);
  near("#strokes", lab);
  near("#motion", clock);
  near("#compare", () => import("./compare").then((m) => m.compare()));
  near("#hands", wall);
  near("#mashq", mashq);
  near("#start", hello);
  near(".end", end);
}
