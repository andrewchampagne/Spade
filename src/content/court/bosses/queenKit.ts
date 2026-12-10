/**
 * The assassin DNA the four court Queens share (the user, 2026-12-10: "make the queen levels a very fast attacking
 * assassin type of each level all must be human or humanoid ... make them very slashy type enemies"; this replaces the
 * bible's Matriarch kit, §14.4, for the Queens). Pure.
 *
 * Every Queen: a lithe duellist (an 18×49 px hurtbox in 96×72 frames), 360 HP (× tier by the framework), a short idle
 * gap in which she stalks (keeps 3.5–6.5 tiles from Nil: runs in when he backs off, hops back when he crowds her), no
 * contact damage (only her blades hurt), phase 2 at 50%. Four moves, each ending with her guard open (the punish window):
 * - **Dash Slash** (60-tick tell; a streak line on the floor locks 16 ticks before she goes): she streaks along the
 *   ground at 32 tiles/s through Nil's spot and 2 tiles past, and cuts at the end. Answer: jump over her (she runs low),
 *   punish the skid. Phase 2: she turns, a new line locks, and she dashes back.
 * - **Blade Flurry** (56): she closes in fast, then three quick cuts in front. Answer: back out of reach or jump over
 *   her to her back; punish after the third. Phase 2: four cuts and a rising cut that catches a jump.
 * - **Shadow Step** (72): she melts into shadow (untouchable) and a dark mark tracks behind Nil, on whatever he stands
 *   on; it locks, she re-forms on it and cuts 0.3 s later. Answer: when the mark locks, leave it. Phase 2: she blinks
 *   again and steps in on the side he faces.
 * - **The signature** (96, the suit's own, `QueenSpec.sig`): Lights Out (Q♣), Crescent Requiem (Q♠), Thousand Thorns
 *   (Q♦), Moonlit Pounce (Q♥).
 * Phase 2 plays the same four, harder (each its own id suffixed `2`; the user on the Kings: "the 2nd phases have
 * variations of the move that make it more difficult"), with afterimages on her dashes. She chooses by distance (a dash
 * when Nil is far, the flurry when he is close), never the same move twice in a row. Deterministic: `ctx.rng` only.
 */
import type { Actor, ActorContext, AttackDef, BossBrain, BossDef, PxBox } from '../../../schema/index.ts';
import { canStep, faceNil } from '../../../sim/level/actorsKit.ts';
import { BOSS, GOLD } from '../../../sim/tuning.ts';
import { ARENA } from '../arenaSpec.ts';
import { beat } from '../beats.ts';
import { packTick } from './fxCodes.ts';
import { base, clampX } from './kingKit.ts';

/** The shared numbers (ticks at 120 Hz, tiles, tiles/s). The code owns them; progress/P3-COURT.md logs changes. */
export const QUEEN = {
  hp: BOSS.hp['matriarch']!,
  /** The body (px from her feet, facing right): the art's figures are ~16 px wide and 48–50 tall (blades, cloth, ears and tails left out). */
  hitbox: { x: -9, y: -49, w: 18, h: 49 } as PxBox,
  gap: 42,
  halfW: 0.6,
  /** Between moves she keeps `keep` tiles from Nil, running in at `run`; inside the band's near edge she hops back once. */
  stalk: { run: 7.5, keep: [3.5, 6.5] as const, hop: { vx: 8, vy: -10 } },
  /** The streak: tracks Nil until `lock`, then a line shows where she will go (`min`–`max` tiles, `past` beyond Nil). */
  dash: { windup: 60, active: 50, recover: 60, lock: 44, speed: 32, min: 5, max: 10, past: 2.2, cut: 8, damage: 1 },
  /** Phase 2: after the first leg she turns at `turn`, a new line locks at `lock`, the second leg starts at `again`. */
  dash2: { active: 126, recover: 54, turn: 50, lock: 62, again: 78 },
  /** She runs in at `run` until `close` (or within `reach`), then cuts at each of `cuts` for `len` ticks, lunging a step. */
  flurry: { windup: 56, active: 40, recover: 66, close: 46, run: 11, reach: 2.2, cuts: [4, 16, 28] as const, len: 6, lunge: 9, damage: 1 },
  /** Phase 2: four cuts, the last (the fifth) rising high (anti-air). */
  flurry2: { active: 62, recover: 60, cuts: [4, 14, 24, 34, 48] as const },
  /** Windup clock: the vanish clip, gone at `hide`, the mark tracks to `lock`, the appear clip from `appear`; the cut at active `slash`. */
  shadow: { windup: 72, active: 26, recover: 66, hide: 18, lock: 40, appear: 48, behind: 2, slash: 6, len: 8, damage: 1 },
  /** Phase 2's second step, on the active clock: a blink at `hide`, the mark in front of Nil to `lock`, re-forms at `appear`, cuts at `slash`. */
  shadow2: { active: 96, recover: 60, hide: 20, lock: 46, appear: 54, slash: 84 },
  sig: { windup: 96, recover: 96, recover2: 90 },
  /** Camera trauma, kept light (the user: "light haptics"). */
  shake: { cut: 0.08, dash: 0.14, land: 0.2, big: 0.3 },
} as const;

