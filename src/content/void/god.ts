/**
 * The God of Spades (`god`, DESIGN_BIBLE §15.2; the `boss-design` skill), on the shared boss machine: 2,700 HP fixed
 * (no tier), three phases, the wide bar. He floats over his table (`levels.ts` GOD), facing Nil, leaning after him.
 *
 * - **The Deal** (phase 1): every beat (≈ 3 s) he draws from his own seeded 39-card deck (2–10 of every suit + J♠ Q♠ K♠);
 *   the card floats face-up 0.8 s (the windup, the view draws it from `state.drawn`), then resolves by suit, scaled by
 *   rank: ♣ light orbs × ⌈r/2⌉; ♠ wraith scythes × ⌈r/3⌉; ♦ a volley of r arrows (8–10: a knight charge); ♥ harpy
 *   dive-bombers × ⌈r/3⌉; J♠ / Q♠ / K♠ a mini Lunge / a Bullet fan / a Ground Slam. Every third beat is Hellfire.
 * - **Hellfire** (the user, 2026-12-08): five Chaos geysers 0.7 s apart near Nil, each outlined first (`hazards.ts`).
 * - **The Flip** (phase 2): gravity inverts every 12 s after a 1.5 s warning; spade blades sweep Nil's floor every 4 s
 *   after a 0.6 s tell; the Deal goes on at half rate (it alternates with Hellfire). He hovers nearer the ceiling then.
 * - **The Last Hand** (phase 3): five card platforms over the slab, which burns (`god-pyre`); five face-down cards, one
 *   revealed per cycle: he reaches through it for 3 s, the only time he can be hurt; every fourth beat the **Ace of
 *   Spades** sweeps the whole arena after a 1.5 s tell, one safe platform marked by a glowing card back.
 * - Defeat: gravity is restored and the exit chute's gates open (the arena view shatters his deck). Pure.
 * - **The stalk** (the user, 2026-12-12: "more fluid and quick, like fighting a queen assassin but a little slower"):
 *   between beats he takes a new perch on Nil's side, 5–11 tiles off, swooping there (fast out, easing in, an arc away
 *   from Nil's floor, up to 20 tiles/s; the Queens' dash runs 32) or, for a long way or one move in three, blinking
 *   (folding into a sliver of void-fire and out again). He holds still through every windup, steps back after a
 *   Deal, and swoops or blinks onto the revealed card in The Last Hand. His body still never hurts.
 */
import type { Actor, ActorContext, AttackDef, BossBrain, BossDef } from '../../schema/index.ts';
import { SUB } from '../../sim/platformer/collide.ts';
import { BOSS, secs, TICK_HZ } from '../../sim/tuning.ts';
import { HELLFIRE, worldBox } from './hazards.ts';
import { ARENA_X0, ARENA_X1, CEILING, full, SLAB_TOP, TABLE } from './spec.ts';

export type DealSuit = 'C' | 'S' | 'D' | 'H';
/** A card of his deck: rank 2–10, J♠ = 11, Q♠ = 12, K♠ = 13. */
export interface DealtCard {
  readonly suit: DealSuit;
  readonly rank: number;
}

/** His 39 cards (§15.2), in a fixed order; `shuffle` deals them out with the level's seeded stream. */
export const GOD_DECK: readonly DealtCard[] = [
  ...(['C', 'S', 'D', 'H'] as const).flatMap((suit) => Array.from({ length: 9 }, (_, i) => ({ suit, rank: i + 2 }))),
  { suit: 'S', rank: 11 },
  { suit: 'S', rank: 12 },
  { suit: 'S', rank: 13 },
];

