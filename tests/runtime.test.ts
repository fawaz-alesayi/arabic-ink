import { expect, test, afterEach } from "bun:test";
import {
  clampProgress,
  makeController,
  validColor,
  validRect,
  type Instance,
} from "../src/runtime/controller";
import { validateProgram } from "../src/runtime/asset";
const original = new Map<string, PropertyDescriptor | undefined>();
let callbacks = new Map<number, FrameRequestCallback>(),
  handle = 0,
  time = 100,
  hidden = false,
  reduced = false;
const doc = new EventTarget(),
  media = new EventTarget();
Object.defineProperty(doc, "hidden", { get: () => hidden });
Object.defineProperty(media, "matches", { get: () => reduced });
function install() {
  callbacks = new Map();
  handle = 0;
  time = 100;
  hidden = false;
  reduced = false;
  const values: Record<string, unknown> = {
    document: doc,
    matchMedia: () => media,
    requestAnimationFrame: (cb: FrameRequestCallback) => {
      callbacks.set(++handle, cb);
      return handle;
    },
    cancelAnimationFrame: (h: number) => callbacks.delete(h),
  };
  for (const [key, value] of Object.entries(values)) {
    if (!original.has(key))
      original.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, {
      configurable: true,
      writable: true,
      value,
    });
  }
}
function frame(delta = 16) {
  time += delta;
  const pending = [...callbacks.values()];
  callbacks.clear();
  pending.forEach((f) => f(time));
}
const cleanups: (() => void)[] = [];
afterEach(() => {
  cleanups.splice(0).forEach((f) => f());
  for (const [key, descriptor] of original) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
  original.clear();
});
function player() {
  const state: Instance = {
    progress: 0,
    rect: { x: 0, y: 0, width: 10, height: 10 },
    color: [0, 0, 0, 1],
  };
  let draws = 0,
    removals = 0;
  const c = makeController(
    state,
    1000,
    () => draws++,
    () => removals++,
  );
  cleanups.push(c.destroy);
  return {
    c,
    state,
    get draws() {
      return draws;
    },
    get removals() {
      return removals;
    },
  };
}
test("input validation clamps finite progress and rejects invalid colors/rectangles/programs", () => {
  expect(clampProgress(-2)).toBe(0);
  expect(clampProgress(2)).toBe(1);
  expect(() => clampProgress(NaN)).toThrow();
  expect(() => validColor([1, 0, 0, 2])).toThrow();
  expect(() => validRect({ x: 0, y: 0, width: -2, height: 5 })).toThrow();
  expect(() => validateProgram({})).toThrow();
  expect(() => validateProgram(null)).toThrow();
});
test("seek is reversible and immediate; pause/resume/completion and disposal are consistent", () => {
  install();
  const p = player();
  let completed = 0;
  p.c.seek(0.6);
  p.c.seek(0.2);
  p.c.seek(0.6);
  expect(p.c.progress).toBe(0.6);
  expect(p.c.playing).toBe(false);
  p.c.play({ onComplete: () => completed++ });
  frame();
  frame(200);
  expect(p.c.progress).toBeCloseTo(0.8);
  p.c.pause();
  frame(2000);
  expect(p.c.progress).toBeCloseTo(0.8);
  p.c.play({ onComplete: () => completed++ });
  frame();
  frame(210);
  expect(p.c.progress).toBe(1);
  expect(completed).toBe(1);
  expect(p.c.playing).toBe(false);
  expect(callbacks.size).toBe(0);
  p.c.destroy();
  p.c.destroy();
  expect(p.removals).toBe(1);
  expect(() => p.c.seek(0)).toThrow("destroyed");
});
test("one RAF drives many controllers and loops without adding independent timers", () => {
  install();
  const players = Array.from({ length: 1000 }, player);
  for (const p of players) p.c.play({ loop: true });
  expect(callbacks.size).toBe(1);
  frame();
  frame(1200);
  for (const p of players) expect(p.c.progress).toBeCloseTo(0.2);
  expect(callbacks.size).toBe(1);
  players.forEach((p) => p.c.destroy());
  expect(callbacks.size).toBe(0);
});
test("hidden tabs pause elapsed time instead of jumping when visible again", () => {
  install();
  const p = player();
  p.c.play();
  frame();
  frame(100);
  hidden = true;
  doc.dispatchEvent(new Event("visibilitychange"));
  expect(callbacks.size).toBe(0);
  time += 60_000;
  hidden = false;
  doc.dispatchEvent(new Event("visibilitychange"));
  frame();
  expect(p.c.progress).toBeCloseTo(0.1);
  frame(100);
  expect(p.c.progress).toBeCloseTo(0.2);
});
test("reduced motion is honored at start and when the preference changes", () => {
  install();
  reduced = true;
  const p = player();
  p.c.play();
  expect(p.c.progress).toBe(1);
  expect(p.c.playing).toBe(false);
  expect(callbacks.size).toBe(0);
  reduced = false;
  p.c.play();
  frame();
  frame(100);
  expect(p.c.progress).toBeCloseTo(0.1);
  reduced = true;
  media.dispatchEvent(new Event("change"));
  expect(p.c.progress).toBe(1);
  expect(p.c.playing).toBe(false);
});
