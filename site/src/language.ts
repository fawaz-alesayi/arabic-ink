export const arabic = document.documentElement.lang === "ar";
export const t = (en: string, ar: string) => (arabic ? ar : en);

// Both languages have real URLs. Preserve the chosen font and example on switch.
const language = document.querySelector<HTMLAnchorElement>("a.language")!;
export function syncLanguage() {
  const url = new URL(language.href);
  url.search = location.search;
  url.hash = location.hash;
  language.href = url.href;
}
syncLanguage();
window.addEventListener("hashchange", syncLanguage);
