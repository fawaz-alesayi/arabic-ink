import { createInkScene, type InkAsset } from "arabic-ink";
export interface BenchmarkResult {
  instances: number;
  backend: string;
  width: number;
  height: number;
  dpr: number;
  samples: number;
  medianFrameMs: number;
  p95FrameMs: number;
  framesOver50ms: number;
  drawCalls: number;
  textureBytes: number;
  seconds: number;
  userAgent: string;
}
/** Fixed pixel area; reports RAF pacing, not GPU timer-query duration or physical-device certification. */
export async function runBenchmark(
  canvas: HTMLCanvasElement,
  asset: InkAsset,
  settings: {
    count?: number;
    seconds?: number;
    signal?: AbortSignal;
    onProgress?: (remaining: number) => void;
  } = {},
): Promise<BenchmarkResult> {
  const count = settings.count ?? 1024,
    seconds = settings.seconds ?? 8;
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > 16384 ||
    !Number.isFinite(seconds) ||
    seconds < 0.1 ||
    seconds > 60
  )
    throw new Error("Invalid benchmark settings");
  const width = canvas.clientWidth || 960,
    height = canvas.clientHeight || 340,
    dpr = Math.min(devicePixelRatio || 1, 2);
  const scene = createInkScene(canvas, { pixelRatio: dpr });
  scene.resize(width, height);
  const columns = Math.ceil(Math.sqrt((count * width) / height)),
    rows = Math.ceil(count / columns),
    cellWidth = width / columns,
    cellHeight = height / rows;
  for (let i = 0; i < count; i++) {
    const fit = Math.min(
      (cellWidth - 2) / asset.program.width,
      (cellHeight - 2) / asset.program.height,
    );
    const w = asset.program.width * Math.max(0, fit),
      h = asset.program.height * Math.max(0, fit);
    const controller = scene.add(asset, {
      rect: {
        x: (i % columns) * cellWidth + (cellWidth - w) / 2,
        y: Math.floor(i / columns) * cellHeight + (cellHeight - h) / 2,
        width: w,
        height: h,
      },
      progress: (i % 97) / 97,
      color: [0.025, 0.095, 0.72, 1],
    });
    controller.play({
      duration: 2000 + (i % 13) * 150,
      loop: true,
      ignoreReducedMotion: true,
    });
  }
  const intervals: number[] = [];
  let previous = 0,
    start = 0,
    frame = 0;
  try {
    await new Promise<void>((resolve, reject) => {
      const abort = () => {
        cancelAnimationFrame(frame);
        reject(new DOMException("Benchmark aborted", "AbortError"));
      };
      if (settings.signal?.aborted) {
        abort();
        return;
      }
      settings.signal?.addEventListener("abort", abort, { once: true });
      const measure = (now: number) => {
        if (!start) start = now;
        const elapsed = now - start;
        if (previous && elapsed > 500) intervals.push(now - previous);
        previous = now;
        settings.onProgress?.(Math.max(0, seconds - elapsed / 1000));
        if (elapsed >= seconds * 1000) {
          settings.signal?.removeEventListener("abort", abort);
          resolve();
        } else frame = requestAnimationFrame(measure);
      };
      frame = requestAnimationFrame(measure);
    });
    const sorted = [...intervals].sort((a, b) => a - b),
      percentile = (p: number) =>
        Math.round(
          (sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ??
            0) * 100,
        ) / 100;
    return {
      instances: count,
      backend: scene.backend,
      width,
      height,
      dpr,
      samples: intervals.length,
      medianFrameMs: percentile(0.5),
      p95FrameMs: percentile(0.95),
      framesOver50ms: intervals.filter((ms) => ms > 50).length,
      drawCalls: scene.stats.drawCalls,
      textureBytes: scene.stats.textureBytes,
      seconds,
      userAgent: navigator.userAgent,
    };
  } finally {
    cancelAnimationFrame(frame);
    scene.destroy();
  }
}
