/**
 * Hollow Reaper (`hollow-reaper`, ♠ Elite L, rank 10; DESIGN_BIBLE §13.3's row, progress/P3-SPADES.md's roster and "The
 * reaping"; P3-SP-T19, the look, the user: "monstrous archangel type"): the fallen archangel. A vast hollow ink robe with
 * nothing in it, its hood framing a cracked porcelain archangel face with crimson eyes, four tattered ink wings set with
 * watching eyes, a pearl crown of thorns, a vast scythe with a pearl edge. It never walks: it glides a hand over the
 * cloud (the art floats, the body is grounded). An `EnemyDef` (no boss bar) on the boss rules (`boss-design`), one phase:
 * a rise from the ink on spawn (nothing hurts but its body), ≈ 1 s idles holding Nil at 2.4 tiles, a weighted seeded
 * choice that never repeats a move, every windup ≥ 54 ticks with a glint and a tell, a punish window after every move,
 * and the Reaping Line every third move. Committed: a hit never cancels a windup (an L foe takes no knockback or stun).
 * Each attack claims the reaping's melee token by right (`claim(…, force)`), so lesser foes hold off while it swings.
 *   - **Ink pools** (`pool`): pools on its floor round the spawn (`findPools`: up to 5, ≥ 6 tiles apart, solid below,
 *     4 tiles clear above, 1.5 off the walls), shown by the view. A 60-tick tell (it sinks into its pool; the pool it
 *     will rise from bubbles, a glint there at 54) → it rises from that pool (36 ticks, the punish). It never rises on
 *     Nil (≥ 2.5 tiles off him, re-checked as it arrives) or in a wall (the pool re-checked clear). Answer: watch the
 *     bubbling pool; meet it there.
 *   - **Scythe combo** (`combo`, 66 ticks: the scythe drawn back over its shoulder, the glint on the blade at 60): two
 *     slashes 30 ticks apart, each gliding in a quarter tile, out to 3 tiles in front, 1 heart each. Answer: back out of
 *     its reach (≈ 3.5 tiles) and punish the 0.6 s recovery.
 *   - **Downward reap** (`reap`, 84 ticks: it rises on its wings, the scythe high overhead, the glint at 78): the blade
 *     brought straight down in front into the cloud (3.6 tiles ahead, overhead to floor), **heavy** (2 hearts), a
 *     2.5-tile shove, shake 0.35 → the blade stuck 1 s (the big punish). Answer: back out from in front of it.
 *   - **Reaping Line** (`line`, every third move; 96 ticks: it lifts, the scythe drawn low behind; a line of ink light
 *     runs out along the floor to both walls, the glint at 90): a sweep at foot height (12 px) across the whole floor
 *     (wall to wall, up to 32 tiles each way), **heavy** (2), a 2-tile shove → 0.9 s spent. Answer: jump it (Nil's base
 *     jump clears 12 px for ≈ 0.5 s).
 * Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef, PxBox } from '../../../schema/index.ts';
import { canStep, dxToNil, newAwareness, sense, type Awareness } from '../../../sim/level/actorsKit.ts';
import { ACTORS, secs, TICK_HZ } from '../../../sim/tuning.ts';
import { claim, REAPING, release } from './reaping.ts';

export type ReaperMove = 'pool' | 'combo' | 'reap' | 'line';
export type ReaperStage = 'intro' | 'dormant' | 'idle' | 'windup' | 'active' | 'rise' | 'recover';

/** Starting values (ticks, tiles, tiles/s; P3-SP-T19: BIBLE §13.3's tells lengthened by the roster, HP 150, threat 8). The code owns them. */
export const HOLLOW_REAPER = {
  aware: REAPING.awareElite,
  /** Its eyes this far over its feet (tiles), for sight. */
  eye: 3.2,
  /** The glide (tiles/s); it holds Nil at `keep`, glides back (`backSpeed`) when he is within `back`. */
  speed: 1.2,
  keep: 2.4,
  back: 1.4,
  backSpeed: 1,
  /** Nil behind it this long turns it (idle only; a move commits to its facing). */
  turn: secs(0.25),
  /** The rise from the ink on spawn (no move starts before it ends). */
  intro: 48,
  /** ≈ 1 s idles (seeded); crowded within `crowd.dist` after `crowd.after`, it cuts the idle short. */
  idle: [secs(0.9), secs(1.3)] as const,
  crowd: { dist: 1.8, after: secs(0.3) },
  /** A melee move chosen with Nil out of reach: it glides in up to this long first, then swings anyway. */
  close: secs(1.5),
  /** "Near" for the choice (tiles, centre to centre). */
  near: { reach: 3.6, height: 2 },
  /** The Reaping Line every `lineEvery`th move. */
  lineEvery: 3,
  /** Weighted choice, near / far (never the same move twice running; `line` is not in the pool). */
  weights: { near: { pool: 1, combo: 3, reap: 2 }, far: { pool: 4, combo: 1, reap: 1 } },
  pool: {
    windup: 60,
    glintAt: 54,
    /** The rise out of the far pool (the punish). */
    rise: 36,
    /** Never rises within this of Nil (tiles, horizontal); prefers a pool this far from him. */
    clear: 2.5,
    ideal: 3,
    /** Pools: the floor scanned this far each way from the spawn; spacing ≥ `gap`, `edge` off the walls, `head` clear above, at most `max`. */
    span: 15,
    gap: 6,
    edge: 1.5,
    head: 4,
    max: 5,
    /** The view redraws each pool this often (its 8-frame shimmer at 8 fps). */
    every: 120,
  },
  combo: {
    windup: 66,
    glintAt: 60,
    active: 54,
    hits: [0, 30],
    hitTicks: 12,
    /** Each slash glides it in (tiles/s for `stepTicks`). */
    step: 3,
    stepTicks: 10,
    /** The blade's sweep in front (px from the feet, facing right): out to 3 tiles. */
    box: { x: 2, y: -58, w: 46, h: 56 } satisfies PxBox,
    hearts: 1,
    recover: secs(0.6),
  },
  reap: {
    windup: 84,
    glintAt: 78,
    active: 18,
    hitFrom: 3,
    hitTicks: 8,
    /** The blade's fall in front (overhead to floor, out to 3.6 tiles); it bites the cloud `bite` tiles ahead. */
    box: { x: 6, y: -84, w: 52, h: 84 } satisfies PxBox,
    bite: 3.4,
    hearts: 2,
    push: 2.5,
    pushTicks: 30,
    shake: 0.35,
    /** The blade stuck in the cloud (the punish). */
    recover: secs(1),
  },
  line: {
    windup: 96,
    glintAt: 90,
    active: 24,
    hitFrom: 4,
    hitTicks: 10,
    /** The sweep's height over its floor (px) and its reach each way from it (tiles, to a wall or a drop). */
    h: 12,
    reach: 32,
    hearts: 2,
    push: 2,
    pushTicks: 24,
    shake: 0.3,
    recover: secs(0.9),
    /** The floor line runs out to the walls over this many ticks of the tell (a mark every `mark` ticks), then pulses. */
    draw: 48,
    mark: 4,
  },
} as const;

