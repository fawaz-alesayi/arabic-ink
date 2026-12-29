// In أقلام the two qaf dots share one very short stroke. Give that
// stroke time on the demo's clock without changing the compiled handwriting.
export function labTiming(mark: { a: number; b: number }) {
  const extra = 0.14;
  const span = mark.b - mark.a;
  const toTime = (ink: number) =>
    (ink + extra * Math.min(1, Math.max(0, (ink - mark.a) / span))) /
    (1 + extra);
  const toInk = (time: number) => {
    if (time >= 1) return 1;
    const t = time * (1 + extra);
    if (t <= mark.a) return t;
    if (t >= mark.b + extra) return t - extra;
    return mark.a + ((t - mark.a) * span) / (span + extra);
  };
  return { toTime, toInk };
}