/** Starting values (§15.2); the code owns them from here. */
export const GOD = {
  /** The Deal's telegraph: the card floats face-up 0.8 s. */
  dealTell: secs(0.8),
  /** Idle between beats: with a Deal's windup, active and recover, a beat lands every ≈ 3 s. */
  gap: secs(1.2),
  /** The Flip: every 12 s after a 1.5 s warning (the first 4 s into phase 2). */
  flipEvery: secs(12),
  flipWarn: secs(1.5),
  firstFlip: secs(4),
  /** Spade blades: every 4 s, a 0.6 s tell, sweeping Nil's floor. */
  bladeEvery: secs(4),
  bladeTell: secs(0.6),
  bladeSpeed: 13,
  /** The Last Hand: the weak point opens 3 s; the Ace's tell 1.5 s, its sweep 0.75 s. */
  reveal: secs(3),
  aceTell: secs(1.5),
  aceSweep: secs(0.75),
  /** His easing rate (1/s) onto a perch while he holds it. */
  ease: 2.4,
  /**
   * The stalk: a perch `near`–`far` tiles from Nil, `rise` tiles at most off his hover row (away from Nil's floor);
   * swoops at up to `speed` tiles/s (never under `minTicks`), arcing `arc` tiles; a blink one move in `1/blink`, always
   * past `blinkFar` tiles, each half `blinkTicks` (the clip: 5 frames at 24 fps); `cross` the chance he crosses over
   * Nil; after a Deal he steps `backStep` tiles away in `stepTicks`; `margin` keeps him off the walls.
   */
  stalk: { near: 5, far: 11, rise: 0.5, speed: 20, minTicks: 30, arc: 0.8, blink: 0.33, blinkFar: 14, blinkTicks: 25, cross: 0.3, backStep: 2.5, stepTicks: 40, margin: 8 },
} as const;

/** Phase 3's beats in order: reveal, Hellfire, reveal, the Ace. */
export const LAST_HAND: readonly string[] = ['reveal', 'hellfire', 'reveal', 'ace'];

const atk = (id: string, windup: number, active: number, recover: number, damage = 1, minPhase = 1): AttackDef => ({ id, weight: 1, windup, active, recover, damage, minPhase });

export const GOD_ATTACKS: Readonly<Record<string, AttackDef>> = {
  clubs: atk('clubs', GOD.dealTell, 48, 60),
  spades: atk('spades', GOD.dealTell, 30, 60),
  diamonds: atk('diamonds', GOD.dealTell, 60, 60),
  hearts: atk('hearts', GOD.dealTell, 48, 60),
  lunge: atk('lunge', GOD.dealTell, 24, 72),
  fan: atk('fan', GOD.dealTell, 40, 60),
  slam: atk('slam', GOD.dealTell, 24, 72),
  // He holds the cast while the volley plays, until the last beam erupts.
  hellfire: atk('hellfire', secs(0.6), (HELLFIRE.count - 1) * HELLFIRE.every + HELLFIRE.tele + HELLFIRE.rise, 48),
  reveal: atk('reveal', secs(0.6), GOD.reveal, 60, 1, 3),
  ace: atk('ace', GOD.aceTell, GOD.aceSweep, 72, 2, 3),
};

const DEAL = ['clubs', 'spades', 'diamonds', 'hearts', 'lunge', 'fan', 'slam'];

export interface GodState {
  /** The draw pile (reshuffled when empty) and the card floating face-up (null between Deals). */
  deck: DealtCard[];
  drawn: DealtCard | null;
  /** Beats chosen so far (the cadence), and the phase. */
  beats: number;
  phase: number;
  /** The Flip: inverted now, ticks to the next warning, ticks left of the warning. */
  inverted: boolean;
  flipIn: number;
  warn: number;
  /** Spade blades: ticks to the next tell; the tell under way (its tick, direction and lane). */
  bladeIn: number;
  blade: { t: number; dir: 1 | -1; y: number } | null;
  /** The Last Hand: beats taken, the revealed card (−1 none), the weak point open, the Ace's safe card and blade. */
  cycle: number;
  reveal: number;
  /** The card revealed last (the next reveal picks another). */
  last: number;
  open: boolean;
  safe: number;
  ace: { x: number; dir: 1 | -1 } | null;
  /** The cards are dealt (phase 3). */
  dealt: boolean;
  /** Ticks into the current attack stage (the view's tells read it). */
  tick: number;
  /** Ticks of the unveil played (The Last Hand's start: the hood burns away). */
  unveil: number;
  /** The stalk: the perch he holds (x in tiles; `rise` tiles off his hover row), ticks of this idle gap, the move under way. */
  perchX: number;
  rise: number;
  idleT: number;
  move: Move | null;
}

/** A move between perches: a swoop, a blink, or a step (a swoop that keeps him facing Nil), over `dur` ticks. */
export interface Move {
  kind: 'swoop' | 'blink' | 'step';
  t: number;
  dur: number;
  fx: number;
  fy: number;
  tx: number;
  ty: number;
}

/** A Fisher–Yates shuffle with the level's stream. */
function shuffle(ctx: ActorContext): DealtCard[] {
  const d = [...GOD_DECK];
  for (let i = d.length - 1; i > 0; i--) {
    const j = ctx.rng.int(0, i);
    [d[i], d[j]] = [d[j]!, d[i]!];
  }
  return d;
}

