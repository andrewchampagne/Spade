/**
 * Card identities (DESIGN_BIBLE §4). Types only.
 *
 * Ids: '2C' … '10C' … 'KS' (tens are written '10'), 'AC' … 'AS', 'JK1', 'JK2', 'JKL1'… (Jokers made by Loki),
 * 'RULES', 'V-BISHOP', 'V-CULTIST', 'V-HORROR', 'GOD'.
 */

/** C = ♣ Lanternroot Hollows, S = ♠ Pale Firmament, D = ♦ Crimson Weald, H = ♥ Ember Peaks. */
export type Suit = 'C' | 'S' | 'D' | 'H';

/** Number cards are levels; the rank sets the setup and the size (DESIGN_BIBLE §5, §6). */
export type NumberRank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

/** Court minibosses (DESIGN_BIBLE §14). */
export type FaceRank = 'J' | 'Q' | 'K';

/** Every rank on a playing card. 'A' is the Ace sanctum. */
export type Rank = NumberRank | FaceRank | 'A';

/** One of the 52 suited cards. */
export type PlayingCardId = `${Rank}${Suit}`;

/** The deck's two Jokers, plus Jokers Loki makes from other cards (numbered from 1 per run). */
export type JokerId = 'JK1' | 'JK2' | `JKL${number}`;

/** The Void hand: three bosses in a hidden random order, then the God (DESIGN_BIBLE §15). */
export type VoidCardId = 'V-BISHOP' | 'V-CULTIST' | 'V-HORROR' | 'GOD';

/** Any card the game can show or play. */
export type CardId = PlayingCardId | JokerId | 'RULES' | VoidCardId;

/** What a card is, which picks its level type. */
export type CardKind = 'number' | 'face' | 'ace' | 'joker' | 'rules' | 'void' | 'god';

/** Level orientation. Courts, Jokers, Void and God play landscape (DESIGN_BIBLE §5). */
export type Orientation = 'portrait' | 'landscape';

/** Parsed card facts; `src/sim/cards.ts` (Phase 2) derives them from a CardId. */
export interface CardInfo {
  /** The id this was parsed from. */
  readonly id: CardId;
  /** The card's kind. */
  readonly kind: CardKind;
  /** Suit, or null for Jokers, RULES, Void and God. */
  readonly suit: Suit | null;
  /** Rank, or null for Jokers, RULES, Void and God. */
  readonly rank: Rank | null;
  /** Ordering value for Norns: 2–10, J 11, Q 12, K 13, A 14, Jokers 15, RULES 0, Void/God 16. */
  readonly value: number;
  /** True when this card was rolled holo when the deck was built (every card at 25%, the user 2026-12-10; DESIGN_BIBLE §4 said 2–10). */
  readonly holo?: boolean;
}
