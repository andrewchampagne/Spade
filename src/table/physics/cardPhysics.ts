/**
 * The deck's Rapier world (ARCHITECTURE §13, the card-table-physics skill): the demo's cardPhysics with every
 * setting unchanged, plus v1's allocation skip. Units: centimetres, gravity −981, 1/120 s steps, 8 solver
 * iterations. Game logic owns the deck order (DESIGN_BIBLE §4.5): nothing is ever read back from physics.
 *
 * Modes per card:
 *  - dynamic: simulated (wash, toss, grab via the PD controller)
 *  - script : kinematic-position, collision-filtered (draw, flip, dive, gather, riffle choreography)
 *  - frozen : a fixed body (the squared deck, settled discards)
 *
 * v1's change: `translation()` and `rotation()` allocate, so each tick reads poses only for bodies that can have
 * moved (awake dynamic and scripted ones); frozen and sleeping bodies keep their pose.
 */
import RAPIER from '@dimforge/rapier3d-simd-compat';
import * as THREE from 'three';
import { CARD_L, CARD_T, CARD_W } from '../cards/geometry.ts';

export const TABLE_TOP = 0;
const GAP = 0.004;
const TICK = 1 / 120;

// Collision groups: (membership << 16) | filter
const G_CARD = 0x0001;
const G_TABLE = 0x0002;
const G_PALM = 0x0004;
const groups = (member: number, filter: number) => ((member & 0xffff) << 16) | (filter & 0xffff);
const CARD_GROUPS = groups(G_CARD, G_CARD | G_TABLE | G_PALM);
const SCRIPT_GROUPS = groups(0x0008, 0);
const TABLE_GROUPS = groups(G_TABLE, 0xffff);
const PALM_GROUPS = groups(G_PALM, G_CARD | G_TABLE);

// Aerodynamics: the demo's flutter (the card-table-physics skill)
const RHO = 0.0012;
const CN = 1.2;
const AREA = 55;
const CT = 0.02;
const COP = 0.2;
const ANG_DRAG = 0.6;
const PALM_HALF_H = 0.6;
const PALM_Y = TABLE_TOP + 0.06 + PALM_HALF_H;
const PALM_MASS = 8;
const HARD_CCD_SPEED = 60;

/**
 * dynamic: simulated · script: kinematic, collision-filtered · frozen: a Fixed body that others rest on.
 * The squared deck and settled discards are frozen: a 54-high stack of thin dynamic boxes sinks into
 * itself in any iterative solver, and game logic owns the order anyway.
 */
export type CardMode = 'dynamic' | 'script' | 'frozen';

export interface Pose {
  p: THREE.Vector3;
  q: THREE.Quaternion;
}

let rapierReady: Promise<void> | null = null;
export function initRapier(): Promise<void> {
  if (!rapierReady) rapierReady = RAPIER.init();
  return rapierReady;
}

const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _vt = new THREE.Vector3();

export class CardPhysics {
  readonly world: RAPIER.World;
  readonly bodies: RAPIER.RigidBody[] = [];
  readonly colliders: RAPIER.Collider[] = [];
  readonly modes: CardMode[] = [];
  /** Previous-tick poses for render interpolation. */
  readonly prev: Pose[] = [];
  readonly curr: Pose[] = [];
  /** Per-card |v·n| (cm/s) for the flutter bend uniform. */
  readonly flutter: Float32Array;
  private readonly sleepTime: Float32Array;
  /** 5-tick ring buffer of positions (x,y,z) per card, for velocity restore on release. */
  private readonly ring: Float32Array;
  private ringIdx = 0;
  private palm: RAPIER.RigidBody | null = null;
  private palmTarget = new THREE.Vector3();
  /** Index of the card held by the PD grab controller, or -1. */
  grabbed = -1;
  readonly grabTarget = new THREE.Vector3();
  aero = true;

