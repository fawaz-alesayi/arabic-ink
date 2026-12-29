import type { APIRoute } from "astro";
import { pageURLs, paths } from "../routes";

// Localized alternates live in the HTML. Only list the canonical URLs here.
export const GET: APIRoute = ({ site }) => {
  const urls = paths.flatMap((path) => Object.values(pageURLs(site!, path)));
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url><loc>${url}</loc></url>`).join("\n")}
</urlset>\n`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } },
  );
};