const HALF_W = 14 / 16;
const CUE = 'enemy.hollow-reaper';
const FX = 'spades.hollow-reaper';
/** Nil's hurtbox (px, bottom-centre). */
const NIL: PxBox = { x: -5.5, y: -21, w: 11, h: 21 };

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface ReaperState {
  mem: Awareness;
  stage: ReaperStage;
  /** Ticks in the stage. */
  t: number;
  move: ReaperMove;
  /** The last move (no immediate repeats). */
  last: ReaperMove | null;
  /** A move chosen while it glides in to reach Nil. */
  next: ReaperMove | null;
  /** Moves finished: every `lineEvery`th is the Reaping Line. */
  moves: number;
  idleFor: number;
  /** Ticks Nil has been behind it (idle). */
  behind: number;
  /** The ink pools' centres (world tiles) on `floor` (feet y); null until it first stands. */
  pools: number[] | null;
  floor: number;
  /** The pool it is bound for. */
  to: number;
  /** The Reaping Line's reach on its floor (world tiles, [west, east]). */
  span: [number, number];
  /** This strike's shove given. */
  pushed: boolean;
}

const enter = (s: ReaperState, stage: ReaperStage): void => {
  s.stage = stage;
  s.t = 0;
};
const over = (a: Box, b: Box): boolean => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const nilBox = (ctx: ActorContext): Box => {
  const p = ctx.player;
  return { x0: p.x + NIL.x / 16, y0: p.y + NIL.y / 16, x1: p.x + (NIL.x + NIL.w) / 16, y1: p.y };
};
/** A world box (tiles) relative to the actor (px from the feet, facing space), for `ctx.attackBox`. */
function relBox(self: Actor<unknown>, b: Box): PxBox {
  const x = self.facing > 0 ? (b.x0 - self.x) * 16 : (self.x - b.x1) * 16;
  return { x, y: (b.y0 - self.y) * 16, w: (b.x1 - b.x0) * 16, h: (b.y1 - b.y0) * 16 };
}
/** A box relative to the actor (px, facing) in world tiles. */
function worldBox(self: Actor<unknown>, b: PxBox): Box {
  const x0 = self.facing > 0 ? self.x + b.x / 16 : self.x - (b.x + b.w) / 16;
  return { x0, y0: self.y + b.y / 16, x1: x0 + b.w / 16, y1: self.y + (b.y + b.h) / 16 };
}