/** The attack a card resolves into. */
export function dealAttack(c: DealtCard): string {
  if (c.suit === 'S' && c.rank >= 11) return c.rank === 11 ? 'lunge' : c.rank === 12 ? 'fan' : 'slam';
  return c.suit === 'C' ? 'clubs' : c.suit === 'S' ? 'spades' : c.suit === 'D' ? 'diamonds' : 'hearts';
}

/** The card platform spans in full-grid x (inclusive left, exclusive right) and their top row. */
export const platform = (k: number): { x0: number; x1: number; y: number } => {
  const [a, b] = TABLE.cards.spans[k]!;
  return { x0: full(a), x1: full(b) + 1, y: full(TABLE.cards.row) };
};

/** Nil stands on (or hops just over) card k: the Ace's safe place. */
export function onCard(ctx: ActorContext, k: number): boolean {
  if (k < 0) return false;
  const c = platform(k);
  const p = ctx.player;
  return p.x >= c.x0 - 0.25 && p.x <= c.x1 + 0.25 && p.y <= c.y + 0.05 && p.y >= c.y - 3.5;
}

/** Nil's floor line for floor-sweeping shots (the slab, or the ceiling while the Flip holds). */
const lane = (s: GodState): number => (s.inverted ? CEILING + 0.62 : SLAB_TOP - 0.62);
/** Where shots from the sky start (above Nil: the ceiling, or the slab while flipped) and which way they fall. */
const sky = (s: GodState): { y: number; dir: 1 | -1 } => (s.inverted ? { y: SLAB_TOP - 0.4, dir: -1 } : { y: CEILING + 0.4, dir: 1 });

/** Velocity toward Nil's middle from (x, y) at `speed`, turned by `spread` radians. */
function aim(ctx: ActorContext, x: number, y: number, speed: number, spread = 0): { vx: number; vy: number } {
  const p = ctx.player;
  const a = Math.atan2(p.y - 0.66 - y, p.x - x) + spread;
  return { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed };
}

/** Where the dealt card floats (beside him, on Nil's side, at his chest; the view draws it there), in tiles. */
const hand = (self: Actor<GodState>): { x: number; y: number } => ({ x: self.x + self.facing * 2.9, y: self.y - 7.1 });

/**
 * His speed (tiles/s) toward a target `d` tiles off: eased, but never under one sub-unit a tick while he is off it. The
 * framework rounds each tick's free flight to whole sub-units, so the bare easing stalled up to 0.8 tiles short of his
 * hover (and his drift never moved him).
 */
const MIN_V = (0.51 / SUB) * TICK_HZ;
function easeTo(d: number): number {
  if (Math.abs(d) < 1 / SUB) return 0;
  const v = d * GOD.ease;
  return Math.abs(v) < MIN_V ? Math.sign(d) * MIN_V : v;
}

/** Eases him toward (tx, ty). */
function glide(self: Actor<GodState>, tx: number, ty: number): void {
  self.vx = easeTo(tx - self.x);
  self.vy = easeTo(ty - self.y);
}

/** His hover row (feet, full grid): over the table, near the ceiling while the Flip holds, higher in The Last Hand. */
const row = (s: GodState): number => full(s.phase >= 3 ? TABLE.god.highY : s.inverted ? TABLE.god.downY : TABLE.god.upY);
/** Which way is away from Nil's floor (the perches rise that way and the swoops arc that way). */
const away = (s: GodState): number => (s.inverted ? 1 : -1);
const LO = ARENA_X0 + GOD.stalk.margin;
const HI = ARENA_X1 - GOD.stalk.margin;
const clampX = (x: number): number => Math.max(LO, Math.min(HI, x));

/** Holds his perch: eases onto it (the row follows the Flip) with a slow drift. */
function hover(self: Actor<GodState>, ctx: ActorContext): void {
  const s = self.state;
  glide(self, clampX(s.perchX), row(s) + away(s) * s.rise + Math.sin(ctx.tick / 70) * TABLE.god.bob);
}

/**
 * Picks his next perch and how he gets there: on the side of Nil he is on (now and then across), `near`–`far` tiles
 * off; a blink one move in three or when it is far, else a swoop timed so it peaks at `speed`.
 */
