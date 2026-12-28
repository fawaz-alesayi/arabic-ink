# Contributing

Use Node.js 24.15+ (24.x), npm and Bun 1.4+ with the committed `bun.lock`. Start with `docs/architecture.md` and `docs/verification.md` so ink coverage is not mistaken for a pen-order guarantee.

```sh
bun install --frozen-lockfile
bun run check
bun run test:package
bun run test:browser
```

For the full inspector, run `bun run catalog:restore` and `bun run catalog:compile` before `bun run dev`. Restoration uses the committed revision and SHA-256 digests. `catalog:sync` is an intentional snapshot update; review the new family count, licenses and diagnostics before committing it. The generated large textures and debug paths are not checked into Git. Compact audit reports and licensed unit-test fixtures are.

When changing inference, add a small geometry or licensed-font regression test, regenerate affected specimens and inspect intermediate frames. Do not add family-name or glyph-name exceptions that conceal a failure of the shared algorithm. A suspected calligraphic error needs the original font, axes, text, progress value and a screenshot or debug path, not only a coverage percentage.

When changing an adapter or recipe, exercise real mount/update/unmount or engine playback in the browser runner. Keep source text available during SSR, loading and initialization errors. Dispose external recipes before their controllers.

Run `bun run format` before a local commit. Do not publish the package, source repository or site merely to run tests. Deployment uses the dedicated `wrangler.jsonc` and must never use Accelerate's main-site configuration. With an authorized Cloudflare login and Wrangler installed, run `bun run site:build` followed by `bunx --bun wrangler deploy --config wrangler.jsonc` only when deployment is requested.

Font files, GSAP and other dependencies retain their own licenses. See `THIRD_PARTY_NOTICES.md`. Do not include paid fonts or private application text in public fixtures.