export type Stage = 'windup' | 'active' | 'recover';

/** A hazard on the floor or in flight (crescents, thorn zones, lantern flares): world x/y, its clock tick, half width, an extra. */
export interface Haz {
  x: number;
  y: number;
  at: number;
  half: number;
  k: number;
}

export interface QueenState {
  stage: 'idle' | Stage;
  attack: string;
  /** The last move chosen (her choice never repeats it). */
  last: string;
  phase: 1 | 2 | 3;
  /** Melted into shadow: untouchable (hits pass through), her body unseen (the vanish clip ends empty). */
  hidden: boolean;
  /** The move's locked direction. */
  dir: 1 | -1;
  /** A locked target (world tiles): the dash's end, the shadow mark, a pounce's landing. */
  tx: number;
  ty: number;
  /** A sub-clock: ticks since the current dash leg arrived (−1 while still running). */
  k: number;
  /** She hopped back in this idle already. */
  hopped: boolean;
  /** The signature's hazards, and their clock. */
  haz: Haz[];
  n: number;
}

export type Self = Actor<QueenState>;

export const newQueenState = (): QueenState => ({
  stage: 'idle', attack: '', last: '', phase: 1, hidden: false, dir: 1, tx: 0, ty: 0, k: -1, hopped: false, haz: [], n: 0,
});

/** A box in front of her (tiles: x forward from her centre, y from her feet, up negative), mirrored by her facing. */
export const front = (a: number, b: number, y0: number, y1: number): PxBox => ({ x: a * 16, y: y0 * 16, w: (b - a) * 16, h: (y1 - y0) * 16 });

/** A box at WORLD tiles x0..x1, y0..y1 (absolute), as the facing-relative `PxBox` `attackBox` wants. */
export function worldAt(self: Actor<unknown>, x0: number, x1: number, y0: number, y1: number): PxBox {
  const a = (x0 - self.x) * 16;
  const b = (x1 - self.x) * 16;
  return { x: self.facing === 1 ? a : -b, y: (y0 - self.y) * 16, w: b - a, h: (y1 - y0) * 16 };
}

/** The feet line (full-grid row) of the first ground at or below (x, y): a perch or the floor. */
export function footAt(ctx: ActorContext, x: number, y: number): number {
  const tx = Math.floor(x);
  for (let r = Math.max(ARENA.ceilY, Math.floor(y)); r < ARENA.floorY; r++) if (ctx.ground(tx, r)) return r;
  return ARENA.floorY;
}

/** Moves her straight to a point (gravity off: she passes one-way perches) at up to `speed` tiles/s. Returns the distance left. */
export function flyTo(self: Actor<unknown>, x: number, y: number, speed: number): number {
  self.gravity = 0;
  const dx = x - self.x;
  const dy = y - self.y;
  const d = Math.hypot(dx, dy);
  if (d < 1e-4) {
    self.vx = 0;
    self.vy = 0;
    return 0;
  }
  const v = Math.min(speed, d * 120);
  self.vx = (dx / d) * v;
  self.vy = (dy / d) * v;
  return d;
}

/** Blinks her to world (x, feet y). */
export function teleport(self: Actor<unknown>, x: number, y: number): void {
  self.x = x;
  self.y = y;
  self.vx = 0;
  self.vy = 0;
}

/** Where a mark goes beside Nil: `side` −1 behind him, +1 the side he faces; the other side if that is outside the room. */
export function besideNil(ctx: ActorContext, side: 1 | -1, gap: number): number {
  const p = ctx.player;
  const lo = ARENA.minX + 1.2;
  const hi = ARENA.maxX - 1.2;
  const want = p.x + p.facing * side * gap;
  if (want >= lo && want <= hi) return want;
  return clampX(p.x - p.facing * side * gap, 1.2);
}

