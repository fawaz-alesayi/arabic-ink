import assert from "node:assert/strict";
import sharp from "sharp";

// Test the emitted files, not just the route configuration. Link previews
// need the correct language, image and canonical before any JavaScript runs.
export async function verifySEO() {
  const root = "site/dist";
  const origin = "https://ink.accelerate.sa";
  const sitemap = await Bun.file(`${root}/sitemap.xml`).text();
  const listed = Array.from(
    sitemap.matchAll(/<loc>([^<]+)<\/loc>/g),
    (m) => m[1],
  );
  const pages: string[] = [];
  const titles = new Set<string>();
  const descriptions = new Set<string>();

  assert(
    (await Bun.file(`${root}/robots.txt`).text()).includes(
      `Sitemap: ${origin}/sitemap.xml`,
    ),
  );
  for (const lang of ["en", "ar"]) {
    const prefix = lang === "ar" ? "/ar" : "";
    const card = lang === "ar" ? "/og-ar.png" : "/og.png";
    const { width, height, format } = await sharp(root + card).metadata();
    assert.deepEqual([width, height, format], [1200, 630, "png"], card);
    for (const path of ["/", "/fonts", "/integrations"]) {
      const url = origin + prefix + path;
      pages.push(url);
      const file = root + prefix + (path === "/" ? "/index" : path) + ".html";
      const html = await Bun.file(file).text();
      const head = html.split("</head>")[0]!;
      const one = (pattern: RegExp) => {
        const matches = [...head.matchAll(pattern)];
        assert.equal(matches.length, 1, `${url}: expected one ${pattern}`);
        return matches[0]![1]!;
      };
      titles.add(one(/<title>([^<]+)<\/title>/g));
      descriptions.add(one(/<meta name="description" content="([^"]+)"/g));
      assert.equal(one(/<link rel="canonical" href="([^"]+)"/g), url);
      assert.equal(one(/<meta property="og:url" content="([^"]+)"/g), url);
      for (const code of ["en", "ar", "x-default"]) {
        const href = origin + (code === "ar" ? "/ar" : "") + path;
        assert(
          head.includes(`rel="alternate" hreflang="${code}" href="${href}"`),
          `${url}: ${code}`,
        );
      }
      const image = one(/<meta property="og:image" content="([^"]+)"/g);
      assert.equal(image.split("?")[0], origin + card);
      assert.equal(one(/<meta name="twitter:image" content="([^"]+)"/g), image);
      const page = JSON.parse(
        one(/<script type="application\/ld\+json">([^<]+)<\/script>/g),
      );
      assert.deepEqual(
        [page.url, page.inLanguage, page.image],
        [url, lang, image],
      );
      assert.doesNotMatch(html, /href="\/[^"]*\.html[?#"]/);
      assert.doesNotMatch(head, /noindex/i);
    }
  }
  assert.equal(titles.size, pages.length);
  assert.equal(descriptions.size, pages.length);
  assert.deepEqual(listed.sort(), pages.sort());
}