/** Windup ticks of a move (≥ 54, the readability rule). */
export const windupOf = (m: ReaperMove): number => Math.max(ACTORS.minWindup, HOLLOW_REAPER[m].windup);
/** The glint tick of a move's windup (6 before the strike or the arrival). */
export const glintOf = (m: ReaperMove): number => HOLLOW_REAPER[m].glintAt;
type Strike = 'combo' | 'reap' | 'line';
/** The live ticks of a strike. */
const activeOf = (m: ReaperMove): number => (m === 'pool' ? HOLLOW_REAPER.pool.rise : HOLLOW_REAPER[m as Strike].active);

/** The clips per move. */
export const CLIPS: Record<ReaperMove, { windup: string; active: string; recover: string }> = {
  pool: { windup: 'sink', active: 'rise', recover: 'rise' },
  combo: { windup: 'windup', active: 'attack', recover: 'recover' },
  reap: { windup: 'reapWindup', active: 'reap', recover: 'stuck' },
  line: { windup: 'lineWindup', active: 'line', recover: 'recover' },
};

/**
 * The weighted, seeded choice (boss rules): never `last` again; `r` is one uniform draw in [0, 1). The Reaping Line is
 * not in the pool (it comes every third move); `pool` only when a pool is free to rise from.
 */
export function pickMove(last: ReaperMove | null, near: boolean, r: number, canPool = true): ReaperMove {
  const w = near ? HOLLOW_REAPER.weights.near : HOLLOW_REAPER.weights.far;
  const pool = (['pool', 'combo', 'reap'] as const).filter((m) => m !== last && (canPool || m !== 'pool'));
  const total = pool.reduce((s, m) => s + w[m], 0);
  let x = r * total;
  for (const m of pool) {
    x -= w[m];
    if (x < 0) return m;
  }
  return pool[pool.length - 1]!;
}

/** Is tile column `tx` a pool spot on floor row `row`: ground under it, `head` tiles clear over it? */
function poolSpot(ctx: ActorContext, tx: number, row: number): boolean {
  if (!ctx.ground(tx, row)) return false;
  for (let k = 1; k <= HOLLOW_REAPER.pool.head; k++) if (ctx.solid(tx, row - k)) return false;
  return true;
}

/**
 * The ink pools round (x, feet y): the floor scanned `span` tiles each way while it stays a pool spot, then up to `max`
 * pools spread evenly over it, `edge` tiles off its ends and ≥ `gap` apart (world tiles: centres). A floor too short
 * for two gives one (no teleport).
 */
export function findPools(ctx: ActorContext, x: number, y: number): number[] {
  const P = HOLLOW_REAPER.pool;
  const row = Math.floor(y + 0.05);
  const x0 = Math.floor(x);
  if (!poolSpot(ctx, x0, row)) return [];
  let l = x0;
  let r = x0;
  while (l - 1 >= x0 - P.span && poolSpot(ctx, l - 1, row)) l--;
  while (r + 1 <= x0 + P.span && poolSpot(ctx, r + 1, row)) r++;
  const a = l + P.edge;
  const b = r + 1 - P.edge;
  if (b - a < P.gap) return [Math.max(a, Math.min(b, x))];
  const n = Math.min(P.max, Math.floor((b - a) / P.gap) + 1);
  return Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
}

/**
 * The pool to rise from: not where it stands, never within `clear` of Nil (horizontally), the one nearest `ideal` from
 * him (ties to the first). −1 when none will do.
 */
