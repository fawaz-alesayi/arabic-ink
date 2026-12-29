# Does the package work in a real app?

This optional test installs the packaged library in seven temporary apps, outside this repository. It checks that the words are readable before JavaScript runs where the app renders HTML on the server, then looks for a working canvas, a text alternative and browser errors.

## Run the test

You'll need Node.js 24.21, npm, Bun 1.4+, Python 3, a network connection and Playwright’s Chromium headless shell. Use the shell executable, not your personal browser.

From the repository root with dependencies installed:

```sh
bun run test:package
INK_CHROMIUM="/path/to/chrome-headless-shell" node integration/check.mjs
```

The first command creates `.cache/arabic-ink-<version>.tgz`. The second installs that file and prints `PASS:` for each app that succeeds. If ports 4710–4716 are busy, set `INK_PORT` to the first of seven free consecutive ports.

## What a pass means

- **Next.js, Nuxt and SvelteKit:** production builds serve the words in HTML and start the animation in the browser.
- **Angular:** the production build runs in the browser.
- **Astro:** static HTML includes the text. The page also exercises Lit, Preact, Alpine and an HTMX fragment swap.
- **SolidStart and Qwik:** both run through Vite. The Qwik test uses its client renderer; it doesn't test Qwik City or resumability.

Each app specifies its direct dependencies. npm resolves their dependencies at install time, so two runs can differ. A pass covers these examples in Chromium, not every browser or framework version.
