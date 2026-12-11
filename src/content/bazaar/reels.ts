/**
 * The reels' timing and strips (DESIGN_BIBLE §7.3, §9.3; P3-BZ-T01, T03), pure so the tests can pin them.
 * Fool's Fortune: three reels of boon emblems stop at 1.6, 2.2 and 2.8 s, all on the result (drawn first by
 * `src/sim/shop.ts`); on a dud reel 3 eases onto the priciest eligible boon, hangs there, then slips one symbol on to
 * the result (the tease). Strips are deterministic (no RNG: the result is already decided).
 */
import { BOONS, boon } from '../../sim/boons.ts';
import type { BoonId, WeaponId } from '../../schema/index.ts';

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

// ── The Prism Reel (DESIGN_BIBLE §7.3; P3-BZ-T03) ───────────────────────────────────────────────────────────────

/** The four suit sigils and the Joker's mask in reel order, and each weapon's (§7.2; the Razor Deck is the Joker's). */
export type Sigil = 'spade' | 'club' | 'diamond' | 'heart' | 'joker';
export const SIGILS: readonly Sigil[] = ['spade', 'club', 'diamond', 'heart', 'joker'];
export const WEAPON_SIGIL: Readonly<Record<WeaponId, Sigil>> = { edge: 'spade', hammer: 'club', shotgun: 'diamond', staff: 'heart', cards: 'joker' };

export const PRISM = {
  /** Full speed until `fast`, easing to a stop just past the result by `slow`, settling back onto it by `land` (s). */
  fast: 1.0,
  slow: 2.1,
  land: 2.4,
  /** The old weapon shatters into card shards from `land` for `shatter` s. */
  shatter: 0.6,
  /** The overlay closes (the dive begins) at `close`. */
  close: 3.4,
  /** Holding Space plays the reel this much faster. */
  hold: 2,
  /** Symbols on the strip (the result is at `len − 2`), and how far past it the slowing reel coasts. */
  len: 24,
  overshoot: 0.3,
} as const;

/** The strip: the five sigils cycling, arranged so `len − 2` is the result. */
export function prismStrip(to: WeaponId): Sigil[] {
  const n = SIGILS.length;
  const target = SIGILS.indexOf(WEAPON_SIGIL[to]);
  const off = (target - (PRISM.len - 2)) % n;
  return Array.from({ length: PRISM.len }, (_, k) => SIGILS[(((k + off) % n) + n) % n]!);
}

/**
 * The reel's position (symbols) at time t: constant speed v to `fast`, then a linear deceleration to rest at
 * `result + overshoot` by `slow`, then a smoothstep back onto the result by `land`. v = (result + overshoot) / (fast +
 * (slow − fast) / 2), so the motion is continuous in position and speed through the first two phases.
 */
export function prismOffset(t: number, len: number = PRISM.len): number {
  const target = len - 2;
  const T = PRISM.slow - PRISM.fast;
  const v = (target + PRISM.overshoot) / (PRISM.fast + T / 2);
  if (t <= 0) return 0;
  if (t < PRISM.fast) return v * t;
  if (t < PRISM.slow) {
    const u = t - PRISM.fast;
    return v * PRISM.fast + v * u - (v / (2 * T)) * u * u;
  }
  const u = clamp((t - PRISM.slow) / (PRISM.land - PRISM.slow));
  return target + PRISM.overshoot * (1 - u * u * (3 - 2 * u));
}
