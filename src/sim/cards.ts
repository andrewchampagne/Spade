/**
 * Card ids → facts and labels (DESIGN_BIBLE §4, §17.2). Ported from the demo's `card.ts`, with v2 ids
 * (`JK1`/`JK2`/`JKL<n>`, the Void hand) and types from `src/schema/cards.ts`. Pure.
 */
import type { CardId, CardInfo, CardKind, FaceRank, NumberRank, Rank, Suit } from '../schema/index.ts';

export const SUITS: readonly Suit[] = ['C', 'S', 'D', 'H'];
export const NUMBER_RANKS: readonly NumberRank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10];
export const RANKS: readonly Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 'J', 'Q', 'K', 'A'];

export const SUIT_GLYPH: Readonly<Record<Suit, string>> = { C: '♣', S: '♠', D: '♦', H: '♥' };
export const SUIT_TITLE: Readonly<Record<Suit, string>> = { C: 'Clubs', S: 'Spades', D: 'Diamonds', H: 'Hearts' };
export const SUIT_BIOME: Readonly<Record<Suit, string>> = {
  C: 'Lanternroot Hollows', S: 'The Pale Firmament', D: 'The Crimson Weald', H: 'The Ember Peaks',
};

const RANK_WORD: Readonly<Record<string, string>> = {
  '2': 'Two', '3': 'Three', '4': 'Four', '5': 'Five', '6': 'Six', '7': 'Seven', '8': 'Eight', '9': 'Nine', '10': 'Ten',
  J: 'Jack', Q: 'Queen', K: 'King', A: 'Ace',
};
const ROMAN: Readonly<Record<number, string>> = { 2: 'II', 3: 'III', 4: 'IV', 5: 'V', 6: 'VI', 7: 'VII', 8: 'VIII', 9: 'IX', 10: 'X' };
const VOID_ROMAN: Readonly<Record<string, string>> = { 'V-BISHOP': 'Void', 'V-CULTIST': 'Void', 'V-HORROR': 'Void' };

export function rankValue(rank: Rank): number {
  if (typeof rank === 'number') return rank;
  return rank === 'J' ? 11 : rank === 'Q' ? 12 : rank === 'K' ? 13 : 14;
}

export function cardId(rank: Rank, suit: Suit): CardId {
  return `${rank}${suit}` as CardId;
}

const CARD_RE = /^(10|[2-9]|[JQKA])([CSDH])$/;
const cache = new Map<string, CardInfo>();

/** True for any valid id (`2C`…`KS`, `AC`…, `JK1`, `JK2`, `JKL<n>`, `RULES`, the Void hand). */
export function isCardId(id: string): id is CardId {
  return CARD_RE.test(id) || /^JK[12]$|^JKL[1-9]\d*$/.test(id) || id === 'RULES' || id === 'GOD' || /^V-(BISHOP|CULTIST|HORROR)$/.test(id);
}

/** Parses a card id; throws on a bad one. Cached. */
export function parseCard(id: string): CardInfo {
  const hit = cache.get(id);
  if (hit) return hit;
  let info: CardInfo;
  const m = CARD_RE.exec(id);
  if (m) {
    const r = m[1]!;
    const suit = m[2] as Suit;
    const rank: Rank = /^\d+$/.test(r) ? (Number(r) as NumberRank) : (r as FaceRank | 'A');
    const kind: CardKind = typeof rank === 'number' ? 'number' : rank === 'A' ? 'ace' : 'face';
    info = { id: id as CardId, kind, suit, rank, value: rankValue(rank) };
  } else if (/^JK[12]$|^JKL[1-9]\d*$/.test(id)) info = { id: id as CardId, kind: 'joker', suit: null, rank: null, value: 15 };
  else if (id === 'RULES') info = { id, kind: 'rules', suit: null, rank: null, value: 0 };
  else if (id === 'GOD') info = { id, kind: 'god', suit: null, rank: null, value: 16 };
  else if (/^V-(BISHOP|CULTIST|HORROR)$/.test(id)) info = { id: id as CardId, kind: 'void', suit: null, rank: null, value: 16 };
  else throw new Error(`Bad card id: ${id}`);
  cache.set(id, info);
  return info;
}

/** Counts toward n and tiers (Aces and Jokers count; RULES and the Void hand don't; DESIGN_BIBLE §4.5). */
export function countsTowardN(id: CardId): boolean {
  const k = parseCard(id).kind;
  return k === 'number' || k === 'face' || k === 'ace' || k === 'joker';
}

/** The joker variant: 'red' (JK1), 'black' (JK2), 'loki' (JKL<n>). */
export function jokerVariant(id: CardId): 'red' | 'black' | 'loki' | null {
  if (id === 'JK1') return 'red';
  if (id === 'JK2') return 'black';
  return id.startsWith('JKL') ? 'loki' : null;
}

/** The HUD badge label (DESIGN_BIBLE §17.2): "IV ♣", "J ♦", "Red Joker", "The Rules", "Void I", "The God of Spades". */
export function cardLabel(id: CardId, voidIndex?: number): string {
  const c = parseCard(id);
  switch (c.kind) {
    case 'number':
      return `${ROMAN[c.rank as number]} ${SUIT_GLYPH[c.suit!]}`;
    case 'face':
    case 'ace':
      return `${String(c.rank)} ${SUIT_GLYPH[c.suit!]}`;
    case 'joker': {
      const v = jokerVariant(id);
      return v === 'red' ? 'Red Joker' : v === 'black' ? 'Black Joker' : "Loki's Joker";
    }
    case 'rules':
      return 'The Rules';
    case 'void':
      return voidIndex === undefined ? VOID_ROMAN[id]! : `Void ${['I', 'II', 'III'][voidIndex] ?? ''}`.trim();
    case 'god':
      return 'The God of Spades';
  }
}

/** "Seven of Clubs"; other kinds as their label. */
export function cardName(id: CardId): string {
  const c = parseCard(id);
  if (c.suit && c.rank !== null) return `${RANK_WORD[String(c.rank)]} of ${SUIT_TITLE[c.suit]}`;
  return cardLabel(id);
}

/** All 52 suited ids, canonical order. */
export function allSuitedCards(): CardId[] {
  const out: CardId[] = [];
  for (const s of SUITS) for (const r of RANKS) out.push(cardId(r, s));
  return out;
}
