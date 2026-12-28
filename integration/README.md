# Testing real applications

Run `bun run test:package` first. Then run `node integration/check.mjs` from the repository root with Node 24.21, npm, Python 3 and an isolated Playwright Chromium headless shell. Set `INK_CHROMIUM` to that shell's path. Do not use a personal browser. Set `INK_PORT` to change the first of seven sequential loopback ports (default 4710).

This optional networked suite installs the packed tarball and each application's direct dependency versions in a temporary directory. Transitive dependencies are resolved at test time. It builds Next.js, Nuxt, SvelteKit, Angular and Astro, serves SolidStart and Qwik with Vite, and checks the initial HTML where applicable, the mounted canvas, text alternatives and browser errors. Astro also hosts Lit, Preact, Alpine and an HTMX fragment swap. Qwik uses its DOM renderer, not a resumability test. This is not a cross-browser or exhaustive framework-version matrix.
