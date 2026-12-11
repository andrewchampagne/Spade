/**
 * Screen juice (P3-PX-T03): the `JuiceHooks` the effects call (`fx.juice`). Camera kicks (the rig's spring) and trauma,
 * and the post pass (`post.ts`): full-screen flashes, two-tone impact frames, a chromatic split, a colour drain and
 * a dithered vignette pulse (the last heart's beat).
 * Controller rumble goes to a sink (`haptics.ts`); camera trauma rumbles too (the effects' own patterns win the mix).
 *
 * The Shake setting scales kicks and shake (in the rig). Reduced motion halves them and turns off flashes, impact
 * frames and the split. Photosensitivity (the brief's rule 4): a flash is at most 0.5 alpha and 3 frames, and at most
 * one flash or impact frame starts per 0.5 s (calls in the same frame share one start). Frames count at 60 Hz whatever
 * the display's rate. Plain TS (the rig and the pass are interfaces), so it is tested in Node.
 */
import type { ImpactTone, JuiceHooks } from './vfx.ts';

export const JUICE = {
  /** Effect frames are counted at this rate. */
  fps: 60,
  /** The photosensitivity caps. */
  flashMax: 0.5,
  flashFrames: 3,
  /**
   * Full-screen flashes are off (the user, 2026-12-08: "get rid of the flashes on the screen"): `flash` is a no-op
   * and the effects that call it keep their particles, light and rumble.
   */
  flashes: false,
  /** The impact frame is shorter (2 frames) and soft: it only leans this far (0–1) toward the two-tone frame. */
  impactFrames: 2,
  impactMix: 0.28,
  /** A toned impact (a big beat's own: Athena's strike, the void's roar) may run 3 frames and lean at most this far. */
  impactToneFrames: 3,
  impactToneMix: 0.7,
  impactInk: 0x0d0a10,
  impactPaper: 0xfff4c8,
  /** The void's sight eases in and out at this rate (1/s) and breathes down by up to this share, slowly (0.33 Hz). */
  voidEase: 5,
  voidBreath: 0.07,
  /** Seconds between flash or impact starts. */
  gap: 0.5,
  /** The impact frame: pixels brighter than this turn paper, the rest ink. */
  impactThreshold: 0.42,
  splitMax: 4,
  /** Reduced motion scales kicks and shake by this (never rumble). */
  reduced: 0.5,
  /** Trauma a ≥ min → rumble (strong a^1.5 × this, weak a × this, 60 + a × this ms); hits keep their crisp buzz. */
  traumaMin: 0.3,
  traumaStrong: 0.85,
  traumaWeak: 0.5,
  traumaMs: 300,
  /** The drain holds this share of its time, then eases back. */
  desatHold: 0.35,
  /** A vignette pulse swells over this share of its time, then fades. */
  pulseRise: 0.15,
} as const;

/** The camera side (`CameraRig`). */
export interface JuiceRig {
  kick(dx: number, dy: number): void;
  addTrauma(amount: number): void;
}

/** The post pass's knobs (`JuicePipeline`). */
export interface JuicePass {
  active: boolean;
  split: number;
  desat: number;
  impact: number;
  /** How far the impact frame leans toward ink and paper (0 = not at all, 1 = the full two-tone frame). */
  impactMix?: number;
  flashColor: number;
  flash: number;
  vig: number;
  vigColor: number;
  /** The impact frame's ink and paper (the pass's defaults when unset). */
  ink?: number;
  paper?: number;
  /** The void's sight 0–1 (`post.ts`). */
  voidK?: number;
}

export interface JuiceSettings {
  reducedMotion(): boolean;
}

/** Where rumble goes (`haptics.ts`). */
export interface RumbleSink {
  rumble(strong: number, weak: number, ms: number, delay?: number): void;
}

