import { mkdir, writeFile } from "node:fs/promises";
import { createCompiler } from "../src/compiler";
const compiler = await createCompiler(
  new Uint8Array(
    await Bun.file("tests/fixtures/fonts/Amiri-Regular.ttf").arrayBuffer(),
  ),
  { resolution: 96 },
);
await mkdir("site/public/_test", { recursive: true });
for (const [name, text] of Object.entries({
  word: "و م ص ك بُ",
  alternate: "نكتب بالعربية",
})) {
  const r = await compiler.compile(text, { texture: `${name}.png` });
  await writeFile(`site/public/_test/${name}.json`, JSON.stringify(r.program));
  await writeFile(`site/public/_test/${name}.png`, r.png);
}
