/**
 * Chamber 2: the Void Cultist, the Thousand-Masked (a Queen's format; the user, 2026-12-11: "each of the first 3
 * chambers are the similar format as jack queen king"). Pure.
 *
 * The court Queens are fast, slashy assassins (the user, 2026-12-10); the Void's second chamber is one of them, built in
 * the Void pack after the same shape (packs reach each other by id only, so nothing here is imported from the courts),
 * with the bible's Cultist kit folded in (DESIGN_BIBLE §15.1: blinks between candles, a dagger fan). A Void boss: 900 HP
 * fixed, a modest bar, phase 2 at 50%, a win heals 3 hearts. An 18×49 px hurtbox, no contact damage (only her blades
 * hurt). Between moves she stalks 3.5–6.5 tiles from Nil (runs in when he backs off, hops back once when he crowds her).
 * Every move has a locked telegraph and ends with her guard open (the punish window):
 * - **Dash Slash** (60): a streak line locks 16 ticks before she goes; she streaks along the ground at 32 tiles/s through
 *   Nil's spot and 2.2 past, and cuts. Jump her. Phase 2: she turns, a new line locks, she streaks back.
 * - **Blade Flurry** (56): she closes in, then three quick cuts. Back out of reach. Phase 2: five, the last rising.
 * - **Candle Blink** (72): she melts into candle smoke (untouchable) and a mark tracks behind Nil on whatever he stands
 *   on; it locks, she re-forms on it and cuts 0.3 s later. Leave the mark. Phase 2: she blinks again, in front of him.
 * - **The Dagger Fan** (96, her signature): five daggers fanned at Nil (light shots: a swing cuts them). Phase 2: a
 *   second fan from the candle farthest from Nil, where she blinks between the throws.
 * She chooses by distance (the dash when he is far, the flurry when he is close), never the same move twice. Phase 2
 * plays each move's harder variant (`<id>2`). Deterministic: `ctx.rng` only.
 */
import type { Actor, ActorContext, AttackDef, BossBrain, BossDef, CueDef, CueLayer, PxBox } from '../../schema/index.ts';
import { canStep, faceNil, wallAhead } from '../../sim/level/actorsKit.ts';
import { BOSS } from '../../sim/tuning.ts';
import { beat } from './beat.ts';
import { CANDLES, clampX } from './chambers.ts';
import { ARENA_X0, ARENA_X1, full, IH } from './spec.ts';

/** Her numbers (ticks at 120 Hz, tiles, tiles/s). The code owns them; progress/P3-VOID.md logs changes. */
export const CULTIST = {
  hitbox: { x: -9, y: -49, w: 18, h: 49 } as PxBox,
  gap: 42,
  halfW: 0.6,
  stalk: { run: 7.5, keep: [3.5, 6.5] as const, hop: { vx: 8, vy: -10 } },
  dash: { windup: 60, active: 50, recover: 60, lock: 44, speed: 32, min: 5, max: 10, past: 2.2, cut: 8, damage: 1 },
  dash2: { active: 126, recover: 54, turn: 50, lock: 62, again: 78 },
  flurry: { windup: 56, active: 40, recover: 66, close: 46, run: 11, reach: 2.2, cuts: [4, 16, 28] as const, len: 6, lunge: 9, damage: 1 },
  flurry2: { active: 62, recover: 60, cuts: [4, 14, 24, 34, 48] as const },
  blink: { windup: 72, active: 26, recover: 66, hide: 18, lock: 40, appear: 48, behind: 2, slash: 6, len: 8, damage: 1 },
  blink2: { active: 96, recover: 60, hide: 20, lock: 46, appear: 54, slash: 84 },
  /** The fan: aim locks at `lock`; `n` daggers over `spread` radians at `speed` tiles/s from her hand (`hand` tiles up). */
  fan: { windup: 96, active: 24, recover: 96, lock: 72, n: 5, spread: 0.9, speed: 13, life: 150, radius: 4, hand: 2.4, damage: 1 },
  /** Phase 2: the first fan at active 0, gone at `hide`, re-formed on the far candle at `appear`, the second fan at `again`. */
  fan2: { active: 100, recover: 90, hide: 16, appear: 44, again: 64 },
  shake: { cut: 0.08, dash: 0.14, throw: 0.1 },
} as const;

