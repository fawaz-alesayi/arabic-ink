import { arabic, t, syncLanguage } from "./language";
import {
  createInkScene,
  loadInk,
  type InkAsset,
  type InkController,
  type InkDebug,
  type InkStroke,
} from "arabic-ink";
import { glyphInput, setSamples, showSamples, type Samples } from "./ligatures";
import { runBenchmark } from "./benchmark";
type CatalogFont = {
  id: string;
  family: string;
  category: string;
  designers: string[];
  source: string;
  color: boolean;
  defaultFile: string;
  files: { filename: string; weight: number; style: string }[];
  verified: boolean;
  summary: {
    cases: number;
    glyphChecks: number;
    minimumCoverage: number;
    noOutline: number;
  };
};
type Catalog = { fonts: CatalogFont[]; fetchedAt: string; commit: string };
const el = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const svg = (tag: string) =>
  document.createElementNS("http://www.w3.org/2000/svg", tag);
const canvas = el<HTMLCanvasElement>("ink-canvas"),
  viewport = el("viewport"),
  stage = el("stage");
const outlineLayer = document.getElementById(
    "outline-layer",
  ) as unknown as SVGSVGElement,
  pathLayer = document.getElementById("path-layer") as unknown as SVGSVGElement;
const progressInput = el<HTMLInputElement>("progress"),
  sampleInput = el<HTMLSelectElement>("sample"),
  zoomInput = el<HTMLSelectElement>("zoom"),
  pageInput = el<HTMLSelectElement>("form-page");
const outlineInput = el<HTMLInputElement>("show-outlines"),
  pathsInput = el<HTMLInputElement>("show-paths"),
  penInput = el<HTMLInputElement>("show-pen");
let samples: Record<string, Samples> = {};
let catalog: Catalog,
  selected: CatalogFont,
  asset: InkAsset | undefined,
  debug: InkDebug | undefined,
  controller: InkController | undefined;
const scene = createInkScene(canvas),
  pathGroup = svg("g"),
  pen = svg("circle");
pen.id = "pen";
pathLayer.append(pathGroup, pen);
let request: AbortController | undefined,
  generation = 0,
  paths: SVGElement[] = [],
  current = -1,
  scale = 1,
  benchmarkRequest: AbortController | undefined;
