/**
 * The Weald's warband (P3-DI-T27; the user, 2026-12-07: "i want the feel of the diamonds to be different from the
 * clubs, more fast paced action. reflect that in combat ... i want to be fighting multiple enemies at once"). What
 * every ♦ brain shares:
 *
 * - **Tempo** (`WEALD`): the band sees Nil from across the open field and comes at him fast, with short gaps between
 *   attacks. Windups stay ≥ 54 ticks with their glint (BIBLE §1.2 rule 3): the pace comes from closing speed and
 *   short cooldowns, never from shorter tells.
 * - **Attack tokens** (`claim`): at most `WEALD.melee` melee attacks (and `WEALD.ranged` shots) are in flight at once,
 *   and no two in a pool start within `WEALD.stagger` ticks of each other, so a crowd attacks in a quick, readable
 *   rhythm (one glint, then the next) instead of all at once. A foe without a token keeps its spacing and presses
 *   again a moment later. The Elite claims by right (`force`): while he attacks, his escorts wait their turn.
 * - **Dropping in** (`canDrop`): foot soldiers chasing Nil jump down off a ledge to reach him (BIBLE §13.1's "never
 *   walk off ledges unless designed to": the Weald's are), so a band on the walls and scaffolds converges on him.
 *
 * One board per level, keyed weakly by the level's `ActorContext` (the actor runtime builds one per level, the test
 * rig one per rig). Deterministic: the board only sees the brains' calls, in the runtime's fixed actor order. Pure.
 */
import type { Actor, ActorContext } from '../../../schema/index.ts';
import { secs } from '../../../sim/tuning.ts';

/** The Weald's tempo (starting values, P3-DI-T27; the code owns them, tuning is logged in the progress file). */
export const WEALD = {
  /** Aware ranges (tiles): §13.1's 6 / 10 / 14, widened for the open field. */
  awareCrawler: 9,
  aware: 13,
  awareElite: 16,
  /** Between attacks: BIOME_KIT §5's 2.5 s, cut for the Weald's pace. */
  cooldown: secs(1.2),
  /** Attacks in flight at once around Nil, by pool. */
  melee: 2,
  ranged: 2,
  /** Ticks between two attack starts in one pool (two glints never land on the same beat). */
  stagger: 20,
  /** A chasing foot soldier drops off a ledge to Nil when he is this much lower (tiles) and within this far. */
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
 * A foe that already holds a token keeps it (extended). `force` (the Elite) always gets one, and still counts.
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
    if (n >= WEALD[pool] || now - b.last[pool] < WEALD.stagger) return false;
  }
  b.holds.push({ uid: self.uid, pool, until: now + ticks });
  b.last[pool] = now;
  return true;
}

/** Gives a token back early (a spoiled windup, a death). */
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
 * May a grounded foe chasing Nil step off the ledge in front of it? Only toward a lower Nil (`WEALD.drop`), with no
 * wall in the way and ground (solid or a one-way top) within `depth` tiles under the leading foot.
 */
export function canDrop(self: Actor<unknown>, ctx: ActorContext, halfW: number, dir: 1 | -1): boolean {
  const p = ctx.player;
  if (!self.onGround || p.y - self.y < WEALD.drop.below || Math.abs(p.x - self.x) > WEALD.drop.near) return false;
  if ((p.x - self.x) * dir < 0) return false;
  const tx = Math.floor(self.x + dir * (halfW + 0.06));
  const ty = Math.floor(self.y - 0.5);
  if (ctx.solid(tx, ty) || ctx.solid(tx, ty - 1)) return false;
  const foot = Math.floor(self.y + 0.05);
  for (let d = 0; d < WEALD.drop.depth; d++) if (ctx.ground(tx, foot + d)) return true;
  return false;
}
