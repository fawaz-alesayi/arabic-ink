type Tick = (delta: number) => void;
/** One RAF for every scene and controller, detached when idle. */
class Scheduler {
  private ticks = new Set<Tick>();
  private draws = new Set<() => void>();
  private frame: number | undefined;
  private previous: number | undefined;
  private listening = false;
  private visibility = () => {
    this.previous = undefined;
    if (document.hidden && this.frame !== undefined) {
      cancelAnimationFrame(this.frame);
      this.frame = undefined;
    } else this.request();
  };
  private run = (now: number) => {
    this.frame = undefined;
    const delta = this.previous === undefined ? 0 : now - this.previous;
    this.previous = now;
    for (const tick of [...this.ticks]) tick(delta);
    const pending = [...this.draws];
    this.draws.clear();
    for (const draw of pending) draw();
    if (this.ticks.size || this.draws.size) this.request();
    else this.stop();
  };
  private request() {
    if (!this.listening) {
      document.addEventListener("visibilitychange", this.visibility);
      this.listening = true;
    }
    if (this.frame === undefined && !document.hidden)
      this.frame = requestAnimationFrame(this.run);
  }
  private stop() {
    if (this.frame !== undefined) cancelAnimationFrame(this.frame);
    this.frame = undefined;
    this.previous = undefined;
    if (this.listening)
      document.removeEventListener("visibilitychange", this.visibility);
    this.listening = false;
  }
  subscribe(tick: Tick) {
    this.ticks.add(tick);
    this.request();
    return () => {
      this.ticks.delete(tick);
      if (!this.ticks.size && !this.draws.size) this.stop();
    };
  }
  draw(callback: () => void) {
    this.draws.add(callback);
    this.request();
  }
  cancelDraw(callback: () => void) {
    this.draws.delete(callback);
    if (!this.ticks.size && !this.draws.size) this.stop();
  }
}
export const scheduler = new Scheduler();
