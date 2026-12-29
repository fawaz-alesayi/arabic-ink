// Cloudflare serves /ar/ as a directory, but /fonts and /integrations as files.
export const paths = ["/", "/fonts", "/integrations"] as const;
export type PagePath = (typeof paths)[number];

export function pageURLs(site: URL, path: PagePath) {
  return {
    en: new URL(path, site).href,
    ar: new URL("/ar" + path, site).href,
  };
}
