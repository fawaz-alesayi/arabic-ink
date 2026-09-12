const run = async (args: string[]) => {
  const child = Bun.spawn(args, { stdout: "inherit", stderr: "inherit" });
  if (await child.exited) throw new Error(args.join(" ") + " failed");
};
await run(["bun", "run", "build"]);
await run(["bun", "scripts/prepare-test-assets.ts"]);
const url = "http://127.0.0.1:4333/__tests";
const response = await fetch(url).catch(() => undefined);
if (
  response?.ok &&
  (await response.text()).includes("Arabic Ink browser checks")
)
  console.log(
    `Open ${url} in your existing Brave Personal profile, then select Run checks. This command never launches an isolated browser.`,
  );
else {
  console.log(
    `Starting the local runner. Open ${url} in your existing Brave Personal profile. No browser is launched automatically.`,
  );
  await run([
    "bun",
    "run",
    "--bun",
    "vite",
    "--host",
    "127.0.0.1",
    "--port",
    "4333",
  ]);
}

export {};
