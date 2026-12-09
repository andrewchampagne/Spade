/**
 * The run (DESIGN_BIBLE §4, §11; `RunState` in src/schema/run.ts): the factory, drawing, tiers and the small
 * gold and heart helpers every system shares. Plain data plus pure functions; RNG streams live beside the run
 * (`runStreams`) so the state stays serialisable.
 */
import { RngStreams } from '../core/rng.ts';
import type { BoonId, CardId, DeckState, RunState, WeaponId } from '../schema/index.ts';
import { claimBoon } from './boons.ts';
import { countsTowardN } from './cards.ts';
import { drawCard, insertRules, newDeck, rollVoidOrder, tierOf } from './deck/deck.ts';
import { DECK, HEARTS } from './tuning.ts';

export interface NewRunOptions {
  /** A fresh profile: the RULES card goes on top (§4.4). */
  rules?: boolean;
  /** Debug: starting boons, weapon, hearts, gold, tier (`?tier=2` starts at n = 18). */
  boons?: readonly BoonId[];
  weapon?: WeaponId;
  hearts?: number;
  gold?: number;
  tier?: 1 | 2 | 3;
  /** The deck the table already shuffled (the run starts at the first draw, §4.1); default: a fresh deck. */
  deck?: DeckState;
}

export function runStreams(seed: number): RngStreams {
  return new RngStreams(seed >>> 0);
}

export function newRun(seed: number, streams: RngStreams, opts: NewRunOptions = {}): RunState {
  const deck = opts.deck ?? newDeck(streams);
  if (opts.rules) insertRules(deck);
  const maxHearts = HEARTS.start;
  const run: RunState = {
    seed: seed >>> 0,
    deck,
    n: opts.tier ? (opts.tier - 1) * DECK.tierSize : 0,
    hearts: Math.max(1, Math.min(opts.hearts ?? maxHearts, maxHearts)),
    maxHearts,
    gold: Math.max(0, opts.gold ?? 0),
    boons: [],
    boonLevels: {},
    gems: 0,
    slots: { q: null, e: null },
    weapon: opts.weapon ?? 'edge',
    potions: 0,
    deathDefiance: false,
    raUsed: false,
    charms: 0,
    voidOrder: [],
    voidIndex: 0,
    shop: null,
    stats: { kills: 0, goldEarned: 0, heartsLost: 0, levelsCleared: 0, ticks: 0 },
    flags: {},
  };
  // Debug starting boons claim in order, as if bought (a third Q/E active swaps out the first).
  for (const id of opts.boons ?? []) claimBoon(run, id);
  return run;
}

/** Draws the top card and counts it toward n (Aces and Jokers count; RULES and Void don't). */
export function drawNext(run: RunState): CardId | null {
  const id = drawCard(run.deck);
  if (id && countsTowardN(id)) run.n++;
  return id;
}

/** 0–2 for the HP multiplier; the HUD shows 1–3. */
export function tier(run: RunState): 0 | 1 | 2 {
  return tierOf(run.n);
}

/** Rolls the Void hand once the deck is empty (§4.6). */
export function startVoid(run: RunState, streams: RngStreams): void {
  if (run.voidOrder.length === 0) run.voidOrder = rollVoidOrder(streams);
  run.voidIndex = 0;
}

/** Adds gold earned (counted for the summary). */
export function earnGold(run: RunState, amount: number): number {
  const g = Math.max(0, Math.round(amount));
  run.gold += g;
  run.stats.goldEarned += g;
  return g;
}

/** Spends gold if there is enough; returns false otherwise. */
export function spendGold(run: RunState, amount: number): boolean {
  if (run.gold < amount) return false;
  run.gold -= amount;
  return true;
}

/** Heals up to max; returns the hearts actually gained. */
export function heal(run: RunState, hearts: number): number {
  const before = run.hearts;
  run.hearts = Math.min(run.maxHearts, run.hearts + Math.max(0, hearts));
  return run.hearts - before;
}

/** Raises max hearts (cap 14); returns the hearts actually added. */
export function addMaxHeart(run: RunState, n = 1): number {
  const before = run.maxHearts;
  run.maxHearts = Math.min(HEARTS.cap, run.maxHearts + n);
  return run.maxHearts - before;
}

export function hasBoon(run: RunState, id: BoonId): boolean {
  return run.boons.includes(id);
}
