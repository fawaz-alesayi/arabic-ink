/** Shared topology, independent of font name, glyph ID, or hand-authored profiles. */
export type Point = readonly [x: number, y: number];
export type Trail = {
  points: Point[];
  length: number;
  component: number;
  area: number;
  cyclic: boolean;
};
const directions: readonly Point[] = [
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
];
const index = (x: number, y: number, w: number) => y * w + x;
export function components(mask: Uint8Array, w: number, h: number) {
  const labels = new Int32Array(mask.length);
  labels.fill(-1);
  const groups: number[][] = [];
  for (let p = 0; p < mask.length; p++) {
    if (!mask[p] || labels[p] !== -1) continue;
    const id = groups.length,
      queue = [p];
    labels[p] = id;
    for (let at = 0; at < queue.length; at++) {
      const q = queue[at]!,
        x = q % w,
        y = Math.floor(q / w);
      for (const [dx, dy] of directions) {
        const nx = x + dx,
          ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = index(nx, ny, w);
        if (mask[j] && labels[j] === -1) {
          labels[j] = id;
          queue.push(j);
        }
      }
    }
    groups.push(queue);
  }
  return { labels, groups };
}
/** Zhang–Suen thinning preserves holes and connected components. */
export function skeletonize(mask: Uint8Array, w: number, h: number) {
  const out = mask.slice();
  let changed = true,
    iterations = 0;
  const removals: number[] = [];
  while (changed && iterations++ < Math.max(w, h)) {
    changed = false;
    for (let phase = 0; phase < 2; phase++) {
      removals.length = 0;
      for (let y = 1; y < h - 1; y++)
        for (let x = 1; x < w - 1; x++) {
          const p = index(x, y, w);
          if (!out[p]) continue;
          const n = directions.map(
            ([dx, dy]) => out[index(x + dx, y + dy, w)]!,
          );
          const count = n.reduce((a, b) => a + b, 0);
          if (count < 2 || count > 6) continue;
          let transitions = 0;
          for (let i = 0; i < 8; i++)
            if (n[i] === 0 && n[(i + 1) % 8] === 1) transitions++;
          if (transitions !== 1) continue;
          const first =
            phase === 0 ? n[0]! * n[2]! * n[4]! : n[0]! * n[2]! * n[6]!;
          const second =
            phase === 0 ? n[2]! * n[4]! * n[6]! : n[0]! * n[4]! * n[6]!;
          if (!first && !second) removals.push(p);
        }
      for (const p of removals) out[p] = 0;
      changed ||= removals.length > 0;
    }
  }
  return out;
}
export function distanceField(mask: Uint8Array, w: number, h: number) {
  const d = Float32Array.from(mask, (v) => (v ? Math.max(w, h) : 0));
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const p = index(x, y, w);
      d[p] = Math.min(
        d[p]!,
        d[p - 1]! + 1,
        d[p - w]! + 1,
        d[p - w - 1]! + Math.SQRT2,
        d[p - w + 1]! + Math.SQRT2,
      );
    }
  for (let y = h - 2; y > 0; y--)
    for (let x = w - 2; x > 0; x--) {
      const p = index(x, y, w);
      d[p] = Math.min(
        d[p]!,
        d[p + 1]! + 1,
        d[p + w]! + 1,
        d[p + w + 1]! + Math.SQRT2,
        d[p + w - 1]! + Math.SQRT2,
      );
    }
  return d;
}
type Edge = {
  a: number;
  b: number;
  pixels: number[];
  length: number;
  used: boolean;
};
function neighbors(s: Uint8Array, p: number, w: number, h: number) {
  const x = p % w,
    y = Math.floor(p / w),
    result: number[] = [];
  for (const [dx, dy] of directions) {
    const nx = x + dx,
      ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
    const j = index(nx, ny, w);
    if (!s[j]) continue;
    // Suppress redundant diagonal links across an orthogonal corner, not real diagonals.
    if (dx && dy && (s[index(x + dx, y, w)] || s[index(x, y + dy, w)]))
      continue;
    result.push(j);
  }
  return result;
}
function graph(s: Uint8Array, pixels: number[], w: number, h: number) {
  const adjacent = new Map(pixels.map((p) => [p, neighbors(s, p, w, h)]));
  // A pixel skeleton can represent one physical junction as a 2×2 cluster.
  // Treating those pixels as independent vertices creates false little cycles,
  // which can make a real counter look like a leftover branch. Collapse the
  // junction cluster, retaining actual in-ink routes to every boundary edge.
  const members = new Map<number, number[]>(),
    nodeOf = new Map<number, number>();
  const junctions = new Set(pixels.filter((p) => adjacent.get(p)!.length > 2));
  for (const p of pixels) {
    const degree = adjacent.get(p)!.length;
    if (degree === 2 || nodeOf.has(p)) continue;
    const cluster = [p],
      seen = new Set([p]);
    if (degree > 2)
      for (let i = 0; i < cluster.length; i++)
        for (const q of adjacent.get(cluster[i]!)!)
          if (junctions.has(q) && !seen.has(q)) {
            seen.add(q);
            cluster.push(q);
          }
    const cx = cluster.reduce((n, p) => n + (p % w), 0) / cluster.length,
      cy = cluster.reduce((n, p) => n + Math.floor(p / w), 0) / cluster.length;
    const rep = cluster.reduce((a, b) =>
      Math.hypot((a % w) - cx, Math.floor(a / w) - cy) <=
      Math.hypot((b % w) - cx, Math.floor(b / w) - cy)
        ? a
        : b,
    );
    members.set(rep, cluster);
    for (const q of cluster) nodeOf.set(q, rep);
  }
  if (!members.size && pixels.length) {
    members.set(pixels[0]!, [pixels[0]!]);
    nodeOf.set(pixels[0]!, pixels[0]!);
  }
  const nodes = [...members.keys()];
  const inside = (from: number, to: number) => {
    if (from === to) return [from];
    const root = nodeOf.get(from),
      parents = new Map<number, number>(),
      queue = [from];
    parents.set(from, from);
    for (let at = 0; at < queue.length; at++)
      for (const q of adjacent.get(queue[at]!)!) {
        if (nodeOf.get(q) !== root || parents.has(q)) continue;
        parents.set(q, queue[at]!);
        queue.push(q);
      }
    const path = [to];
    while (path.at(-1) !== from) {
      const previous = parents.get(path.at(-1)!);
      if (previous === undefined) throw new Error("Disconnected junction");
      path.push(previous);
    }
    return path.reverse();
  };
  const edges: Edge[] = [],
    visited = new Set<string>();
  const key = (a: number, b: number) => (a < b ? `${a}:${b}` : `${b}:${a}`);
  for (const a of nodes)
    for (const boundary of members.get(a)!)
      for (const first of adjacent.get(boundary) ?? []) {
        if (nodeOf.get(first) === a || visited.has(key(boundary, first)))
          continue;
        const route = inside(a, boundary);
        let previous = boundary,
          current = first;
        while (true) {
          visited.add(key(previous, current));
          route.push(current);
          if (nodeOf.has(current)) break;
          const next = adjacent.get(current)?.find((p) => p !== previous);
          if (next === undefined)
            throw new Error("Unexpected skeleton endpoint");
          previous = current;
          current = next;
          if (route.length > pixels.length + 2)
            throw new Error("Invalid skeleton cycle");
        }
        const b = nodeOf.get(current)!;
        route.push(...inside(current, b).slice(1));
        let length = 0;
        for (let i = 1; i < route.length; i++) {
          const p = route[i]!,
            q = route[i - 1]!;
          length += Math.hypot(
            (p % w) - (q % w),
            Math.floor(p / w) - Math.floor(q / w),
          );
        }
        edges.push({ a, b, pixels: route, length, used: false });
      }
  return { nodes, edges };
}
/** Internal diagnostic view used by topology regression tests. */
export function inspectGraph(mask: Uint8Array, w: number, h: number) {
  const s = skeletonize(mask, w, h);
  return graph(
    s,
    [...s.keys()].filter((p) => s[p]),
    w,
    h,
  );
}
function incident(edges: Edge[], node: number) {
  return edges.filter((e) => !e.used && (e.a === node || e.b === node));
}
function degree(edges: Edge[], node: number) {
  return incident(edges, node).reduce(
    (n, e) => n + (e.a === node && e.b === node ? 2 : 1),
    0,
  );
}
function isBridge(edges: Edge[], edge: Edge) {
  if (edge.a === edge.b) return false;
  const seen = new Set([edge.a]),
    todo = [edge.a];
  while (todo.length) {
    const n = todo.pop()!;
    for (const e of incident(edges, n)) {
      if (e === edge) continue;
      const other = e.a === n ? e.b : e.a;
      if (other === edge.b) return false;
      if (!seen.has(other)) {
        seen.add(other);
        todo.push(other);
      }
    }
  }
  return true;
}
function leadsToCycle(edges: Edge[], edge: Edge, from: number) {
  const start = edge.a === from ? edge.b : edge.a,
    seen = new Set([start]),
    visited = new Set<Edge>(),
    todo = [start];
  while (todo.length) {
    const n = todo.pop()!;
    for (const e of incident(edges, n)) {
      if (e === edge) continue;
      visited.add(e);
      const other = e.a === n ? e.b : e.a;
      if (!seen.has(other)) {
        seen.add(other);
        todo.push(other);
      }
    }
  }
  return visited.size >= seen.size;
}
function closingPath(edges: Edge[], excluded: Edge, from: number, to: number) {
  const queue = [from],
    parents = new Map<number, { node: number; edge: Edge }>(),
    seen = new Set([from]);
  for (let at = 0; at < queue.length; at++)
    for (const edge of incident(edges, queue[at]!)) {
      if (edge === excluded) continue;
      const node = edge.a === queue[at] ? edge.b : edge.a;
      if (seen.has(node)) continue;
      seen.add(node);
      parents.set(node, { node: queue[at]!, edge });
      queue.push(node);
      if (node === to) {
        const path: Edge[] = [];
        let current = to;
        while (current !== from) {
          const p = parents.get(current)!;
          path.push(p.edge);
          current = p.node;
        }
        return path.reverse();
      }
    }
  return [];
}
// Look through small serifs on a rising branch. Only follow a unique
// continuation; never consume a loop or a second substantial branch.
function risingArm(
  edges: Edge[],
  from: number,
  first: Edge,
  w: number,
  em: number,
) {
  let edge = first,
    node = from;
  const path: number[] = [from],
    used: Edge[] = [];
  let length = 0;
  for (let hop = 0; hop < 8; hop++) {
    if (used.includes(edge) || edge.a === edge.b) return;
    used.push(edge);
    const pixels = edge.a === node ? edge.pixels : [...edge.pixels].reverse();
    path.push(...pixels.slice(1));
    length += edge.length;
    node = pixels.at(-1)!;
    const exits = incident(edges, node).filter((e) => e !== edge);
    if (!exits.length) {
      if (Math.floor(node / w) < Math.floor(from / w))
        return { path, used, length, tip: node };
      return;
    }
    if (Math.floor(node / w) >= Math.floor(from / w) - em * 0.09) return;
    const tip = (e: Edge) => (e.a === node ? e.b : e.a);
    const next = exits.sort(
      (a, b) => Math.floor(tip(a) / w) - Math.floor(tip(b) / w),
    )[0]!;
    if (Math.floor(tip(next) / w) >= Math.floor(node / w)) return;
    for (const spur of exits.slice(1)) {
      if (spur.length > em * 0.22 || degree(edges, tip(spur)) !== 1) return;
      const side = spur.a === node ? spur.pixels : [...spur.pixels].reverse();
      path.push(...side.slice(1), ...side.slice(0, -1).reverse());
      length += 2 * spur.length;
      used.push(spur);
    }
    edge = next;
  }
}

