import { t, arabic } from "./language";
import "./style.css";
import "./integrations.css";
import {
  loadInk,
  mountInk,
  type InkAsset,
  type InkBinding,
  type InkController,
} from "arabic-ink";
import type { ExampleMount, MountedExample } from "../examples/types";
import { gsapInk } from "arabic-ink/recipes/gsap";
import { motionInk } from "arabic-ink/recipes/motion";
import { animeInk } from "arabic-ink/recipes/anime";
type Framework = "react" | "solid" | "svelte" | "vue" | "angular" | "element";
const imports: Record<
  Framework,
  () => Promise<{ mountExample: ExampleMount }>
> = {
  react: () => import("../examples/react"),
  solid: () => import("../examples/solid"),
  svelte: () => import("../examples/svelte"),
  vue: () => import("../examples/vue"),
  element: () => import("../examples/element"),
  angular: () => import("../examples/angular"),
};
const labels = {
  angular: "Angular 22",
  element: "Web Component",
  react: "React 19",
  solid: "Solid 1.9",
  svelte: "Svelte 5",
  vue: "Vue 3.5",
};
export const examples = new Map<
  Framework,
  {
    instance: MountedExample;
    controller?: InkController;
    asset: InkAsset;
    slider: HTMLInputElement;
  }
>();
const primary = await loadInk("/examples/primary.json"),
  alternate = await loadInk("/examples/alternate.json");
const target = document.getElementById("frameworks")!;
for (const framework of Object.keys(imports) as Framework[]) {
  const card = document.createElement("article");
  card.className = "framework-card";
  card.dataset.framework = framework;
  card.innerHTML = `<div class="framework-card-title"><h3>${labels[framework]}</h3><span class="framework-status">${t("Loading…", "نحمّل المثال…")}</span></div><div class="framework-surface"></div><div class="framework-actions"><button type="button" data-action="replay">${t("Replay", "أعد العرض")}</button><button type="button" data-action="swap">${t("Replace asset", "غيّر النص")}</button><button type="button" data-action="mount">${t("Unmount", "أزل المكوّن")}</button></div><label class="sr-only" for="progress-${framework}">${labels[framework]} ${t("progress", "موضع العرض")}</label><input id="progress-${framework}" type="range" min="0" max="100" step="0.1" value="100"/><p class="small muted"></p>`;
  target.append(card);
  const host = card.querySelector<HTMLElement>(".framework-surface")!,
    status = card.querySelector<HTMLElement>(".framework-status")!,
    slider = card.querySelector<HTMLInputElement>("input")!;
  const { mountExample } = await imports[framework]();
  let instance: MountedExample | undefined,
    controller: InkController | undefined,
    currentAsset = primary;
  const ready = (c: InkController) => {
    controller = c;
    const record = examples.get(framework);
    if (record) record.controller = c;
    status.textContent = t("Mounted", "جاهز");
    slider.value = `${c.progress * 100}`;
  };
  const mount = () => {
    instance = mountExample(host, currentAsset, ready);
    examples.set(framework, {
      instance,
      ...(controller ? { controller } : {}),
      asset: currentAsset,
      slider,
    });
  };
  mount();
  card.querySelector<HTMLElement>("p")!.textContent =
    framework === "angular"
      ? t(
          "The standalone Angular component binds the canvas after rendering.",
          "يعرض مكوّن Angular النص أولًا، ثم يشغّل الحركة في المتصفح.",
        )
      : framework === "element"
        ? t(
            "Use <arabic-ink> in HTML or a framework that supports custom elements.",
            "استخدم <arabic-ink> في صفحة HTML أو مع أي إطار يدعم عناصر الويب المخصّصة.",
          )
        : framework === "react"
          ? t(
              "React Strict Mode mounts the component twice to check cleanup.",
              "يتحقق React في الوضع الصارم من تحرير الموارد عند إزالة المكوّن.",
            )
          : framework === "solid"
            ? t(
                "The Solid component updates when its asset changes.",
                "يحدّث Solid العرض عند تغيير ملف الحركة.",
              )
            : framework === "svelte"
              ? t(
                  "A Svelte attachment updates the animation and cleans up on removal.",
                  "يحدّث Svelte الحركة ويحرّر الموارد عند إزالة المكوّن.",
                )
              : t(
                  "The Vue component watches for a new asset and updates the canvas.",
                  "يراقب مكوّن Vue ملف الحركة ويحدّث العرض عند تغييره.",
                );
  slider.addEventListener("input", () =>
    controller?.seek(Number(slider.value) / 100),
  );
  card.querySelector("[data-action=replay]")!.addEventListener("click", () => {
    controller?.seek(0);
    controller?.play({
      duration: 4500,
      onUpdate: (p) => {
        slider.value = `${p * 100}`;
      },
    });
  });
  card.querySelector("[data-action=swap]")!.addEventListener("click", () => {
    currentAsset = currentAsset === primary ? alternate : primary;
    instance?.update(currentAsset);
    const record = examples.get(framework);
    if (record) record.asset = currentAsset;
  });
  card
    .querySelector("[data-action=mount]")!
    .addEventListener("click", (event) => {
      if (instance) {
        instance.destroy();
        instance = undefined;
        controller = undefined;
        examples.delete(framework);
        status.textContent = t("Unmounted", "أزلت المكوّن");
        host.replaceChildren();
        (event.currentTarget as HTMLElement).textContent = t(
          "Mount",
          "أضف المكوّن",
        );
      } else {
        mount();
        (event.currentTarget as HTMLElement).textContent = t(
          "Unmount",
          "أزل المكوّن",
        );
      }
      card
        .querySelectorAll<HTMLButtonElement>(
          "[data-action=replay],[data-action=swap]",
        )
        .forEach((button) => {
          button.disabled = !instance;
        });
      slider.disabled = !instance;
    });
}
document.getElementById("play-all")!.addEventListener("click", () => {
  for (const record of examples.values()) {
    record.controller?.seek(0);
    record.controller?.play({
      duration: 4500,
      onUpdate: (p) => {
        record.slider.value = `${p * 100}`;
      },
    });
  }
});
let recipeView: InkBinding = mountInk(
  document.getElementById("recipe-surface")!,
  primary,
  { autoplay: false },
);
let disposeRecipe: (() => void) | undefined,
  pauseRecipe: (() => void) | undefined,
  stopMonitor: (() => void) | undefined;
