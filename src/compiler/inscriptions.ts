import type { GlyphAnalysis } from "./glyph";
import type { Trail } from "./topology";

// A presentation form has no HarfBuzz word boundaries. Recover reading
// groups from the inscription, not from the area of its longest flourish.
// Coordinates are fractions of the ink box, independent of font units.
function register(
  cp: number,
  aspect: number,
  x: number,
  y: number,
  right: number,
  inverted: boolean,
) {
  switch (cp) {
    case 0xfdfd: // بسم الله الرحمن الرحيم is one line even in Nastaliq.
    case 0xfdfb: // جل جلاله
      return 0;
    case 0xfd40:
    case 0xfd4f: // رحمه الله، رحمهم الله
      return y > 0.56 ? 0 : 1;
    case 0xfbc6:
    case 0xfbc7:
    case 0xfd90:
    case 0xfd91: // رحمة الله عليه…
      return y > 0.69 ? 2 : y > 0.46 || right > 0.84 ? 0 : 1;
    case 0xfd41:
    case 0xfd42:
    case 0xfd43:
    case 0xfd44:
    case 0xfd45:
      // رضي is at lower right, الله above, عنه etc. at lower left.
      if (y < 0.48 && x > 0.22 && x < 0.79) return 1;
      if (aspect < 1.15) return y > 0.7 || (right > 0.76 && y > 0.6) ? 0 : 2;
      return right > 0.66 || (y > 0.8 && aspect < 1.65) ? 0 : 2;
    case 0xfd47:
    case 0xfd48:
    case 0xfd49:
    case 0xfd4d:
      // عليه السلام: the long lower line precedes the upper one.
      return y > (aspect < 1.5 ? 0.65 : 0.55) ? 0 : 1;
    case 0xfd4b:
    case 0xfd4e: // قدس سره، تبارك وتعالى
      return y > 0.52 ? 0 : 1;
    case 0xfdfe: // سبحانه وتعالى: the wide sans composition is inverted.
      return (inverted ? y < 0.5 : y > (aspect > 1.3 ? 0.64 : 0.585)) ? 0 : 1;
    case 0xfdff: // عز وجل
      return y < 0.55 ? 0 : 1;
    case 0xfdcf: // سلامه علينا
      return y < 0.55 ? 0 : 1;
    case 0xfd4a: // عليه الصلاة والسلام
      if (inverted) return y > 0.77 ? 0 : y > 0.55 ? 1 : 2;
      return y < 0.37 ? 0 : y < 0.67 ? 1 : 2;
    case 0xfd46:
    case 0xfdfa:
    case 0xfd4c:
      return y < 0.445 ? 0 : y < 0.72 ? 1 : 2;
    default:
      return aspect > 1.55 ? 0 : Math.floor(y * 3);
  }
}