export type PenStyle = "flowing" | "lifted";
export interface Routing {
  style: PenStyle;
  // Ownership gates the search: a tall tooth in the previous letter
  // must never stand in for either side of a lam-alif.
  inPair?: (pixel: number) => boolean;
  // True if this is the first letter of a joined part.
  standalone?: boolean;
}

// Remove only the top-left terminal edge, not the lower bowl or crossover.
// Reinsert it as a top-down stroke after the body. Require a real fork:
// a font that deliberately uses a plain U has no reliable split point.
function lamAlif(
  edges: Edge[],
  nodes: number[],
  w: number,
  em: number,
  owns: (p: number) => boolean,
) {
  const y = (p: number) => Math.floor(p / w);
  const bottom = edges.reduce(
    (m, e) => e.pixels.reduce((v, n) => Math.max(v, y(n)), m),
    0,
  );
  const tips = nodes
    .filter(
      (n) => degree(edges, n) === 1 && owns(n) && bottom - y(n) > em * 0.31,
    )
    .sort((a, b) => y(a) - y(b));
  if (tips.length < 2) return;
  const [alif, lam] = tips.slice(0, 2).sort((a, b) => (a % w) - (b % w));
  if (
    alif === undefined ||
    lam === undefined ||
    (lam % w) - (alif % w) < em * 0.075 ||
    Math.abs(y(lam) - y(alif)) > em * 0.27
  )
    return;
  // Pruning can leave degree-two nodes along the downstroke.
  const path = [alif],
    chain: Edge[] = [];
  let fork = alif,
    length = 0;
  do {
    const edge = incident(edges, fork).find((e) => !chain.includes(e));
    if (!edge) return;
    chain.push(edge);
    const next = edge.a === fork ? edge.pixels : [...edge.pixels].reverse();
    path.push(...next.slice(1));
    length += edge.length;
    fork = next.at(-1)!;
  } while (degree(edges, fork) === 2);
  if (degree(edges, fork) < 3 || y(fork) - y(alif) < em * 0.18) return;
  const stem = incident(edges, lam)[0]!;
  const base = stem.a === lam ? stem.b : stem.a;
  if (y(base) - y(lam) < em * 0.05) return;
  for (const e of chain) e.used = true;
  return { lam, base, stem, length, path };
}

