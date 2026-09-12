/** Run on the local inspector page; exercises the real font-selection and scrub controls. */
export async function inspectCatalog(start = 0, count = 20) {
  const catalog = await (await fetch("/catalog/index.json")).json();
  const result: { family: string; phases: number[]; missing: boolean }[] = [];
  const sample = document.getElementById("sample") as HTMLSelectElement;
  if (!sample) throw new Error("Open the font inspector first");
  sample.value = "specimen";
  sample.dispatchEvent(new Event("change"));
  const frame = () =>
    new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  for (const font of catalog.fonts.slice(start, start + count)) {
    const button = [
      ...document.querySelectorAll<HTMLButtonElement>(".font-option"),
    ].find((b) => b.firstChild?.textContent === font.family);
    if (!button) throw new Error(`No selector for ${font.family}`);
    button.click();
    const began = performance.now();
    while (
      document.getElementById("stage")!.hidden ||
      (document.getElementById("progress") as HTMLInputElement).disabled
    ) {
      if (performance.now() - began > 15000)
        throw new Error(`${font.family}: specimen did not become ready`);
      await frame();
    }
    const canvas = document.getElementById("ink-canvas") as HTMLCanvasElement,
      gl = canvas.getContext("webgl2");
    if (!gl) throw new Error("WebGL2 not available");
    const sums: number[] = [];
    for (const phase of [0, 35, 70, 100]) {
      const input = document.getElementById("progress") as HTMLInputElement;
      input.value = `${phase}`;
      input.dispatchEvent(new Event("input"));
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => {
          const pixels = new Uint8Array(canvas.width * canvas.height * 4);
          gl.readPixels(
            0,
            0,
            canvas.width,
            canvas.height,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            pixels,
          );
          let sum = 0;
          for (let i = 3; i < pixels.length; i += 4) sum += pixels[i]!;
          sums.push(sum);
          resolve();
        }),
      );
    }
    if (
      sums[0] !== 0 ||
      !(sums[1]! > 0 && sums[2]! > sums[1]! && sums[3]! > sums[2]!)
    )
      throw new Error(
        `${font.family}: static or invalid ink phases: ${sums.join(",")}`,
      );
    result.push({
      family: font.family,
      phases: sums,
      missing: document
        .getElementById("status")!
        .textContent!.includes("unsupported"),
    });
  }
  return result;
}