const progress = document.getElementById("recipe-progress") as HTMLInputElement,
  recipeStatus = document.getElementById("recipe-status")!;
document
  .querySelectorAll<HTMLButtonElement>("[data-recipe]")
  .forEach((button) =>
    button.addEventListener("click", () => {
      disposeRecipe?.();
      const name = button.dataset.recipe!;
      if (name === "gsap") {
        const r = gsapInk(recipeView.controller, { duration: 4 });
        disposeRecipe = r.dispose;
        pauseRecipe = () => r.animation.pause();
      } else if (name === "motion") {
        const r = motionInk(recipeView.controller, { duration: 4 });
        disposeRecipe = r.dispose;
        pauseRecipe = () => r.animation.pause();
      } else {
        const r = animeInk(recipeView.controller, { duration: 4 });
        disposeRecipe = r.dispose;
        pauseRecipe = () => r.animation.pause();
      }
      recipeStatus.textContent = arabic
        ? `يعمل الآن مع ${button.textContent!.replace("شغّل مع ", "")}.`
        : `Playing with ${button.textContent!.replace("Play with ", "")}.`;
      let frame = 0,
        alive = true;
      const previousDispose = disposeRecipe;
      const tick = () => {
        if (!alive) return;
        progress.value = `${recipeView.controller.progress * 100}`;
        if (recipeView.controller.progress < 1)
          frame = requestAnimationFrame(tick);
        else recipeStatus.textContent = t("Complete.", "اكتمل العرض.");
      };
      frame = requestAnimationFrame(tick);
      const stopCurrent = () => {
        alive = false;
        cancelAnimationFrame(frame);
      };
      stopMonitor = stopCurrent;
      disposeRecipe = () => {
        stopCurrent();
        previousDispose?.();
      };
    }),
  );
document.getElementById("stop-recipe")!.addEventListener("click", () => {
  pauseRecipe?.();
  stopMonitor?.();
  recipeStatus.textContent = t("Paused.", "توقف العرض مؤقتًا.");
});
progress.addEventListener("input", () => {
  disposeRecipe?.();
  disposeRecipe = undefined;
  recipeView.controller.seek(Number(progress.value) / 100);
  recipeStatus.textContent = t("Manual scrub.", "أنت تتحكم في موضع العرض.");
});
window.addEventListener("pagehide", (event) => {
  if (event.persisted) return;
  examples.forEach((r) => r.instance.destroy());
  examples.clear();
  disposeRecipe?.();
  recipeView.destroy();
});
