/**
 * The dive-in and pull-out timelines (DESIGN_BIBLE §4.2, ARCHITECTURE §6), the demo's `DiveDirector` as v1 ported
 * it. The camera orbits and dollies around a focus point: direction slerped, distance in log space, rotation slerped,
 * FOV eased (40° → 20° on the dive); the pull-out is the reverse. The timeline advances on sim ticks; each frame
 * applies the pose interpolated between the last two. The end pose comes from `diveEndPose` (portal.ts).
 * Ported and ready; P2-T12 wires the dive.
 */
import * as THREE from 'three';
import type { CamPose } from './portal.ts';

/** DESIGN_BIBLE §4.2: the dive's and the pull-out's cubic ease in-out. */
export const easeInOutCubic = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class DiveDirector {
  active = false;
  /** Linear progress at the last tick, and at the tick before it. */
  t = 0;
  private prevT = 0;
  dur = 1;
  dir: 'in' | 'out' = 'in';
  private readonly a: CamPose = { p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 40 };
  private readonly b: CamPose = { p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 20 };
  private readonly focus = new THREE.Vector3();
  private done: (() => void) | null = null;
  private readonly _u0 = new THREE.Vector3();
  private readonly _u1 = new THREE.Vector3();
  private readonly _u = new THREE.Vector3();

  /** Starts a move from `from` to `to` around `focus`, lasting `dur` seconds; `done` runs on the tick it ends. */
  begin(dir: 'in' | 'out', from: CamPose, to: CamPose, focus: THREE.Vector3, dur: number, done: () => void): void {
    this.dir = dir;
    this.a.p.copy(from.p);
    this.a.q.copy(from.q);
    this.a.fov = from.fov;
    this.setEnd(to);
    this.focus.copy(focus);
    this.dur = dur;
    this.t = 0;
    this.prevT = 0;
    this.active = true;
    this.done = done;
  }

  /** Replaces the end pose (the window was resized mid-move). */
  setEnd(to: CamPose): void {
    this.b.p.copy(to.p);
    this.b.q.copy(to.q);
    this.b.fov = to.fov;
  }

  /** One sim tick: `dt` seconds, times `speedUp` (the skip action's ×2.5). */
  tick(dt: number, speedUp = 1): void {
    if (!this.active) return;
    this.prevT = this.t;
    this.t = Math.min(1, this.t + (dt * speedUp) / this.dur);
    // Whole ticks: 1.05 s is exactly 126 ticks, so float drift must not add a 127th.
    if (this.t >= 1 - 1e-9) {
      this.t = 1;
      this.active = false;
      const d = this.done;
      this.done = null;
      d?.();
    }
  }

  /** Eased progress at render interpolation `alpha` (0–1 between the last two ticks). */
  progress(alpha = 1): number {
    return easeInOutCubic(this.prevT + (this.t - this.prevT) * alpha);
  }

  /** Writes the pose at eased progress `e` into `cam`. */
  apply(e: number, cam: THREE.PerspectiveCamera): void {
    const F = this.focus;
    this._u0.copy(this.a.p).sub(F);
    this._u1.copy(this.b.p).sub(F);
    const d0 = Math.max(1e-4, this._u0.length());
    const d1 = Math.max(1e-4, this._u1.length());
    this._u0.divideScalar(d0);
    this._u1.divideScalar(d1);
    // Slerp the direction from the focus; interpolate the distance in log space.
    const dot = THREE.MathUtils.clamp(this._u0.dot(this._u1), -1, 1);
    const ang = Math.acos(dot);
    if (ang < 1e-4) this._u.copy(this._u0);
    else {
      const s = Math.sin(ang);
      this._u.copy(this._u0).multiplyScalar(Math.sin((1 - e) * ang) / s).addScaledVector(this._u1, Math.sin(e * ang) / s);
    }
    const d = Math.exp(Math.log(d0) * (1 - e) + Math.log(d1) * e);
    cam.position.copy(F).addScaledVector(this._u, d);
    cam.quaternion.slerpQuaternions(this.a.q, this.b.q, e);
    cam.fov = this.a.fov + (this.b.fov - this.a.fov) * e;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
  }
}