function stalk(self: Actor<GodState>, ctx: ActorContext): void {
  const s = self.state;
  const K = GOD.stalk;
  const p = ctx.player;
  const d = K.near + ctx.rng.next() * (K.far - K.near);
  let side = self.x >= p.x ? 1 : -1;
  if (ctx.rng.next() < K.cross) side = -side;
  let x = p.x + side * d;
  if (x < LO || x > HI) x = p.x - side * d;
  x = clampX(x);
  // Never a token move: at least 3 tiles, else the other way along the perch line.
  if (Math.abs(x - self.x) < 3) x = clampX(self.x + (x >= self.x ? -1 : 1) * (3 + ctx.rng.next() * 3));
  s.perchX = x;
  s.rise = ctx.rng.next() * K.rise;
  const blink = ctx.rng.next() < K.blink || Math.abs(x - self.x) > K.blinkFar;
  go(self, blink ? 'blink' : 'swoop', x, row(s) + away(s) * s.rise);
}

/** The ticks a swoop of `d` tiles takes: eased out it peaks at twice its average speed, so 2d / speed. */
const swoopTicks = (d: number): number => Math.max(GOD.stalk.minTicks, Math.ceil(((2 * d) / GOD.stalk.speed) * TICK_HZ));

/** Starts a move to (tx, ty). */
function go(self: Actor<GodState>, kind: Move['kind'], tx: number, ty: number, dur?: number): void {
  const t = dur ?? (kind === 'blink' ? 2 * GOD.stalk.blinkTicks : swoopTicks(Math.hypot(tx - self.x, ty - self.y)));
  self.state.move = { kind, t: 0, dur: t, fx: self.x, fy: self.y, tx, ty };
}

/**
 * Steps the move under way; false when there is none. A swoop or step flies the eased path (set as a velocity, so the
 * framework moves him); a blink folds him out, puts him on the perch at its middle, and folds him in.
 */
function moving(self: Actor<GodState>, ctx: ActorContext, animate: boolean): boolean {
  const s = self.state;
  const m = s.move;
  if (!m) return false;
  const u = Math.min(1, ++m.t / m.dur);
  if (m.kind === 'blink') {
    const half = GOD.stalk.blinkTicks;
    self.vx = 0;
    self.vy = 0;
    if (m.t === half) {
      ctx.emit({ kind: 'vfx', id: 'void.god.blink', x: self.x, y: self.y, dir: -1 });
      self.x = m.tx;
      self.y = m.ty;
      ctx.emit({ kind: 'vfx', id: 'void.god.blink', x: self.x, y: self.y, dir: 1 });
    }
    self.anim = clip(s, m.t < half ? 'blinkOut' : 'blinkIn');
    if (m.t >= half) face(self, ctx);
  } else {
    const e = 1 - (1 - u) * (1 - u);
    const x = m.fx + (m.tx - m.fx) * e;
    const y = m.fy + (m.ty - m.fy) * e + away(s) * GOD.stalk.arc * Math.sin(Math.PI * u);
    self.vx = (x - self.x) * TICK_HZ;
    self.vy = (y - self.y) * TICK_HZ;
    const fast = Math.hypot(self.vx, self.vy) > 6;
    if (m.kind === 'swoop' && fast && Math.abs(self.vx) > 0.5) self.facing = self.vx > 0 ? 1 : -1;
    else face(self, ctx);
    if (animate) self.anim = clip(s, m.kind === 'swoop' && fast ? 'swoop' : 'idle');
  }
  if (u >= 1) s.move = null;
  return true;
}

/** The unveil's length (its clip: 10 frames at 10 fps), played in the idle after the roar into The Last Hand. */
export const UNVEIL_TICKS = secs(1);

/**
 * The hood (the user, 2026-12-09: "give the final boss a hood so you cant see his true face until the final stage"):
 * phases 1 and 2 play the hooded clips (the plain names, which the framework's intro and roar also use); The Last
 * Hand plays the bare ones (`<name>Bare`; `reach` only comes bare).
 */
const clip = (s: GodState, name: string): string => (s.phase >= 3 && name !== 'reach' ? `${name}Bare` : name);

const face = (self: Actor<GodState>, ctx: ActorContext): void => {
  const dx = ctx.player.x - self.x;
  if (Math.abs(dx) > 0.5) self.facing = dx > 0 ? 1 : -1;
};

