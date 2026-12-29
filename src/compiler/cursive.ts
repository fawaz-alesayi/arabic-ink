import type { PenStyle, Trail } from "./topology";
import sharp from "sharp";
import { isLigature, isPhrase } from "./ligatures";
import { inscription, separateLines } from "./inscriptions";
import { letterOrder, riyal } from "./symbols";
import { analyzeMask, type GlyphAnalysis } from "./glyph";
import type { PositionedGlyph } from "./shaping";
import type { InkStroke } from "../types";

type Instance = { g: PositionedGlyph; a: GlyphAnalysis };
type Layer = {
  part: number;
  ox: number;
  oy: number;
  a: Pick<GlyphAnalysis, "width" | "alpha" | "trails" | "owner" | "progress">;
  sources: PositionedGlyph[][];
  joined: boolean;
  order?: number[];
  symbol?: boolean;
  marks?: boolean[];
  detachedMarks?: boolean[];
};

// Conservative scope: Arabic and common Persian/Urdu extensions.
// Unknown letters stay separate. Shaping, not this grouping, determines the ink.
const dual = /[بتثجحخسشصضطظعغفقكلمنهيئىـپچکگڭڤڨیھہٹ\u200d]/u;
const right = /[اآأإٱدذرزوةؤژڑڈے]/u;
export function partStarts(text: string, missing: Set<number> = new Set()) {
  const parts: number[] = [];
  let start = 0,
    canJoin = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (missing.has(i)) {
      canJoin = false;
      start = i;
    } else if (!/\p{M}/u.test(ch)) {
      const connects = dual.test(ch);
      if (!canJoin || !(connects || right.test(ch))) start = i;
      canJoin = connects;
    }
    parts.push(start);
  }
  return parts;
}
function single({ g, a }: Instance, part: number, scale: number): Layer {
  return {
    a,
    part,
    ox: (g.x + a.bounds.x) * scale,
    oy: (g.y + a.bounds.y) * scale,
    sources: a.trails.map(() => [g]),
    joined: false,
  };
}

function isMark(t: Trail, largest: number, joined: boolean, em: number) {
  return (
    t.area < largest * (joined ? 0.25 : 0.2) &&
    t.length < Math.sqrt(t.area) * 5 &&
    (!joined || t.length < em * 0.36)
  );
}

