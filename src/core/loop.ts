/**
 * One fixed 120 Hz tick for everything (ARCHITECTURE §3), ported from the demo's `FixedLoop`.
 * An accumulator with render interpolation; frame time clamped to 100 ms; at most 8 ticks per frame.
 * `timeScale` serves boss-defeat slow motion and the table's Space-hold ×3. Hit-stop skips sim ticks
 * inside the sim (never scales dt: the controller assumes a fixed tick; ARCHITECTURE §14.11).
 * Pure: the RAF driver (`start`) is the only DOM touch and is optional (tests call `frame`/`step`).
 */
export const TICK_HZ = 120;
export const TICK_DT = 1 / TICK_HZ;
const MAX_FRAME = 0.1;
const MAX_TICKS = 8;

export interface LoopHooks {
  /** Fixed-step simulation update. */
  tick(dt: number): void;
  /** Render with interpolation alpha in [0,1), the real (unscaled) frame delta in seconds and the RAF time in ms. */
  render(alpha: number, realDt: number, nowMs: number): void;
}

export class FixedLoop {
  acc = 0;
  ticks = 0;
  timeScale = 1;
  paused = false;
  private last = -1;
  private raf = 0;
  readonly frameTimes = new Float32Array(240);
  private frameIdx = 0;
  /** Ticks run in the last whole second, and frames rendered (the debug overlay shows both). */
  tps = 0;
  fps = 0;
  private secTicks = 0;
  private secFrames = 0;
  private secStart = -1;

  constructor(private readonly hooks: LoopHooks) {}

  get simTime(): number {
    return this.ticks * TICK_DT;
  }

  /** Visual delta for VFX/camera: follows timeScale and stops when paused. */
  visualDt(realDt: number): number {
    return this.paused ? 0 : realDt * this.timeScale;
  }

  start(): void {
    const frame = (now: number): void => {
      this.raf = requestAnimationFrame(frame);
      this.frame(now);
    };
    this.raf = requestAnimationFrame(frame);
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
  }

  frame(nowMs: number): void {
    const realDt = this.last < 0 ? TICK_DT : Math.min(MAX_FRAME, (nowMs - this.last) / 1000);
    this.last = nowMs;
    this.frameTimes[this.frameIdx++ % this.frameTimes.length] = realDt * 1000;
    let n = 0;
    if (!this.paused) {
      this.acc += realDt * this.timeScale;
      while (this.acc >= TICK_DT && n < MAX_TICKS) {
        this.hooks.tick(TICK_DT);
        this.ticks++;
        this.acc -= TICK_DT;
        n++;
      }
      if (n === MAX_TICKS) this.acc = Math.min(this.acc, TICK_DT);
    }
    this.count(nowMs, n);
    this.hooks.render(this.paused ? 0 : this.acc / TICK_DT, realDt, nowMs);
  }

  private count(nowMs: number, ticks: number): void {
    if (this.secStart < 0) this.secStart = nowMs;
    this.secTicks += ticks;
    this.secFrames++;
    if (nowMs - this.secStart >= 1000) {
      const s = (nowMs - this.secStart) / 1000;
      this.tps = Math.round(this.secTicks / s);
      this.fps = Math.round(this.secFrames / s);
      this.secTicks = 0;
      this.secFrames = 0;
      this.secStart = nowMs;
    }
  }

  /** Advance exactly n ticks (debug API / tests), regardless of pause. */
  step(n: number): void {
    for (let i = 0; i < n; i++) {
      this.hooks.tick(TICK_DT);
      this.ticks++;
    }
    this.hooks.render(0, TICK_DT, this.last < 0 ? 0 : this.last);
  }

  /** p50/p90/p95 frame ms over the recent window. */
  frameStats(): { p50: number; p90: number; p95: number } {
    const arr = Array.from(this.frameTimes).filter((v) => v > 0).sort((a, b) => a - b);
    const p = (q: number): number => (arr.length ? arr[Math.min(arr.length - 1, Math.floor(q * arr.length))]! : 0);
    return { p50: p(0.5), p90: p(0.9), p95: p(0.95) };
  }
}
