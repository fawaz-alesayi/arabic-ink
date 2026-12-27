import { mkdir, writeFile } from "node:fs/promises";
import { createCompiler } from "../src/compiler";
const compiler = await createCompiler(
  new Uint8Array(
    await Bun.file("tests/fixtures/fonts/Amiri-Regular.ttf").arrayBuffer(),
  ),
  { resolution: 256 },
);
await mkdir("site/public/examples", { recursive: true });
for (const [name, text] of Object.entries({
  primary: "نكتب بالعربية",
  alternate: "أثر القلم",
})) {
  const result = await compiler.compile(text, { texture: `${name}.png` });
  await writeFile(
    `site/public/examples/${name}.json`,
    JSON.stringify(result.program),
  );
  await writeFile(`site/public/examples/${name}.png`, result.png);
}

// The large landing-page example needs more detail than the inspector thumbnails.
const demo = await (
  await createCompiler(
    await Bun.file("tests/fixtures/fonts/Amiri-Regular.ttf").bytes(),
    { resolution: 512 },
  )
).compile("نكتب", { texture: "demo.png" });
await Bun.write("site/public/examples/demo.json", JSON.stringify(demo.program));
await Bun.write("site/public/examples/demo.png", demo.png);
await Bun.write("site/public/examples/demo.svg", demo.svg);
