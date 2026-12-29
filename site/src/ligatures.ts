import { t } from "./language";

// The browser's UI font may not contain the glyph. Use readable text for
// the menu, and the selected font's actual outlines for all the thumbnails.
const phrases: Record<string, string> = {
  "20c1": t("Saudi riyal", "الريال السعودي"),
  "20c3": t("UAE dirham", "الدرهم الإماراتي"),
  "20c4": t("Omani rial", "الريال العُماني"),
  fdfc: t("Rial sign", "علامة الريال"),
  "0890": t("Pound mark above", "علامة الجنيه العلوية"),
  "0891": t("Piastre mark above", "علامة القرش العلوية"),
  "060b": t("Afghani", "الأفغاني"),
  fbc6: "رحمة الله عليهم",
  fbc7: "رحمة الله عليهما",
  fd40: "رحمه الله",
  fd41: "رضي الله عنه",
  fd42: "رضي الله عنها",
  fd43: "رضي الله عنهم",
  fd44: "رضي الله عنهما",
  fd45: "رضي الله عنهن",
  fd46: "صلى الله عليه وآله",
  fd47: "عليه السلام",
  fd48: "عليهم السلام",
  fd49: "عليهما السلام",
  fd4a: "عليه الصلاة والسلام",
  fd4b: "قدّس سرّه",
  fd4c: "صلى الله عليه وآله وسلم",
  fd4d: "عليها السلام",
  fd4e: "تبارك وتعالى",
  fd4f: "رحمهم الله",
  fd90: "رحمة الله عليه",
  fd91: "رحمة الله عليها",
  fdc8: "رحمه الله تعالى",
  fdc9: "رضي الله تعالى عنه",
  fdca: "رضي الله تعالى عنها",
  fdcb: "رضي الله تعالى عنهما",
  fdcc: "صلى الله عليه وعلى آله وسلم",
  fdcd: "عجّل الله تعالى فرجه الشريف",
  fdce: "كرّم الله وجهه",
  fdcf: "سلامه علينا",
  fdfd: "بسم الله الرحمن الرحيم",
  fdfe: "سبحانه وتعالى",
  fdff: "عزّ وجلّ",
};

function label(code: string) {
  const character = String.fromCodePoint(parseInt(code, 16));
  const name = phrases[code] ?? character.normalize("NFKC");
  return `U+${code.toUpperCase()} · \u2068${name}\u2069`;
}

export type Samples = { ligatures: string[]; currencies: string[] };
export const glyphInput =
  document.querySelector<HTMLSelectElement>("#ligature")!;
const strip = document.getElementById("ligatures")!;
const caption = document.getElementById("glyph-label")!;
const control = document.getElementById("ligature-label")!;
let codes: string[] = [];
let font = "";
let samples: Samples;
let current = "";

export function setSamples(id: string, available?: Samples) {
  font = id;
  samples = available ?? { ligatures: [], currencies: [] };
  for (const kind of ["ligatures", "currencies"] as const) {
    const option = document.querySelector<HTMLOptionElement>(
      `#sample option[value="${kind}"]`,
    )!;
    option.disabled = option.hidden = !samples[kind].length;
  }
}

export function showSamples(kind: string) {
  const visible = kind === "ligatures" || kind === "currencies";
  control.hidden = strip.hidden = !visible;
  if (!visible) return false;
  const group = font + "/" + kind;
  if (group !== current) {
    current = group;
    codes = samples[kind];
    const name =
      kind === "ligatures" ? t("Ligature", "التركيب") : t("Currency", "العملة");
    caption.textContent = `${name} (${codes.length})`;
    strip.setAttribute("aria-label", name);
    const preferred = new URLSearchParams(location.search)
      .get("glyph")
      ?.toLowerCase();
    glyphInput.replaceChildren(
      ...codes.map((code) => new Option(label(code), code)),
    );
    if (preferred && codes.includes(preferred)) glyphInput.value = preferred;
  }
  const size = 6;
  const first = Math.floor(glyphInput.selectedIndex / size) * size;
  const key = group + "/" + first;
  // Request only one row of outlines, even for fonts with hundreds of entries.
  if (strip.dataset.page !== key) {
    strip.dataset.page = key;
    strip.replaceChildren();
    const button = (index: number, title: string) => {
      const b = document.createElement("button");
      b.type = "button";
      b.title = title;
      b.setAttribute("aria-label", title);
      b.addEventListener("click", () => {
        glyphInput.selectedIndex = index;
        glyphInput.dispatchEvent(new Event("change"));
        if (!b.isConnected)
          strip
            .querySelector<HTMLButtonElement>('[aria-pressed="true"]')
            ?.focus({ preventScroll: true });
      });
      strip.append(b);
      return b;
    };
    const pages = codes.length > size;
    if (pages) {
      const prev = button(first - 1, t("Previous page", "الصفحة السابقة"));
      prev.textContent = "‹";
      prev.disabled = first === 0;
    }
    codes.slice(first, first + size).forEach((code, i) => {
      const b = button(first + i, label(code));
      b.dataset.code = code;
      const image = new Image();
      image.alt = "";
      image.src = `/catalog/${group}/${code}.svg`;
      b.append(image);
    });
    if (pages) {
      const next = button(first + size, t("Next page", "الصفحة التالية"));
      next.textContent = "›";
      next.disabled = first + size >= codes.length;
    }
  }
  for (const b of strip.querySelectorAll<HTMLButtonElement>(
    "button[data-code]",
  ))
    b.setAttribute("aria-pressed", String(b.dataset.code === glyphInput.value));
  return true;
}
