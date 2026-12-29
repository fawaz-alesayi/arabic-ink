import type { APIRoute } from "astro";

// Cloudflare also supplies the domain's managed crawler policies.
export const GET: APIRoute = ({ site }) =>
  new Response(
    `User-agent: *\nDisallow: /_test/\n\nSitemap: ${new URL("/sitemap.xml", site)}\n`,
    { headers: { "Content-Type": "text/plain; charset=utf-8" } },
  );