/** A minimum-ish trail cover with Fleury's bridge rule: close available loops before leaving them.
 * With cursive routing, permit short retraces and lift at long branches. No Hamiltonian constraint or forced cross-ink jumps.
 */
export function planTrails(
  mask: Uint8Array,
  w: number,
  h: number,
  em?: number,
  initial?: (p: number) => boolean,
  routing?: Routing,
): Trail[] {
  const original = components(mask, w, h),
    s = skeletonize(mask, w, h),
    radius = distanceField(mask, w, h),
    result: Trail[] = [];
  for (const [component, ink] of original.groups.entries()) {
    let pixels = ink.filter((p) => s[p]);
    if (!pixels.length) {
      const p = ink.reduce(
        (best, p) => (radius[p]! > radius[best]! ? p : best),
        ink[0]!,
      );
      s[p] = 1;
      pixels = [p];
    }
    const { edges, nodes } = graph(s, pixels, w, h);
    // Short terminal twigs encode outline bumps, not separate pen motions.
    for (let pass = 0; pass < 3; pass++)
      for (const e of edges) {
        const da = degree(edges, e.a),
          db = degree(edges, e.b);
        const tip =
          da === 1 && db > 2 ? e.a : db === 1 && da > 2 ? e.b : undefined;
        if (
          tip !== undefined &&
          e.length < Math.max(2, radius[tip]! * 1.15, (em ?? 0) * 0.051)
        )
          e.used = true;
      }
    if (!edges.some((e) => !e.used)) {
      const p = pixels.reduce(
        (best, p) => (radius[p]! > radius[best]! ? p : best),
        pixels[0]!,
      );
      result.push({
        points: [[p % w, Math.floor(p / w)]],
        length: Math.max(1, radius[p]! * 2),
        component,
        area: ink.length,
        cyclic: false,
      });
      continue;
    }
    const pair =
      em && routing?.inPair
        ? lamAlif(edges, nodes, w, em, routing.inPair)
        : undefined;
    if (pair && em) {
      // Don't lift for a corner spur at the bottom of the bowl.
      for (const e of edges)
        if (
          !e.used &&
          e !== pair.stem &&
          e.length < em * 0.09 &&
          ((degree(edges, e.a) === 1 && degree(edges, e.b) > 2) ||
            (degree(edges, e.b) === 1 && degree(edges, e.a) > 2))
        )
          e.used = true;
    }
    let resume: number | undefined =
      pair && routing?.standalone ? pair.lam : undefined;

    while (edges.some((e) => !e.used)) {
      const active = nodes.filter((n) => incident(edges, n).length);
      const odd = active.filter((n) => degree(edges, n) % 2 === 1);
      const tips = em ? odd.filter((n) => degree(edges, n) === 1) : [];
      // An initial loop has no free tip. Its junction is a valid start;
      // otherwise the highest surviving tip can belong to the next letter.
      const entries = initial ? odd.filter(initial) : [];
      const candidates =
        entries.length && !tips.some((n) => initial?.(n))
          ? entries
          : tips.length
            ? tips
            : odd.length
              ? odd
              : active;
      // Arabic travel begins toward the upper/right extent; graph connectivity decides the rest.
      const score = (n: number) =>
        Math.floor(n / w) * (em ? 0.08 : 0.8) -
        (n % w) -
        (initial?.(n) ? w : 0);
      let current: number =
          resume ?? candidates.reduce((a, b) => (score(a) < score(b) ? a : b)),
        prev: number | undefined;
      resume = undefined;
      const route: number[] = [current];
      let length = 0,
        cyclic = false;
      while (true) {
        const choices = incident(edges, current);
        if (!choices.length) break;

        // Enter the lam from the preceding letter, then return over the
        // stem before finishing the bowl. A deliberate lift starts at the tip.
        if (
          pair &&
          !pair.stem.used &&
          current === pair.base &&
          route.length > 1 &&
          choices.length > 1
        ) {
          if (routing?.style === "lifted") {
            resume = pair.lam;
            break;
          }
          const up =
            pair.stem.a === current
              ? pair.stem.pixels
              : [...pair.stem.pixels].reverse();
          route.push(...up.slice(1), ...up.slice(0, -1).reverse());
          length += 2 * pair.stem.length;
          pair.stem.used = true;
          prev = up[1];
          continue;
        }
        // At a fork on a right-to-left run, visit rising terminal arms
        // before departing to the left. A short tooth is cheap to retrace;
        // a long arm ends the stroke. Neither operation invents a chord.
        if (
          em &&
          choices.length > 1 &&
          route.length > 1 &&
          choices.every((e) => isBridge(edges, e))
        ) {
          const other = (edge: Edge) => (edge.a === current ? edge.b : edge.a);
          const arm = choices
            .flatMap((edge) => {
              const branch = risingArm(edges, current, edge, w, em);
              return branch &&
                choices.some(
                  (exit) =>
                    exit !== edge &&
                    other(exit) % w < Math.min(branch.tip % w, current % w),
                )
                ? [branch]
                : [];
            })
            .sort((a, b) => a.length - b.length)[0];
          if (arm) {
            // A separate downstroke may start only at a real endpoint.
            if (
              routing?.style === "lifted" &&
              arm.length > em * 0.38 &&
              arm.used.length === 1
            ) {
              resume = arm.tip;
              break;
            }
            const { path } = arm;
            for (const e of arm.used) e.used = true;
            route.push(...path.slice(1));
            length += arm.length;
            if (arm.length > em * 0.38) {
              resume = current;
              break;
            }
            route.push(...path.slice(0, -1).reverse());
            length += arm.length;
            prev = path[1];
            continue;
          }
        }
        const safe = choices.filter((e) => !isBridge(edges, e)),
          towardCycle = safe.length
            ? []
            : choices.filter((e) => leadsToCycle(edges, e, current));
        const pool = safe.length
          ? safe
          : towardCycle.length
            ? towardCycle
            : choices;
        const rank = (e: Edge) => {
          const p = e.a === current ? e.pixels : [...e.pixels].reverse(),
            next = p[Math.min(p.length - 1, 3)]!;
          const dx = (next % w) - (current % w),
            dy = Math.floor(next / w) - Math.floor(current / w);
          if (prev === undefined) return dx * 0.1 + dy * 0.01;
          const ax = (current % w) - (prev % w),
            ay = Math.floor(current / w) - Math.floor(prev / w);
          return (
            1 -
            (ax * dx + ay * dy) / (Math.hypot(ax, ay) * Math.hypot(dx, dy) || 1)
          );
        };
        pool.sort((a, b) => rank(a) - rank(b) || b.length - a.length);
        const e = pool[0]!;
        const cycle = !isBridge(edges, e);
        cyclic ||= cycle;
        // With >2 odd vertices, ordinary Fleury traversal can leave a loop
        // half-finished to take a smoother terminal branch. Close the cycle as
        // an excursion before considering a branch or a pen lift.
        const sequence =
          cycle && e.a !== e.b
            ? [
                e,
                ...closingPath(edges, e, e.a === current ? e.b : e.a, current),
              ]
            : [e];
        for (const edge of sequence) {
          edge.used = true;
          const path =
            edge.a === current ? edge.pixels : [...edge.pixels].reverse();
          route.push(...path.slice(1));
          length += edge.length;
          prev = path[Math.max(0, path.length - 2)];
          current = edge.a === current ? edge.b : edge.a;
        }
      }
      result.push({
        points: route.map((p) => [p % w, Math.floor(p / w)] as Point),
        length,
        component,
        area: ink.length,
        cyclic,
      });
    }
    if (pair)
      result.push({
        points: pair.path.map((p) => [p % w, Math.floor(p / w)] as Point),
        area: ink.length,
        component,
        length: pair.length,
        cyclic: false,
      });
  }
  return result;
}
class MinHeap {
  private values: { index: number; distance: number }[] = [];
  get size() {
    return this.values.length;
  }
  push(index: number, distance: number) {
    const item = { index, distance };
    let i = this.values.length;
    this.values.push(item);
    while (i) {
      const parent = (i - 1) >> 1;
      if (this.values[parent]!.distance <= distance) break;
      this.values[i] = this.values[parent]!;
      i = parent;
    }
    this.values[i] = item;
  }
  pop() {
    const first = this.values[0]!,
      last = this.values.pop()!;
    if (this.values.length) {
      let i = 0;
      while (i * 2 + 1 < this.values.length) {
        let c = i * 2 + 1;
        if (
          c + 1 < this.values.length &&
          this.values[c + 1]!.distance < this.values[c]!.distance
        )
          c++;
        if (this.values[c]!.distance >= last.distance) break;
        this.values[i] = this.values[c]!;
        i = c;
      }
      this.values[i] = last;
    }
    return first;
  }
}
/** Ownership propagates only through actual ink, so a wide nib never jumps across a counter. */
export function arrivalField(
  mask: Uint8Array,
  w: number,
  h: number,
  trails: Trail[],
) {
  const distance = new Float32Array(mask.length);
  distance.fill(Infinity);
  const owner = new Int32Array(mask.length);
  owner.fill(-1);
  const progress = new Float32Array(mask.length),
    heap = new MinHeap();
  for (const [id, trail] of trails.entries()) {
    let walked = 0;
    for (let i = 0; i < trail.points.length; i++) {
      const p = trail.points[i]!,
        before = trail.points[i - 1];
      if (before) walked += Math.hypot(p[0] - before[0], p[1] - before[1]);
      const q = index(p[0], p[1], w);
      if (distance[q] === 0) continue;
      distance[q] = 0;
      owner[q] = id;
      progress[q] = trail.points.length === 1 ? 0.5 : walked / trail.length;
      heap.push(q, 0);
    }
  }
  while (heap.size) {
    const item = heap.pop(),
      p = item.index;
    if (item.distance !== distance[p]) continue;
    const x = p % w,
      y = Math.floor(p / w);
    for (const [dx, dy] of directions) {
      const nx = x + dx,
        ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const q = index(nx, ny, w);
      if (!mask[q]) continue;
      const d = Math.fround(item.distance + (dx && dy ? Math.SQRT2 : 1));
      if (d < distance[q]!) {
        distance[q] = d;
        owner[q] = owner[p]!;
        progress[q] = progress[p]!;
        heap.push(q, distance[q]!);
      }
    }
  }
  return { owner, progress };
}
