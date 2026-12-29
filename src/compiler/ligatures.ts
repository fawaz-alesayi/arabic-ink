// All 527 entries named ARABIC LIGATURE … in UnicodeData 18.0.0.
// https://www.unicode.org/Public/18.0.0/ucd/UnicodeData.txt
// Not all presentation forms are ligatures; e.g. FDFC is the rial sign.
const ranges = [
  [0xfbc3, 0xfbd2],
  [0xfbea, 0xfbfb],
  [0xfc00, 0xfd3d],
  [0xfd40, 0xfdcf],
  [0xfdf0, 0xfdfb],
  [0xfdfd, 0xfdff],
  [0xfef5, 0xfefc],
  [0x10ed1, 0x10ed8],
] as const;

export const ligatureCodes = ranges.flatMap(([start, end]) =>
  Array.from({ length: end - start + 1 }, (_, i) => start + i),
);

export const isLigature = (cp: number) =>
  ranges.some(([first, last]) => cp >= first && cp <= last);

// Only phrases can occupy multiple reading lines. A narrow lam-alif or
// single word does not become stacked just because the font is tall.
export function isPhrase(cp: number) {
  return (
    (cp >= 0xfbc3 && cp <= 0xfbd2) ||
    (cp >= 0xfd40 && cp <= 0xfd4f) ||
    cp === 0xfd90 ||
    cp === 0xfd91 ||
    (cp >= 0xfdc8 && cp <= 0xfdcf) ||
    cp === 0xfdfa ||
    cp === 0xfdfb ||
    (cp >= 0xfdfd && cp <= 0xfdff) ||
    (cp >= 0x10ed1 && cp <= 0x10ed8)
  );
}
