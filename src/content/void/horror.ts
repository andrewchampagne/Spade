/**
 * Chamber 3: the Void Horror, the gaunt humanoid horror of the Ink Shore (redrawn 2026-12-12, the user: "more traditional
 * humanoid horror … mostly blackish purple") (a King's format; the user, 2026-12-11: "each of the
 * first 3 chambers are the similar format as jack queen king, but its done sequentially"). Pure.
 *
 * The court Kings are heavy colossi with an armoured front, slams that send shockwaves, a cleave and a decree; the
 * Void's last chamber before the God is one of them, built in the Void pack after the same shape (packs reach each
 * other by id only), with the bible's Horror folded in (DESIGN_BIBLE §15.1: an ink colossus, its eye the weak point).
 * A Void boss: 900 HP fixed, a modest bar, phase 2 at 50%, a win heals 3 hearts. 68×100 px, no contact damage (he is
 * ink: Nil wades through him to reach his back). Slow (1.7 tiles/s), and slow to turn: he turns only once Nil has
 * been behind him for 0.3 s between moves, so his back is the place to be.
 * - **Armoured front**: his spurred forearms, held upright before his chest, guard it; melee and shots from in front ring off, except in his recovery (every move
 *   ends with his guard down) or with a shield-breaker. A pogo strikes his eye: ×1.5.
 * - **Claw Slam** (84): a long arm rears over a spot locked on Nil (2.5–9 tiles ahead), slams (2 hearts) and sends a
 *   shockwave along the floor both ways (1 heart: jump it). Phase 2: the other arm relocks and slams again.
 * - **Ink Sweep** (78): a claw drawn far back and low, then raked along the floor through 1.5–7.5 tiles ahead, 3.5 tall (back out
 *   of reach, or stand on a perch). Phase 2: a second sweep behind him.
 * - **The Gaze** (96, his decree): three pillars rise from the shore while his eye opens; then its beam sweeps the floor
 *   away from him (1 heart) and stops at the first wall it meets: hide behind a pillar. Phase 2: there and back. The
 *   pillars stand 2 s after, and stop his shockwaves.
 * He chooses by distance, never the same move twice; phase 2 plays each move's variant (`<id>2`). Deterministic.
 */
import type { Actor, ActorContext, AttackDef, BossBrain, BossDef, CueDef, CueLayer, HitInfo, PxBox } from '../../schema/index.ts';
import { canStep } from '../../sim/level/actorsKit.ts';
import { BOSS } from '../../sim/tuning.ts';
import { beat } from './beat.ts';
import { clampX, FLOOR_Y, SHORE } from './chambers.ts';
import { worldBox } from './hazards.ts';
import { ARENA_X0, ARENA_X1, full } from './spec.ts';

/** His numbers (ticks at 120 Hz, tiles, tiles/s). The code owns them; progress/P3-VOID.md logs changes. */
export const HORROR = {
  /** Fits the 2026-12-12 sheet: the body ±33 px, the skull's crown at −105, the eye at (+6, −84). */
  hitbox: { x: -34, y: -104, w: 68, h: 100 } as PxBox,
  gap: 60,
  halfW: 2.1,
  walk: 1.7,
  keep: 4.2,
  turn: 36,
  /** The eye over the anchor (tiles up, forward); a pogo on it deals ×mult. */
  eye: { up: 5.25, fwd: 0.4, mult: 1.5 },
  slam: { windup: 84, active: 36, recover: 150, lock: 60, impact: 8, near: 2.5, far: 9, half: 1.2, high: 3, damage: 2 },
  slam2: { active: 72, relock: 24, impact: 44 },
  wave: { speed: 12, reach: 24, half: 0.75, high: 1, damage: 1 },
  sweep: { windup: 78, active: 26, recover: 78, from: 1.5, to: 7.5, high: 3.5, hit: [4, 18] as const, damage: 1 },
  sweep2: { active: 60, back: [32, 46] as const },
  /** Pillars rise a row every `rise` ticks from the windup's start; the beam locks at `lock` and sweeps the active. */
  gaze: { windup: 96, active: 120, recover: 120, rise: 12, lock: 72, near: 2, width: 0.8, linger: 240, damage: 1 },
  gaze2: { active: 220 },
  shake: { slam: 0.3, sweep: 0.15, rise: 0.1, block: 0.05 },
} as const;

export type Stage = 'windup' | 'active' | 'recover';

/** A shockwave on the floor: its centre x, its way, how far it has run (tiles). */
export interface Wave {
  x: number;
  dir: 1 | -1;
  d: number;
}

