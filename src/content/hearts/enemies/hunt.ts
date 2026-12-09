/**
 * The Heartwood's hunt (P3-HE-T03; the user, 2026-12-09: "make sure the enemies have clean visuals and are mostly beast
 * focused. they move quick and are large"). What every ♥ beast brain shares:
 *
 * - **Tempo** (`HUNT`): the beasts see Nil down the long forest floors and come at him fast, with short gaps between
 *   attacks. Windups stay ≥ 54 ticks with their glint (BIBLE §1.2 rule 3): the pace comes from closing speed and short
 *   cooldowns, never from shorter tells.
 * - **Attack tokens** (`claim`): at most `HUNT.melee` melee attacks (and `HUNT.ranged` shots) are in flight at once, and
 *   no two in a pool start within `HUNT.stagger` ticks of each other, so a pack strikes one glint at a time instead of
 *   all at once. A beast without a token keeps its distance and presses again a moment later. An Elite claims by right
 *   (`force`).
 * - **Dropping in** (`canDrop`): a beast running Nil down jumps off a ledge to reach a lower Nil (BIBLE §13.1's "never
 *   walk off ledges unless designed to": the Heartwood's are).
 *
 * One board per level, keyed weakly by the level's `ActorContext` (the actor runtime builds one per level, the test rig
 * one per rig). Deterministic: the board only sees the brains' calls, in the runtime's fixed actor order. Pure.
 */
import type { Actor, ActorContext } from '../../../schema/index.ts';
import { secs } from '../../../sim/tuning.ts';

/** The hunt's tempo (starting values, P3-HE-T03; the code owns them, tuning is logged in the progress file). */
export const HUNT = {
  /** Aware ranges (tiles): §13.1's 6 / 10 / 14, widened for the long, flat forest floors. */
  awareCrawler: 9,
  aware: 12,
  awareElite: 16,
  /** Between attacks: BIOME_KIT §5's 2.5 s, cut for the beasts' pace. */
  cooldown: secs(1.1),
  /** Attacks in flight at once around Nil, by pool. */
  melee: 2,
  ranged: 2,
  /** Ticks between two attack starts in one pool (two glints never land on the same beat). */
  stagger: 24,
  /** A beast running Nil down drops off a ledge when he is this much lower (tiles) and within this far. */
  drop: { below: 1.5, near: 7, depth: 7 },
} as const;

export type Pool = 'melee' | 'ranged';

interface Hold {
  readonly uid: number;
  pool: Pool;
  until: number;
}

interface Board {
  readonly holds: Hold[];
  readonly last: Record<Pool, number>;
}

const boards = new WeakMap<ActorContext, Board>();

function boardOf(ctx: ActorContext): Board {
  let b = boards.get(ctx);
  if (!b) {
    b = { holds: [], last: { melee: -1e9, ranged: -1e9 } };
    boards.set(ctx, b);
  }
  return b;
}

/**
 * Asks for an attack token in `pool` for the next `ticks` (the windup plus the strike). True: start the attack now.
 * A beast that already holds a token keeps it (extended). `force` (an Elite) always gets one, and still counts.
 */
export function claim(self: Actor<unknown>, ctx: ActorContext, pool: Pool, ticks: number, force = false): boolean {
  const b = boardOf(ctx);
  const now = ctx.tick;
  for (let i = b.holds.length - 1; i >= 0; i--) if (b.holds[i]!.until <= now) b.holds.splice(i, 1);
  const mine = b.holds.find((h) => h.uid === self.uid);
  if (mine) {
    mine.until = Math.max(mine.until, now + ticks);
    mine.pool = pool;
    return true;
  }
  if (!force) {
    let n = 0;
    for (const h of b.holds) if (h.pool === pool) n++;
    if (n >= HUNT[pool] || now - b.last[pool] < HUNT.stagger) return false;
  }
  b.holds.push({ uid: self.uid, pool, until: now + ticks });
  b.last[pool] = now;
  return true;
}

/** Gives a token back early (a spoiled windup, the end of an attack, a death). */
export function release(self: Actor<unknown>, ctx: ActorContext): void {
  const b = boards.get(ctx);
  if (!b) return;
  const i = b.holds.findIndex((h) => h.uid === self.uid);
  if (i >= 0) b.holds.splice(i, 1);
}

/** True while `self` holds a token (tests, and brains that hold one across stages). */
export function holding(self: Actor<unknown>, ctx: ActorContext): boolean {
  const b = boards.get(ctx);
  return !!b && b.holds.some((h) => h.uid === self.uid && h.until > ctx.tick);
}

/**
 * May a grounded beast running Nil down step off the ledge in front of it? Only toward a lower Nil (`HUNT.drop`), with
 * no wall in the way and ground (solid or a one-way top) within `depth` tiles under the leading foot.
 */
export function canDrop(self: Actor<unknown>, ctx: ActorContext, halfW: number, dir: 1 | -1): boolean {
  const p = ctx.player;
  if (!self.onGround || p.y - self.y < HUNT.drop.below || Math.abs(p.x - self.x) > HUNT.drop.near) return false;
  if ((p.x - self.x) * dir < 0) return false;
  const tx = Math.floor(self.x + dir * (halfW + 0.06));
  const ty = Math.floor(self.y - 0.5);
  if (ctx.solid(tx, ty) || ctx.solid(tx, ty - 1)) return false;
  const foot = Math.floor(self.y + 0.05);
  for (let d = 0; d < HUNT.drop.depth; d++) if (ctx.ground(tx, foot + d)) return true;
  return false;
}

/** A spawned actor carries its entity props (`ActorRecord.props`); brains see them through this narrow view. */
export const propsOf = (self: object): Readonly<Record<string, unknown>> =>
  'props' in self ? ((self as { props?: Record<string, unknown> }).props ?? {}) : {};

/** The patrol range from the placement prop `patrol` (tiles), else `fallback`. */
export function patrolRange(self: object, fallback: number): number {
  const p = propsOf(self)['patrol'];
  return typeof p === 'number' && p > 0 ? p : fallback;
}

/**
 * The ground under (x, from y down to `depth` tiles below): the feet y of the first standable tile top, or null.
 * Beasts aim their leaps at the floor under Nil, not at his feet in the air.
 */
export function groundBelow(ctx: ActorContext, x: number, y: number, depth: number): number | null {
  const tx = Math.floor(x);
  const y0 = Math.floor(y - 0.05);
  if (ctx.solid(tx, y0)) return null;
  for (let ty = y0 + 1; ty <= y0 + 1 + depth; ty++) if (ctx.ground(tx, ty)) return ty;
  return null;
}
