// A handscroll. The camera follows the pen along one line of poetry; scrolling
// is the only clock. All eight words, the stars and the echoes share one canvas.
import { createInkScene, type InkColor, type InkController } from "arabic-ink";
import { scroll, springValue } from "motion";
import {
  $,
  Quill,
  blend,
  clamp,
  color,
  gold,
  ink,
  lapis,
  pen,
  penAt,
  red,
  still,
  white,
} from "./quill";

const night = color("#04072b"),
  paper = color("#f7f5ed"),
  sand = color("#ffdf22"),
  steel = color("#dfe4ee"),
  black = color("#0b0d1f");
// page, dry ink, wet ink
const moods: [InkColor, InkColor, InkColor][] = [
  [lapis, white, gold],
  [night, color("#dfe3ff"), color("#7f8cff")],
  [sand, lapis, red],
  [lapis, gold, white],
  [steel, black, red],
  [red, white, gold],
  [paper, lapis, red],
  [paper, lapis, gold],
];
const css = (c: InkColor) =>
  `rgb(${c
    .slice(0, 3)
    .map((v) => Math.round(v * 255))
    .join(" ")})`;
const ease = (t: number) => t * t * (3 - 2 * t);

export async function verse() {
  const section = $("#verse"),
    stage = $(".verse-stage", section),
    canvas = $<HTMLCanvasElement>("canvas", stage),
    nib = $(".nib", stage),
    bayt = $(".bayt", stage),
    images = [...bayt.querySelectorAll<HTMLImageElement>("img")];
  const names = images.map((_, i) => `verse-${i}`);
  const [assets, strokes, dot] = await Promise.all([
    Promise.all(names.map((n) => ink(`/ink/${n}.json`))),
    Promise.all(names.map(pen)),
    ink("/ink/nuqta.json"),
  ]);
  section.classList.add("live");
  const scene = createInkScene(canvas);
  const zero = { x: 0, y: 0, width: 0, height: 0 };

  const stars = Array.from({ length: 130 }, (_, i) => {
    // A fixed scatter, so the sky is the same every time you scroll back.
    const r = (k: number) => {
      const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
      return s - Math.floor(s);
    };
    return {
      c: scene.add(dot, { rect: zero, color: white }),
      x: r(1),
      y: r(2),
      z: 0.25 + r(3) ** 3 * 0.75,
      phase: r(4) * 6.3,
    };
  });
  const echoes: InkController[] = Array.from({ length: 7 }, () =>
    scene.add(assets[0]!, { rect: zero, color: white, progress: 0 }),
  );
  const words = assets.map(
    (asset, i) =>
      new Quill(
        scene,
        asset,
        zero,
        [moods[i]![2], moods[i]![1]],
        // The sword and the spear are quick: a longer wet edge.
        i === 4 || i === 5 ? 0.09 : 0.05,
      ),
  );

  let width = 1,
    height = 1,
    em = 1,
    anchor = 0,
    ratio = 1,
    track = 1,
    total = 1;
  // Along the scroll, in pixels: where each word starts and each panel ends.
  let starts: number[] = [],
    edges: number[] = [],
    targets: DOMRect[] = [];
  const w = (i: number) => (assets[i]!.program.width / 512) * em;
  const h = (i: number) => (assets[i]!.program.height / 512) * em;
  const measure = () => {
    width = stage.clientWidth;
    height = stage.clientHeight;
    em = Math.min(height * 0.52, width * 0.6);
    anchor = width * (width < 700 ? 0.24 : 0.3);
    ratio = Math.min(512 / em, 3, 4096 / width);
    const gap = Math.min(width * 0.3, em * 0.95);
    starts = [];
    track = 0;
    edges = [];
    assets.forEach((_, i) => {
      starts.push(track);
      track += w(i) + gap;
      edges.push(track - gap * 0.55);
    });
    track -= gap * 0.6;
    // Travel, then gather the line into its two halves, then hold.
    const gather = height * 1.1;
    total = track + gather;
    section.style.height = `${total * 0.62 + height}px`;
    const origin = stage.getBoundingClientRect();
    targets = images.map((image) => {
      const box = image.getBoundingClientRect();
      return new DOMRect(
        box.x - origin.x,
        box.y - origin.y,
        box.width,
        box.height,
      );
    });
    scene.resize(width, height, ratio);
  };

  const nibX = springValue<number>(0, { stiffness: 420, damping: 38 }),
    nibY = springValue<number>(0, { stiffness: 420, damping: 38 });
  const place = () => {
    nib.style.translate = `${nibX.get()}px ${nibY.get()}px`;
  };
  nibX.on("change", place);
  nibY.on("change", place);

  let speed = 0;
  const draw = (progress: number) => {
    // The last stretch of the section holds the finished line still.
    const hold = 0.93,
      camera = clamp(progress / hold) * total,
      gather = clamp((camera - track) / (total - track));
    let active = 0;
    for (let i = 0; i < 8; i++)
      if (camera >= starts[i]! - em * 0.35) active = i;
    // Where a point on the track sits on screen.
    const at = (point: number) => anchor + Math.min(camera, track) - point;
    // Panels run right to left; hard stops make them one sheet of joined paper.
    stage.style.backgroundImage = `linear-gradient(to left,${moods
      .map(([page], i) => {
        const from = i ? width - at(edges[i - 1]!) : -1e5,
          to = i < 7 ? width - at(edges[i]!) : 1e5;
        return `${css(page)} ${from.toFixed(1)}px ${to.toFixed(1)}px`;
      })
      .join()})`;
    nib.style.setProperty("--wet", css(moods[active]![2]));

    const left = edges[0]!,
      span = edges[1]! - left;
    for (const star of stars) {
      const size = em * 0.17 * star.z,
        x = at(left + star.x * (span - size) + size);
      star.c.setRect({
        x,
        y: star.y * height * 0.8,
        width: size,
        height: size,
      });
      star.c.setColor([
        1,
        1,
        1,
        0.3 + 0.7 * Math.abs(Math.sin(star.phase + camera * 0.005)),
      ]);
    }

    words.forEach((quill, i) => {
      const raw = (camera - starts[i]!) / w(i);
      // A blade falls faster than a hand writes.
      const t = i === 4 ? clamp(raw) ** 2.2 : clamp(raw);
      const right = at(starts[i]!);
      let x = right - w(i),
        y = (height - h(i)) / 2 - height * 0.02,
        ww = w(i),
        hh = h(i);
      if (gather > 0) {
        const g = ease(clamp(gather * 1.5 - i * 0.05)),
          to = targets[i]!;
        // Fly in from just off the page rather than from a mile away.
        x = Math.min(x, width * (1.1 + (7 - i) * 0.12));
        x += (to.x - x) * g;
        y += (to.y - y) * g;
        ww += (to.width - ww) * g;
        hh += (to.height - hh) * g;
      }
      const rect = {
        x: Math.round(x * ratio) / ratio,
        y: Math.round(y * ratio) / ratio,
        width: ww,
        height: hh,
      };
      quill.setRect(rect);
      const dry = gather > 0 ? lapis : moods[i]![1];
      quill.setColors([moods[i]![2], dry]);
      quill.seek(t);
      if (i === 0) {
        const loose = 0.05 + Math.min(0.28, Math.abs(speed) * 0.5);
        echoes.forEach((echo, k) => {
          const n = echoes.length - k;
          echo.setRect({ ...rect, x: rect.x + n * em * loose * 0.6 });
          echo.setColor([
            dry[0],
            dry[1],
            dry[2],
            gather > 0 ? 0 : 0.26 * (k / echoes.length) ** 1.4,
          ]);
          echo.seek(clamp(t - n * 0.05));
        });
      }
      if (i === active && gather === 0) {
        const [px, py] = penAt(strokes[i]!, t),
          { width: aw, height: ah } = assets[i]!.program;
        nibX.set(rect.x + (px / aw) * ww);
        nibY.set(rect.y + (py / ah) * hh);
      }
    });
    nib.style.opacity = gather > 0 ? "0" : "1";
    // Hand over to crisp vector outlines once everything has landed.
    const landed = ease(clamp((gather - 0.93) / 0.07));
    canvas.style.opacity = `${1 - landed}`;
    for (const image of images) image.style.opacity = `${landed}`;
    ($("figcaption", bayt) as HTMLElement).style.opacity =
      `${ease(clamp((gather - 0.7) / 0.3))}`;
  };

  let last = 0;
  const position = springValue<number>(0, {
    stiffness: 260,
    damping: 36,
    restDelta: 0.00002,
    restSpeed: 0.0001,
  });
  position.on("change", (p) => {
    speed = position.getVelocity();
    draw(p);
  });
  let stop: (() => void) | undefined;
  const listen = () => {
    stop?.();
    measure();
    stop = scroll(
      (p: number) => {
        last = p;
        position.set(p);
      },
      // Begin as the scroll comes into view without skipping the first word on phones.
      {
        target: section,
        offset: [`start ${Math.min(height * 0.35, width * 0.26)}px`, "end end"],
      },
    );
    position.jump(last);
    draw(last);
  };
  listen();
  await Promise.all(images.map((i) => i.decode().catch(() => undefined)));
  let old = `${width}`;
  new ResizeObserver(() => {
    // Mobile toolbars change the height constantly; only a new width matters.
    if (`${stage.clientWidth}` === old) return;
    old = `${stage.clientWidth}`;
    listen();
  }).observe(stage);
  still.addEventListener("change", () => location.reload());
}