/** What a Queen supplies: her id, look and signature. */
export interface QueenSpec {
  /** The boss id (cues are `boss.<id>.*`). */
  readonly id: string;
  /** The vfx prefix, e.g. 'court.queen.c' (`fx.queens.view.ts`). */
  readonly fx: string;
  /** Her accent light (strikes, the appear). */
  readonly color: string;
  /** The signature's three stages (`two` = phase 2's `sig2`): hazards go in `state.haz`, stepped by `tick`. */
  sig(self: Self, stage: Stage, t: number, ctx: ActorContext, two: boolean): void;
  /** Hazards stepped every tick of every stage but the roar (crescents in flight, zones erupting). */
  tick?(self: Self, ctx: ActorContext): void;
  /** Phase 2's look (the roar's start). */
  onPhase?(self: Self, ctx: ActorContext): void;
  /** The killing blow (clear her hazards; the lights come back). */
  onDefeat?(self: Self, ctx: ActorContext): void;
}

/** The moves by phase, and their weights by Nil's distance (tiles, centre to centre). */
const MOVES = ['dash', 'flurry', 'shadow', 'sig'] as const;
function weightOf(move: string, dx: number): number {
  if (move === 'dash') return dx > 4.5 ? 3.2 : 1.4;
  if (move === 'flurry') return dx < 5 ? 3.4 : 1.2;
  if (move === 'shadow') return 2.4;
  return 1.6;
}

/** The shared attacks as `AttackDef`s, phase 1's and phase 2's (the signature's active lengths are the Queen's own). */
export function queenAttacks(sig: { active: number; active2: number }): Record<string, AttackDef> {
  const Q = QUEEN;
  const one = (id: string, windup: number, active: number, recover: number, weight: number): AttackDef => ({ id, weight, windup, active, recover, damage: 1 });
  return {
    dash: one('dash', Q.dash.windup, Q.dash.active, Q.dash.recover, 3),
    flurry: one('flurry', Q.flurry.windup, Q.flurry.active, Q.flurry.recover, 3),
    shadow: one('shadow', Q.shadow.windup, Q.shadow.active, Q.shadow.recover, 2.4),
    sig: one('sig', Q.sig.windup, sig.active, Q.sig.recover, 1.6),
    dash2: one('dash2', Q.dash.windup, Q.dash2.active, Q.dash2.recover, 3),
    flurry2: one('flurry2', Q.flurry.windup, Q.flurry2.active, Q.flurry2.recover, 3),
    shadow2: one('shadow2', Q.shadow.windup, Q.shadow2.active, Q.shadow2.recover, 2.4),
    sig2: one('sig2', Q.sig.windup, sig.active2, Q.sig.recover2, 1.6),
  };
}

/** Phase 1 the four moves; phase 2 (50%) their harder variants. */
export const queenPhases = (): BossDef['phases'] => [
  { at: 1, attacks: [...MOVES] },
  { at: 0.5, attacks: MOVES.map((m) => `${m}2`) },
];

