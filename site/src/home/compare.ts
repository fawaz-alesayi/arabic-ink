import { inView } from "motion";
import { $, still } from "./quill";

export function compare() {
  const root = $("#compare");
  const video = $<HTMLVideoElement>("video", root);
  const engine = $<HTMLSelectElement>('[name="engine"]', root);
  const word = $<HTMLSelectElement>('[name="word"]', root);
  const toggle = $<HTMLButtonElement>("button", root);
  const time = $<HTMLInputElement>('input[type="range"]', root);
  const ar = document.documentElement.lang === "ar";
  const labels = {
    paused: ar ? "تشغيل" : "Play",
    playing: ar ? "إيقاف" : "Pause",
    ended: ar ? "إعادة" : "Replay",
  };
  let frame = 0;
  let started = false;
  let request: AbortController | undefined;

  function update() {
    cancelAnimationFrame(frame);
    const at = video.currentTime / video.duration || 0;
    time.valueAsNumber = Math.round(at * 1000);
    time.style.setProperty("--at", String(at));
    const state = !video.paused ? "playing" : at >= 1 ? "ended" : "paused";
    if (toggle.dataset.state !== state) {
      toggle.dataset.state = state;
      toggle.setAttribute("aria-label", labels[state]);
    }
    if (!video.paused) frame = requestAnimationFrame(update);
  }

  function run() {
    if (video.ended || video.currentTime >= video.duration) video.currentTime = 0;
    void video.play().catch(update);
  }

  // One timeline for both samples. A local blob keeps every frame seekable
  // even on static hosts that ignore HTTP byte-range requests.
  async function load() {
    request?.abort();
    request = new AbortController();
    const { signal } = request;
    const path = `/compare/${engine.value}-${word.value}`;
    $("#peer", root).textContent = engine.selectedOptions[0]!.text;
    $("#sample", root).textContent = word.selectedOptions[0]!.text;
    time.disabled = toggle.disabled = true;
    video.pause();
    if (video.src) URL.revokeObjectURL(video.src);
    video.removeAttribute("src");
    video.poster = path + ".webp";
    video.load();
    update();
    try {
      const result = await fetch(path + ".mp4", { signal });
      if (!result.ok) return;
      const blob = await result.blob();
      if (!signal.aborted) video.src = URL.createObjectURL(blob);
    } catch {
      // Keep the finished pair visible offline or if loading is interrupted.
    }
  }

  video.addEventListener("loadedmetadata", () => {
    time.disabled = toggle.disabled = false;
    if (still.matches) video.currentTime = video.duration;
    else if (started) run();
    update();
  });
  for (const event of ["play", "pause", "seeked", "ended"])
    video.addEventListener(event, update);
  toggle.addEventListener("click", () => {
    started = true;
    if (video.paused) run();
    else video.pause();
  });
  time.addEventListener("input", () => {
    started = true;
    const at = time.valueAsNumber / 1000;
    video.pause();
    video.currentTime = at * video.duration;
    update();
  });
  for (const select of [engine, word])
    select.addEventListener("change", () => {
      started = true;
      void load();
    });
  void load();
  const stop = inView(
    video,
    () => {
      stop();
      if (!started && !still.matches && video.readyState >= 1) run();
      started = true;
    },
    { amount: 0.65 },
  );
}