export function inscription(
  trails: Trail[],
  width: number,
  height: number,
  cp: number,
) {
  const aspect = width / height;
  const single = cp === 0xfdfd || cp === 0xfdfb;
  const boxes = trails.map((t, i) => {
    let left = width,
      right = 0,
      top = height,
      bottom = 0;
    for (const [x, y] of t.points) {
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    return {
      i,
      left,
      right,
      top,
      bottom,
      component: t.component,
      length: t.length,
    };
  });
  const components = new Map<number, (typeof boxes)[number]>();
  for (const b of boxes) {
    const c = components.get(b.component);
    if (!c) components.set(b.component, { ...b });
    else {
      c.left = Math.min(c.left, b.left);
      c.right = Math.max(c.right, b.right);
      c.top = Math.min(c.top, b.top);
      c.bottom = Math.max(c.bottom, b.bottom);
      c.length += b.length;
    }
  }
  const ink = [...components.values()];
  // The three detached alifs introduce الله، الرحمن، الرحيم. Detect them
  // before grouping the vowel signs: a kashida can span most of the canvas.
  const stems =
    cp === 0xfdfd
      ? ink
          .filter(
            (b) =>
              b.bottom - b.top > 0.2 * height &&
              b.right - b.left < 0.15 * height,
          )
          .sort((a, b) => b.bottom - b.top - (a.bottom - a.top))
          .slice(0, 3)
          .sort((a, b) => b.right - a.right)
      : [];
  // سبحانه may be above or below وتعالى. Locate the detached waw.
  // In عليه الصلاة والسلام look for the long upper baseline of عليه.
  // The inverted design puts this baseline at the bottom instead.
  const inverted =
    cp === 0xfd4a
      ? !boxes.some(
          (b) => b.bottom < 0.4 * height && b.right - b.left > 0.29 * width,
        )
      : cp === 0xfdfe &&
        ink.some(
          (b) =>
            b.right > 0.81 * width &&
            b.right - b.left < 0.24 * width &&
            b.bottom - b.top > 0.13 * height &&
            b.top > 0.55 * height,
        );
  const marks: boolean[] = [];
  const ranked = boxes.map((b) => {
    const c = components.get(b.component)!;
    const tall = (c.bottom - c.top) / height,
      wide = (c.right - c.left) / height;
    // A detached alif is a full letter even beside a very long kashida.
    const mark =
      tall < (single ? 0.185 : 0.14) &&
      (wide < (single ? 0.33 : 0.2) || c.bottom < height * 0.29);
    marks[b.i] = mark;
    const group = single || (tall < 0.38 && cp !== 0xfd46) ? c : b;
    const x = (group.left + group.right) / (2 * width);
    let y = (group.top + group.bottom) / (2 * height);
    // A descending join can reach into the next line. Prefer the row
    // containing the majority of the path over the middle of its bounds.
    if (group === b && b.right - b.left > width * 0.3) {
      const ys = trails[b.i]!.points.map((p) => p[1]).sort((a, b) => a - b);
      y = ys[Math.floor(ys.length / 2)]! / height;
    }
    let row = register(cp, aspect, x, y, group.right / width, inverted);
    if (
      cp === 0xfd90 &&
      b.top < height * 0.57 &&
      b.right > width * 0.7 &&
      b.bottom < height * 0.78
    )
      row = 0;
    // In the compact صلى الله عليه وآله layout صلى wraps around
    // the upper-left الله. Its body must finish before the detached alif.
    if (cp === 0xfd46 && aspect < 1.1) {
      row = y > 0.7 ? 3 : b.right > width * 0.62 ? 0 : y < 0.45 ? 1 : 2;
    }
    // The returning bowl of صلى falls below the top baseline but
    // belongs ahead of الله, not among the strokes of عليه.
    if (
      cp === 0xfdfa &&
      b.top >= height * 0.475 &&
      b.bottom <= height * 0.6 &&
      b.left > width * 0.2 &&
      b.right < width * 0.61 &&
      b.right - b.left > width * 0.2
    )
      row = 0;
    if (stems.length === 3) {
      const anchor = mark ? (c.left + c.right) / 2 : c.right;
      row = stems.filter(
        (stem) => anchor <= stem.right + (mark ? 0.025 * height : 0),
      ).length;
      // A low kasra tucked beneath the preceding mim belongs to بسم.
      if (
        mark &&
        row === 1 &&
        y > 0.72 &&
        Math.abs(anchor - stems[0]!.right) < 0.09 * height
      )
        row = 0;
    }
    const twig = group === b && b.length < height * 0.08;
    return { i: b.i, row, right: group.right, mark, twig };
  });
  const order: number[] = [];
  ranked
    .sort(
      (a, b) =>
        a.row - b.row ||
        Number(a.mark) - Number(b.mark) ||
        Number(a.twig) - Number(b.twig) ||
        b.right - a.right ||
        a.i - b.i,
    )
    .forEach((b, i) => (order[b.i] = i));
  return { order, marks };
}

function lineBreaks(cp: number, aspect: number) {
  switch (cp) {
    case 0xfd46:
      return aspect < 1.1 ? [0.44, 0.65] : [0.49, 0.73];
    case 0xfdfa:
    case 0xfd4c:
      return [0.49, 0.73];
    case 0xfd4a:
      return [0.39, 0.715];
    case 0xfd90:
      return [0.695];
    case 0xfd4e:
      return [0.56];
    default:
      return [];
  }
}

// When a terminal and an ascender touch, a single skeleton path may run
// between words. Cut only paths that spend substantial distance on both
// sides. Retain the original pixel ownership, including antialias fringes.
export function separateLines(
  a: Pick<
    GlyphAnalysis,
    "trails" | "width" | "height" | "alpha" | "owner" | "progress"
  >,
  cp: number,
) {
  const seams = lineBreaks(cp, a.width / a.height);
  if (!seams.length) return a;
  const trails: Trail[] = [];
  const ranges = a.trails.map((t) => {
    const cuts: { id: number; start: number; end: number }[] = [];
    let start = 0,
      offset = 0,
      walk = 0;
    const add = (i: number) => {
      const id = trails.length;
      const end = walk / Math.max(1, t.length);
      cuts.push({ id, start: offset, end });
      trails.push(
        start === 0 && i === t.points.length - 1
          ? t
          : {
              ...t,
              cyclic: false,
              points: t.points.slice(start, i + 1),
              length: walk - offset * t.length,
            },
      );
      start = i;
      offset = end;
    };
    const { points } = t;
    let left = a.width,
      right = 0;
    for (const [x] of points) {
      left = Math.min(left, x);
      right = Math.max(right, x);
    }
    const span = Math.ceil(a.height * 0.105);
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i]!,
        [px, py] = points[i - 1]!;
      walk += Math.hypot(x - px, y - py);

      if (i - start < span || i + span >= points.length) continue;
      for (const f of seams) {
        const line = f * a.height;
        if (Math.min(y, py) >= line || Math.max(y, py) < line) continue;
        const [before, by] = points[i - span]!,
          [after, ay] = points[i + span]!;
        if (
          Math.min(by, ay) >= line ||
          Math.max(by, ay) < line ||
          Math.abs(ay - by) < a.height * 0.08
        )
          continue;
        // Do not cut an ordinary vertical stem.
        if (
          Math.abs(before - after) < a.height * 0.035 &&
          right - left < a.width * 0.17
        )
          continue;
        add(i);
        break;
      }
    }
    add(points.length - 1);
    return cuts;
  });
  if (trails.length === a.trails.length) return a;
  // A path that snaked down and back across a second line must now
  // enter that line from the right. Reverse both geometry and time.
  const reversed = new Set<number>();
  for (const cuts of ranges)
    if (cuts.length > 1)
      for (const { id } of cuts) {
        const points = trails[id]!.points;
        const dx = points.at(-1)![0] - points[0]![0];
        if (dx <= 0.32 * a.width) continue;
        let top = a.height,
          bottom = 0;
        for (const [, y] of points) {
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
        if (bottom - top < 0.76 * dx) {
          points.reverse();
          reversed.add(id);
        }
      }
  const owner = a.owner.slice(),
    progress = a.progress.slice();
  for (let i = 0; i < owner.length; i++) {
    const rangesForPixel = ranges[owner[i]!];
    if (!rangesForPixel) continue;
    const t = progress[i]!;
    const cut =
      rangesForPixel.find((c) => t <= c.end) ?? rangesForPixel.at(-1)!;
    owner[i] = cut.id;
    if (rangesForPixel.length > 1)
      progress[i] = Math.max(
        0,
        Math.min(1, (t - cut.start) / (cut.end - cut.start)),
      );
    if (reversed.has(cut.id)) progress[i] = 1 - progress[i]!;
  }
  return { ...a, trails, owner, progress };
}