/** The brain every Queen shares, parameterised by her spec. */
export function makeQueen(spec: QueenSpec): BossBrain<QueenState> {
  const fx = spec.fx;
  const vfx = (ctx: ActorContext, id: string, x: number, y: number, dir: number): void => ctx.emit({ kind: 'vfx', id: `${fx}.${id}`, x, y, dir });
  const cue = (ctx: ActorContext, id: string, x: number, y: number): void => ctx.emit({ kind: 'cue', id: `boss.${spec.id}.${id}`, x, y });

  /** A cut lands (the slash arc, its sound and a strike beat); `kind` picks the arc (high, low, rising, the dash's finisher). */
  const cutFx = (self: Self, ctx: ActorContext, kind: number): void => {
    vfx(ctx, 'cut', self.x, self.y, self.facing * kind);
    cue(ctx, 'cut', self.x + self.facing, self.y - 2);
    beat(ctx, 'strike', self.x + self.facing * 1.5, self.y - 2, 0.6);
    ctx.emit({ kind: 'shake', trauma: QUEEN.shake.cut });
  };

  /** The dash's target: through Nil's spot and `past` beyond, `min`–`max` tiles, inside the room; shows the streak line. */
  function lockDash(self: Self, ctx: ActorContext): void {
    const D = QUEEN.dash;
    const s = self.state;
    faceNil(self, ctx, 0.3);
    s.dir = self.facing;
    const len = Math.max(D.min, Math.min(D.max, Math.abs(ctx.player.x - self.x) + D.past));
    s.tx = clampX(self.x + s.dir * len, 1.2);
    s.k = -1;
    vfx(ctx, 'line', self.x, self.y, s.tx - self.x || s.dir);
    cue(ctx, 'mark', self.x, self.y - 1);
    beat(ctx, 'tell', self.x, self.y - 2, 1);
  }

  /** One dash leg on its own clock `u`: the streak (a body box), then the cut at the end and a skid. */
  function leg(self: Self, ctx: ActorContext, u: number): void {
    const D = QUEEN.dash;
    const s = self.state;
    self.facing = s.dir;
    if (u === 0) {
      vfx(ctx, 'go', self.x, self.y, s.dir);
      ctx.emit({ kind: 'shake', trauma: QUEEN.shake.dash });
    }
    if (s.k < 0) {
      const left = s.tx - self.x;
      const step = D.speed / 120;
      if (left * s.dir <= step || !canStep(self, ctx, QUEEN.halfW, s.dir)) {
        // Arrived (or met a wall or a ledge's end): the finishing cut.
        self.vx = left * s.dir > 0 && canStep(self, ctx, QUEEN.halfW, s.dir) ? left * 120 : 0;
        s.k = 0;
        cutFx(self, ctx, 9);
      } else {
        self.vx = s.dir * D.speed;
        self.anim = 'dash';
        ctx.attackBox(self, front(-0.6, 1.1, -2.4, 0), D.damage);
        if (u % 2 === 0) vfx(ctx, 'trail', self.x, self.y, s.dir * s.phase);
        return;
      }
    } else self.vx = 0;
    self.anim = 'slash';
    if (s.k < D.cut) ctx.attackBox(self, front(-0.4, 2.8, -3.2, 0), D.damage);
    s.k++;
  }

  function dash(self: Self, stage: Stage, t: number, ctx: ActorContext, two: boolean): void {
    const D = QUEEN.dash;
    const D2 = QUEEN.dash2;
    const s = self.state;
    if (stage === 'windup') {
      self.vx = 0;
      self.anim = 'dashWindup';
      if (t < D.lock) faceNil(self, ctx, 0.3);
      if (t === D.lock) lockDash(self, ctx);
      if (t > D.lock && (t - D.lock) % 4 === 0) vfx(ctx, 'line', self.x, self.y, s.tx - self.x || s.dir);
      return;
    }
    if (stage === 'recover') {
      self.vx = 0;
      self.anim = 'recover';
      return;
    }
    if (!two || t < D2.turn) {
      leg(self, ctx, t);
      return;
    }
    // Phase 2: the turn (a glint), the second line, the second leg.
    if (t < D2.again) {
      self.vx = 0;
      self.anim = 'dashWindup';
      if (t === D2.turn) {
        faceNil(self, ctx, 0.3);
        vfx(ctx, 'turn', self.x, self.y, self.facing);
        beat(ctx, 'tell', self.x, self.y - 2, 1);
      }
      if (t === D2.lock) lockDash(self, ctx);
      if (t > D2.lock && (t - D2.lock) % 4 === 0) vfx(ctx, 'line', self.x, self.y, s.tx - self.x || s.dir);
      return;
    }
    leg(self, ctx, t - D2.again);
  }

  function flurry(self: Self, stage: Stage, t: number, ctx: ActorContext, two: boolean): void {
    const F = QUEEN.flurry;
    if (stage === 'windup') {
      self.vx = 0;
      self.anim = 'dashWindup';
      if (t < F.close) {
        faceNil(self, ctx, 0.3);
        const go = Math.abs(ctx.player.x - self.x) > F.reach && canStep(self, ctx, QUEEN.halfW, self.facing);
        if (go) {
          self.vx = self.facing * F.run;
          self.anim = 'run';
        }
      }
      return;
    }
    self.vx = 0;
    if (stage === 'recover') {
      self.anim = 'recover';
      return;
    }
    const cuts: readonly number[] = two ? QUEEN.flurry2.cuts : F.cuts;
    const last = cuts.length - 1;
    self.anim = two && t >= cuts[last]! ? 'slash' : 'flurry';
    cuts.forEach((at, i) => {
      const u = t - at;
      const rising = two && i === last;
      if (u < 0 || u >= (rising ? F.len + 2 : F.len)) return;
      if (u === 0) cutFx(self, ctx, rising ? 4 : 1 + (i % 3));
      if (u < 4 && canStep(self, ctx, QUEEN.halfW, self.facing)) self.vx = self.facing * F.lunge;
      ctx.attackBox(self, rising ? front(-0.3, 2.4, -4.6, 0) : front(-0.3, 2.6, -3.0, 0), F.damage);
    });
  }

  /** The mark tracks beside Nil, on the ground under him; she (unseen) moves with it. */
  function track(self: Self, ctx: ActorContext, side: 1 | -1, t: number): void {
    const s = self.state;
    s.tx = besideNil(ctx, side, QUEEN.shadow.behind);
    s.ty = footAt(ctx, s.tx, ctx.player.y);
    teleport(self, s.tx, s.ty);
    if (t % 4 === 0) vfx(ctx, 'mark', s.tx, s.ty, 1);
  }
  function lockMark(self: Self, ctx: ActorContext): void {
    const s = self.state;
    self.facing = ctx.player.x >= s.tx ? 1 : -1;
    vfx(ctx, 'mark', s.tx, s.ty, 2);
    cue(ctx, 'mark', s.tx, s.ty - 1);
    beat(ctx, 'tell', s.tx, s.ty - 2, 1);
  }
  function hide(self: Self, ctx: ActorContext): void {
    self.state.hidden = true;
    vfx(ctx, 'vanish', self.x, self.y, self.facing);
    cue(ctx, 'vanish', self.x, self.y - 1);
  }
  function appear(self: Self, ctx: ActorContext): void {
    self.state.hidden = false;
    vfx(ctx, 'appear', self.x, self.y, self.facing);
    ctx.emit({ kind: 'light', x: self.x, y: self.y - 1.5, radius: 2.5, ticks: 30, color: spec.color });
  }

  function shadow(self: Self, stage: Stage, t: number, ctx: ActorContext, two: boolean): void {
    const S = QUEEN.shadow;
    const S2 = QUEEN.shadow2;
    self.vx = 0;
    if (stage === 'windup') {
      if (t < S.hide) faceNil(self, ctx, 0.3);
      if (t === S.hide) hide(self, ctx);
      if (t >= S.hide && t < S.lock) track(self, ctx, -1, t);
      if (t === S.lock) lockMark(self, ctx);
      if (t === S.appear) appear(self, ctx);
      self.anim = t >= S.appear ? 'appear' : 'vanish';
      return;
    }
    if (stage === 'recover') {
      self.anim = 'recover';
      return;
    }
    // The first cut; then phase 2's second step.
    const cutAt = (at: number): void => {
      const u = t - at;
      if (u === 0) cutFx(self, ctx, 2);
      if (u >= 0 && u < S.len) ctx.attackBox(self, front(-0.4, 2.8, -3.2, 0), S.damage);
    };
    self.anim = 'slash';
    cutAt(S.slash);
    if (!two || t < S2.hide) return;
    if (t === S2.hide) hide(self, ctx);
    if (t < S2.lock) track(self, ctx, 1, t);
    if (t === S2.lock) lockMark(self, ctx);
    if (t === S2.appear) appear(self, ctx);
    self.anim = t >= S2.slash ? 'slash' : t >= S2.appear ? 'appear' : 'vanish';
    cutAt(S2.slash);
  }

  /** Back on her feet: gravity on, out of the shadow. */
  const grounded = (self: Self): void => {
    self.gravity = 1;
    self.collides = true;
    self.state.hidden = false;
  };

  return {
    init(self, ctx) {
      beat(ctx, 'init', self.x, self.y, 1);
      return newQueenState();
    },
    idle(self, ctx) {
      const s = self.state;
      grounded(self);
      s.stage = 'idle';
      s.attack = '';
      spec.tick?.(self, ctx);
      faceNil(self, ctx, 0.3);
      if (!self.onGround) {
        self.anim = 'leap';
        return;
      }
      const dx = Math.abs(ctx.player.x - self.x);
      const [near, far] = QUEEN.stalk.keep;
      if (dx < near && !s.hopped && canStep(self, ctx, QUEEN.halfW, (-self.facing) as 1 | -1)) {
        s.hopped = true;
        self.vx = -self.facing * QUEEN.stalk.hop.vx;
        self.vy = QUEEN.stalk.hop.vy;
        self.anim = 'leap';
        vfx(ctx, 'hop', self.x, self.y, -self.facing);
        return;
      }
      if (dx > far && canStep(self, ctx, QUEEN.halfW, self.facing)) {
        self.vx = self.facing * QUEEN.stalk.run;
        self.anim = 'run';
        return;
      }
      self.vx = 0;
      self.anim = 'idle';
    },
    choose(self, phase, ctx) {
      const s = self.state;
      const dx = Math.abs(ctx.player.x - self.x);
      const ids = MOVES.map((m) => (phase >= 2 ? `${m}2` : m));
      const w = ids.map((id) => (id === s.last ? 0 : weightOf(base(id), dx)));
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
      self.gravity = 1;
      self.collides = true;
      s.stage = stage;
      s.attack = atk.id;
      if (stage === 'windup' && t === 0) {
        s.last = atk.id;
        s.hopped = false;
        s.hidden = false;
        s.k = -1;
        beat(ctx, 'tell', self.x, self.y - 2, id === 'sig' ? 2 : 1);
      }
      spec.tick?.(self, ctx);
      if (stage === 'windup' && t % 6 === 0 && !s.hidden) vfx(ctx, `charge.${id}`, self.x, self.y, packTick(self.facing, t));
      if (id === 'dash') dash(self, stage, t, ctx, two);
      else if (id === 'flurry') flurry(self, stage, t, ctx, two);
      else if (id === 'shadow') shadow(self, stage, t, ctx, two);
      else spec.sig(self, stage, t, ctx, two);
    },
    onPhase(self, phase, ctx) {
      const s = self.state;
      s.phase = Math.min(3, phase) as 1 | 2 | 3;
      s.haz = [];
      s.stage = 'idle';
      s.attack = '';
      grounded(self);
      self.vx = 0;
      beat(ctx, 'roar', self.x, self.y - 2, phase);
      vfx(ctx, 'phase', self.x, self.y, self.facing);
      ctx.emit({ kind: 'light', x: self.x, y: self.y - 2, radius: 4, ticks: 72, color: spec.color });
      spec.onPhase?.(self, ctx);
    },
    onHit(self, hit, ctx) {
      const s = self.state;
      if (s.hidden) return 0;
      if (self.hp - hit.damage <= 0) {
        beat(ctx, 'defeat', self.x, self.y - 2, 2);
        s.haz = [];
        grounded(self);
        spec.onDefeat?.(self, ctx);
      }
      return hit.damage;
    },
  };
}

