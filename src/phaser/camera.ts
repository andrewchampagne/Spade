/**
 * The level camera (DESIGN_BIBLE §3.2): critically damped follow (0.12 s horizontal, 0.18 s vertical),
 * 2.5-tile look-ahead eased over 0.5 s, a ±1.5-tile vertical dead zone with the grounded target 2 tiles above
 * the feet, look up/down after holding W/S still for 0.4 s, at most 3 tiles past the card frame, small cards
 * centred, trauma shake. Plain TS on px; it runs in real (visual) time and never touches the sim.
 * P3-PX-T03 (PARTICLES): camera kicks, a whole-pixel spring offset that punches toward an impact and settles back with
 * a little overshoot, on top of the trauma shake; both scale with the Shake setting.
 */
const T = 16;

export const CAMERA = {
  smoothX: 0.12,
  smoothY: 0.18,
  lookAhead: 2.5 * T,
  lookAheadSmooth: 0.25,
  deadZoneY: 1.5 * T,
  groundedLift: 2 * T,
  lookHold: 0.4,
  lookPan: 4 * T,
  pastFrame: 3 * T,
  /**
   * Shake: offset = 6 px × trauma^1.5, each axis a ±whole-px jolt (P2-T06 tuning; §3.2's 4 px × trauma² stayed under
   * half a pixel below trauma 0.35, so hits never showed on the grid). Jolts stop below 0.35 px.
   */
  shakePx: 6,
  shakeMin: 0.35,
  traumaDecay: 1.6,
  /** Kicks (P3-PX-T03): the spring's angular frequency (rad/s), damping ratio (< 1 overshoots a little), the most px. */
  kickOmega: 34,
  kickDamping: 0.45,
  kickMax: 7,
} as const;

/** Unity-style SmoothDamp: a critically damped spring reaching the target in about `smooth` seconds. */
function smoothDamp(cur: number, target: number, vel: { v: number }, smooth: number, dt: number): number {
  const omega = 2 / Math.max(1e-4, smooth);
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = cur - target;
  const temp = (vel.v + omega * change) * dt;
  vel.v = (vel.v - omega * temp) * exp;
  return target + (change + temp) * exp;
}

export interface CameraTarget {
  /** Nil's centre x and feet y (px). */
  readonly x: number;
  readonly feet: number;
  readonly facing: 1 | -1;
  readonly grounded: boolean;
  /** −1 holding W, +1 holding S, 0 neither (only counts while standing still). */
  readonly look: -1 | 0 | 1;
  readonly still: boolean;
}

export class CameraRig {
  /** The view's centre (px). */
  cx = 0;
  cy = 0;
  private vx = { v: 0 };
  private vy = { v: 0 };
  private ahead = 0;
  private aheadV = { v: 0 };
  private targetY = 0;
  private lookTime = 0;
  private lookOff = 0;
  private lookV = { v: 0 };
  trauma = 0;
  private t = 0;
  /** The kick spring's offset (px) and velocity (px/s). */
  private kx = 0;
  private ky = 0;
  private kvx = 0;
  private kvy = 0;

  constructor(
    private readonly viewW: number,
    private readonly viewH: number,
    /** The card in px (frame included). */
    private readonly cardW: number,
    private readonly cardH: number,
    /** How far (px) the view may go past the card's edge: 3 tiles onto the felt (card layout); −16 for a free level, so at most 1 tile of its 2-tile bound shows. */
    private readonly past: number = CAMERA.pastFrame,
    /** The level's extra lift (px, `LevelDef.cameraLift`): the view frames that much higher over Nil. */
    private readonly lift = 0,
  ) {}

  /** Jumps straight to the target (level start, teleports). */
  snap(t: CameraTarget): void {
    this.cx = t.x;
    this.targetY = t.feet - CAMERA.groundedLift - this.lift;
    this.cy = this.targetY;
    this.vx.v = this.vy.v = 0;
    this.ahead = 0;
  }

  addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  /** A camera punch (px): the view jumps by (dx, dy) toward the impact, then springs back (P3-PX-T03). */
  kick(dx: number, dy: number): void {
    const m = CAMERA.kickMax;
    this.kx = Math.max(-m, Math.min(m, this.kx + dx));
    this.ky = Math.max(-m, Math.min(m, this.ky + dy));
  }

  /** The kick's whole-pixel offset now (for tests and the view). */
  get kickOffset(): { x: number; y: number } {
    return { x: Math.round(this.kx), y: Math.round(this.ky) };
  }

  private spring(dt: number): void {
    const w = CAMERA.kickOmega;
    const c = 2 * CAMERA.kickDamping * w;
    const n = Math.max(1, Math.ceil(dt * 240));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.kvx += (-w * w * this.kx - c * this.kvx) * h;
      this.kvy += (-w * w * this.ky - c * this.kvy) * h;
      this.kx += this.kvx * h;
      this.ky += this.kvy * h;
    }
    if (Math.abs(this.kx) < 0.05 && Math.abs(this.kvx) < 0.5) this.kx = this.kvx = 0;
    if (Math.abs(this.ky) < 0.05 && Math.abs(this.kvy) < 0.5) this.ky = this.kvy = 0;
  }

  update(t: CameraTarget, dt: number): void {
    this.t += dt;
    // Vertical: grounded → 2 tiles above the feet; airborne → only leave the dead zone.
    const want = t.feet - CAMERA.groundedLift - this.lift;
    if (t.grounded) this.targetY = want;
    else if (want - this.targetY > CAMERA.deadZoneY) this.targetY = want - CAMERA.deadZoneY;
    else if (this.targetY - want > CAMERA.deadZoneY) this.targetY = want + CAMERA.deadZoneY;
    // Look up/down after a still hold.
    this.lookTime = t.look !== 0 && t.still && t.grounded ? this.lookTime + dt : 0;
    const lookGoal = this.lookTime >= CAMERA.lookHold ? t.look * CAMERA.lookPan : 0;
    this.lookOff = smoothDamp(this.lookOff, lookGoal, this.lookV, 0.2, dt);
    this.ahead = smoothDamp(this.ahead, t.facing * CAMERA.lookAhead, this.aheadV, CAMERA.lookAheadSmooth, dt);
    this.cx = smoothDamp(this.cx, t.x + this.ahead, this.vx, CAMERA.smoothX, dt);
    this.cy = smoothDamp(this.cy, this.targetY + this.lookOff, this.vy, CAMERA.smoothY, dt);
    this.trauma = Math.max(0, this.trauma - CAMERA.traumaDecay * dt);
    this.spring(dt);
  }

  /** The top-left scroll (whole px), clamped to the card plus `past`; a card smaller than the view is centred. */
  scroll(shakeScale: number): { x: number; y: number } {
    const axis = (c: number, view: number, card: number): number => {
      if (card + 2 * this.past <= view) return (card - view) / 2;
      return Math.min(Math.max(c - view / 2, -this.past), card + this.past - view);
    };
    const amp = Math.pow(this.trauma, 1.5) * CAMERA.shakePx * shakeScale;
    const jolt = (v: number): number => (amp < CAMERA.shakeMin ? 0 : Math.sign(v) * Math.max(1, Math.round(Math.abs(v) * amp)));
    const sx = jolt(Math.sin(this.t * 61.7 + 1.3)) + Math.round(this.kx * shakeScale);
    const sy = jolt(Math.sin(this.t * 53.3 + 4.1)) + Math.round(this.ky * shakeScale);
    return { x: Math.round(axis(this.cx, this.viewW, this.cardW) + sx), y: Math.round(axis(this.cy, this.viewH, this.cardH) + sy) };
  }
}