export function pickPool(pools: readonly number[], from: number, nilX: number): number {
  const P = HOLLOW_REAPER.pool;
  let best = -1;
  let score = Infinity;
  pools.forEach((px, i) => {
    const d = Math.abs(px - nilX);
    if (Math.abs(px - from) < 1 || d < P.clear) return;
    const sc = Math.abs(d - P.ideal);
    if (sc < score - 1e-9) {
      score = sc;
      best = i;
    }
  });
  return best;
}

/** The Reaping Line's reach along the floor at feet y from x: to a wall at foot height or a drop, ≤ `reach` each way. */
export function lineSpan(ctx: ActorContext, x: number, y: number): [number, number] {
  const L = HOLLOW_REAPER.line;
  const row = Math.floor(y + 0.05);
  const open = (tx: number): boolean => ctx.ground(tx, row) && !ctx.solid(tx, row - 1);
  const x0 = Math.floor(x);
  let l = x0;
  let r = x0;
  while (l - 1 >= x0 - L.reach && open(l - 1)) l--;
  while (r + 1 <= x0 + L.reach && open(r + 1)) r++;
  return [l, r + 1];
}

/** The Reaping Line's box (world tiles): its span, `h` px over the floor. */
export function lineBox(s: ReaperState): Box {
  return { x0: s.span[0], y0: s.floor - HOLLOW_REAPER.line.h / 16, x1: s.span[1], y1: s.floor };
}

type Self = Actor<ReaperState>;

function fx(self: Self, ctx: ActorContext, what: string, x = self.x, y = self.y, dir: number = self.facing): void {
  ctx.emit({ kind: 'vfx', id: `${FX}.${what}`, x, y, dir });
}

function near(self: Self, ctx: ActorContext): boolean {
  const p = ctx.player;
  return Math.abs(p.x - self.x) <= HOLLOW_REAPER.near.reach && Math.abs(p.y - self.y) <= HOLLOW_REAPER.near.height;
}

/** Strikes Nil when `hit` holds: the shove once (heavy strikes), then the hearts through a box over his body. */
function strikeNil(self: Self, ctx: ActorContext, hit: boolean, hearts: number, push = 0, pushTicks = 1): void {
  const s = self.state;
  const p = ctx.player;
  if (!hit) return;
  if (push > 0 && !s.pushed && !p.invulnerable) {
    s.pushed = true;
    const dir = p.x === self.x ? self.facing : p.x > self.x ? 1 : -1;
    ctx.push((dir * push * TICK_HZ) / pushTicks, 0, pushTicks);
  }
  ctx.attackBox(self, relBox(self, nilBox(ctx)), hearts);
}

/** Faces Nil now (a move commits to it). */
function faceNow(self: Self, ctx: ActorContext): void {
  const dx = dxToNil(self, ctx);
  if (Math.abs(dx) > 0.05) self.facing = dx > 0 ? 1 : -1;
}

/** Starts a move: faces Nil, the glint, the tell; the token for an attack; the pool to rise from; the line's reach. */
function start(self: Self, ctx: ActorContext, move: ReaperMove): void {
  const s = self.state;
  faceNow(self, ctx);
  s.move = move;
  s.last = move;
  s.next = null;
  self.vx = 0;
  enter(s, 'windup');
  self.anim = CLIPS[move].windup;
  if (move === 'pool') s.to = pickPool(s.pools ?? [], self.x, ctx.player.x);
  else claim(self, ctx, 'melee', windupOf(move) + activeOf(move), true);
  if (move === 'line') s.span = lineSpan(ctx, self.x, self.y);
  ctx.emit({ kind: 'glint', actor: self.uid });
  const at = move === 'pool' && s.to >= 0 ? s.pools![s.to]! : self.x;
  ctx.emit({ kind: 'cue', id: `${CUE}.${move}.tell`, x: at, y: self.y - 2 });
  fx(self, ctx, `tell.${move}`);
  if (move === 'pool' && s.to >= 0) fx(self, ctx, 'bubble', at, s.floor);
}