/** The Flip's warning and turn, and the spade blades (phase 2), run every tick he acts. */
function world(self: Actor<GodState>, ctx: ActorContext): void {
  const s = self.state;
  if (s.phase !== 2) return;
  if (s.warn > 0) {
    if (--s.warn === 0) {
      s.inverted = !s.inverted;
      ctx.flipGravity(s.inverted);
      ctx.emit({ kind: 'vfx', id: 'void.god.flip', x: self.x, y: self.y, dir: s.inverted ? -1 : 1 });
    }
  } else if (--s.flipIn <= 0) {
    s.warn = GOD.flipWarn;
    s.flipIn = GOD.flipEvery;
    ctx.emit({ kind: 'cue', id: 'boss.god.flip.warn', x: self.x, y: self.y });
  }
  if (s.blade) {
    if (++s.blade.t >= GOD.bladeTell) {
      const b = s.blade;
      const x = b.dir === 1 ? ARENA_X0 + 0.6 : ARENA_X1 - 0.6;
      ctx.shoot({ sprite: 'god-blade', x, y: b.y, vx: b.dir * GOD.bladeSpeed, vy: 0, damage: 1, radius: 11, life: Math.ceil(((ARENA_X1 - ARENA_X0) / GOD.bladeSpeed) * 120), ghost: true, heavy: true });
      ctx.emit({ kind: 'cue', id: 'boss.god.blade', x, y: b.y });
      s.blade = null;
    }
  } else if (--s.bladeIn <= 0 && s.warn === 0) {
    s.bladeIn = GOD.bladeEvery;
    const dir: 1 | -1 = ctx.player.x > (ARENA_X0 + ARENA_X1) / 2 ? 1 : -1;
    s.blade = { t: 0, dir, y: lane(s) };
    ctx.emit({ kind: 'cue', id: 'boss.god.blade.tell', x: dir === 1 ? ARENA_X0 : ARENA_X1, y: s.blade.y });
  }
}

/** One Deal resolving (the first active tick; some keep firing on later ticks). */
function resolve(self: Actor<GodState>, id: string, t: number, ctx: ActorContext, damage: number): void {
  const s = self.state;
  const r = s.drawn?.rank ?? 6;
  const h = hand(self);
  const shot = (sprite: string, x: number, y: number, vx: number, vy: number, o: Partial<Parameters<ActorContext['shoot']>[0]> = {}): void =>
    ctx.shoot({ sprite, x, y, vx, vy, damage, radius: 4, life: 360, ...o });
  switch (id) {
    case 'clubs': {
      // ♣ light orbs × ⌈r/2⌉, one every 8 ticks in a fan, drifting after Nil; each leaves a light pool.
      const n = Math.ceil(r / 2);
      if (t % 8 === 0 && t / 8 < n) {
        const i = t / 8;
        const v = aim(ctx, h.x, h.y, 5.5, (i - (n - 1) / 2) * 0.3);
        shot('god-orb', h.x, h.y, v.vx, v.vy, { radius: 5, homing: 1.1, life: 420, impactLight: { radius: 1.6, ticks: 60, color: '#b48cf0' } });
      }
      break;
    }
    case 'spades': {
      // ♠ wraith scythes × ⌈r/3⌉, thrown in a fan through walls, coming back to him.
      if (t !== 0) break;
      const n = Math.ceil(r / 3);
      for (let i = 0; i < n; i++) {
        const v = aim(ctx, h.x, h.y, 10, (i - (n - 1) / 2) * 0.42);
        shot('god-scythe', h.x, h.y, v.vx, v.vy, { radius: 8, life: 170, ghost: true, returnAfter: 64 });
      }
      break;
    }
    case 'diamonds': {
      if (r >= 8) {
        // ♦ 8–10: a spectral knight charges along Nil's floor from the far side.
        if (t !== 0) break;
        const fromRight = ctx.player.x < (ARENA_X0 + ARENA_X1) / 2;
        shot('god-knight', fromRight ? ARENA_X1 - 1 : ARENA_X0 + 1, lane(s) - 0.2, fromRight ? -15 : 15, 0, { radius: 12, life: 360, ghost: true, heavy: true });
        ctx.emit({ kind: 'shake', trauma: 0.2 });
        break;
      }
      // ♦ a volley of r arrows raining round Nil, one every 4 ticks.
      if (t % 4 === 0 && t / 4 < r) {
        const i = t / 4;
        const k = sky(s);
        const x = Math.max(ARENA_X0 + 0.5, Math.min(ARENA_X1 - 0.5, ctx.player.x + (i - (r - 1) / 2) * 1.4 + (ctx.rng.next() - 0.5) * 0.6));
        shot('god-arrow', x, k.y, 0, k.dir * 15, { radius: 4, life: 220 });
      }
      break;
    }
    case 'hearts': {
      // ♥ harpy dive-bombers × ⌈r/3⌉ from the high corners, one every 14 ticks, diving at Nil.
      const n = Math.ceil(r / 3);
      if (t % 14 === 0 && t / 14 < n) {
        const i = t / 14;
        const k = sky(s);
        const x = i % 2 === 0 ? ARENA_X0 + 2 : ARENA_X1 - 2;
        const y = k.y + k.dir * 2;
        const v = aim(ctx, x, y, 9);
        shot('god-harpy', x, y, v.vx, v.vy, { radius: 6, life: 300, homing: 0.9 });
      }
      break;
    }
    case 'lunge': {
      // J♠ a mini Lunge: a spectral knave dashes along Nil's floor from under him.
      if (t !== 0) break;
      shot('god-knave', self.x, lane(s) - 0.15, self.facing * 17, 0, { radius: 10, life: 300, ghost: true, heavy: true });
      break;
    }
    case 'fan': {
      // Q♠ a Bullet fan: seven bullets at Nil, twice.
      if (t !== 0 && t !== 20) break;
      const off = t === 0 ? 0 : 0.16;
      for (let i = 0; i < 7; i++) {
        const v = aim(ctx, self.x, self.y - 5.5, 8.5, (i - 3) * 0.32 + off);
        shot('god-bullet', self.x, self.y - 5.5, v.vx, v.vy, { radius: 4, life: 320 });
      }
      break;
    }
    case 'slam': {
      // K♠ a Ground Slam: two shockwaves along Nil's floor from under him.
      if (t !== 0) break;
      for (const d of [-1, 1] as const) shot('god-wave', self.x, lane(s), d * 12, 0, { radius: 10, life: 330, ghost: true, heavy: true });
      ctx.emit({ kind: 'shake', trauma: 0.45 });
      break;
    }
  }
}