const setStatus = (message: string, error = false) => {
  const status = el("status");
  status.textContent = message;
  status.classList.toggle("error", error);
};
function activeStroke(p: number) {
  return debug?.strokes.findLastIndex((s) => s.start <= p) ?? -1;
}
function penPoint(stroke: InkStroke, progress: number) {
  const points = stroke.points,
    fraction = Math.min(
      1,
      Math.max(
        0,
        (progress - stroke.start) /
          Math.max(0.00001, stroke.end - stroke.start),
      ),
    );
  if (points.length < 2) return points[0];
  let length = 0;
  for (let i = 1; i < points.length; i++)
    length += Math.hypot(
      points[i]![0] - points[i - 1]![0],
      points[i]![1] - points[i - 1]![1],
    );
  let target = length * fraction;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!,
      b = points[i]!,
      step = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (target <= step) {
      const t = step ? target / step : 0;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }
    target -= step;
  }
  return points.at(-1);
}
function showFrame(p: number) {
  progressInput.value = (p * 100).toFixed(2);
  el("progress-label").textContent = `${(p * 100).toFixed(2)}%`;
  const next = activeStroke(p);
  if (next !== current) {
    paths[current]?.classList.remove("active");
    paths[next]?.classList.add("active");
    current = next;
  }
  const stroke = debug?.strokes[current];
  const description =
    stroke?.kind === "mark"
      ? t("Dot or mark", "نقطة أو علامة")
      : (stroke?.clusters?.length ?? 0) > 1
        ? t("Joined letters", "حروف متصلة")
        : t("Letter stroke", "جسم الحرف");
  el("stroke-info").textContent = stroke
    ? arabic
      ? `الحركة ${current + 1} من ${debug!.strokes.length} · ${description}${stroke.cyclic ? " · حلقة" : ""}`
      : `Stroke ${current + 1} of ${debug!.strokes.length} · ${description}${stroke.cyclic ? " · Loop" : ""}`
    : arabic
      ? "بداية الكتابة"
      : `0 of ${debug?.strokes.length ?? 0} strokes`;
  const point = stroke && penPoint(stroke, p);
  pen.style.display =
    point && stroke && p <= stroke.end && penInput.checked && p > 0 && p < 1
      ? ""
      : "none";
  if (point) {
    pen.setAttribute("cx", `${point[0]}`);
    pen.setAttribute("cy", `${point[1]}`);
    pen.setAttribute("r", `${3.5 / scale}`);
  }
}
function seek(p: number) {
  controller?.seek(p);
  el("play").textContent = t("Play", "شغّل");
  showFrame(p);
}
function play(restart = false) {
  if (!controller || !asset) return;
  if (restart) controller.seek(0);
  controller.play({
    duration:
      Math.max(5000, asset.program.duration * 1.5) /
      Number(el<HTMLSelectElement>("speed").value),
    onUpdate: showFrame,
    onComplete: () => {
      el("play").textContent = t("Play", "شغّل");
    },
  });
  el("play").textContent = controller.playing
    ? t("Pause", "إيقاف مؤقت")
    : t("Play", "شغّل");
}
function resize() {
  if (!asset || !controller) return;
  const { width, height } = asset.program;
  const fit = Math.min(
    (viewport.clientWidth - 34) / width,
    (viewport.clientHeight - 34) / height,
  );
  scale = Math.max(0.01, fit) * Number(zoomInput.value);
  const w = width * scale,
    h = height * scale;
  stage.style.width = `${w}px`;
  stage.style.height = `${h}px`;
  scene.resize(w, h, Math.min(devicePixelRatio || 1, 2, 8192 / w, 8192 / h));
  controller.setRect({ x: 0, y: 0, width: w, height: h });
  showFrame(controller.progress);
}
function renderPaths() {
  if (!asset || !debug) return;
  const viewBox = `0 0 ${asset.program.width} ${asset.program.height}`;
  outlineLayer.setAttribute("viewBox", viewBox);
  pathLayer.setAttribute("viewBox", viewBox);
  outlineLayer.replaceChildren();
  const outlines = document.createDocumentFragment();
  for (const g of debug.glyphs) {
    const path = svg("path");
    path.setAttribute("d", g.path);
    path.setAttribute("fill", "currentColor");
    path.setAttribute(
      "transform",
      `translate(${g.x} ${g.y}) scale(${g.scale} ${-g.scale})`,
    );
    outlines.append(path);
  }
  outlineLayer.append(outlines);
  pathGroup.replaceChildren();
  paths = [];
  for (const stroke of debug.strokes) {
    const path = svg("path");
    path.setAttribute(
      "d",
      stroke.points.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join(" "),
    );
    path.setAttribute("class", `centerline ${stroke.kind}`);
    pathGroup.append(path);
    paths.push(path);
  }
  current = -1;
  pathGroup.style.display = pathsInput.checked ? "" : "none";
  outlineLayer.style.display = outlineInput.checked ? "" : "none";
}
function diagnostics() {
  if (!asset || !debug) return;
  const target = el("diagnostic-body");
  target.replaceChildren();
  const p = (text: string) => {
    const node = document.createElement("p");
    node.textContent = text;
    target.append(node);
  };
  p(
    arabic
      ? `تغطية الحبر: ${(debug.coverage * 100).toFixed(3)}٪. عدد حركات القلم: ${asset.program.strokes}. الدقة: ${asset.program.resolution} بكسل لكل وحدة خط. الأبعاد: ${asset.program.width} × ${asset.program.height} بكسل. طريقة العرض: ${scene.backend}.`
      : `Ink covered: ${(debug.coverage * 100).toFixed(3)}%. ${asset.program.strokes} estimated strokes. Compiled at ${asset.program.resolution} pixels/em, ${asset.program.width} × ${asset.program.height} pixels. Renderer: ${scene.backend}.`,
  );
  p(
    t(
      "100% means every part of the letter appears. Watch the replay to judge the order of the strokes.",
      "تعني التغطية الكاملة أنّ الحروف تظهر بكلّ أجزائها. أمّا ترتيب رسمها فتبيّنه الإعادة.",
    ),
  );
  const issues: Record<string, string> = {
    "missing-glyph": "حرف غير متوفر في الخط",
    "empty-outline": "حرف بلا رسم",
    "unassigned-ink": "جزء من الحرف لا يتبع مسارًا",
    "complex-topology": "مسارات متداخلة",
    "color-flattened": "عرض الخط الملوّن بلون واحد",
  };
  const grouped = new Map<string, number>();
  for (const d of asset.program.diagnostics)
    grouped.set(d.code, (grouped.get(d.code) ?? 0) + 1);
  if (!grouped.size)
    p(
      t(
        "No missing characters or other warnings.",
        "لا حروف ناقصة ولا تنبيهات أخرى.",
      ),
    );
  else
    for (const [code, count] of grouped)
      p(
        arabic
          ? `${issues[code] ?? code}: ${count}`
          : `${code} × ${count}: ${asset.program.diagnostics.find((d) => d.code === code)!.message}`,
      );
  el("diagnostic-count").textContent = grouped.size
    ? arabic
      ? `عدد الملاحظات: ${asset.program.diagnostics.length}`
      : `${asset.program.diagnostics.length} notes`
    : t("No warnings", "لا تنبيهات");
}
function renderFonts() {
  const query = el<HTMLInputElement>("font-search").value.toLowerCase(),
    list = el("font-list");
  list.replaceChildren();
  const filtered = catalog.fonts.filter((f) =>
    f.family.toLowerCase().includes(query),
  );
  el("font-count").textContent = `${filtered.length}`;
  for (const font of filtered) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "font-option";
    button.setAttribute("aria-pressed", `${font.id === selected?.id}`);
    button.textContent = font.family;
    const preview = document.createElement("img");
    preview.alt = "";
    preview.width = 54;
    preview.height = 36;
    preview.loading = "lazy";
    preview.src = `/catalog/${font.id}/joins.svg`;
    button.append(preview);
    const meta = document.createElement("span");
    const categories: Record<string, string> = {
      SANS_SERIF: "بلا زوائد",
      SERIF: "بزوائد",
      HANDWRITING: "خط يد",
      DISPLAY: "للعناوين",
      MONOSPACE: "ثابت العرض",
    };
    meta.textContent = `${arabic ? (categories[font.category] ?? "خط عربي") : font.category.replaceAll("_", " ").toLowerCase()}${font.color ? t(" · color base", " · بلون واحد") : ""}`;
    button.append(meta);
    button.addEventListener("click", () => selectFont(font));
    list.append(button);
  }
  const active = list.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
  if (active) {
    const box = active.getBoundingClientRect(),
      bounds = list.getBoundingClientRect();
    if (box.right > bounds.right || box.left < bounds.left)
      list.scrollLeft += box.left - bounds.left;
    if (box.bottom > bounds.bottom || box.top < bounds.top)
      list.scrollTop += box.top - bounds.top;
  }
  if (!filtered.length) {
    const p = document.createElement("p");
    p.className = "small muted";
    p.textContent = t("No matching family.", "لم نجد خطًا بهذا الاسم.");
    list.append(p);
  }
}
async function selectFont(font: CatalogFont) {
  setSamples(font.id, samples[font.id]);
  const unsupported = sampleInput.selectedOptions[0]?.disabled;
  if (unsupported) sampleInput.value = "joins";
  selected = font;
  renderFonts();
  el("font-name").textContent = font.family;
  el("font-meta").textContent =
    `${font.designers.join(", ")} · ${font.color ? t("Single-color base outline", "بلون واحد") : t("Default style", "النمط الافتراضي")}`;
  el<HTMLAnchorElement>("font-source").href = font.source;
  el<HTMLAnchorElement>("report-link").href = `/catalog/${font.id}/report.json`;
  el<HTMLAnchorElement>("license-link").href = `/licenses/${font.id}.txt`;
  const url = new URL(location.href);
  url.searchParams.set("font", font.id);
  history.replaceState(null, "", url);
  syncLanguage();
  await loadSample(unsupported);
}
async function loadSample(unsupported = false) {
  const single = showSamples(sampleInput.value);
  request?.abort();
  request = new AbortController();
  const turn = ++generation;
  const id = single
    ? `${sampleInput.value}/${glyphInput.value}`
    : sampleInput.value === "forms"
      ? `forms-${pageInput.value || 0}`
      : sampleInput.value;
  const url = new URL(location.href);
  const previousCode =
    url.searchParams.get("sample") === sampleInput.value
      ? url.searchParams.get("glyph")?.toLowerCase()
      : undefined;
  const changedGlyph =
    single &&
    previousCode &&
    previousCode !== glyphInput.value &&
    ![...glyphInput.options].some((option) => option.value === previousCode);
  url.searchParams.set("sample", sampleInput.value);
  if (single) url.searchParams.set("glyph", glyphInput.value);
  else url.searchParams.delete("glyph");
  if (sampleInput.value === "forms")
    url.searchParams.set("page", pageInput.value);
  else url.searchParams.delete("page");
  history.replaceState(null, "", url);
  syncLanguage();
  const base = `/catalog/${selected.id}/${id}`,
    previous = single ? 1 : (controller?.progress ?? 0.45);
  controller?.pause();
  stage.hidden = true;
  el("play").textContent = t("Play", "شغّل");
  setStatus(t("Loading sample…", "نحمّل النص…"));
  document
    .querySelectorAll<
      HTMLButtonElement | HTMLInputElement
    >(".transport button,#progress")
    .forEach((control) => {
      control.disabled = true;
    });
  try {
    const [nextAsset, nextDebug] = await Promise.all([
      loadInk(`${base}.json`, { signal: request.signal }),
      fetch(`${base}.debug.json`, { signal: request.signal }).then(
        async (r) => {
          if (!r.ok) throw new Error("Stroke data is unavailable");
          return r.json() as Promise<InkDebug>;
        },
      ),
    ]);
    if (turn !== generation) return;
    controller?.destroy();
    asset = nextAsset;
    debug = nextDebug;
    controller = scene.add(asset, {
      progress: previous,
      color: [0.024, 0.094, 0.72, 1],
    });
    el("accessible-specimen").textContent = asset.program.text;
    stage.hidden = false;
    renderPaths();
    resize();
    diagnostics();
    showFrame(previous);
    document
      .querySelectorAll<
        HTMLButtonElement | HTMLInputElement
      >(".transport button,#progress")
      .forEach((control) => {
        control.disabled = false;
      });
    el<HTMLAnchorElement>("program-link").href = `${base}.json`;
    el<HTMLAnchorElement>("debug-link").href = `${base}.debug.json`;
    el<HTMLAnchorElement>("outline-link").href = `${base}.svg`;
    const missing = asset.program.diagnostics.filter(
      (d) => d.code === "missing-glyph",
    ).length;
    if (single && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      play(true);
    setStatus(
      unsupported
        ? t(
            "This font has no samples in that group.",
            "لا نماذج من هذه المجموعة في الخطّ المختار.",
          )
        : changedGlyph
          ? t(
              "Previous glyph unavailable. Showing this font’s first supported glyph.",
              "لا يدعم هذا الخطّ الرمز السابق. نعرض أوّل رمز متاح.",
            )
          : missing
            ? arabic
              ? `عدد الحروف الناقصة: ${missing}. راجع تفاصيل الخط.`
              : `${missing} missing characters. See font details.`
            : t(
                "Drag the slider to move through the strokes.",
                "حرّك المؤشر لتتبّع القلم.",
              ),
    );
  } catch (error) {
    if (turn !== generation || request.signal.aborted) return;
    setStatus(
      arabic
        ? "تعذّر تحميل النص. حاول مرة أخرى."
        : error instanceof Error
          ? error.message
          : "Could not load this sample",
      true,
    );
  }
}
const groups = [
  "ا ب ت ث ج ح خ د",
  "ذ ر ز س ش ص ض ط",
  "ظ ع غ ف ق ك ل م",
  "ن ه و ي ء آ أ إ",
  "ؤ ئ ة ى ٱ",
];
groups.forEach((text, i) => {
  const option = document.createElement("option");
  option.value = `${i}`;
  option.textContent = `${i + 1} · ${text}`;
  pageInput.append(option);
});
el("font-search").addEventListener("input", () => renderFonts());
sampleInput.addEventListener("change", () => {
  el("form-page-label").hidden = sampleInput.value !== "forms";
  void loadSample();
});
glyphInput.addEventListener("change", () => void loadSample());
pageInput.addEventListener("change", () => void loadSample());
zoomInput.addEventListener("change", () => {
  resize();
  const stroke = debug?.strokes[activeStroke(controller?.progress ?? 0)];
  const point = stroke && penPoint(stroke, controller?.progress ?? 0);
  if (point)
    viewport.scrollTo({
      left: stage.offsetLeft + point[0]! * scale - viewport.clientWidth / 2,
      top: stage.offsetTop + point[1]! * scale - viewport.clientHeight / 2,
      behavior: "instant",
    });
});
progressInput.addEventListener("input", () =>
  seek(Number(progressInput.value) / 100),
);
el("replay").addEventListener("click", () => play(true));
el("play").addEventListener("click", () => {
  if (controller?.playing) {
    controller.pause();
    el("play").textContent = t("Play", "شغّل");
  } else play();
});
el("speed").addEventListener("change", () => {
  if (controller?.playing) play();
});
el("previous-stroke").addEventListener("click", () =>
  seek(
    debug?.strokes[Math.max(0, activeStroke(controller?.progress ?? 0) - 1)]
      ?.start ?? 0,
  ),
);
el("next-stroke").addEventListener("click", () =>
  seek(
    debug?.strokes[
      Math.min(
        (debug?.strokes.length ?? 1) - 1,
        activeStroke(controller?.progress ?? 0) + 1,
      )
    ]?.start ?? 1,
  ),
);
outlineInput.addEventListener("change", () => {
  outlineLayer.style.display = outlineInput.checked ? "" : "none";
});
pathsInput.addEventListener("change", () => {
  pathGroup.style.display = pathsInput.checked ? "" : "none";
});
penInput.addEventListener("change", () => showFrame(controller?.progress ?? 0));
new ResizeObserver(resize).observe(viewport);
el("run-benchmark").addEventListener("click", async () => {
  if (!asset) return;
  controller?.pause();
  el("play").textContent = t("Play", "شغّل");
  benchmarkRequest?.abort();
  benchmarkRequest = new AbortController();
  const button = el<HTMLButtonElement>("run-benchmark"),
    output = el("benchmark-result");
  button.disabled = true;
  el("benchmark-canvas").hidden = false;
  let remaining = -1;
  try {
    const result = await runBenchmark(
      el<HTMLCanvasElement>("benchmark-canvas"),
      asset,
      {
        count: Number(el<HTMLSelectElement>("instances").value),
        signal: benchmarkRequest.signal,
        onProgress: (left) => {
          const next = Math.ceil(left);
          if (next !== remaining) {
            remaining = next;
            output.textContent = arabic
              ? `الاختبار جارٍ. الوقت المتبقي بالثواني: ${next}`
              : `Running… ${next} seconds remaining`;
          }
        },
      },
    );
    output.textContent = arabic
      ? `عدد النسخ: ${result.instances} · ${result.backend} · الزمن الوسيط للإطار: ${result.medianFrameMs} مللي ثانية · زمن 95٪ من الإطارات لم يتجاوز ${result.p95FrameMs} مللي ثانية · أوامر الرسم: ${result.drawCalls} · إطارات تجاوزت 50 مللي ثانية: ${result.framesOver50ms}`
      : `${result.instances.toLocaleString()} instances · ${result.backend} · median ${result.medianFrameMs} ms · p95 ${result.p95FrameMs} ms · ${result.drawCalls} draw call(s) · ${result.framesOver50ms} frames over 50 ms`;
    output.dataset.result = JSON.stringify(result);
  } catch (error) {
    output.textContent = arabic
      ? "تعذّر إكمال الاختبار. حاول مرة أخرى."
      : error instanceof Error
        ? error.message
        : "Benchmark failed";
  } finally {
    button.disabled = false;
  }
});
window.addEventListener("pagehide", (event) => {
  if (event.persisted) return;
  request?.abort();
  benchmarkRequest?.abort();
  scene.destroy();
});
try {
  const [response, glyphs] = await Promise.all([
    fetch("/catalog/index.json"),
    fetch("/catalog/unicode.json").catch(() => null),
  ]);
  if (glyphs?.ok) samples = await glyphs.json();
  if (!response.ok) throw new Error("Font catalog is unavailable");
  catalog = (await response.json()) as Catalog;
  el("families-stat").textContent = `${catalog.fonts.length}`;
  el("cases-stat").textContent =
    `${catalog.fonts.reduce((n, f) => n + f.summary.cases, 0)}`;
  el("glyphs-stat").textContent = catalog.fonts
    .reduce((n, f) => n + f.summary.glyphChecks, 0)
    .toLocaleString();
  el("catalog-date").textContent = arabic
    ? `خطوط Google Fonts بتاريخ ${catalog.fetchedAt.slice(0, 10)}. عدد الملفات: ${catalog.fonts.reduce((n, f) => n + f.files.length, 0)}.`
    : `Google Fonts snapshot · ${new Date(catalog.fetchedAt).toISOString().slice(0, 10)}. ${catalog.fonts.reduce((n, f) => n + f.files.length, 0)} font files.`;
  const params = new URLSearchParams(location.search);
  const requested = params.get("font");
  const page = params.get("page");
  if (page && [...pageInput.options].some((o) => o.value === page))
    pageInput.value = page;
  const sample =
    params.get("sample") ??
    (matchMedia("(max-width: 760px)").matches ? "joins" : "specimen");
  if (sample && [...sampleInput.options].some((o) => o.value === sample)) {
    sampleInput.value = sample;
    el("form-page-label").hidden = sample !== "forms";
  }
  await selectFont(
    catalog.fonts.find((f) => f.id === requested) ??
      catalog.fonts.find((f) => f.id === "amiri")!,
  );
} catch (error) {
  setStatus(
    arabic
      ? "تعذّر تحميل الخطوط. أعد تحميل الصفحة."
      : error instanceof Error
        ? error.message
        : "Could not initialize the catalog",
    true,
  );
}