/** Holds Nil at its distance, turns to him (slowly), then picks the next move (the Reaping Line every third). */
function idle(self: Self, ctx: ActorContext, aware: boolean): void {
  const s = self.state;
  const R = HOLLOW_REAPER;
  self.vx = 0;
  self.anim = 'idle';
  if (!aware) {
    enter(s, 'dormant');
    s.next = null;
    return;
  }
  const dx = dxToNil(self, ctx);
  if (dx * self.facing < -0.3) {
    if (++s.behind >= R.turn) {
      self.facing = self.facing > 0 ? -1 : 1;
      s.behind = 0;
      fx(self, ctx, 'turn');
    }
  } else s.behind = 0;
  const adx = Math.abs(dx);
  const ahead = dx * self.facing > 0;
  if (ahead && adx > R.keep + 0.2 && canStep(self, ctx, HALF_W, self.facing)) {
    self.vx = self.facing * R.speed;
    self.anim = 'move';
  } else if (ahead && adx < R.back && canStep(self, ctx, HALF_W, -self.facing as 1 | -1)) {
    self.vx = -self.facing * R.backSpeed;
    self.anim = 'move';
  }
  const close = near(self, ctx);
  const crowded = s.t >= R.crowd.after && close && adx <= R.crowd.dist;
  if (s.t < s.idleFor && !crowded) return;
  if (s.next === null) {
    const line = s.moves % R.lineEvery === R.lineEvery - 1;
    const canPool = (s.pools?.length ?? 0) >= 2 && pickPool(s.pools!, self.x, ctx.player.x) >= 0;
    s.next = line ? 'line' : pickMove(s.last, close, ctx.rng.next(), canPool);
  }
  // A melee move with Nil out of reach: it glides in first (while it can), then swings anyway.
  const melee = s.next === 'combo' || s.next === 'reap';
  if (melee && !close && !crowded && s.t < s.idleFor + R.close && self.vx !== 0 && Math.sign(self.vx) === self.facing) return;
  start(self, ctx, s.next);
}

/** The end of a windup: the rise from the far pool, or the strike. */
function fire(self: Self, ctx: ActorContext): void {
  const s = self.state;
  if (s.move === 'pool') {
    const pools = s.pools ?? [];
    const p = ctx.player;
    const row = Math.floor(s.floor + 0.05);
    const ok = (i: number): boolean => i >= 0 && Math.abs(pools[i]! - p.x) >= HOLLOW_REAPER.pool.clear && poolSpot(ctx, Math.floor(pools[i]!), row);
    // Re-checked as it arrives: never on Nil (he may have walked onto it) nor into a wall; else the next best, else home.
    if (!ok(s.to)) s.to = pickPool(pools, self.x, p.x);
    fx(self, ctx, 'sunk');
    if (ok(s.to)) {
      self.x = pools[s.to]!;
      self.y = s.floor;
    }
    self.vx = 0;
    self.vy = 0;
    faceNow(self, ctx);
    enter(s, 'rise');
    self.anim = 'rise';
    ctx.emit({ kind: 'cue', id: `${CUE}.pool`, x: self.x, y: self.y - 1 });
    fx(self, ctx, 'emerge');
    return;
  }
  enter(s, 'active');
  s.pushed = false;
  self.anim = CLIPS[s.move].active;
  ctx.emit({ kind: 'cue', id: `${CUE}.${s.move}`, x: self.x, y: self.y - 2 });
  fx(self, ctx, `swing.${s.move}`);
  active(self, ctx);
}

