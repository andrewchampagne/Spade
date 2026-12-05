/**
 * The reels' timing and strips (DESIGN_BIBLE §7.3, §9.3; P3-BZ-T01, T03), pure so the tests can pin them.
 * Fool's Fortune: three reels of boon emblems stop at 1.6, 2.2 and 2.8 s, all on the result (drawn first by
 * `src/sim/shop.ts`); on a dud reel 3 eases onto the priciest eligible boon, hangs there, then slips one symbol on to
 * the result (the tease). Strips are deterministic (no RNG: the result is already decided).
 */
import { BOONS, boon } from '../../sim/boons.ts';
import type { BoonId } from '../../schema/index.ts';

export const FORTUNE = {
  /** Each reel's landing (s). */
  stops: [1.6, 2.2, 2.8] as const,
  /** The tease: reel 3 rests on the priciest boon from `hold` and slips to the result from `slip`. */
  hold: 2.45,
  slip: 2.62,
  /** Everything has landed. */
  done: 2.8,
  /** Symbols each reel passes before its stop. */
  spins: [14, 20, 26] as const,
} as const;

const IDS: readonly BoonId[] = BOONS.map((b) => b.id);

/**
 * The tease (§9.3): the priciest boon that could have come up (not owned before the pull; the result counts),
 * or null when that is the result itself. `owned` is Nil's boons after the pull (the result included).
 */
export function teaseFor(result: BoonId, owned: readonly BoonId[]): BoonId | null {
  const pool = IDS.filter((id) => id === result || !owned.includes(id));
  const top = pool.reduce((a, b) => (boon(b).price > boon(a).price ? b : a), result);
  return top === result ? null : top;
}

/** Reel i's strip: `spins[i]` emblems cycling the deck of boons, then the result (and a filler under it). */
export function fortuneStrips(result: BoonId, tease: BoonId | null): BoonId[][] {
  return FORTUNE.spins.map((n, i) => {
    const s: BoonId[] = [];
    for (let k = 0; k < n; k++) s.push(IDS[(k * 5 + i * 3) % IDS.length]!);
    if (i === 2 && tease) s[n - 1] = tease;
    s.push(result, IDS[(n + i) % IDS.length]!);
    return s;
  });
}

const easeOut = (u: number): number => 1 - (1 - u) ** 2.4;
const clamp = (u: number): number => Math.max(0, Math.min(1, u));

/** How far (in symbols, fractional) reel i has turned at time t; it ends on `len − 2` (the result). */
export function reelOffset(i: number, t: number, len: number, tease: boolean): number {
  const target = len - 2;
  const stop = FORTUNE.stops[i] ?? FORTUNE.done;
  if (!tease) return target * easeOut(clamp(t / stop));
  if (t < FORTUNE.hold) return (target - 1) * easeOut(clamp(t / FORTUNE.hold));
  if (t < FORTUNE.slip) return target - 1;
  const u = clamp((t - FORTUNE.slip) / (stop - FORTUNE.slip));
  return target - 1 + u * u * (3 - 2 * u);
}
