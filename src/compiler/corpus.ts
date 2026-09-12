/** A readable specimen plus a systematic fixture: a pangram alone cannot test joining forms. */
export const specimen =
  "نكتبُ بالعربيةِ، فتجري الحروفُ وتتّصلُ.\nمن أوّلِ سطرٍ إلى آخرِ نقطةٍ، نشاهدُ أثرَ القلمِ بشغفٍ.\nصِفْ خَلْفَ كُلِّ جَبَلٍ ظِلًّا ضَئِيلًا، وَزَهْرًا ذا عِطْرٍ.";
export const arabicLetters = [..."ابتثجحخدذرزسشصضطظعغفقكلمنهوي"];
// Joining types for this finite fixture, verified against Unicode ArabicShaping 17.0.
// U+0649 (alef maksura/dotless yeh) is dual-joining, despite common Arabic word-final use.
const rightJoining = new Set([..."اآأإٱدذرزوةؤ"]);
export function joiningForms(letter: string): { name: string; text: string }[] {
  if (letter === "ء") return [{ name: "isolated", text: letter }];
  const forms = [
    { name: "isolated", text: letter },
    { name: "final", text: `\u200d${letter}` },
  ];
  if (!rightJoining.has(letter))
    forms.splice(
      1,
      0,
      { name: "initial", text: `${letter}\u200d` },
      { name: "medial", text: `\u200d${letter}\u200d` },
    );
  return forms;
}
export const formRows = [...arabicLetters, ..."ءآأإؤئةىٱ"].map((letter) => ({
  letter,
  forms: joiningForms(letter),
}));
export const formsCorpus = formRows
  .map((row) => row.forms.map((f) => f.text).join("  "))
  .reduce((lines, row, i) => {
    if (i % 2 === 0) lines.push(row);
    else lines[lines.length - 1] += `      ${row}`;
    return lines;
  }, [] as string[])
  .join("\n");
export const extendedCorpus =
  "پ پـ ـپـ ـپ   چ چـ ـچـ ـچ   ژ ـژ\nگ گـ ـگـ ـگ   ک کـ ـکـ ـک   ی یـ ـیـ ـی\nلا لأ لإ لآ   اللّٰه   مُحَمَّدٌ\nبَ بِ بُ بْ بّ بً بٍ بٌ بّٰ   ٠١٢٣٤٥٦٧٨٩ 0123456789";
