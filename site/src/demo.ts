import { t } from "./language";
import { loadInk, mountInk } from "arabic-ink";

async function startDemo() {
  const host = document.getElementById("hero-word")!;
  const play = document.getElementById("demo-play")!;
  const time = document.querySelector<HTMLInputElement>("#demo-time")!;
  const percent = document.getElementById("demo-percent")!;
  const asset = await loadInk("/examples/demo.json");
  const view = mountInk(host, asset, { autoplay: false, color: [1, 1, 1, 1] });
  const { controller } = view;
  const update = (value: number) => {
    time.value = String(Math.round(value * 1000));
    percent.textContent = Math.round(value * 100) + "%";
    time.setAttribute("aria-valuetext", percent.textContent);
  };
  const resume = (manual = false) => {
    controller.play({
      duration: 4200,
      // Never autoplay with reduced motion. A deliberate Play still works.
      ignoreReducedMotion:
        manual && matchMedia("(prefers-reduced-motion: reduce)").matches,
      onUpdate: update,
      onComplete: () => {
        play.textContent = t("Replay", "أعد العرض");
      },
    });
    play.textContent = controller.playing
      ? t("Pause", "إيقاف مؤقت")
      : t("Replay", "أعد العرض");
  };
  play.addEventListener("click", () => {
    if (!controller.playing) return resume(true);
    controller.pause();
    play.textContent = t("Play", "شغّل");
  });
  time.addEventListener("input", () => {
    controller.seek(time.valueAsNumber / 1000);
    update(controller.progress);
    play.textContent =
      controller.progress === 1 ? t("Replay", "أعد العرض") : t("Play", "شغّل");
  });
  play.parentElement!.hidden = false;
  if (!location.hash && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    resume();
  window.addEventListener("pagehide", (e) => {
    if (!e.persisted) view.destroy();
  });
}
void startDemo().catch(() => {
  document.querySelector(".demo-control")!.setAttribute("hidden", "");
});

for (const button of document.querySelectorAll<HTMLButtonElement>(
  "[data-copy]",
)) {
  const source = document.getElementById(button.dataset.copy!)!;
  const label = button
    .parentElement!.firstChild!.textContent!.trim()
    .replace(/^\d+\. /, "");
  button.setAttribute("aria-label", t("Copy code: ", "انسخ الكود: ") + label);
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(source.textContent!);
      button.textContent = t("Copied", "نُسخ");
    } catch {
      const range = document.createRange();
      range.selectNodeContents(source);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      button.textContent = t("Selected", "حدّدنا النص");
    }
    setTimeout(() => {
      button.textContent = t("Copy", "انسخ");
    }, 2000);
  });
}
