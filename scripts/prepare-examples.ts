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