  constructor(readonly count: number) {
    this.world = new RAPIER.World({ x: 0, y: -981, z: 0 });
    this.world.timestep = TICK;
    const ip = this.world.integrationParameters;
    ip.numSolverIterations = 8;
    ip.maxCcdSubsteps = 2;
    ip.lengthUnit = 1;
    // Stiffer contacts: at the default 30 Hz a contact sags g/ω² ≈ 0.28 mm, about a whole card.
    ip.contact_natural_frequency = 240;
    ip.normalizedAllowedLinearError = 0.0001;
    // Table: a 10 cm thick static box with its top at y = 0.
    const tb = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, TABLE_TOP - 5, 0));
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(80, 5, 55).setFriction(0.85).setRestitution(0.02).setCollisionGroups(TABLE_GROUPS),
      tb,
    );
    // Low rim so cards cannot slide off the felt.
    for (const [x, z, hx, hz] of [
      [0, -52, 80, 1],
      [0, 52, 80, 1],
      [-77, 0, 1, 55],
      [77, 0, 1, 55],
    ] as Array<[number, number, number, number]>) {
      const rb = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, TABLE_TOP + 1.5, z));
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, 1.5, hz).setFriction(0.5).setCollisionGroups(TABLE_GROUPS), rb);
    }
    for (let i = 0; i < count; i++) {
      const rb = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setLinearDamping(0.1)
          .setAngularDamping(0.4)
          .setCanSleep(true)
          .setSoftCcdPrediction(0.3)
          .setTranslation(0, 10 + i, 0),
      );
      const col = this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(CARD_W / 2, CARD_T / 2, CARD_L / 2)
          .setDensity(0.54)
          .setFriction(0.35)
          .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Average)
          .setRestitution(0.02)
          .setContactSkin(0.003)
          .setCollisionGroups(CARD_GROUPS),
        rb,
      );
      this.bodies.push(rb);
      this.colliders.push(col);
      this.modes.push('dynamic');
      this.prev.push({ p: new THREE.Vector3(0, 10 + i, 0), q: new THREE.Quaternion() });
      this.curr.push({ p: new THREE.Vector3(0, 10 + i, 0), q: new THREE.Quaternion() });
    }
    this.flutter = new Float32Array(count);
    this.sleepTime = new Float32Array(count);
    this.ring = new Float32Array(count * 5 * 3);
  }

  dispose(): void {
    this.world.free();
  }

  /** Stack slot pose: slot 0 is the bottom card. Face-down (back up), squared. */
  stackPose(slot: number, center = new THREE.Vector3(0, 0, 0), jitter = 0, out?: Pose): Pose {
    const o = out ?? { p: new THREE.Vector3(), q: new THREE.Quaternion() };
    o.p.set(center.x, TABLE_TOP + CARD_T / 2 + slot * (CARD_T + GAP) + center.y, center.z);
    o.q.identity();
    if (jitter) {
      const a = Math.sin(slot * 12.9898) * 43758.5453;
      const f = a - Math.floor(a);
      o.p.x += (f - 0.5) * jitter;
      o.p.z += (((f * 7.3) % 1) - 0.5) * jitter;
      o.q.setFromAxisAngle(_v.set(0, 1, 0), (((f * 13.1) % 1) - 0.5) * jitter * 0.02);
    }
    return o;
  }

  topOfStack(n: number, center = new THREE.Vector3()): number {
    return center.y + TABLE_TOP + n * (CARD_T + GAP);
  }

  setPoseImmediate(i: number, p: THREE.Vector3, q: THREE.Quaternion): void {
    const b = this.bodies[i]!;
    b.setTranslation(p, false);
    b.setRotation(q, false);
    b.setLinvel({ x: 0, y: 0, z: 0 }, false);
    b.setAngvel({ x: 0, y: 0, z: 0 }, false);
    this.prev[i]!.p.copy(p);
    this.prev[i]!.q.copy(q);
    this.curr[i]!.p.copy(p);
    this.curr[i]!.q.copy(q);
    for (let k = 0; k < 5; k++) {
      const o = (i * 5 + k) * 3;
      this.ring[o] = p.x;
      this.ring[o + 1] = p.y;
      this.ring[o + 2] = p.z;
    }
  }

  /** Cards that freeze once they fall asleep (the discard pile). */
  readonly autoFreeze = new Set<number>();

  setMode(i: number, mode: CardMode): void {
    if (this.modes[i] === mode) return;
    const b = this.bodies[i]!;
    const c = this.colliders[i]!;
    if (mode === 'script') {
      b.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
      c.setCollisionGroups(SCRIPT_GROUPS);
    } else if (mode === 'frozen') {
      b.setBodyType(RAPIER.RigidBodyType.Fixed, false);
      c.setCollisionGroups(CARD_GROUPS);
      this.autoFreeze.delete(i);
    } else {
      // Switch type first, THEN restore velocity: type switches reset velocity.
      const v = this.ringVelocity(i, _v);
      b.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
      c.setCollisionGroups(CARD_GROUPS);
      b.setLinvel({ x: v.x, y: v.y, z: v.z }, true);
      this.sleepTime[i] = 0;
      this.wakeNeighbours(i);
    }
    this.modes[i] = mode;
  }

  /** Drive a scripted card toward a pose this tick. */
  drive(i: number, p: THREE.Vector3, q: THREE.Quaternion): void {
    const b = this.bodies[i]!;
    b.setNextKinematicTranslation(p);
    b.setNextKinematicRotation(q);
  }

  private ringVelocity(i: number, out: THREE.Vector3): THREE.Vector3 {
    const newest = (i * 5 + ((this.ringIdx + 4) % 5)) * 3;
    const oldest = (i * 5 + this.ringIdx) * 3;
    const dt = 4 * TICK;
    return out.set(
      (this.ring[newest]! - this.ring[oldest]!) / dt,
      (this.ring[newest + 1]! - this.ring[oldest + 1]!) / dt,
      (this.ring[newest + 2]! - this.ring[oldest + 2]!) / dt,
    );
  }

  wakeNeighbours(i: number, radius = 9): void {
    const p = this.bodies[i]!.translation();
    for (let j = 0; j < this.count; j++) {
      if (j === i || this.modes[j] !== 'dynamic') continue;
      const q = this.bodies[j]!.translation();
      if (Math.abs(q.x - p.x) < radius && Math.abs(q.z - p.z) < radius) {
        this.bodies[j]!.wakeUp();
        this.sleepTime[j] = 0;
      }
    }
  }

  wakeAll(): void {
    for (let i = 0; i < this.count; i++) if (this.modes[i] === 'dynamic') this.bodies[i]!.wakeUp();
    this.sleepTime.fill(0);
  }

  /** Invisible palm for the wash shuffle: a dominant cylinder following the cursor on the felt. */
  enablePalm(on: boolean): void {
    if (on && !this.palm) {
      // A light, weighted disc that rests on the cards: its weight presses them and friction drags
      // them along, while its rim shoves cards in front. Deliberately NOT dominant — a dominant palm
      // pressing down crushes cards through the fixed table (see the rapier-card-physics skill).
      const rb = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(this.palmTarget.x, PALM_Y + 0.6, this.palmTarget.z)
          .setLinearDamping(2)
          .setCanSleep(false)
          .setCcdEnabled(true)
          .lockRotations(),
      );
      const disc = RAPIER.ColliderDesc.cylinder(PALM_HALF_H, 4).setFriction(0.95).setRestitution(0).setCollisionGroups(PALM_GROUPS);
      disc.setMass(PALM_MASS);
      this.world.createCollider(disc, rb);
      this.palm = rb;
    } else if (!on && this.palm) {
      this.world.removeRigidBody(this.palm);
      this.palm = null;
    }
  }

  setPalmTarget(x: number, z: number): void {
    this.palmTarget.set(x, PALM_Y, z);
  }

  get palmActive(): boolean {
    return this.palm !== null;
  }

  palmPosition(out: THREE.Vector3): THREE.Vector3 {
    if (!this.palm) return out.set(0, -100, 0);
    const t = this.palm.translation();
    return out.set(t.x, t.y, t.z);
  }

  /** Hidden settle: n steps without rendering, then sleep everything. */
  settle(steps = 90): void {
    const aero = this.aero;
    this.aero = false;
    for (let s = 0; s < steps; s++) this.step();
    this.aero = aero;
    for (let i = 0; i < this.count; i++) {
      if (this.modes[i] === 'dynamic') {
        const b = this.bodies[i]!;
        b.setLinvel({ x: 0, y: 0, z: 0 }, true);
        b.setAngvel({ x: 0, y: 0, z: 0 }, true);
      }
    }
    this.snapshot(true);
  }

  private snapshot(both: boolean): void {
    for (let i = 0; i < this.count; i++) {
      const b = this.bodies[i]!;
      const prev = this.prev[i]!;
      const curr = this.curr[i]!;
      if (!both) {
        prev.p.copy(curr.p);
        prev.q.copy(curr.q);
      }
      // A frozen or sleeping body has not moved since its pose was last read (or set): skip the allocating reads.
      const still = this.modes[i] === 'frozen' || (this.modes[i] === 'dynamic' && b.isSleeping());
      if (both || !still) {
        const t = b.translation();
        const r = b.rotation();
        curr.p.set(t.x, t.y, t.z);
        curr.q.set(r.x, r.y, r.z, r.w);
      }
      if (both) {
        prev.p.copy(curr.p);
        prev.q.copy(curr.q);
      }
      const o = (i * 5 + this.ringIdx) * 3;
      this.ring[o] = curr.p.x;
      this.ring[o + 1] = curr.p.y;
      this.ring[o + 2] = curr.p.z;
    }
    this.ringIdx = (this.ringIdx + 1) % 5;
  }

  /** One fixed 1/120 s step: aerodynamics, PD grab, palm, world step, custom sleep rule. */
  step(): void {
    if (this.aero) this.applyAero();
    if (this.grabbed >= 0) this.applyGrab(this.grabbed);
    if (this.palm) {
      // PD in x/z capped at 150 cm/s; y is left to gravity so the disc rides on the cards.
      const t = this.palm.translation();
      const v = this.palm.linvel();
      const k = 28;
      let vx = (this.palmTarget.x - t.x) * k;
      let vz = (this.palmTarget.z - t.z) * k;
      const sp = Math.hypot(vx, vz);
      if (sp > 150) {
        vx *= 150 / sp;
        vz *= 150 / sp;
      }
      const vy = t.y > PALM_Y + 1.5 ? -60 : v.y;
      this.palm.setLinvel({ x: vx, y: vy, z: vz }, true);
    }
    this.world.step();
    this.snapshot(false);
    this.sleepRule();
    this.ccdAndSafety();
  }

  private readonly ccdOn = new Uint8Array(64);
  /** Hard CCD only above 60 cm/s (soft prediction otherwise); rescue anything that escaped the table. */
  private ccdAndSafety(): void {
    for (let i = 0; i < this.count; i++) {
      if (this.modes[i] !== 'dynamic') continue;
      const b = this.bodies[i]!;
      if (b.isSleeping()) continue;
      const v = b.linvel();
      const fast = Math.hypot(v.x, v.y, v.z) > HARD_CCD_SPEED ? 1 : 0;
      if (fast !== this.ccdOn[i]) {
        b.enableCcd(fast === 1);
        this.ccdOn[i] = fast;
      }
      const t = b.translation();
      if (t.y < TABLE_TOP - 1 || Math.abs(t.x) > 78 || Math.abs(t.z) > 53) {
        b.setTranslation({ x: Math.max(-60, Math.min(60, t.x)), y: TABLE_TOP + 3, z: Math.max(-40, Math.min(40, t.z)) }, true);
        b.setLinvel({ x: 0, y: 0, z: 0 }, true);
        b.setAngvel({ x: 0, y: 0, z: 0 }, true);
        this.rescued++;
      }
    }
  }
  /** Count of bodies rescued from tunnelling (should stay 0; surfaced in perf()). */
  rescued = 0;

  private applyGrab(i: number): void {
    const b = this.bodies[i]!;
    if (this.modes[i] !== 'dynamic') return;
    const t = b.translation();
    const v = b.linvel();
    const m = b.mass();
    // Clamped PD toward the smoothed cursor target.
    const kp = 900;
    const kd = 60;
    let ax = (this.grabTarget.x - t.x) * kp - v.x * kd;
    let ay = (this.grabTarget.y - t.y) * kp - v.y * kd + 981;
    let az = (this.grabTarget.z - t.z) * kp - v.z * kd;
    const amax = 60000;
    const am = Math.hypot(ax, ay, az);
    if (am > amax) {
      ax *= amax / am;
      ay *= amax / am;
      az *= amax / am;
    }
    b.applyImpulse({ x: ax * m * TICK, y: ay * m * TICK, z: az * m * TICK }, true);
    // keep it level-ish while held
    const r = b.rotation();
    _q.set(r.x, r.y, r.z, r.w);
    _n.set(0, 1, 0).applyQuaternion(_q);
    // torque axis n × up = (−n.z, 0, n.x) rotates the back normal toward +y
    const w = b.angvel();
    const tx = -_n.z * 300 - w.x * 25;
    const tz = _n.x * 300 - w.z * 25;
    b.applyTorqueImpulse({ x: tx * m * TICK, y: -w.y * 25 * m * TICK, z: tz * m * TICK }, true);
  }

  private applyAero(): void {
    for (let i = 0; i < this.count; i++) {
      this.flutter[i] = 0;
      if (this.modes[i] !== 'dynamic' || i === this.grabbed) continue;
      const b = this.bodies[i]!;
      if (b.isSleeping()) continue;
      const lv = b.linvel();
      _v.set(lv.x, lv.y, lv.z);
      const speed = _v.length();
      if (speed < 5) continue;
      const r = b.rotation();
      _q.set(r.x, r.y, r.z, r.w);
      _n.set(0, 1, 0).applyQuaternion(_q);
      const vn = _v.dot(_n);
      const t = b.translation();
      const ground = t.y - TABLE_TOP < 1 ? 2 : 1;
      const fn = -0.5 * RHO * CN * AREA * vn * Math.abs(vn) * ground;
      this.flutter[i] = Math.abs(vn);
      // in-plane velocity
      _vt.copy(_v).addScaledVector(_n, -vn);
      const vtl = _vt.length();
      const chord = 7.5;
      const px = t.x + (vtl > 1e-3 ? (_vt.x / vtl) * COP * chord : 0);
      const py = t.y + (vtl > 1e-3 ? (_vt.y / vtl) * COP * chord : 0);
      const pz = t.z + (vtl > 1e-3 ? (_vt.z / vtl) * COP * chord : 0);
      b.applyImpulseAtPoint({ x: _n.x * fn * TICK, y: _n.y * fn * TICK, z: _n.z * fn * TICK }, { x: px, y: py, z: pz }, true);
      if (vtl > 1e-3) {
        const ft = -0.5 * RHO * CT * AREA * vtl;
        b.applyImpulse({ x: _vt.x * ft * TICK, y: _vt.y * ft * TICK, z: _vt.z * ft * TICK }, true);
      }
      const w = b.angvel();
      const wl = Math.hypot(w.x, w.y, w.z);
      if (wl > 0.1) {
        const k = -ANG_DRAG * wl * TICK;
        b.applyTorqueImpulse({ x: w.x * k, y: w.y * k, z: w.z * k }, true);
      }
    }
  }

  /**
   * Quiet rule: speed < 0.5 cm/s and spin < 0.05 rad/s for 0.4 s. A quiet discard is FROZEN (a Fixed
   * body the next discard can land on). We never force-sleep single bodies: putting one card to sleep
   * while cards resting on it stay awake desyncs Rapier's islands and stacks tunnel through the table.
   * Ordinary dynamic cards use Rapier's own island sleeping.
   */
  private sleepRule(): void {
    for (let i = 0; i < this.count; i++) {
      if (this.modes[i] !== 'dynamic' || i === this.grabbed) continue;
      const b = this.bodies[i]!;
      if (b.isSleeping()) {
        if (this.autoFreeze.has(i)) this.setMode(i, 'frozen');
        continue;
      }
      const v = b.linvel();
      const w = b.angvel();
      if (Math.hypot(v.x, v.y, v.z) < 0.5 && Math.hypot(w.x, w.y, w.z) < 0.05) {
        this.sleepTime[i]! += TICK;
        if (this.sleepTime[i]! >= 0.4) {
          this.sleepTime[i] = 0;
          if (this.autoFreeze.has(i)) this.setMode(i, 'frozen');
        }
      } else this.sleepTime[i] = 0;
    }
  }

  awakeCount(): number {
    let n = 0;
    for (let i = 0; i < this.count; i++) if (this.modes[i] === 'dynamic' && !this.bodies[i]!.isSleeping()) n++;
    return n;
  }

  /** Interpolated render pose. */
  renderPose(i: number, alpha: number, out: Pose): Pose {
    const a = this.prev[i]!;
    const b = this.curr[i]!;
    out.p.lerpVectors(a.p, b.p, alpha);
    out.q.slerpQuaternions(a.q, b.q, alpha);
    return out;
  }
}