type Anim = { frames: number; fps: number; loop?: boolean };
/**
 * A Queen's `ActorView.anims` (`assets/court/gen/queen*.ts` draws the clips; feet on the bottom row, facing right):
 * frames ÷ fps fit the stages (the vanish and the appear 0.2 s each, the flurry's nine frames its three cuts).
 */
export const QUEEN_ANIMS: Readonly<Record<string, Anim>> = {
  idle: { frames: 8, fps: 10 },
  run: { frames: 8, fps: 16 },
  dashWindup: { frames: 6, fps: 14, loop: false },
  dash: { frames: 4, fps: 20 },
  slash: { frames: 6, fps: 24, loop: false },
  flurry: { frames: 9, fps: 24, loop: false },
  vanish: { frames: 6, fps: 30, loop: false },
  appear: { frames: 6, fps: 30, loop: false },
  leap: { frames: 4, fps: 14, loop: false },
  dive: { frames: 2, fps: 16 },
  land: { frames: 4, fps: 14, loop: false },
  throw: { frames: 6, fps: 18, loop: false },
  castWindup: { frames: 8, fps: 12, loop: false },
  cast: { frames: 4, fps: 12 },
  recover: { frames: 6, fps: 8, loop: false },
  roar: { frames: 10, fps: 14, loop: false },
  death: { frames: 8, fps: 10, loop: false },
};

/** The def fields every Queen shares. */
export const queenDef = (id: string, name: string): Pick<BossDef, 'id' | 'name' | 'kind' | 'face' | 'hp' | 'bar' | 'contactDamage' | 'hitbox' | 'gold' | 'heal' | 'gap' | 'phases'> => ({
  id, name, kind: 'court', face: 'Q', hp: QUEEN.hp, bar: 'modest', contactDamage: 0, hitbox: QUEEN.hitbox, gold: GOLD.courtClear.Q, heal: GOLD.courtHeal, gap: QUEEN.gap, phases: queenPhases(),
});