/** His fall: gravity back, the exit chute's gates gone (the pyre sees it and goes out). */
function fall(self: Actor<GodState>, ctx: ActorContext): void {
  if (self.state.inverted) ctx.flipGravity(false);
  self.state.inverted = false;
  self.state.warn = 0;
  const c = TABLE.chute;
  for (let x = c.x0; x <= c.x1; x++) ctx.setTile(full(x), full(c.gateRow), ':');
  ctx.emit({ kind: 'vfx', id: 'void.god.fall', x: self.x, y: self.y });
}

export const GOD_BRAIN: BossBrain<GodState> = {
  init(self, ctx) {
    self.gravity = 0;
    self.collides = false;
    return {
      deck: shuffle(ctx), drawn: null, beats: 0, phase: 1,
      inverted: false, flipIn: GOD.firstFlip, warn: 0, bladeIn: GOD.bladeEvery, blade: null,
      cycle: 0, reveal: -1, last: -1, open: false, safe: -1, ace: null, dealt: false, tick: 0, unveil: 0,
      perchX: self.x, rise: 0, idleT: 0, move: null,
    };
  },

  idle(self, ctx) {
    self.gravity = 0;
    // After the roar into The Last Hand, the hood burns away (the unveil), then his true face.
    const s = self.state;
    if (s.phase >= 3 && s.unveil < UNVEIL_TICKS) {
      // The unveil: he holds his place while the hood burns.
      if (s.unveil++ === 0) ctx.emit({ kind: 'vfx', id: 'void.god.unveil', x: self.x, y: self.y });
      self.anim = 'unveil';
      s.move = null;
      s.idleT = 0;
      face(self, ctx);
      hover(self, ctx);
    } else {
      // The stalk: one new perch each gap between beats.
      if (s.idleT++ === 0) stalk(self, ctx);
      if (!moving(self, ctx, true)) {
        self.anim = clip(s, 'idle');
        face(self, ctx);
        hover(self, ctx);
      }
    }
    world(self, ctx);
  },

  choose(self, phase, ctx) {
    const s = self.state;
    const beat = s.beats++;
    if (phase >= 3) return LAST_HAND[s.cycle++ % LAST_HAND.length]!;
    if (phase === 1 ? beat % 3 === 2 : beat % 2 === 1) return 'hellfire';
    if (!s.deck.length) s.deck = shuffle(ctx);
    const card = s.deck.pop()!;
    s.drawn = card;
    ctx.emit({ kind: 'cue', id: 'boss.god.draw', x: self.x, y: self.y - 7 });
    return dealAttack(card);
  },

  attack(self, a, stage, t, ctx) {
    const s = self.state;
    s.tick = t;
    self.gravity = 0;
    s.idleT = 0;
    // A move cut short by the beat ends where it was going (he holds still through the windup: a fair point to read).
    if (stage === 'windup' && t === 0 && s.move) {
      if (s.move.kind === 'blink' && s.move.t < GOD.stalk.blinkTicks) {
        self.x = s.move.tx;
        self.y = s.move.ty;
      }
      s.move = null;
      s.perchX = self.x;
    }
    world(self, ctx);
    if (a.id === 'reveal') {
      // He reaches through the revealed card: hovers just over its platform, hurtable only while it is open.
      if (stage === 'windup' && t === 0) {
        let k = ctx.rng.int(0, s.last >= 0 ? 3 : 4);
        if (s.last >= 0 && k >= s.last) k++;
        s.reveal = k;
        s.last = k;
        ctx.emit({ kind: 'cue', id: 'boss.god.reveal.flip', x: self.x, y: self.y });
        // Onto the card: a swoop when it is near, a blink across the arena (either lands inside the windup).
        const card = platform(k);
        const tx = (card.x0 + card.x1) / 2;
        const far = Math.abs(tx - self.x) > 6;
        go(self, far ? 'blink' : 'swoop', tx, card.y - 0.35, far ? undefined : Math.min(a.windup - 6, swoopTicks(Math.abs(tx - self.x))));
        s.perchX = tx;
        s.rise = 0;
      }
      const c = platform(Math.max(0, s.reveal));
      s.open = stage === 'active';
      if (stage === 'windup' && s.move) {
        const swoop = s.move.kind === 'swoop';
        moving(self, ctx, true);
        if (swoop) self.anim = clip(s, 'swoop');
        return;
      }
      if (stage === 'recover') hover(self, ctx);
      else glide(self, (c.x0 + c.x1) / 2, c.y - 0.35);
      face(self, ctx);
      self.anim = clip(s, stage === 'recover' ? 'settle' : 'reach');
      if (stage === 'recover' && t === a.recover - 1) s.reveal = -1;
      return;
    }
    // After a Deal he steps back from Nil (still facing him), then holds the new spot.
    if (stage === 'recover' && t === 0 && DEAL.includes(a.id)) {
      const tx = clampX(self.x + (self.x >= ctx.player.x ? 1 : -1) * GOD.stalk.backStep);
      s.perchX = tx;
      go(self, 'step', tx, row(s) + away(s) * s.rise, GOD.stalk.stepTicks);
    }
    if (!moving(self, ctx, false)) {
      face(self, ctx);
      hover(self, ctx);
    }
    if (a.id === 'ace') {
      // The Ace of Spades: a blade over the whole arena; one card back glows: the only safe place.
      if (stage === 'windup') {
        self.anim = clip(s, 'cast');
        if (t === 0) {
          s.safe = ctx.rng.int(0, 4);
          s.ace = null;
        }
      } else if (stage === 'active') {
        self.anim = clip(s, 'attack');
        const dir: 1 | -1 = platform(s.safe).x0 < (ARENA_X0 + ARENA_X1) / 2 ? -1 : 1;
        const u = (t + 1) / a.active;
        const x = dir === 1 ? ARENA_X0 + (ARENA_X1 - ARENA_X0) * u : ARENA_X1 - (ARENA_X1 - ARENA_X0) * u;
        s.ace = { x, dir };
        if (t === 0) ctx.emit({ kind: 'shake', trauma: 0.5 });
        if (!onCard(ctx, s.safe) && Math.abs(ctx.player.x - x) <= 2.2) ctx.attackBox(self, worldBox(self, x - 1.6, x + 1.6, CEILING, SLAB_TOP), a.damage);
      } else {
        self.anim = clip(s, 'settle');
        s.ace = null;
        if (t === a.recover - 1) s.safe = -1;
      }
      return;
    }
    if (a.id === 'hellfire') {
      // Both arms raised (the summon), held channelling while the beams erupt, then lowered.
      self.anim = clip(s, stage === 'windup' ? 'summon' : stage === 'active' ? 'channel' : 'lower');
      if (stage === 'active' && t === 0) ctx.spawn(s.inverted ? 'god-hellfire-down' : 'god-hellfire', self.x, self.y - 4);
      return;
    }
    // The Deal: the card floats face-up through the windup, then resolves.
    if (DEAL.includes(a.id)) {
      if (stage === 'windup') self.anim = clip(s, 'cast');
      else if (stage === 'active') {
        self.anim = clip(s, 'attack');
        resolve(self, a.id, t, ctx, a.damage);
      } else {
        self.anim = clip(s, 'settle');
        s.drawn = null;
      }
    }
  },

  onPhase(self, phase, ctx) {
    const s = self.state;
    s.phase = phase;
    s.drawn = null;
    s.blade = null;
    if (phase === 2) {
      s.flipIn = GOD.firstFlip;
      s.bladeIn = GOD.bladeEvery;
    }
    if (phase >= 3) {
      // The Last Hand: gravity back, five card platforms over the slab, the slab set burning, five cards dealt.
      if (s.inverted) ctx.flipGravity(false);
      s.inverted = false;
      s.warn = 0;
      for (let k = 0; k < TABLE.cards.spans.length; k++) {
        const c = platform(k);
        for (let x = c.x0; x < c.x1; x++) ctx.setTile(x, c.y, '=');
      }
      ctx.spawn('god-pyre', full(TABLE.god.x) + 0.5, SLAB_TOP + 3);
      s.dealt = true;
      ctx.emit({ kind: 'vfx', id: 'void.god.deal', x: self.x, y: self.y });
    }
  },

  onHit(self, hit, ctx) {
    const s = self.state;
    if (s.phase >= 3 && !s.open) {
      ctx.emit({ kind: 'vfx', id: 'void.god.ward', x: self.x, y: self.y - 4 });
      ctx.emit({ kind: 'cue', id: 'boss.god.ward', x: self.x, y: self.y - 4 });
      return 0;
    }
    if (self.hp - hit.damage <= 0) fall(self, ctx);
    return hit.damage;
  },
};