const smooth = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export class Juice implements JuiceHooks {
  rumbleSink: RumbleSink | null = null;
  private now = 0;
  private lastStart = -Infinity;
  private flashC = 0xffffff;
  private flashA = 0;
  private flashN = 0;
  private flashAge = 0;
  private impactN = 0;
  private impactAge = 0;
  private impactMix: number = JUICE.impactMix;
  private impactInk: number = JUICE.impactInk;
  private impactPaper: number = JUICE.impactPaper;
  private splitPx = 0;
  private splitDur = 1;
  private splitAge = 1;
  private desatAmt = 0;
  private desatDur = 1;
  private desatAge = 1;
  /** Chronos's stopped time: the screen holds this much grey (0–1) while it lasts; it eases in and out, never flashes. */
  private monoTarget = 0;
  private monoNow = 0;
  /** The void bar unleashed: the screen sinks toward violet-black while it lasts (eased in and out). */
  private voidTarget = 0;
  private voidNow = 0;
  private vigC = 0;
  private vigA = 0;
  private vigDur = 1;
  private vigAge = 1;

  constructor(
    private readonly rig: JuiceRig,
    private readonly pass: JuicePass | null,
    private readonly settings: JuiceSettings,
  ) {}

  private get motion(): number {
    return this.settings.reducedMotion() ? JUICE.reduced : 1;
  }

  kick(dx: number, dy: number): void {
    const k = this.motion;
    this.rig.kick(dx * k, dy * k);
  }

  trauma(amount: number): void {
    this.rig.addTrauma(amount * this.motion);
    const a = Math.min(1, amount);
    if (a >= JUICE.traumaMin) this.rumble(JUICE.traumaStrong * Math.pow(a, 1.5), JUICE.traumaWeak * a, 60 + JUICE.traumaMs * a);
  }

  /** The flash gate: none under reduced motion, one start per `gap` (the same frame's calls share it). */
  private gate(): boolean {
    if (this.settings.reducedMotion()) return false;
    const since = this.now - this.lastStart;
    if (since > 0 && since < JUICE.gap) return false;
    this.lastStart = this.now;
    return true;
  }

  flash(color: number, alpha: number, frames = 2): void {
    if (!JUICE.flashes || alpha <= 0 || !this.gate()) return;
    this.flashC = color;
    this.flashA = Math.min(JUICE.flashMax, alpha);
    this.flashN = Math.max(1, Math.min(JUICE.flashFrames, Math.round(frames)));
    this.flashAge = 0;
  }

  impact(frames = 2, tone?: ImpactTone): void {
    if (!this.gate()) return;
    this.impactN = Math.max(1, Math.min(tone ? JUICE.impactToneFrames : JUICE.impactFrames, Math.round(frames)));
    this.impactAge = 0;
    this.impactMix = Math.min(JUICE.impactToneMix, tone?.mix ?? JUICE.impactMix);
    this.impactInk = tone?.ink ?? JUICE.impactInk;
    this.impactPaper = tone?.paper ?? JUICE.impactPaper;
  }

  split(px: number, seconds: number): void {
    if (this.settings.reducedMotion() || px < this.splitNow()) return;
    this.splitPx = Math.min(JUICE.splitMax, px);
    this.splitDur = Math.max(0.05, seconds);
    this.splitAge = 0;
  }

  desat(amount: number, seconds: number): void {
    if (amount < this.desatNow()) return;
    this.desatAmt = Math.min(1, amount);
    this.desatDur = Math.max(0.05, seconds);
    this.desatAge = 0;
  }

  /** Holds the colour drain at `target` (0–1) until called again with 0: stopped time (Chronos), eased in and out. */
  mono(target: number): void {
    this.monoTarget = Math.max(0, Math.min(1, target));
  }

  /** Holds the void's sight at `target` (0–1) until called again with 0: the void bar unleashed, eased in and out. */
  voidSight(target: number): void {
    this.voidTarget = Math.max(0, Math.min(1, target));
  }

  pulse(color: number, amount: number, seconds: number): void {
    if (amount < this.vigNow()) return;
    this.vigC = color;
    this.vigA = Math.min(1, amount);
    this.vigDur = Math.max(0.1, seconds);
    this.vigAge = 0;
  }

  rumble(strong: number, weak: number, ms: number, delay = 0): void {
    this.rumbleSink?.rumble(strong, weak, ms, delay);
  }

  private frame(age: number): number {
    return Math.round(age * JUICE.fps);
  }

  /** The split now (px, eases out). */
  private splitNow(): number {
    const u = this.splitAge / this.splitDur;
    return u >= 1 ? 0 : this.splitPx * (1 - u) * (1 - u);
  }

  /** The drain now (holds, then eases back). */
  private desatNow(): number {
    const u = this.desatAge / this.desatDur;
    if (u >= 1) return 0;
    return this.desatAmt * (1 - smooth((u - JUICE.desatHold) / (1 - JUICE.desatHold)));
  }

  /** The vignette now (swells, then fades). */
  private vigNow(): number {
    const u = this.vigAge / this.vigDur;
    if (u >= 1) return 0;
    const r = JUICE.pulseRise;
    return this.vigA * (u < r ? u / r : 1 - smooth((u - r) / (1 - r)));
  }

  /** Once per rendered frame, after the frame's effects played: writes the pass, then ages everything by `dt` (s). */
  update(dt: number): void {
    const impact = this.impactN > 0 && this.frame(this.impactAge) < this.impactN;
    if (!impact) this.impactN = 0;
    let flash = 0;
    // A flash waits for an impact frame to end: the beat reads as ink, then light.
    if (this.flashN > 0 && !impact) {
      const k = this.frame(this.flashAge);
      if (k < this.flashN) flash = this.flashA * (1 - k / this.flashN);
      else this.flashN = 0;
    }
    const split = this.splitNow();
    this.monoNow += (this.monoTarget - this.monoNow) * Math.min(1, dt * 14);
    if (Math.abs(this.monoTarget - this.monoNow) < 0.004) this.monoNow = this.monoTarget;
    const desat = Math.max(this.desatNow(), this.monoNow);
    this.voidNow += (this.voidTarget - this.voidNow) * Math.min(1, dt * JUICE.voidEase);
    if (Math.abs(this.voidTarget - this.voidNow) < 0.004) this.voidNow = this.voidTarget;
    const breath = this.settings.reducedMotion() ? 1 : 1 - JUICE.voidBreath * (0.5 + 0.5 * Math.sin(this.now * 2.1));
    const voidK = this.voidNow * breath;
    const vig = this.vigNow();
    const p = this.pass;
    if (p) {
      p.impact = impact ? JUICE.impactThreshold : 0;
      p.impactMix = this.impactMix;
      p.ink = this.impactInk;
      p.paper = this.impactPaper;
      p.voidK = voidK;
      p.flash = flash;
      p.flashColor = this.flashC;
      p.split = split;
      p.desat = desat;
      p.vig = vig;
      p.vigColor = this.vigC;
      p.active = impact || flash > 0 || Math.round(split) > 0 || desat > 0.004 || vig > 0.01 || voidK > 0.004;
    }
    this.now += dt;
    if (impact) this.impactAge += dt;
    else if (this.flashN > 0) this.flashAge += dt;
    this.splitAge += dt;
    this.desatAge += dt;
    this.vigAge += dt;
  }
}
