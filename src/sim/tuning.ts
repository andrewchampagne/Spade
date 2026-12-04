/**
 * The game's numbers, each citing its DESIGN_BIBLE §. Once a number is here, the code owns it: tuning
 * changes are logged in PROGRESS.md decisions, not re-edited into the bible. Pure data.
 * Time is in ticks at 120 Hz unless the name says seconds.
 */
export const TICK_HZ = 120;
/** Seconds → ticks (rounded). */
export const secs = (s: number): number => Math.round(s * TICK_HZ);

/** §4.5: the deck and its tiers. */
export const DECK = {
  size: 54,
  /** Cards per HP tier; `tier = floor((n − 1) / 18)`. */
  tierSize: 18,
  /** Enemy and court HP multiplier per tier. */
  hpMults: [1.0, 1.5, 2.0] as const,
  /** Each 2–10 rolls holo at build (≈ 7 per run). */
  holoChance: 0.2,
  /** Norns moves this many cards to the top. */
  nornsCards: 3,
} as const;

/** §2.1, §3.3: Nil's hearts. */
export const HEARTS = {
  start: 10,
  cap: 14,
} as const;

/** §11.1: gold. */
export const GOLD = {
  /** Number card clear: `base + perRank × r` (9 … 25). */
  numberClearBase: 5,
  numberClearPerRank: 2,
  /** Court clear gold, and the court's heal. */
  courtClear: { J: 35, Q: 40, K: 45 } as const,
  courtHeal: 1,
  kill: 1,
  eliteKill: 3,
  seal: 1,
  /** Urns: 2–5 gold each. */
  urnMin: 2,
  urnMax: 5,
} as const;

/** §8.2: Fafnir multiplies level-clear gold, then adds. */
export const FAFNIR = { mult: 1.4, add: 5 } as const;

/** §10: the Ace sanctum. */
export const SANCTUM = {
  /** Fountain heal (to max), one use; at full it is not used up. */
  fountainHeal: 5,
  /** Chest purse `base + perTier × tier` (tier 0–2), plus one random eligible ware; none eligible: +fallback. */
  chestBase: 80,
  chestPerTier: 20,
  chestFallbackGold: 40,
} as const;

/** §4.6: each Void boss win heals. */
export const VOID = { winHeal: 3 } as const;

/** §9.2: ware caps. */
export const WARES = {
  maxPotions: 2,
  maxStrength: 3,
  /** +10% damage per Strength Draught. */
  strengthBonus: 0.1,
  tonicHeal: 3,
} as const;

/** §4.2 (the demo's timings, DEMO_FACTS), §17.2: flow timers in ticks. Space-hold runs table timers ×3. */
export const FLOW = {
  flip: secs(0.7),
  autoFlip: secs(0.62),
  banner: secs(1.5),
  dive: secs(1.05),
  dissolve: secs(0.3),
  cameraEase: secs(0.6),
  tally: secs(1.7),
  pullOut: secs(0.95),
  nextCard: secs(0.35),
  deathToSummary: secs(1.6),
  spaceHoldScale: 3,
} as const;