/** His clips that come both hooded and bare. */
const MOVES = {
  idle: { frames: 12, fps: 10 },
  cast: { frames: 10, fps: 12, loop: false },
  attack: { frames: 8, fps: 20, loop: false },
  settle: { frames: 6, fps: 14, loop: false },
  summon: { frames: 6, fps: 16, loop: false },
  channel: { frames: 8, fps: 12 },
  lower: { frames: 6, fps: 14, loop: false },
  // The stalk: the swoop loops while he dashes; each half of a blink is `GOD.stalk.blinkTicks` (5 frames at 24 fps).
  swoop: { frames: 4, fps: 14 },
  blinkOut: { frames: 5, fps: 24, loop: false },
  blinkIn: { frames: 5, fps: 24, loop: false },
} as const;

export const GOD_DEF: BossDef<GodState> = {
  id: 'god',
  name: 'The God of Spades',
  kind: 'god',
  hp: BOSS.hp['god'] ?? 2700,
  bar: 'wide',
  phases: [
    { at: 1, attacks: [...DEAL, 'hellfire'] },
    { at: 0.66, attacks: [...DEAL, 'hellfire'] },
    { at: 0.33, attacks: [...LAST_HAND] },
  ],
  attacks: GOD_ATTACKS,
  // A phantom: his body never hurts; his cards, blades and fire do.
  contactDamage: 0,
  // The 176×200 sheet (the user, 2026-12-12: "a higher definition final boss"): the old box × 1.375.
  hitbox: { x: -36, y: -154, w: 72, h: 148 },
  gold: 0,
  heal: 0,
  gap: GOD.gap,
  brain: GOD_BRAIN,
  view: {
    sheet: 'void-god',
    // Tweened clips (`assets/void/grids/void-god.grid.ts`): one-shot moves hold their last frame, which the next
    // clip starts from (cast → attack → settle → idle; summon → channel → lower → idle).
    // Hooded under the plain names (phases 1–2, the intro, both roars), bare as `<name>Bare` (The Last Hand).
    anims: {
      ...Object.fromEntries(
        Object.entries(MOVES).flatMap(([k, v]) => [[k, v], [`${k}Bare`, v]]),
      ),
      hurt: { frames: 3, fps: 16, loop: false },
      roar: { frames: 8, fps: 14, loop: false },
      unveil: { frames: 10, fps: 10, loop: false },
      reach: { frames: 8, fps: 10 },
      death: { frames: 8, fps: 8, loop: false },
    },
    origin: { x: 0, y: 10 },
    glow: { color: '#ffd9a0', radius: 4 },
    light: { color: '#a35cf0', radius: 6 },
  },
};
