<div lang="ar" dir="rtl">

# الكتابة بالعربية مع Arabic Ink

[English](README.md) · [جرّب 57 خطًا](https://ink.accelerate.sa/ar/#inspector) · [أمثلة عملية](https://ink.accelerate.sa/ar/integrations.html) · [نزّل الإصدار 0.4.0](https://github.com/fawaz-alesayi/arabic-ink/releases/tag/v0.4.0)

تتيح لك مكتبة Arabic Ink عرض عبارة على موقعك كأنها تُكتب باليد. تختار الخط والنص، وتحدّد متى يرفع القلم عن الورق ومتى يضع النقاط.

جرّب مثلًا كلمة «سلام» بالخط الأميري. في [المثال الأول](https://ink.accelerate.sa/ar/?font=amiri&sample=lam#inspector) يصعد القلم من السين إلى أعلى اللام ثم يعود على المسار نفسه. وفي [المثال الثاني](https://ink.accelerate.sa/ar/?font=amiri&sample=lam-lifted#inspector) يرتفع عن الورق بعد السين ويبدأ اللام من أعلى. في الحالتين يرسم الألف من أعلى إلى أسفل. حرّك المؤشر ببطء لترى الفرق.

## متى أستخدمها؟

استخدمها لنص تعرفه مسبقًا، مثل عنوان صفحة أو عبارة ترحيب أو نص دعوة. تجهّز الحركة على جهازك، ثم تضع ملفين على موقعك. يصف ملف JSON النص وأبعاده، وتحدّد صورة PNG متى يظهر كل جزء منه. لا تحتاج إلى رفع ملف الخط نفسه أو تثبيت مكتبة أخرى لتشغيل الحركة.

تبقى مواضع الحروف والأسطر ثابتة. إذا غيّرت العبارة أو الخط أو مواضع الأسطر، فأعد إنشاء الملفين. أما النص الذي يحرّره الزائر أو تتغيّر أسطره مع عرض الشاشة، فالأفضل أن تعرضه كنص HTML عادي.

## أضف عبارة إلى موقعك

استخدم Node.js بإصدار 22.22.3 أو أحدث، ومشروعًا يعتمد على أداة مثل Vite. ثبّت المكتبة ثم ضع مسار ملف الخط مكان `./font.ttf` في الأمر التالي:

<div dir="ltr">

```sh
npm install https://github.com/fawaz-alesayi/arabic-ink/releases/download/v0.4.0/arabic-ink-0.4.0.tgz
npx arabic-ink --font ./font.ttf \
  --text "نكتب بالعربية" --out ./public/hello
```

</div>

إذا كنت تفضّل Bun، فاستبدل `npm install` بـ`bun add` في أمر التثبيت و`bunx --bun arabic-ink` بدلًا من `npx arabic-ink` لتجهيز النص.

ستجد الملفين `hello.json` و`hello.png` في مجلد `public`. أبقهما في المجلد نفسه. واكتب العبارة في الصفحة ليتمكن الزائر من قراءتها قبل اكتمال التحميل:

<div dir="ltr">

```html
<h1 id="hello" lang="ar" dir="rtl">نكتب بالعربية</h1>
```

</div>

بعد إنشاء العنوان، شغّل الحركة من ملف JavaScript:

<div dir="ltr">

```js
import { loadInk, mountInk } from "arabic-ink";

const asset = await loadInk("/hello.json");
const host = document.querySelector("#hello");
const view = mountInk(host, asset, { duration: 3000 });
```

</div>

تستغرق الكتابة هنا ثلاث ثوانٍ. يبقى النص متاحًا لقارئات الشاشة، ويظهر كاملًا من البداية لمن اختار تقليل الحركة في إعدادات جهازه. استدعِ `view.destroy()` عند إزالة العنوان.

لإيقاف الحركة مؤقتًا، استخدم `view.controller.pause()`. وللانتقال إلى منتصف العبارة، استخدم `view.controller.seek(0.5)`. استأنف الكتابة باستدعاء `view.controller.play()`.

## متى يرفع القلم؟ ومتى يضع النقاط؟

قد تكتب [كلمة «نكتب»](https://ink.accelerate.sa/ar/?font=amiri&sample=joins#inspector) من دون أن تفصل بين الحروف، لكنك ترفع القلم عند طرف ذراع الكاف وتعود إلى موضع تفرّعها لتكمل الكلمة. لذلك يمكنك اختيار حركة القلم وتوقيت التنقيط كلًّا على حدة عند تجهيز النص.

- **حركة القلم:** يتابع القلم صعوده مع الحرف في الوضع الافتراضي `--pen-style flowing`. اختر `--pen-style lifted` ليرتفع عن الورق ويبدأ من أعلى، كما في [ذراع الكاف](https://ink.accelerate.sa/ar/?font=amiri&sample=joins-lifted#inspector). قد لا يظهر فرق بين الخيارين إذا لم يكن للحرف تفرّع واضح في الخط الذي اخترته.
- **النقاط والتشكيل:** يضيفها القلم بعد كل مجموعة حروف متصلة في الوضع الافتراضي `--mark-timing part`. اختر `--mark-timing stroke` ليضيفها عند أول رفعة للقلم بعد مروره بالحرف، أو `--mark-timing word` ليؤجّلها إلى آخر الكلمة.

لتجربة الخيارين معًا:

<div dir="ltr">

```sh
npx arabic-ink --font ./font.ttf --text "نكتب" \
  --pen-style lifted --mark-timing stroke --out ./public/early
```

</div>

إذا أردت أن تتيح للزائر التبديل بين طريقتين، فجهّز العبارة مرتين باسمين مختلفين، ثم حمّل النسخة التي يختارها.

**راجع الحركة قبل النشر.** يصف ملف الخط شكل الحرف، ولا يسجّل كيف تحرّك القلم. تستنتج المكتبة مسارًا محتملًا من هذا الشكل. وقد يختلف ترتيب الكتابة من شخص إلى آخر، حتى في الكلمة نفسها. [كيف قارنّا الحركة بعيّنات من الكتابة اليدوية؟](docs/motion.md)

## تجهيز النص من TypeScript

<div dir="ltr">

```ts
import { readFile, writeFile } from "node:fs/promises";
import { compileText } from "arabic-ink/compiler";

const font = await readFile("./font.ttf");
const result = await compileText(font, "سلام", {
  texture: "salam.png",
  resolution: 256,
  penStyle: "lifted",
  markTiming: "part",
});
await writeFile("./public/salam.json", JSON.stringify(result.program));
await writeFile("./public/salam.png", result.png);
```

</div>

اختر خطًا موثوقًا يدعم حروف عبارتك بصيغة TTF أو OTF أو TTC أو WOFF أو WOFF2. تُعرض الخطوط الملوّنة بلون واحد. إذا كان حجم العنوان 128 بكسل على شاشة بكثافة مضاعفة، فابدأ بدقة `256` وعاين النتيجة بالحجم الفعلي. أضف `--debug` إلى أمر التجهيز لتحصل على رسم الحروف بصيغة SVG وملف يبيّن مسارات القلم.

## استخدام المكتبة في تطبيقك

تجد [أمثلة تفاعلية](https://ink.accelerate.sa/ar/integrations.html) لأطر العمل React وVue وAngular وSolid وSvelte. يكفي أن تثبّت إطار العمل الذي تستخدمه. وإذا أردت مزامنة الكتابة مع حركة عناصر أخرى، فراجع [أمثلة GSAP وMotion وAnime.js](docs/recipes.md).

إذا كنت تستخدم Next.js أو Nuxt أو SvelteKit أو SolidStart، فاعرض العبارة أولًا كنص عادي، ثم حمّل ملف الحركة في المتصفح. ستجد [مثالًا لكل إطار هنا](docs/frameworks.md#server-rendering-and-hydration).

### هل أحتاج إلى إطار عمل؟

لا. يمكنك استخدام عنصر HTML مخصّص في موقعك أو في مشروع Astro مثلًا. سجّل العنصر مرة واحدة في ملف JavaScript:

<div dir="ltr">

```js
import { defineArabicInk } from "arabic-ink/element";
defineArabicInk();
```

</div>

ثم ضعه في الصفحة واكتب العبارة بين الوسمين لتظل مقروءة إذا تعذّر تحميل الحركة:

<div dir="ltr">

```html
<arabic-ink src="/hello.json" duration="3000" lang="ar" dir="rtl">
  نكتب بالعربية
</arabic-ink>
```

</div>

أضف `loop` لتكرار العرض أو `progress="0.5"` لإيقاف الكتابة في منتصف العبارة. في Angular، استخدم [المكوّن المستقل](docs/frameworks.md#angular) لتمرير النص المجهّز وخيارات العرض مباشرة.

لعرض نسخ كثيرة من العبارة في وقت واحد، استخدم `createInkScene` لمشاركة مساحة الرسم بينها. راجع [مثالًا كاملًا](README.md#many-concurrent-instances) و[تفاصيل واجهة البرمجة](README.md#data-and-control-api).

## تشغيل المشروع محليًا

لبناء المكتبة نفسها، استخدم Node.js 24.21 وnpm وBun 1.4 أو أحدث. بعد تنزيل المستودع، ثبّت الاعتماديات وشغّل الاختبارات:

<div dir="ltr">

```sh
bun install --frozen-lockfile
bun run check
```

</div>

لتشغيل موقع الأمثلة، نزّل الخطوط وجهّز المعاينات. قد تستغرق هذه الخطوة بضع دقائق:

<div dir="ltr">

```sh
bun run catalog:restore
bun run catalog:compile
bun run dev
```

</div>

## الترخيص

المكتبة متاحة بموجب [رخصة MIT](LICENSE). للخطوط ومكتبات الحركة رخص مستقلة. راجع [تراخيص المكوّنات الأخرى](THIRD_PARTY_NOTICES.md) ورخصة الخط الذي اخترته قبل النشر.

</div>