export type Stage = 'windup' | 'active' | 'recover';

export interface CultistState {
  stage: 'idle' | Stage;
  attack: string;
  last: string;
  phase: 1 | 2;
  /** Melted into smoke: untouchable, unseen. */
  hidden: boolean;
  dir: 1 | -1;
  /** A locked target (world tiles): the dash's end, the blink's mark, the fan's aim. */
  tx: number;
  ty: number;
  /** Ticks since the current dash leg arrived (−1 while it runs). */
  k: number;
  hopped: boolean;
  /** What the view draws for the move in hand: the dash's line, the blink's mark, the fan's aim; ticks in it. */
  tell: 'none' | 'line' | 'mark' | 'aim';
  tt: number;
  /** The tell's origin (world tiles): where the line starts, the hand the fan leaves. */
  ox: number;
  oy: number;
  /** The mark has stopped tracking (the tell's clock restarts at the lock). */
  locked: boolean;
}

type Self = Actor<CultistState>;

const newState = (): CultistState => ({ stage: 'idle', attack: '', last: '', phase: 1, hidden: false, dir: 1, tx: 0, ty: 0, k: -1, hopped: false, tell: 'none', tt: 0, ox: 0, oy: 0, locked: false });

/** Shows a tell from (ox, oy). */
function tell(s: CultistState, kind: CultistState['tell'], ox = 0, oy = 0, locked = false): void {
  s.tell = kind;
  s.tt = 0;
  s.ox = ox;
  s.oy = oy;
  s.locked = locked;
}

/** A phase-2 id's move (`dash2` → `dash`). */
const base = (id: string): string => (id.endsWith('2') ? id.slice(0, -1) : id);

/** A box in front of her (tiles: x forward from her centre, y from her feet, up negative), mirrored by her facing. */
const front = (a: number, b: number, y0: number, y1: number): PxBox => ({ x: a * 16, y: y0 * 16, w: (b - a) * 16, h: (y1 - y0) * 16 });

/** The card's bottom (full grid): the exit nook's floor, the lowest feet line there is. */
const BOTTOM = full(IH);

/** The feet line (full-grid row) of the first ground at or below (x, y): a perch, the floor, or the nook's floor. */
export function footAt(ctx: ActorContext, x: number, y: number): number {
  const tx = Math.floor(x);
  for (let r = Math.max(2, Math.floor(y)); r < BOTTOM; r++) if (ctx.ground(tx, r)) return r;
  return BOTTOM;
}

/** Blinks her to world (x, feet y). */
function teleport(self: Actor<unknown>, x: number, y: number): void {
  self.x = x;
  self.y = y;
  self.vx = 0;
  self.vy = 0;
}

/** Where a mark goes beside Nil: `side` −1 behind him, +1 the side he faces; the other side if that is off the card. */
function besideNil(ctx: ActorContext, side: 1 | -1, gap: number): number {
  const p = ctx.player;
  const want = p.x + p.facing * side * gap;
  if (want >= ARENA_X0 + 1.2 && want <= ARENA_X1 - 1.2) return want;
  return clampX(p.x - p.facing * side * gap, 1.2);
}

/** The candle farthest from Nil (phase 2's fan). */
export function farCandle(ctx: ActorContext): { x: number; y: number } {
  let best = CANDLES[0]!;
  for (const c of CANDLES) if (Math.abs(c.x - ctx.player.x) > Math.abs(best.x - ctx.player.x)) best = c;
  return best;
}

const MOVES = ['dash', 'flurry', 'blink', 'fan'] as const;
function weightOf(move: string, dx: number): number {
  if (move === 'dash') return dx > 4.5 ? 3.2 : 1.4;
  if (move === 'flurry') return dx < 5 ? 3.4 : 1.2;
  if (move === 'blink') return 2.4;
  return dx > 4 ? 2.2 : 1.2;
}

