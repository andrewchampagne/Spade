/**
 * Swinging ropes (DESIGN_BIBLE §12.4, P2-T08): a pendulum hanging from the top of its cell, 3–6 tiles long. Nil
 * grabs its end on contact; A/D pump it (+15° of amplitude per half-swing in the swing's direction, up to 60°; the
 * other way brakes); Space jumps off with the swing's velocity plus 80% of a jump. The controller drives a held rope
 * (`controller.ts`); the level sim settles free ones (`settleRope`). Pure. Units: tiles, rad, rad/s; y down.
 */
import { MECHANICS } from '../tuning.ts';

export interface RopeState {
  /** Anchor (full-grid tiles): the top-centre of the rope's cell. */
  readonly ax: number;
  readonly ay: number;
  /** Length in tiles (3–6). */
  readonly len: number;
  /** Angle from straight down (rad; + swings the end right) and its rate (rad/s). */
  theta: number;
  omega: number;
  /** True while Nil holds it. */
  held: boolean;
}

const DEG = Math.PI / 180;

/** A rope at rest hanging from cell (x, y) (full grid), `len` clamped to 3–6. */
export function createRope(x: number, y: number, len: number = MECHANICS.ropeDefault): RopeState {
  const l = Math.max(MECHANICS.ropeMin, Math.min(MECHANICS.ropeMax, Math.round(len)));
  return { ax: x + 0.5, ay: y, len: l, theta: 0, omega: 0, held: false };
}

/** The rope's end (tiles). */
export function ropeEnd(r: RopeState): [number, number] {
  return [r.ax + r.len * Math.sin(r.theta), r.ay + r.len * Math.cos(r.theta)];
}

/** The end's velocity (tiles/s): L·ω·(cos θ, −sin θ). */
export function ropeEndVelocity(r: RopeState): [number, number] {
  return [r.len * r.omega * Math.cos(r.theta), -r.len * r.omega * Math.sin(r.theta)];
}

/** The swing's amplitude (rad) from its energy: cos A = cos θ − ω²L / 2g. */
export function ropeAmplitude(r: RopeState, gravity: number): number {
  const c = Math.cos(r.theta) - (r.omega * r.omega * r.len) / (2 * gravity);
  return Math.acos(Math.max(-1, Math.min(1, c)));
}

/** |ω| at the bottom for amplitude `a`. */
function bottomOmega(a: number, len: number, gravity: number): number {
  return Math.sqrt(Math.max(0, (2 * gravity * (1 - Math.cos(a))) / len));
}

/** Nil catches the rope: his velocity's tangential part becomes the swing, capped at 60°. */
export function catchRope(r: RopeState, vx: number, vy: number, gravity: number): void {
  r.held = true;
  r.omega = (vx * Math.cos(r.theta) - vy * Math.sin(r.theta)) / r.len;
  const max = MECHANICS.ropeMaxDeg * DEG;
  if (ropeAmplitude(r, gravity) > max) {
    // Keep the position, trim the speed to what a 60° swing has here.
    const w2 = Math.max(0, (2 * gravity * (Math.cos(r.theta) - Math.cos(max))) / r.len);
    r.omega = Math.sign(r.omega) * Math.sqrt(w2);
  }
}

/**
 * One tick of a held rope's pendulum: `pump` is the input direction (−1, 0, 1). Crossing the bottom with the input
 * along the swing adds 15° of amplitude (max 60°), against it takes 15° off; from rest a push starts a 15° swing.
 */
export function swingRope(r: RopeState, pump: number, gravity: number, dt: number): void {
  const step = MECHANICS.ropePumpDeg * DEG;
  if (pump !== 0 && Math.abs(r.theta) < 0.02 && Math.abs(r.omega) < 0.3) {
    r.omega = pump * bottomOmega(step, r.len, gravity);
  }
  const before = r.theta;
  r.omega -= (gravity / r.len) * Math.sin(r.theta) * dt;
  r.theta += r.omega * dt;
  if (pump !== 0 && Math.sign(before) !== Math.sign(r.theta) && before !== 0) {
    const a = ropeAmplitude(r, gravity);
    const along = Math.sign(r.omega) === pump;
    const next = Math.max(0, Math.min(MECHANICS.ropeMaxDeg * DEG, a + (along ? step : -step)));
    const w = bottomOmega(next, r.len, gravity);
    // Re-derive ω for the new amplitude at the current angle (just past the bottom).
    const w2 = Math.max(0, w * w - (2 * gravity * (1 - Math.cos(r.theta))) / r.len);
    r.omega = Math.sign(r.omega || pump) * Math.sqrt(w2);
  }
}

/** A rope nobody holds: it swings on and settles back to rest. */
export function settleRope(r: RopeState, gravity: number, dt: number): void {
  if (r.held) return;
  if (Math.abs(r.theta) < 1e-3 && Math.abs(r.omega) < 1e-3) {
    r.theta = r.omega = 0;
    return;
  }
  r.omega -= (gravity / r.len) * Math.sin(r.theta) * dt;
  r.omega *= MECHANICS.ropeDamp;
  r.theta += r.omega * dt;
}