/** The live part of the combo, the reap and the Reaping Line (`s.t` = 0 on the tick it fires). */
function active(self: Self, ctx: ActorContext): void {
  const s = self.state;
  const t = s.t;
  self.vx = 0;
  self.anim = CLIPS[s.move].active;
  if (s.move === 'combo') {
    const C = HOLLOW_REAPER.combo;
    C.hits.forEach((h, i) => {
      if (t >= h && t < h + C.stepTicks && canStep(self, ctx, HALF_W, self.facing)) self.vx = self.facing * C.step;
      if (t === h) {
        fx(self, ctx, `slash${i}`);
        if (i > 0) ctx.emit({ kind: 'cue', id: `${CUE}.combo`, x: self.x, y: self.y - 2 });
      }
      if (t >= h && t < h + C.hitTicks) ctx.attackBox(self, C.box, C.hearts);
    });
  } else if (s.move === 'reap') {
    const P = HOLLOW_REAPER.reap;
    if (t === P.hitFrom) {
      ctx.emit({ kind: 'shake', trauma: P.shake });
      ctx.emit({ kind: 'cue', id: `${CUE}.reap.impact`, x: self.x + self.facing * P.bite, y: self.y - 0.2 });
      fx(self, ctx, 'strike', self.x + self.facing * P.bite, self.y);
    }
    if (t >= P.hitFrom && t < P.hitFrom + P.hitTicks) strikeNil(self, ctx, over(worldBox(self, P.box), nilBox(ctx)), P.hearts, P.push, P.pushTicks);
  } else if (s.move === 'line') {
    const L = HOLLOW_REAPER.line;
    if (t === L.hitFrom) {
      ctx.emit({ kind: 'shake', trauma: L.shake });
      ctx.emit({ kind: 'cue', id: `${CUE}.line.impact`, x: self.x, y: s.floor - 0.3 });
      for (let x = s.span[0] + 0.5; x < s.span[1]; x += 1) fx(self, ctx, 'sweep', x, s.floor, x < self.x ? -1 : 1);
    }
    if (t >= L.hitFrom && t < L.hitFrom + L.hitTicks) strikeNil(self, ctx, over(lineBox(s), nilBox(ctx)), L.hearts, L.push, L.pushTicks);
  }
  if (t + 1 >= activeOf(s.move)) {
    // The strike is done: the token goes back (another heavy may start in its punish window).
    release(self, ctx);
    self.vx = 0;
    enter(s, 'recover');
    self.anim = CLIPS[s.move].recover;
  }
}

/** The windup: still, committed; the glint 6 ticks before the strike; the pool's bubbles; the line drawn out on the floor. */
function windup(self: Self, ctx: ActorContext): void {
  const s = self.state;
  const t = s.t;
  self.vx = 0;
  self.anim = CLIPS[s.move].windup;
  if (s.move === 'pool') {
    const at = s.to >= 0 ? s.pools![s.to]! : null;
    if (at !== null && t % 12 === 0) fx(self, ctx, 'bubble', at, s.floor);
    if (t === glintOf('pool')) fx(self, ctx, 'glint.pool', at ?? self.x, s.floor);
  } else {
    if (t === glintOf(s.move)) fx(self, ctx, `glint.${s.move}`);
    if (s.move === 'line') {
      const L = HOLLOW_REAPER.line;
      // The floor line runs out from under it to both walls, then pulses: the shape before it hurts.
      if (t <= L.draw && t % L.mark === 0) {
        const f = t / L.draw;
        for (const dir of [-1, 1] as const) {
          const end = dir < 0 ? s.span[0] + 0.25 : s.span[1] - 0.25;
          fx(self, ctx, 'mark', self.x + (end - self.x) * f, s.floor, dir);
        }
      } else if (t > L.draw && t % 12 === 0) for (let x = s.span[0] + 0.5; x < s.span[1]; x += 2) fx(self, ctx, 'pulse', x, s.floor, x < self.x ? -1 : 1);
    }
  }
  if (t >= windupOf(s.move)) fire(self, ctx);
}

export const HOLLOW_REAPER_BRAIN: EnemyBrain<ReaperState> = {
  init: (self) => ({
    mem: newAwareness(), stage: 'intro', t: 0, move: 'combo', last: null, next: null, moves: 0, idleFor: HOLLOW_REAPER.idle[1], behind: 0,
    pools: null, floor: self.y, to: -1, span: [self.x - 1, self.x + 1], pushed: false,
  }),
  tick(self, ctx) {
    const s = self.state;
    const R = HOLLOW_REAPER;
    const aware = sense(self, s.mem, ctx, R.aware, R.eye);
    if (s.pools === null && self.onGround) {
      s.floor = self.y;
      s.pools = findPools(ctx, self.x, self.y);
    }
    // The pools, redrawn by the view (a calm shimmer of ink on the cloud).
    if (s.pools && s.stage !== 'dormant' && ctx.tick % R.pool.every === 0) for (const x of s.pools) fx(self, ctx, 'pool', x, s.floor, 1);
    s.t++;
    switch (s.stage) {
      case 'intro':
        self.vx = 0;
        self.anim = 'rise';
        if (s.t === 1) {
          ctx.emit({ kind: 'cue', id: `${CUE}.intro`, x: self.x, y: self.y - 2 });
          fx(self, ctx, 'emerge');
        }
        if (s.t >= R.intro) {
          enter(s, aware ? 'idle' : 'dormant');
          if (aware) faceNow(self, ctx);
        }
        return;
      case 'dormant':
        self.vx = 0;
        self.anim = 'idle';
        if (aware) {
          enter(s, 'idle');
          s.idleFor = R.idle[1];
          faceNow(self, ctx);
        }
        return;
      case 'idle':
        return idle(self, ctx, aware);
      case 'windup':
        return windup(self, ctx);
      case 'active':
        return active(self, ctx);
      case 'rise':
        self.vx = 0;
        self.anim = 'rise';
        if (s.t >= R.pool.rise) {
          s.moves++;
          enter(s, 'idle');
          s.idleFor = ctx.rng.int(R.idle[0], R.idle[1]);
        }
        return;
      case 'recover': {
        self.vx = 0;
        self.anim = CLIPS[s.move].recover;
        if (s.move === 'reap' && s.t === 40) fx(self, ctx, 'haul', self.x + self.facing * R.reap.bite, self.y);
        if (s.t >= R[s.move as Strike].recover) {
          s.moves++;
          enter(s, 'idle');
          s.idleFor = ctx.rng.int(R.idle[0], R.idle[1]);
        }
      }
    }
  },
  onHit(_self, hit) {
    // Committed: a hit never cancels a windup (and an L foe takes no knockback or stun).
    return hit.damage;
  },
  onDeath(self, ctx) {
    self.anim = 'death';
    release(self, ctx);
  },
};

