/**
 * Controller rumble (P3-PX-T04): a mixer over the Gamepad API's `dual-rumble` effect (the strong, low motor and the
 * weak, high one). Effects ask for (strong, weak, ms, delay); requests overlap and, per motor, the strongest live one
 * wins (never the sum, so haptics never surprise). The pad gets one effect at a time: re-issued only when the mix
 * changes, reset when nothing is left. Muted (paused, the table, a hidden page) it stops at once. Scaled by the Shake
 * setting until there is a Rumble one (request 2). `rumble` is the game's one mixer; `main.ts` attaches the pads.
 */

/** The parts of a `Gamepad` the mixer uses (a real one fits; tests pass fakes). */
export interface RumblePad {
  readonly vibrationActuator?: {
    playEffect?(type: 'dual-rumble', params: { startDelay?: number; duration?: number; strongMagnitude?: number; weakMagnitude?: number }): Promise<unknown>;
    reset?(): Promise<unknown>;
  } | null;
}

/** Chrome's longest effect (ms). */
const MAX_MS = 5000;
/** Magnitudes are quantised to this many steps, so tiny changes do not re-issue. */
const STEPS = 32;
const MAX_REQUESTS = 32;

interface Req {
  s: number;
  w: number;
  t0: number;
  t1: number;
}

const clamp01 = (v: number): number => (v > 1 ? 1 : v > 0 ? v : 0);

export class Rumble {
  /** 0–1, multiplies every request. */
  scale = 1;
  private mute = false;
  private reqs: Req[] = [];
  private playing = { s: 0, w: 0, t1: 0 };

  constructor(
    private pads: () => readonly RumblePad[] = () => [],
    private readonly clock: () => number = () => performance.now(),
  ) {}

  attach(pads: () => readonly RumblePad[]): void {
    this.pads = pads;
  }

  get muted(): boolean {
    return this.mute;
  }

  /** Muting stops the motors at once and drops what was queued. */
  set muted(on: boolean) {
    if (on && !this.mute) this.stop();
    this.mute = on;
  }

  /** The strong (low) and weak (high) motors 0–1 for `ms`, starting after `delay` ms. */
  rumble(strong: number, weak: number, ms: number, delay = 0): void {
    if (this.mute || this.scale <= 0 || !(ms > 0)) return;
    const s = clamp01(strong * this.scale);
    const w = clamp01(weak * this.scale);
    if (s < 0.5 / STEPS && w < 0.5 / STEPS) return;
    const t0 = this.clock() + Math.max(0, delay);
    this.reqs.push({ s, w, t0, t1: t0 + Math.min(MAX_MS, ms) });
    if (this.reqs.length > MAX_REQUESTS) this.reqs.shift();
    this.mix();
  }

  /** A sequence: [delay ms, strong, weak, ms] steps (a heartbeat, a roar's tremor). */
  pattern(steps: readonly (readonly [number, number, number, number])[]): void {
    for (const [d, s, w, ms] of steps) this.rumble(s, w, ms, d);
  }

  /** Once a frame: starts delayed requests and lowers the mix as requests end. */
  update(): void {
    if (this.reqs.length || this.playing.t1 > 0) this.mix();
  }

  /** Stops the motors and drops every request, delayed ones too. */
  stop(): void {
    this.reqs.length = 0;
    this.silence(this.clock());
  }

  /** Stops the motors if an effect is still playing (requests stay). */
  private silence(t: number): void {
    const p = this.playing;
    if ((p.s > 0 || p.w > 0) && t < p.t1) for (const pad of this.pads()) void pad.vibrationActuator?.reset?.()?.catch(() => undefined);
    this.playing = { s: 0, w: 0, t1: 0 };
  }

  /** What the motors play now (tests, the debug overlay). */
  get now(): { strong: number; weak: number } {
    return { strong: this.playing.s, weak: this.playing.w };
  }

  private mix(): void {
    const t = this.clock();
    this.reqs = this.reqs.filter((r) => r.t1 > t);
    let s = 0;
    let w = 0;
    let t1 = 0;
    for (const r of this.reqs) {
      if (r.t0 > t) continue;
      s = Math.max(s, r.s);
      w = Math.max(w, r.w);
      t1 = Math.max(t1, r.t1);
    }
    s = Math.round(s * STEPS) / STEPS;
    w = Math.round(w * STEPS) / STEPS;
    const p = this.playing;
    if (s === 0 && w === 0) {
      this.silence(t);
      return;
    }
    // Already playing this mix for long enough.
    if (s === p.s && w === p.w && t1 <= p.t1 + 8) return;
    const duration = Math.round(Math.min(MAX_MS, t1 - t));
    for (const pad of this.pads()) {
      void pad.vibrationActuator?.playEffect?.('dual-rumble', { startDelay: 0, duration, strongMagnitude: s, weakMagnitude: w })?.catch(() => undefined);
    }
    this.playing = { s, w, t1 };
  }
}

/** The game's mixer (attached to the active pad by `main.ts`; the level's juice and the flows rumble through it). */
export const rumble = new Rumble();