const C = CULTIST;
const one = (id: string, windup: number, active: number, recover: number, weight: number): AttackDef => ({ id, weight, windup, active, recover, damage: 1 });
const ATTACKS: Record<string, AttackDef> = {
  dash: one('dash', C.dash.windup, C.dash.active, C.dash.recover, 3),
  flurry: one('flurry', C.flurry.windup, C.flurry.active, C.flurry.recover, 3),
  blink: one('blink', C.blink.windup, C.blink.active, C.blink.recover, 2.4),
  fan: one('fan', C.fan.windup, C.fan.active, C.fan.recover, 1.8),
  dash2: one('dash2', C.dash.windup, C.dash2.active, C.dash2.recover, 3),
  flurry2: one('flurry2', C.flurry.windup, C.flurry2.active, C.flurry2.recover, 3),
  blink2: one('blink2', C.blink.windup, C.blink2.active, C.blink2.recover, 2.4),
  fan2: one('fan2', C.fan.windup, C.fan2.active, C.fan2.recover, 1.8),
};

const vfx = (ctx: ActorContext, id: string, x: number, y: number, dir: number): void => ctx.emit({ kind: 'vfx', id: `void.cultist.${id}`, x, y, dir });
const cue = (ctx: ActorContext, id: string, x: number, y: number): void => ctx.emit({ kind: 'cue', id: `boss.v-cultist.${id}`, x, y });

/** A cut lands: the slash arc (`kind` 1–3 high/low/mid, 4 rising, 9 the dash's finisher), its sound, a strike beat. */
function cutFx(self: Self, ctx: ActorContext, kind: number): void {
  vfx(ctx, 'cut', self.x, self.y, self.facing * kind);
  cue(ctx, 'cut', self.x + self.facing, self.y - 2);
  beat(ctx, 'strike', self.x + self.facing * 1.5, self.y - 2, 0.6);
  ctx.emit({ kind: 'shake', trauma: C.shake.cut });
}

// ---- Dash Slash -----------------------------------------------------------------------------------------------------

function lockDash(self: Self, ctx: ActorContext): void {
  const s = self.state;
  faceNil(self, ctx, 0.3);
  s.dir = self.facing;
  const len = Math.max(C.dash.min, Math.min(C.dash.max, Math.abs(ctx.player.x - self.x) + C.dash.past));
  s.tx = clampX(self.x + s.dir * len, 1.2);
  s.ty = self.y;
  s.k = -1;
  tell(s, 'line', self.x, self.y, true);
  cue(ctx, 'mark', self.x, self.y - 1);
  beat(ctx, 'tell', self.x, self.y - 2, 1);
}

/** One leg on its own clock `u`: the streak (a body box), then the finishing cut and a skid. */
function leg(self: Self, ctx: ActorContext, u: number): void {
  const s = self.state;
  self.facing = s.dir;
  if (u === 0) {
    s.tell = 'none';
    vfx(ctx, 'go', self.x, self.y, s.dir);
    ctx.emit({ kind: 'shake', trauma: C.shake.dash });
  }
  if (s.k < 0) {
    const left = s.tx - self.x;
    const step = C.dash.speed / 120;
    if (left * s.dir <= step || !canStep(self, ctx, C.halfW, s.dir)) {
      self.vx = left * s.dir > 0 && canStep(self, ctx, C.halfW, s.dir) ? left * 120 : 0;
      s.k = 0;
      cutFx(self, ctx, 9);
    } else {
      self.vx = s.dir * C.dash.speed;
      self.anim = 'dash';
      ctx.attackBox(self, front(-0.6, 1.1, -2.4, 0), C.dash.damage);
      if (u % 2 === 0) vfx(ctx, 'trail', self.x, self.y, s.dir * s.phase);
      return;
    }
  } else self.vx = 0;
  self.anim = 'slash';
  if (s.k < C.dash.cut) ctx.attackBox(self, front(-0.4, 2.8, -3.2, 0), C.dash.damage);
  s.k++;
}

function dash(self: Self, stage: Stage, t: number, ctx: ActorContext, two: boolean): void {
  if (stage === 'windup') {
    self.vx = 0;
    self.anim = 'dashWindup';
    if (t < C.dash.lock) faceNil(self, ctx, 0.3);
    if (t === C.dash.lock) lockDash(self, ctx);
    return;
  }
  if (stage === 'recover') {
    self.vx = 0;
    self.anim = 'recover';
    return;
  }
  const D2 = C.dash2;
  if (!two || t < D2.turn) {
    leg(self, ctx, t);
    return;
  }
  if (t < D2.again) {
    self.vx = 0;
    self.anim = 'dashWindup';
    if (t === D2.turn) {
      faceNil(self, ctx, 0.3);
      vfx(ctx, 'turn', self.x, self.y, self.facing);
      beat(ctx, 'tell', self.x, self.y - 2, 1);
    }
    if (t === D2.lock) lockDash(self, ctx);
    return;
  }
  leg(self, ctx, t - D2.again);
}

