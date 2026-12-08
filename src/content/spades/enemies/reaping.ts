/**
 * The reaping (P3-SP-T03; progress/P3-SPADES.md "The reaping"; the user, 2026-12-07: "i want these levels to be mostly
 * heavy hitters ... lots of smooth characters, and fair course design"). ♦ is a fast warband; ♠ is the opposite: few,
 * big, deliberate hitters. What every ♠ brain shares:
 *
 * - **Tempo** (`REAPING`): slow movers that see Nil at §13.1's ranges (a touch wider for crawlers), long windups (60–96
 *   ticks, the glint on the attacking part from ≈ 6 ticks before the strike), real recoveries (the punish) and ≈ 2 s
 *   between attacks. You choose when to engage.
 * - **One heavy at a time** (`claim`): at most `REAPING.melee` melee windup/strike and `REAPING.ranged` throw in flight
 *   around Nil, and no two starts in a pool within `REAPING.stagger` ticks, so two big swings never land on the same
 *   beat. A foe without a token holds its ground just out of reach and tries again a moment later. The Elite claims by
 *   right (`force`). Light foes (Inklings, inklets) never take tokens.
 * - No ledge-dropping: ♠ foes keep to their own floor (BIBLE §13.1).
 *
 * One board per level, keyed weakly by the level's `ActorContext` (the actor runtime builds one per level, the test rig
 * one per rig). Deterministic: the board only sees the brains' calls, in the runtime's fixed actor order. Pure.
 */
import type { Actor, ActorContext } from '../../../schema/index.ts';
import { secs } from '../../../sim/tuning.ts';

/** The reaping's tempo (starting values, P3-SP-T03; the code owns them, tuning is logged in the progress file). */
export const REAPING = {
  /** Aware ranges (tiles): §13.1's 6 / 10 / 14, crawlers a tile wider on the open cloud floors. */
  awareCrawler: 7,
  aware: 10,
  awareElite: 14,
  /** Between attacks (BIOME_KIT §5's 2.5 s, a little quicker: the punish window already gives Nil his turn). */
  cooldown: secs(2),
  /** Attacks in flight at once around Nil, by pool. */
  melee: 1,
  ranged: 1,
  /** Ticks between two attack starts in one pool. */
  stagger: 40,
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
    if (n >= REAPING[pool] || now - b.last[pool] < REAPING.stagger) return false;
  }
  b.holds.push({ uid: self.uid, pool, until: now + ticks });
  b.last[pool] = now;
  return true;
}

/** Gives a token back early (the strike landed, a spoiled windup, a death). */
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