/** The Gaze's beam this tick: from the eye to where it stops (world tiles). */
export interface Beam {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface HorrorState {
  stage: 'idle' | Stage;
  attack: string;
  last: string;
  phase: 1 | 2;
  /** Ticks into the stage (the view's telegraph clocks). */
  t: number;
  /** Ticks Nil has been behind him (he turns at `turn`). */
  behind: number;
  /** The slam's locked spot (world x), shown while `marked`; ticks since it locked. */
  spot: number;
  marked: boolean;
  st: number;
  waves: Wave[];
  beam: Beam | null;
  /** The pillars' columns this Gaze (world x of each centre). */
  cols: number[];
}

type Self = Actor<HorrorState>;
const H = HORROR;

/** A box in front of him (tiles: x forward from his centre, y from his feet, up negative), mirrored by his facing. */
const front = (a: number, b: number, y0: number, y1: number): PxBox => ({ x: a * 16, y: y0 * 16, w: (b - a) * 16, h: (y1 - y0) * 16 });

const vfx = (ctx: ActorContext, id: string, x: number, y: number, dir: number): void => ctx.emit({ kind: 'vfx', id: `void.horror.${id}`, x, y, dir });
const cue = (ctx: ActorContext, id: string, x: number, y: number): void => ctx.emit({ kind: 'cue', id: `boss.v-horror.${id}`, x, y });

/** The eye (world tiles). */
export const eyeOf = (self: Actor<unknown>): { x: number; y: number } => ({ x: self.x + self.facing * H.eye.fwd, y: self.y - H.eye.up });

/** The shore's pillar columns (world x of each centre). */
export const PILLAR_XS: readonly number[] = SHORE.pillars.xs.map((x) => full(x) + 0.5);

// ---- Shockwaves -----------------------------------------------------------------------------------------------------

/** Runs every wave along the floor; a wave dies at the end of its reach, at a wall or pillar, or where the floor ends. */
function tickWaves(self: Self, ctx: ActorContext): void {
  const W = H.wave;
  const s = self.state;
  const step = W.speed / 120;
  s.waves = s.waves.filter((w) => {
    w.x += w.dir * step;
    w.d += step;
    const ahead = Math.floor(w.x + w.dir * W.half);
    if (w.d > W.reach || w.x < ARENA_X0 + 0.5 || w.x > ARENA_X1 - 0.5 || ctx.solid(ahead, FLOOR_Y - 1) || !ctx.ground(Math.floor(w.x), FLOOR_Y)) {
      vfx(ctx, 'ebb', w.x, FLOOR_Y, w.dir);
      return false;
    }
    ctx.attackBox(self, worldBox(self, w.x - W.half, w.x + W.half, FLOOR_Y - W.high, FLOOR_Y), W.damage);
    return true;
  });
}

// ---- Claw Slam ------------------------------------------------------------------------------------------------------

function lockSpot(self: Self, ctx: ActorContext): void {
  const S = H.slam;
  const s = self.state;
  const ahead = (ctx.player.x - self.x) * self.facing;
  s.spot = clampX(self.x + self.facing * Math.max(S.near, Math.min(S.far, ahead)), 1.5);
  s.marked = true;
  s.st = 0;
  vfx(ctx, 'spot', s.spot, FLOOR_Y, self.facing);
  cue(ctx, 'mark', s.spot, FLOOR_Y - 1);
  beat(ctx, 'tell', s.spot, FLOOR_Y - 2, 1);
}

function impact(self: Self, ctx: ActorContext): void {
  const s = self.state;
  s.marked = false;
  s.waves.push({ x: s.spot, dir: 1, d: 0 }, { x: s.spot, dir: -1, d: 0 });
  vfx(ctx, 'slam', s.spot, FLOOR_Y, self.facing);
  cue(ctx, 'slam', s.spot, FLOOR_Y);
  beat(ctx, 'slam', s.spot, FLOOR_Y - 1, 1.5);
  ctx.emit({ kind: 'shake', trauma: H.shake.slam });
}

function slam(self: Self, stage: Stage, t: number, ctx: ActorContext, two: boolean): void {
  const S = H.slam;
  const s = self.state;
  self.vx = 0;
  if (stage === 'windup') {
    self.anim = 'slamWindup';
    if (t === S.lock) lockSpot(self, ctx);
    return;
  }
  if (stage === 'recover') {
    self.anim = 'recover';
    s.marked = false;
    return;
  }
  self.anim = 'slam';
  const hit = (at: number): void => {
    if (t === at) impact(self, ctx);
    if (t >= at && t < at + 3) ctx.attackBox(self, worldBox(self, s.spot - S.half, s.spot + S.half, FLOOR_Y - S.high, FLOOR_Y), S.damage);
  };
  hit(S.impact);
  if (!two) return;
  if (t === H.slam2.relock) lockSpot(self, ctx);
  hit(H.slam2.impact);
}

// ---- Ink Sweep ------------------------------------------------------------------------------------------------------

function sweep(self: Self, stage: Stage, t: number, ctx: ActorContext, two: boolean): void {
  const W = H.sweep;
  self.vx = 0;
  if (stage === 'windup') {
    self.anim = 'cleaveWindup';
    return;
  }
  if (stage === 'recover') {
    self.anim = 'recover';
    return;
  }
  self.anim = 'cleave';
  const swing = (a: number, b: number, dir: 1 | -1): void => {
    if (t === a) {
      vfx(ctx, 'sweep', self.x, self.y, self.facing * dir);
      cue(ctx, 'sweep', self.x + self.facing * dir * 4, self.y - 1);
      beat(ctx, 'strike', self.x + self.facing * dir * 4, self.y - 1.5, 1);
      ctx.emit({ kind: 'shake', trauma: H.shake.sweep });
    }
    if (t >= a && t < b) ctx.attackBox(self, dir > 0 ? front(W.from, W.to, -W.high, 0) : front(-W.to, -W.from, -W.high, 0), W.damage);
  };
  swing(W.hit[0], W.hit[1], 1);
  if (two) swing(H.sweep2.back[0], H.sweep2.back[1], -1);
}

// ---- The Gaze -------------------------------------------------------------------------------------------------------

/** A column is clear to rise when neither Nil nor the Horror stands in it. */
function clearAt(self: Self, ctx: ActorContext, cx: number): boolean {
  return Math.abs(ctx.player.x - cx) > 1.1 && Math.abs(self.x - cx) > H.halfW + 0.6;
}

/** One more row of every clear pillar, standing until the Gaze is over and `linger` more. */
function rise(self: Self, ctx: ActorContext, row: number, t: number, active: number): void {
  const G = H.gaze;
  const s = self.state;
  if (row === 0) s.cols = PILLAR_XS.filter((cx) => clearAt(self, ctx, cx));
  const ticks = G.windup - t + active + G.recover + G.linger;
  for (const cx of s.cols) {
    if (!clearAt(self, ctx, cx)) continue;
    ctx.setTile(Math.floor(cx), FLOOR_Y - 1 - row, '#', ticks);
    vfx(ctx, 'rise', cx, FLOOR_Y - row, row);
  }
  if (s.cols.length) {
    cue(ctx, 'rise', s.cols[0]!, FLOOR_Y - 1);
    ctx.emit({ kind: 'shake', trauma: H.shake.rise });
  }
}

/** The beam from the eye toward (bx, the floor), stopped by the first solid tile. */
export function castBeam(ctx: ActorContext, ex: number, ey: number, bx: number): Beam {
  const dx = bx - ex;
  const dy = FLOOR_Y - ey;
  const n = Math.ceil(Math.hypot(dx, dy) / 0.2);
  let x1 = bx;
  let y1 = FLOOR_Y;
  for (let k = 1; k <= n; k++) {
    const x = ex + (dx * k) / n;
    const y = ey + (dy * k) / n;
    if (ctx.solid(Math.floor(x), Math.floor(y))) {
      x1 = x;
      y1 = y;
      break;
    }
  }
  return { x0: ex, y0: ey, x1, y1 };
}

/** Distance from (px, py) to the segment of `b` (tiles). */
export function beamDistance(b: Beam, px: number, py: number): number {
  const vx = b.x1 - b.x0;
  const vy = b.y1 - b.y0;
  const u = Math.max(0, Math.min(1, ((px - b.x0) * vx + (py - b.y0) * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(b.x0 + vx * u - px, b.y0 + vy * u - py);
}

function gaze(self: Self, stage: Stage, t: number, ctx: ActorContext, two: boolean): void {
  const G = H.gaze;
  const s = self.state;
  const active = two ? H.gaze2.active : G.active;
  self.vx = 0;
  if (stage === 'windup') {
    self.anim = 'gazeWindup';
    if (t % G.rise === 0 && t < G.rise * SHORE.pillars.h) rise(self, ctx, t / G.rise, t, active);
    if (t === G.lock) {
      const e = eyeOf(self);
      vfx(ctx, 'eye', e.x, e.y, self.facing);
      cue(ctx, 'eye', e.x, e.y);
      beat(ctx, 'tell', e.x, e.y, 2);
    }
    return;
  }
  if (stage === 'recover') {
    self.anim = 'recover';
    s.beam = null;
    return;
  }
  self.anim = 'gaze';
  const e = eyeOf(self);
  const near = self.x + self.facing * G.near;
  const far = self.facing > 0 ? ARENA_X1 - 0.5 : ARENA_X0 + 0.5;
  const half = active / 2;
  const u = two ? (t < half ? t / half : 2 - t / half) : t / active;
  const b = castBeam(ctx, e.x, e.y, near + (far - near) * u);
  s.beam = b;
  if (t % 3 === 0) vfx(ctx, 'burn', b.x1, b.y1, self.facing);
  const p = ctx.player;
  if (beamDistance(b, p.x, p.y - 0.9) < G.width) ctx.attackBox(self, worldBox(self, p.x - 0.3, p.x + 0.3, p.y - 1.6, p.y - 0.2), G.damage);
}

// ---- The brain ------------------------------------------------------------------------------------------------------

const MOVES = ['slam', 'sweep', 'gaze'] as const;
const base = (id: string): string => (id.endsWith('2') ? id.slice(0, -1) : id);
function weightOf(move: string, dx: number, behind: boolean): number {
  if (move === 'slam') return dx > 3 ? 3 : 1.2;
  if (move === 'sweep') return behind ? 2.6 : dx < 7.5 ? 3.2 : 0.8;
  return dx > 8 ? 2.4 : 1.6;
}

const one = (id: string, windup: number, active: number, recover: number, weight: number, damage: number): AttackDef => ({ id, weight, windup, active, recover, damage });
const ATTACKS: Record<string, AttackDef> = {
  slam: one('slam', H.slam.windup, H.slam.active, H.slam.recover, 3, H.slam.damage),
  sweep: one('sweep', H.sweep.windup, H.sweep.active, H.sweep.recover, 3, H.sweep.damage),
  gaze: one('gaze', H.gaze.windup, H.gaze.active, H.gaze.recover, 1.6, H.gaze.damage),
  slam2: one('slam2', H.slam.windup, H.slam2.active, H.slam.recover, 3, H.slam.damage),
  sweep2: one('sweep2', H.sweep.windup, H.sweep2.active, H.sweep.recover, 3, H.sweep.damage),
  gaze2: one('gaze2', H.gaze.windup, H.gaze2.active, H.gaze.recover, 1.6, H.gaze.damage),
};

const BRAIN: BossBrain<HorrorState> = {
  init(self, ctx) {
    beat(ctx, 'init', self.x, self.y - 3, 1.5);
    return { stage: 'idle', attack: '', last: '', phase: 1, t: 0, behind: 0, spot: 0, marked: false, st: 0, waves: [], beam: null, cols: [] };
  },
  idle(self, ctx) {
    const s = self.state;
    tickWaves(self, ctx);
    s.stage = 'idle';
    s.attack = '';
    s.beam = null;
    s.marked = false;
    s.t++;
    const dx = ctx.player.x - self.x;
    const behind = Math.abs(dx) > 0.5 && Math.sign(dx) !== self.facing;
    s.behind = behind ? s.behind + 1 : 0;
    if (s.behind >= H.turn) {
      self.facing = (-self.facing) as 1 | -1;
      s.behind = 0;
      vfx(ctx, 'turn', self.x, self.y, self.facing);
    }
    if (!behind && Math.abs(dx) > H.keep && canStep(self, ctx, H.halfW, self.facing)) {
      self.vx = self.facing * H.walk;
      self.anim = 'walk';
      return;
    }
    self.vx = 0;
    self.anim = 'idle';
  },
  choose(self, phase, ctx) {
    const s = self.state;
    const dx = Math.abs(ctx.player.x - self.x);
    const behind = Math.sign(ctx.player.x - self.x) !== self.facing;
    const ids = MOVES.map((m) => (phase >= 2 ? `${m}2` : m));
    const w = ids.map((id) => (id === s.last ? 0 : weightOf(base(id), dx, behind && phase >= 2)));
    let r = ctx.rng.next() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < ids.length; i++) {
      r -= w[i]!;
      if (r < 0) return ids[i]!;
    }
    return ids.find((id) => id !== s.last)!;
  },
  attack(self, atk, stage, t, ctx) {
    const s = self.state;
    const id = base(atk.id);
    const two = id !== atk.id;
    tickWaves(self, ctx);
    if (stage !== s.stage) s.t = 0;
    else s.t++;
    if (s.marked) s.st++;
    s.stage = stage;
    s.attack = atk.id;
    if (stage === 'windup' && t === 0) {
      s.last = atk.id;
      s.behind = 0;
      beat(ctx, 'tell', self.x, self.y - 3, id === 'gaze' ? 2 : 1);
    }
    if (id === 'slam') slam(self, stage, t, ctx, two);
    else if (id === 'sweep') sweep(self, stage, t, ctx, two);
    else gaze(self, stage, t, ctx, two);
  },
  onPhase(self, phase, ctx) {
    const s = self.state;
    s.phase = phase >= 2 ? 2 : 1;
    s.stage = 'idle';
    s.attack = '';
    s.beam = null;
    s.marked = false;
    self.vx = 0;
    const e = eyeOf(self);
    beat(ctx, 'roar', e.x, e.y, phase);
    vfx(ctx, 'roar', e.x, e.y, self.facing);
    ctx.emit({ kind: 'light', x: e.x, y: e.y, radius: 6, ticks: 90, color: '#b04cff' });
  },
  onHit(self, hit: HitInfo, ctx) {
    const s = self.state;
    let dmg = hit.damage;
    if (hit.source === 'pogo') {
      // From above: the eye.
      dmg = Math.ceil(hit.damage * H.eye.mult);
      const e = eyeOf(self);
      vfx(ctx, 'eyehit', e.x, e.y, self.facing);
    } else {
      const fromFront = (hit.fromX - self.x) * self.facing > 0;
      const guarded = s.stage !== 'recover' && !hit.breaksShield && (hit.source === 'melee' || hit.source === 'projectile');
      if (fromFront && guarded) {
        vfx(ctx, 'block', self.x + self.facing * H.halfW, self.y - 2, self.facing);
        cue(ctx, 'block', self.x + self.facing * H.halfW, self.y - 2);
        ctx.emit({ kind: 'shake', trauma: H.shake.block });
        return 0;
      }
    }
    if (self.hp - dmg <= 0) {
      s.waves = [];
      s.beam = null;
      s.marked = false;
      beat(ctx, 'defeat', self.x, self.y - 3, 2);
    }
    return dmg;
  },
};

/** Clips (`assets/void/grids/void-horror.grid.ts`: 192×128 frames, facing right, his base on the bottom row, centre column 96). */
export const HORROR_ANIMS = {
  idle: { frames: 10, fps: 10 },
  walk: { frames: 8, fps: 8 },
  slamWindup: { frames: 8, fps: 10, loop: false },
  slam: { frames: 6, fps: 14, loop: false },
  cleaveWindup: { frames: 8, fps: 11, loop: false },
  cleave: { frames: 6, fps: 16, loop: false },
  gazeWindup: { frames: 10, fps: 10, loop: false },
  gaze: { frames: 6, fps: 10 },
  recover: { frames: 6, fps: 8, loop: false },
  roar: { frames: 10, fps: 14, loop: false },
  death: { frames: 10, fps: 10, loop: false },
} as const;

export const HORROR_DEF: BossDef<HorrorState> = {
  id: 'v-horror',
  name: 'The Void Horror',
  kind: 'void',
  hp: BOSS.hp['v-horror'] ?? 900,
  bar: 'modest',
  phases: [
    { at: 1, attacks: [...MOVES] },
    { at: 0.5, attacks: MOVES.map((m) => `${m}2`) },
  ],
  attacks: ATTACKS,
  // He is ink: Nil wades through him to reach his back.
  contactDamage: 0,
  hitbox: H.hitbox,
  gold: 0,
  heal: 3,
  gap: H.gap,
  brain: BRAIN,
  view: {
    sheet: 'void-horror',
    anims: HORROR_ANIMS,
    light: { color: '#b04cff', radius: 6, flicker: true },
    rim: '#e6b3ff',
  },
};

// ---- Cues (`boss.v-horror.*`): deep ink and wet stone; a choir of drowned bells for the Gaze.
const tone = (wave: CueLayer['wave'], freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave, freq, attack: 0.004, decay, gain, ...o });
const noise = (freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave: 'noise', freq, attack: 0.002, decay, gain, ...o });
/** The Horror's root (Hz): a low D. */
const R = 73.4;
const groan = (f: number): CueDef['layers'] => [tone('saw', R * f, 0.9, 0.05, { attack: 0.3, cutoff: 300, cutoffEnd: 900, vibrato: [3, 8] }), noise(400, 0.8, 0.05, { attack: 0.2, q: 0.6 })];

export const HORROR_CUES: readonly CueDef[] = [
  { id: 'boss.v-horror.slam.tell', bus: 'sfx', jitter: 0.02, layers: groan(1) },
  { id: 'boss.v-horror.slam2.tell', bus: 'sfx', jitter: 0.02, layers: groan(1.06) },
  { id: 'boss.v-horror.sweep.tell', bus: 'sfx', jitter: 0.02, layers: groan(1.2) },
  { id: 'boss.v-horror.sweep2.tell', bus: 'sfx', jitter: 0.02, layers: groan(1.26) },
  { id: 'boss.v-horror.gaze.tell', bus: 'sfx', jitter: 0.01, layers: [tone('sine', R * 4, 1.4, 0.05, { attack: 0.6, vibrato: [4, 18] }), tone('triangle', R * 6, 1.4, 0.03, { attack: 0.8 }), noise(900, 1.2, 0.04, { attack: 0.6, q: 1.5 })] },
  { id: 'boss.v-horror.gaze2.tell', bus: 'sfx', jitter: 0.01, layers: [tone('sine', R * 4.2, 1.4, 0.05, { attack: 0.6, vibrato: [4, 18] }), tone('triangle', R * 6.3, 1.4, 0.03, { attack: 0.8 }), noise(900, 1.2, 0.04, { attack: 0.6, q: 1.5 })] },
  { id: 'boss.v-horror.mark', bus: 'sfx', jitter: 0.03, layers: [noise(700, 0.4, 0.06, { q: 1, freqEnd: 300 }), tone('sine', R * 2, 0.5, 0.06, { freqEnd: R * 1.5 })] },
  { id: 'boss.v-horror.slam', bus: 'sfx', jitter: 0.03, duck: [5, 0.5], layers: [noise(500, 0.7, 0.2, { q: 0.5, freqEnd: 120 }), tone('sine', R, 0.8, 0.2, { freqEnd: R * 0.5 }), noise(2400, 0.3, 0.05, { at: 0.03, q: 1 })] },
  { id: 'boss.v-horror.sweep', bus: 'sfx', jitter: 0.04, layers: [noise(1200, 0.4, 0.12, { q: 0.8, freqEnd: 400 }), tone('saw', R * 3, 0.35, 0.04, { cutoff: 600, freqEnd: R * 2 })] },
  { id: 'boss.v-horror.rise', bus: 'sfx', jitter: 0.03, layers: [noise(300, 0.6, 0.12, { q: 0.5, freqEnd: 150 }), tone('sine', R * 0.75, 0.6, 0.1)] },
  { id: 'boss.v-horror.eye', bus: 'sfx', jitter: 0.01, layers: [tone('sine', R * 8, 1.0, 0.05, { vibrato: [6, 30] }), tone('triangle', R * 12, 0.8, 0.03, { at: 0.05 }), noise(5000, 0.6, 0.03, { q: 3 })] },
  { id: 'boss.v-horror.block', bus: 'sfx', jitter: 0.06, layers: [noise(900, 0.15, 0.1, { q: 1.2 }), tone('square', R * 4, 0.12, 0.03, { cutoff: 900 })] },
  { id: 'boss.v-horror.roar', bus: 'sfx', jitter: 0.01, duck: [7, 0.7], layers: [tone('saw', R, 1.6, 0.1, { cutoff: 300, cutoffEnd: 1400, vibrato: [4, 10] }), tone('saw', R * 1.5, 1.5, 0.06, { cutoff: 300, cutoffEnd: 1200 }), noise(500, 1.4, 0.1, { q: 0.5, freqEnd: 150 })] },
  { id: 'boss.v-horror.defeat', bus: 'sfx', jitter: 0.02, duck: [8, 0.7], layers: [tone('sine', R * 8, 1.2, 0.06, { freqEnd: R * 2 }), noise(700, 1.4, 0.16, { q: 0.5, freqEnd: 100 }), tone('sine', R * 0.5, 1.4, 0.18, { freqEnd: R * 0.3 })] },
  { id: 'boss.v-horror.shatter', bus: 'sfx', jitter: 0.03, layers: [noise(3000, 1.0, 0.16, { q: 0.6, freqEnd: 600 }), tone('triangle', R * 10, 0.9, 0.05, { freqEnd: R * 5 })] },
];