// ---- Blade Flurry ---------------------------------------------------------------------------------------------------

function flurry(self: Self, stage: Stage, t: number, ctx: ActorContext, two: boolean): void {
  const F = C.flurry;
  if (stage === 'windup') {
    self.vx = 0;
    self.anim = 'dashWindup';
    if (t < F.close) {
      faceNil(self, ctx, 0.3);
      if (Math.abs(ctx.player.x - self.x) > F.reach && canStep(self, ctx, C.halfW, self.facing)) {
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
  const cuts: readonly number[] = two ? C.flurry2.cuts : F.cuts;
  const last = cuts.length - 1;
  self.anim = two && t >= cuts[last]! ? 'slash' : 'flurry';
  cuts.forEach((at, i) => {
    const u = t - at;
    const rising = two && i === last;
    if (u < 0 || u >= (rising ? F.len + 2 : F.len)) return;
    if (u === 0) cutFx(self, ctx, rising ? 4 : 1 + (i % 3));
    if (u < 4 && canStep(self, ctx, C.halfW, self.facing)) self.vx = self.facing * F.lunge;
    ctx.attackBox(self, rising ? front(-0.3, 2.4, -4.6, 0) : front(-0.3, 2.6, -3.0, 0), F.damage);
  });
}

// ---- Candle Blink ---------------------------------------------------------------------------------------------------

/** The mark follows Nil (behind him, `side` −1; the side he faces, +1) on the ground below that spot; she rides it. */
function track(self: Self, ctx: ActorContext, side: 1 | -1): void {
  const s = self.state;
  s.tx = besideNil(ctx, side, C.blink.behind);
  s.ty = footAt(ctx, s.tx, ctx.player.y);
  teleport(self, s.tx, s.ty);
}
function lockMark(self: Self, ctx: ActorContext): void {
  const s = self.state;
  self.facing = ctx.player.x >= s.tx ? 1 : -1;
  s.locked = true;
  s.tt = 0;
  vfx(ctx, 'mark', s.tx, s.ty, self.facing);
  cue(ctx, 'mark', s.tx, s.ty - 1);
  beat(ctx, 'tell', s.tx, s.ty - 2, 1);
}
function hide(self: Self, ctx: ActorContext, mark: boolean): void {
  self.state.hidden = true;
  if (mark) tell(self.state, 'mark');
  vfx(ctx, 'vanish', self.x, self.y, self.facing);
  cue(ctx, 'vanish', self.x, self.y - 1);
}
function appear(self: Self, ctx: ActorContext): void {
  self.state.hidden = false;
  vfx(ctx, 'appear', self.x, self.y, self.facing);
  ctx.emit({ kind: 'light', x: self.x, y: self.y - 1.5, radius: 2.5, ticks: 30, color: '#c0263b' });
}

function blink(self: Self, stage: Stage, t: number, ctx: ActorContext, two: boolean): void {
  const B = C.blink;
  const B2 = C.blink2;
  self.vx = 0;
  if (stage === 'windup') {
    if (t < B.hide) faceNil(self, ctx, 0.3);
    if (t === B.hide) hide(self, ctx, true);
    if (t >= B.hide && t < B.lock) track(self, ctx, -1);
    if (t === B.lock) lockMark(self, ctx);
    if (t === B.appear) appear(self, ctx);
    self.anim = t >= B.appear ? 'appear' : 'vanish';
    return;
  }
  if (stage === 'recover') {
    self.anim = 'recover';
    return;
  }
  const cutAt = (at: number): void => {
    const u = t - at;
    if (u === 0) {
      self.state.tell = 'none';
      cutFx(self, ctx, 2);
    }
    if (u >= 0 && u < B.len) ctx.attackBox(self, front(-0.4, 2.8, -3.2, 0), B.damage);
  };
  self.anim = 'slash';
  cutAt(B.slash);
  if (!two || t < B2.hide) return;
  if (t === B2.hide) hide(self, ctx, true);
  if (t < B2.lock) track(self, ctx, 1);
  if (t === B2.lock) lockMark(self, ctx);
  if (t === B2.appear) appear(self, ctx);
  self.anim = t >= B2.slash ? 'slash' : t >= B2.appear ? 'appear' : 'vanish';
  cutAt(B2.slash);
}

// ---- The Dagger Fan -------------------------------------------------------------------------------------------------

/** Locks the fan's aim at Nil's chest and shows it (the view draws the five lines). */
function lockFan(self: Self, ctx: ActorContext): void {
  const s = self.state;
  faceNil(self, ctx, 0.2);
  s.tx = ctx.player.x;
  s.ty = ctx.player.y - 0.9;
  tell(s, 'aim', self.x + self.facing * 0.5, self.y - C.fan.hand, true);
  cue(ctx, 'aim', self.x, self.y - 2);
  beat(ctx, 'tell', self.x, self.y - 2, 1.2);
}

/** Five daggers fanned about the locked aim. */
function throwFan(self: Self, ctx: ActorContext): void {
  const F = C.fan;
  const s = self.state;
  const hx = self.x + self.facing * 0.5;
  const hy = self.y - F.hand;
  const aim = Math.atan2(s.ty - hy, s.tx - hx);
  for (let i = 0; i < F.n; i++) {
    const a = aim + (i / (F.n - 1) - 0.5) * F.spread;
    ctx.shoot({ sprite: 'void-dagger', x: hx, y: hy, vx: Math.cos(a) * F.speed, vy: Math.sin(a) * F.speed, damage: F.damage, radius: F.radius, life: F.life });
  }
  s.tell = 'none';
  vfx(ctx, 'throw', hx, hy, self.facing);
  cue(ctx, 'throw', hx, hy);
  beat(ctx, 'strike', hx, hy, 0.8);
  ctx.emit({ kind: 'shake', trauma: C.shake.throw });
}

function fan(self: Self, stage: Stage, t: number, ctx: ActorContext, two: boolean): void {
  const F = C.fan;
  const F2 = C.fan2;
  self.vx = 0;
  if (stage === 'windup') {
    self.anim = 'castWindup';
    if (t < F.lock) faceNil(self, ctx, 0.2);
    if (t === F.lock) lockFan(self, ctx);
    return;
  }
  if (stage === 'recover') {
    self.anim = 'recover';
    return;
  }
  if (t === 0) throwFan(self, ctx);
  self.anim = 'throw';
  if (!two) return;
  // Phase 2: into the smoke, out on the far candle, a second fan from up there.
  if (t === F2.hide) hide(self, ctx, false);
  if (t === F2.appear) {
    const c = farCandle(ctx);
    teleport(self, c.x, c.y);
    faceNil(self, ctx, 0.1);
    appear(self, ctx);
  }
  if (t === F2.appear + 8) lockFan(self, ctx);
  if (t === F2.again) throwFan(self, ctx);
  self.anim = t >= F2.again ? 'throw' : t >= F2.appear ? 'castWindup' : t >= F2.hide ? 'vanish' : 'throw';
}

// ---- The brain ------------------------------------------------------------------------------------------------------

/** Back on her feet: gravity on, out of the smoke. */
function grounded(self: Self): void {
  self.gravity = 1;
  self.collides = true;
  self.state.hidden = false;
}

const BRAIN: BossBrain<CultistState> = {
  init(self, ctx) {
    beat(ctx, 'init', self.x, self.y, 1);
    return newState();
  },
  idle(self, ctx) {
    const s = self.state;
    grounded(self);
    s.stage = 'idle';
    s.attack = '';
    s.tell = 'none';
    faceNil(self, ctx, 0.3);
    if (!self.onGround) {
      self.anim = 'leap';
      return;
    }
    const dx = Math.abs(ctx.player.x - self.x);
    const [near, far] = C.stalk.keep;
    if (dx < near && !s.hopped && canStep(self, ctx, C.halfW, (-self.facing) as 1 | -1)) {
      s.hopped = true;
      self.vx = -self.facing * C.stalk.hop.vx;
      self.vy = C.stalk.hop.vy;
      self.anim = 'leap';
      vfx(ctx, 'hop', self.x, self.y, -self.facing);
      return;
    }
    // She stalks in when he backs off, and steps off a candle's perch to follow him down.
    const below = ctx.player.y > self.y + 1.5;
    const go = below ? !wallAhead(self, ctx, C.halfW, self.facing) : canStep(self, ctx, C.halfW, self.facing);
    if ((dx > far || (below && dx > 1)) && go) {
      self.vx = self.facing * C.stalk.run;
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
    if (s.tell !== 'none') s.tt++;
    if (stage === 'windup' && t === 0) {
      s.last = atk.id;
      s.hopped = false;
      s.hidden = false;
      s.k = -1;
      s.tell = 'none';
      beat(ctx, 'tell', self.x, self.y - 2, id === 'fan' ? 2 : 1);
    }
    if (stage === 'windup' && t % 6 === 0 && !s.hidden) vfx(ctx, 'charge', self.x, self.y, self.facing);
    if (id === 'dash') dash(self, stage, t, ctx, two);
    else if (id === 'flurry') flurry(self, stage, t, ctx, two);
    else if (id === 'blink') blink(self, stage, t, ctx, two);
    else fan(self, stage, t, ctx, two);
  },
  onPhase(self, phase, ctx) {
    const s = self.state;
    s.phase = phase >= 2 ? 2 : 1;
    s.stage = 'idle';
    s.attack = '';
    s.tell = 'none';
    grounded(self);
    self.vx = 0;
    beat(ctx, 'roar', self.x, self.y - 2, phase);
    vfx(ctx, 'phase', self.x, self.y, self.facing);
    ctx.emit({ kind: 'light', x: self.x, y: self.y - 2, radius: 4, ticks: 72, color: '#c0263b' });
  },
  onHit(self, hit, ctx) {
    const s = self.state;
    if (s.hidden) return 0;
    if (self.hp - hit.damage <= 0) {
      beat(ctx, 'defeat', self.x, self.y - 2, 2);
      grounded(self);
    }
    return hit.damage;
  },
};

/**
 * Clips (`assets/void/grids/void-cultist.grid.ts`: 96×72 frames, facing right, the soles on the bottom row, the body's
 * centre on column 48): frames ÷ fps fit the stages (the vanish and the appear 0.2 s each, the flurry's nine frames
 * its three cuts).
 */
export const CULTIST_ANIMS = {
  idle: { frames: 8, fps: 10 },
  run: { frames: 8, fps: 16 },
  dashWindup: { frames: 6, fps: 14, loop: false },
  dash: { frames: 4, fps: 20 },
  slash: { frames: 6, fps: 24, loop: false },
  flurry: { frames: 9, fps: 24, loop: false },
  vanish: { frames: 6, fps: 30, loop: false },
  appear: { frames: 6, fps: 30, loop: false },
  leap: { frames: 4, fps: 14, loop: false },
  castWindup: { frames: 8, fps: 12, loop: false },
  throw: { frames: 6, fps: 18, loop: false },
  recover: { frames: 6, fps: 8, loop: false },
  roar: { frames: 10, fps: 14, loop: false },
  death: { frames: 8, fps: 10, loop: false },
} as const;

export const CULTIST_DEF: BossDef<CultistState> = {
  id: 'v-cultist',
  name: 'The Void Cultist',
  kind: 'void',
  hp: BOSS.hp['v-cultist'] ?? 900,
  bar: 'modest',
  phases: [
    { at: 1, attacks: [...MOVES] },
    { at: 0.5, attacks: MOVES.map((m) => `${m}2`) },
  ],
  attacks: ATTACKS,
  contactDamage: 0,
  hitbox: C.hitbox,
  gold: 0,
  heal: 3,
  gap: C.gap,
  brain: BRAIN,
  view: {
    sheet: 'void-cultist',
    anims: CULTIST_ANIMS,
    glow: { color: '#c0263b', radius: 2, flicker: true },
    // A pale candle-light of her own (the Bishop and the Horror carry theirs): the Void's darkness layer (0.42) would
    // otherwise sink her near-black robe, porcelain face and bone edges into the sky's darkest tones.
    light: { color: '#ece6f4', radius: 3, flicker: true },
    rim: '#ece6f4',
  },
};

// ---- Cues (`boss.v-cultist.*`): steel and whispers; candle hiss for the smoke; a rattle of masks for the fan.
const tone = (wave: CueLayer['wave'], freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave, freq, attack: 0.004, decay, gain, ...o });
const noise = (freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave: 'noise', freq, attack: 0.002, decay, gain, ...o });
const steel = (freq: number): CueDef['layers'] => [noise(5200, 0.25, 0.05, { attack: 0.12, q: 2, freqEnd: 8000 }), tone('sine', freq, 0.3, 0.035, { attack: 0.15, freqEnd: freq * 1.5 })];

export const CULTIST_CUES: readonly CueDef[] = [
  { id: 'boss.v-cultist.dash.tell', bus: 'sfx', jitter: 0.03, layers: steel(660) },
  { id: 'boss.v-cultist.dash2.tell', bus: 'sfx', jitter: 0.03, layers: steel(700) },
  { id: 'boss.v-cultist.flurry.tell', bus: 'sfx', jitter: 0.03, layers: steel(740) },
  { id: 'boss.v-cultist.flurry2.tell', bus: 'sfx', jitter: 0.03, layers: steel(780) },
  { id: 'boss.v-cultist.blink.tell', bus: 'sfx', jitter: 0.03, layers: [noise(1800, 0.35, 0.05, { attack: 0.1, q: 0.8, freqEnd: 600 })] },
  { id: 'boss.v-cultist.blink2.tell', bus: 'sfx', jitter: 0.03, layers: [noise(1900, 0.35, 0.05, { attack: 0.1, q: 0.8, freqEnd: 600 })] },
  { id: 'boss.v-cultist.fan.tell', bus: 'sfx', jitter: 0.02, layers: [noise(3800, 0.5, 0.05, { attack: 0.3, q: 3 }), tone('triangle', 520, 0.6, 0.03, { attack: 0.4, vibrato: [7, 20] })] },
  { id: 'boss.v-cultist.fan2.tell', bus: 'sfx', jitter: 0.02, layers: [noise(4000, 0.5, 0.05, { attack: 0.3, q: 3 }), tone('triangle', 560, 0.6, 0.03, { attack: 0.4, vibrato: [7, 20] })] },
  { id: 'boss.v-cultist.mark', bus: 'sfx', jitter: 0.03, layers: [tone('sine', 1320, 0.25, 0.035), tone('triangle', 990, 0.3, 0.03, { at: 0.03 })] },
  { id: 'boss.v-cultist.cut', bus: 'sfx', jitter: 0.06, layers: [noise(6000, 0.12, 0.09, { q: 1.4, freqEnd: 2500 }), tone('saw', 1800, 0.08, 0.025, { freqEnd: 900 })] },
  { id: 'boss.v-cultist.vanish', bus: 'sfx', jitter: 0.04, layers: [noise(2400, 0.4, 0.06, { q: 0.7, freqEnd: 500 }), tone('sine', 300, 0.35, 0.04, { freqEnd: 140 })] },
  { id: 'boss.v-cultist.aim', bus: 'sfx', jitter: 0.03, layers: [tone('triangle', 1560, 0.3, 0.035), noise(7000, 0.2, 0.03, { q: 4 })] },
  { id: 'boss.v-cultist.throw', bus: 'sfx', jitter: 0.04, layers: [noise(4200, 0.2, 0.08, { q: 1, freqEnd: 1800 }), tone('triangle', 900, 0.15, 0.03, { freqEnd: 1400 })] },
  { id: 'boss.v-cultist.roar', bus: 'sfx', jitter: 0.01, duck: [6, 0.6], layers: [noise(900, 1.0, 0.1, { q: 0.5, freqEnd: 300 }), tone('saw', 180, 1.1, 0.06, { cutoff: 800, cutoffEnd: 2400, vibrato: [5, 12] }), tone('sine', 90, 1.2, 0.12)] },
  { id: 'boss.v-cultist.defeat', bus: 'sfx', jitter: 0.02, duck: [8, 0.7], layers: [noise(3000, 0.9, 0.12, { q: 0.6, freqEnd: 600 }), tone('sine', 660, 1.0, 0.06, { freqEnd: 1320 }), tone('sine', 110, 1.0, 0.14, { freqEnd: 60 })] },
  { id: 'boss.v-cultist.shatter', bus: 'sfx', jitter: 0.03, layers: [noise(4600, 0.9, 0.16, { q: 0.6, freqEnd: 900 }), tone('triangle', 1400, 0.8, 0.05, { freqEnd: 700 })] },
];