async function combine(
  group: Instance[],
  part: number,
  scale: number,
  em: number,
  style: PenStyle,
  lam: number | undefined,
): Promise<Layer> {
  const layers = group.map((i) => single(i, part, scale));
  const ox = Math.floor(Math.min(...layers.map((l) => l.ox))),
    oy = Math.floor(Math.min(...layers.map((l) => l.oy)));
  const width =
    Math.ceil(Math.max(...layers.map((l) => l.ox + l.a.width))) - ox;
  const height =
    Math.ceil(Math.max(...layers.map((l, i) => l.oy + group[i]!.a.height))) -
    oy;
  // Re-rasterize at final subpixel positions. Rounding each glyph separately
  // can break a real join or weld a narrow counter shut.
  const paths = group
    .map(
      ({ g, a }) =>
        `<path transform="translate(${g.x * scale - ox} ${g.y * scale - oy}) scale(${scale} ${-scale})" d="${a.path}"/>`,
    )
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${paths}</svg>`;
  const alpha = await sharp(Buffer.from(svg))
    .ensureAlpha()
    .extractChannel(3)
    .raw()
    .toBuffer();

  // Estimate which glyph owns each point to prefer an entry in the initial cluster.
  const source = new Uint16Array(width * height);
  const opacity = new Uint8Array(width * height);
  for (const [i, l] of layers.entries()) {
    const base = Math.round(l.oy - oy) * width + Math.round(l.ox - ox);
    for (let p = 0; p < l.a.alpha.length; p++) {
      const v = l.a.alpha[p]!;
      if (!v) continue;
      const q = base + Math.floor(p / l.a.width) * width + (p % l.a.width);
      if (v > opacity[q]!) {
        opacity[q] = v;
        source[q] = i;
      }
    }
  }
  const first = Math.min(...group.map((i) => i.g.cluster));
  const a = {
    width,
    ...analyzeMask(
      alpha,
      width,
      height,
      em,
      (p) => !!opacity[p] && group[source[p]!]!.g.cluster === first,
      lam === undefined
        ? { style }
        : {
            style,
            standalone: lam === part,
            inPair: (p) => !!opacity[p] && group[source[p]!]!.g.cluster >= lam,
          },
    ),
  };
  const sources = a.trails.map((t) => {
    const hits = new Set<PositionedGlyph>();
    for (const [x, y] of t.points) {
      const p = y * width + x;
      if (opacity[p]) hits.add(group[source[p]!]!.g);
    }
    return hits.size ? [...hits] : [group[0]!.g];
  });
  return { part, ox, oy, a, sources, joined: true };
}
export async function motionLayers(
  instances: Instance[],
  text: string,
  scale: number,
  em: number,
  missing: Set<number>,
  legacy: boolean,
  style: PenStyle,
) {
  if (legacy) return instances.map((i) => single(i, i.g.cluster, scale));
  const parts = partStarts(text, missing);
  const pairs = new Map<number, number>();
  for (const m of text.matchAll(/ل\p{M}*[اأإآٱ]/gu)) {
    const start = parts[m.index]!;
    if (parts[m.index + m[0].length - 1] === start) pairs.set(start, m.index);
  }
  const layers: Layer[] = [],
    groups = new Map<number, Instance[]>();
  for (const item of instances) {
    const part = parts[item.g.cluster] ?? item.g.cluster;
    if (item.g.mark) {
      layers.push(single(item, part, scale));
      continue;
    }
    if (!groups.has(part)) groups.set(part, []);
    groups.get(part)!.push(item);
  }
  for (const [part, group] of groups) {
    const lam = pairs.get(part);
    if ((group.length > 1 || lam !== undefined) && dual.test(text[part]!))
      layers.push(await combine(group, part, scale, em, style, lam));
    else
      for (const item of group) {
        const layer = single(item, part, scale);
        const cp = text.codePointAt(item.g.cluster)!;
        if (cp === 0x20c1) {
          const fitted = riyal(item.a);
          if (fitted) {
            layer.a = fitted;
            layer.sources = fitted.trails.map(() => [item.g]);
            layer.order = fitted.trails.map((_, i) => i);
            layer.symbol = true;
          }
        } else if (isPhrase(cp)) {
          const separated = separateLines(item.a, cp);
          layer.a = separated;
          layer.sources = separated.trails.map(() => [item.g]);
          const layout = inscription(
            separated.trails,
            item.a.width,
            item.a.height,
            cp,
          );
          layer.order = layout.order;
          layer.marks = layout.marks;
        } else if (isLigature(cp) || cp === 0xfdfc) {
          const layout = letterOrder(item.a.trails, cp);
          layer.order = layout.order;
          layer.detachedMarks = layout.detached;
        }
        layers.push(layer);
      }
  }
  return layers;
}

export function sequence(
  layers: Layer[],
  policy: "stroke" | "word" | "part",
  em: number,
  legacy: boolean,
  text: string,
) {
  type Plan = {
    instance: number;
    trail: number;
    kind: InkStroke["kind"];
    g: PositionedGlyph;
    part: number;
    slot: number;
    right: number;
    start: number;
    end: number;
    distance: number;
  };
  const plans: Plan[] = [];
  for (const [instance, { a, part, sources, joined }] of layers.entries()) {
    const rights = new Map<number, number>();
    for (const t of a.trails)
      for (const [x] of t.points)
        rights.set(t.component, Math.max(x, rights.get(t.component) ?? 0));
    const largest = Math.max(...a.trails.map((t) => t.area));
    for (const [trail, t] of a.trails.entries()) {
      const g = sources[trail]![0]!;
      const mark =
        g.mark ||
        layers[instance]!.detachedMarks?.[trail] ||
        (layers[instance]!.marks?.[trail] ??
          (!layers[instance]!.symbol && isMark(t, largest, joined, em)));
      plans.push({
        instance,
        trail,
        g,
        part,
        right: rights.get(t.component)!,
        kind: mark ? "mark" : "body",
        slot: 0,
        start: 0,
        end: 0,
        distance: Math.max(2, t.length),
      });
    }
  }
  const compare = (a: Plan, b: Plan) => {
    const A = layers[a.instance]!,
      B = layers[b.instance]!;
    const ta = A.a.trails[a.trail]!,
      tb = B.a.trails[b.trail]!;
    return (
      a.g.word - b.g.word ||
      (policy === "word" ? 0 : a.part - b.part) ||
      a.slot - b.slot ||
      (a.instance === b.instance && A.marks && policy !== "word"
        ? A.order![a.trail]! - A.order![b.trail]!
        : 0) ||
      Number(a.kind === "mark") - Number(b.kind === "mark") ||
      (a.instance === b.instance && A.joined && a.kind === "body"
        ? b.right - a.right || a.trail - b.trail
        : a.g.cluster - b.g.cluster ||
          a.instance - b.instance ||
          (A.order ? A.order[a.trail]! - A.order[b.trail]! : 0) ||
          (A.joined ? b.right - a.right : 0) ||
          tb.area - ta.area ||
          a.trail - b.trail)
    );
  };
  plans.sort(compare);
  if (!legacy) {
    const bodies = new Map<number, { length: number; clusters: Set<number> }>();
    const slot = new Map<number, number>();
    for (const [i, p] of plans.entries()) {
      // A phrase is one shaping cluster with several internal returns.
      // Attaching every dot to that cluster's first stroke loses those returns.
      if (p.kind === "mark") {
        if (layers[p.instance]!.marks) p.slot = i;
        continue;
      }
      const body = bodies.get(p.part) ?? {
        length: 0,
        clusters: new Set<number>(),
      };
      body.length += p.distance;
      for (const g of layers[p.instance]!.sources[p.trail]!) {
        body.clusters.add(g.cluster);
        if (!slot.has(g.cluster)) slot.set(g.cluster, i);
      }
      bodies.set(p.part, body);
      p.slot = i;
    }
    for (const p of plans)
      if (p.kind === "mark" && !layers[p.instance]!.marks) {
        const body = bodies.get(p.part);
        // ADAB: median compact contact ≈5% of per-letter body duration.
        if (
          body &&
          !p.g.mark &&
          p.distance < em * 0.36 &&
          /\p{Script=Arabic}/u.test(text[p.g.cluster] ?? "")
        )
          p.distance = Math.max(2, (0.05 * body.length) / body.clusters.size);
        p.slot = slot.get(p.g.cluster) ?? plans.length;
      }
    if (policy === "stroke") plans.sort(compare);
  }
  return plans;
}