export const HOLLOW_REAPER_DEF: EnemyDef<ReaperState> = {
  id: 'hollow-reaper',
  name: 'Hollow Reaper',
  suit: 'S',
  role: 'elite',
  size: 'L',
  // The roster's 150 (BIBLE §13.1); tune recoveries and idles before HP (boss-design).
  hp: 150,
  contactDamage: 1,
  gold: 6,
  // The robe and hood (the roster's 64×72 is the silhouette with the wings, crown and scythe, which never hurt by contact).
  hitbox: { x: -14, y: -62, w: 28, h: 62 },
  knockback: 0,
  threat: 8,
  brain: HOLLOW_REAPER_BRAIN,
  view: {
    // `assets/spades/grids/spades-hollow-reaper.grid.ts`: 176×120 frames, the hem's lowest tatters on the bottom row,
    // the body's centre on the frame's centre column. The rates fit the brain (120 Hz): each windup reaches its glint
    // frame on the brain's glint tick; the strikes show the blade in front by the tick it goes live and end inside
    // their active ticks; the sink is under by tick 56; the rise up by 30 (of 36; the intro's 48); the death fits 40.
    sheet: 'spades-hollow-reaper',
    anims: {
      idle: { frames: 6, fps: 6 },
      move: { frames: 6, fps: 8 },
      // The combo: the scythe drawn back over its shoulder (8 frames, the glint on the last at 60); two slashes (10 @ 24).
      windup: { frames: 8, fps: (7 * TICK_HZ) / HOLLOW_REAPER.combo.glintAt, loop: false },
      attack: { frames: 10, fps: 24, loop: false },
      recover: { frames: 6, fps: 8 },
      // The reap: risen, the scythe overhead (10, the glint at 78); down into the cloud (6 @ 40); stuck (6 over 1 s).
      reapWindup: { frames: 10, fps: (9 * TICK_HZ) / HOLLOW_REAPER.reap.glintAt, loop: false },
      reap: { frames: 6, fps: 40, loop: false },
      stuck: { frames: 6, fps: (5 * TICK_HZ) / 100, loop: false },
      // The Reaping Line: lifted, the scythe low behind (10, the glint at 90); the sweep along the floor (6 @ 30).
      lineWindup: { frames: 10, fps: (9 * TICK_HZ) / HOLLOW_REAPER.line.glintAt, loop: false },
      line: { frames: 6, fps: 30, loop: false },
      // Into the ink (8, under by 56) and out of it (6, up by 30); the pools' shimmer (8 @ 8, the view's flipbook).
      sink: { frames: 8, fps: (7 * TICK_HZ) / 56, loop: false },
      rise: { frames: 6, fps: (5 * TICK_HZ) / 30, loop: false },
      hurt: { frames: 2, fps: 14, loop: false },
      death: { frames: 6, fps: 18, loop: false },
    },
    // No `glow`: the framework seats it at a fixed point of the hitbox (Request #12) and keeps it lit through the sink;
    // the crimson eyes, the pearl crown and the blade's edge are drawn lit (§12.7), the view adds the flares.
  },
};
