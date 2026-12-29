import { shapeText, type openFont } from "../src/compiler";

import { ligatureCodes } from "../src/compiler/ligatures";
export { ligatureCodes };

// Lead with complete phrases, then letters and their contextual forms.
const priority = [0xfdfd, 0xfdfa, 0xfdfb, 0xfdf2, 0xfdf4, 0xfdf5];
function rank(cp: number) {
  const featured = priority.indexOf(cp);
  if (featured >= 0) return featured;
  if (cp >= 0xfdf0 && cp <= 0xfdff) return 100 + cp;
  if (
    (cp >= 0xfd40 && cp <= 0xfd4f) ||
    cp === 0xfdcf ||
    cp <= 0xfbd2 ||
    cp >= 0x10ed1
  )
    return 100000 + cp;
  return 200000 + cp;
}

type FaceFont = Awaited<ReturnType<typeof openFont>>;

export function hasOutline(font: FaceFont, cp: number) {
  if (!font.nominalGlyph(cp)) return false;
  const { glyphs } = shapeText(font, String.fromCodePoint(cp));
  const glyph = glyphs[0];
  return glyphs.length === 1 && !!glyph?.id && !!font.glyphToPath(glyph.id);
}

export function supportedLigatures(font: FaceFont) {
  return ligatureCodes
    .filter((cp) => hasOutline(font, cp))
    .sort((a, b) => rank(a) - rank(b));
}
