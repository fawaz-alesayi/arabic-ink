import { expect, test } from "bun:test";
import { labTiming } from "../site/src/home/lab-timing";

test("the dot stroke is visible and scrubbing follows the same clock as playback", () => {
  // Early lift, after the alif, and at the very end of the word.
  for (const mark of [
    { a: 0.4699, b: 0.4786 },
    { a: 0.7742, b: 0.7832 },
    { a: 0.9913, b: 1 },
  ]) {
    const { toTime, toInk } = labTiming(mark);
    expect(toInk(0)).toBe(0);
    expect(toInk(1)).toBe(1);
    expect((toTime(mark.b) - toTime(mark.a)) * 5200).toBeGreaterThan(500);
    let previous = -1;
    for (let i = 0; i <= 1000; i++) {
      const ink = toInk(i / 1000);
      expect(ink).toBeGreaterThan(previous);
      expect(toTime(ink)).toBeCloseTo(i / 1000, 8);
      previous = ink;
    }
  }
});
