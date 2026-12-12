/**
 * The deck (DESIGN_BIBLE §4.5; ARCHITECTURE §13): ported from the demo's `deck.ts`, with v1's causal shuffle
 * (`shuffle`, `previewRiffleCut`), v2 ids and the Void order. Index 0 of `draw` is the top.
 * The RNG owns the order; the table's physics only animates it. Every choice comes from the `deck` stream,
 * except the Void order (`void`). Pure.
 */
import type { RngStreams, Rng } from '../../core/rng.ts';
import type { CardId, DeckState, VoidCardId } from '../../schema/index.ts';
import { allSuitedCards, parseCard } from '../cards.ts';
import { DECK } from '../tuning.ts';

export type ShuffleKind = 'riffle' | 'wash';

export interface RiffleResult {
  /** The top packet holds draw[0..cut). */
  readonly cut: number;
  /** Drops from the bottom up: 'T' from the top packet, 'B' from the bottom one (the table's choreography). */
  readonly drops: readonly ('T' | 'B')[];
}

/** 54 cards with each one's holo rolled (every card, the user 2026-12-10), in a seeded Fisher–Yates order. */
export function newDeck(streams: RngStreams): DeckState {
  const rng = streams.get('deck');
  const draw: CardId[] = [...allSuitedCards(), 'JK1', 'JK2'];
  const holo = draw.filter(() => rng.chance(DECK.holoChance));
  rng.shuffle(draw);
  return { draw, discard: [], current: null, holo, nextLoki: 1, shuffles: 0 };
}

export function isHolo(deck: DeckState, id: CardId): boolean {
  return deck.holo.includes(id);
}

/**
 * Gilbert–Shannon–Reeds riffle: cut ~ Binomial(n, ½); with a and b cards left in the packets the next card
 * drops from the top packet with probability a / (a + b).
 */
export function riffleShuffle(deck: DeckState, rng: Rng, forcedCut?: number): RiffleResult {
  const cards = deck.draw;
  const cut = forcedCut ?? rng.binomial(cards.length, 0.5);
  const top = cards.slice(0, cut);
  const bottom = cards.slice(cut);
  let a = top.length;
  let b = bottom.length;
  const pile: CardId[] = [];
  const drops: ('T' | 'B')[] = [];
  while (a + b > 0) {
    if (rng.next() < a / (a + b)) {
      pile.push(top[--a]!);
      drops.push('T');
    } else {
      pile.push(bottom[--b]!);
      drops.push('B');
    }
  }
  pile.reverse();
  deck.draw = pile;
  return { cut, drops };
}

/** A full seeded Fisher–Yates of the draw pile. */
export function washShuffle(deck: DeckState, rng: Rng): void {
  rng.shuffle(deck.draw);
}

/** One shuffle as the table does it: re-mix `deck` with the shuffle count (so shuffling feels causal), then shuffle. */
export function shuffle(deck: DeckState, streams: RngStreams, kind: ShuffleKind): RiffleResult | null {
  const n = deck.shuffles + 1;
  const rng = streams.remix('deck', kind === 'riffle' ? n : n + 100);
  deck.shuffles = n;
  if (kind === 'riffle') return riffleShuffle(deck, rng);
  washShuffle(deck, rng);
  return null;
}

/** The cut the next riffle will draw, without drawing it (the table splits the deck there while the player drags). */
export function previewRiffleCut(deck: DeckState, streams: RngStreams): number {
  return streams.peekRemix('deck', deck.shuffles + 1).binomial(deck.draw.length, 0.5);
}

/** Puts the RULES card on top (a fresh profile, §4.4). Never twice. */
export function insertRules(deck: DeckState): void {
  if (!deck.draw.includes('RULES')) deck.draw.unshift('RULES');
}

/** Takes the top card into `current`. Counting n is the run's job (`drawNext` in run.ts). */
export function drawCard(deck: DeckState): CardId | null {
  const id = deck.draw.shift() ?? null;
  deck.current = id;
  return id;
}

/** Moves the current card to the discard pile. */
export function discardCurrent(deck: DeckState): void {
  if (deck.current) deck.discard.push(deck.current);
  deck.current = null;
}

/** Playing cards still in the draw pile (RULES excluded). */
export function remaining(deck: DeckState): number {
  return deck.draw.filter((c) => c !== 'RULES').length;
}

/** Playing cards in the run's deck: always 54 (Loki swaps, never adds). */
export function deckTotal(deck: DeckState): number {
  const isPlaying = (c: CardId): boolean => c !== 'RULES';
  return deck.discard.filter(isPlaying).length + (deck.current && isPlaying(deck.current) ? 1 : 0) + remaining(deck);
}

/** Norns and Loki touch only number and court cards (no Aces, Jokers or RULES). */
function isNumberOrCourt(id: CardId): boolean {
  const k = parseCard(id).kind;
  return k === 'number' || k === 'face';
}

export function nornsAvailable(deck: DeckState): boolean {
  return deck.draw.some(isNumberOrCourt);
}

/**
 * Norns, Cheat the Cards (§4.5): the 3 lowest remaining (2 < … < 10 < J < Q < K; seeded ties) move to the top,
 * ascending. RULES, if still on top, stays there. Returns the moved cards.
 */
export function applyNorns(deck: DeckState, rng: Rng, count: number = DECK.nornsCards): CardId[] {
  const keyed = deck.draw.filter(isNumberOrCourt).map((id) => ({ id, v: parseCard(id).value, tie: rng.next() }));
  keyed.sort((x, y) => x.v - y.v || x.tie - y.tie);
  const chosen = keyed.slice(0, count).map((k) => k.id);
  const rest = deck.draw.filter((id) => !chosen.includes(id));
  const rules = rest[0] === 'RULES' ? [rest.shift()!] : [];
  deck.draw = [...rules, ...chosen, ...rest];
  return chosen;
}

export function lokiAvailable(deck: DeckState): boolean {
  return deck.draw.some(isNumberOrCourt);
}

/** Loki (§4.5): a random remaining non-Ace, non-Joker card becomes `JKL<n>` in place. Returns [replaced, joker]. */
export function applyLoki(deck: DeckState, rng: Rng): [CardId, CardId] | null {
  const idx: number[] = [];
  deck.draw.forEach((id, i) => {
    if (isNumberOrCourt(id)) idx.push(i);
  });
  if (idx.length === 0) return null;
  const i = rng.pick(idx);
  const replaced = deck.draw[i]!;
  const joker = `JKL${deck.nextLoki++}` as CardId;
  deck.draw[i] = joker;
  deck.holo = deck.holo.filter((h) => h !== replaced);
  return [replaced, joker];
}

/**
 * The Void hand (§4.6, §15), in a FIXED order (the user, 2026-12-11: "each of the first 3 chambers are the similar format
 * as jack queen king, but its done sequentially"; this replaces the hidden seeded order): the Bishop's trial (a Jack's
 * format), the Cultist (a Queen's), the Horror (a King's), then the God. `streams` is kept for the callers' shape.
 */
export function rollVoidOrder(_streams?: RngStreams): VoidCardId[] {
  return ['V-BISHOP', 'V-CULTIST', 'V-HORROR', 'GOD'];
}

/** HP tier for the n-th playing card (1-based): 0 for 1–18, 1 for 19–36, 2 for 37–54. */
export function tierOf(n: number): 0 | 1 | 2 {
  const t = Math.floor((Math.max(1, n) - 1) / DECK.tierSize);
  return t <= 0 ? 0 : t === 1 ? 1 : 2;
}

export function hpMult(n: number): number {
  return DECK.hpMults[tierOf(n)];
}
