// Ported from the demo's tests/unit/deck.test.ts (ids renamed: JK1/JK2/JKL<n>), plus v2's holo, Void and tiers.
import { describe, expect, it } from 'vitest';
import { Rng, RngStreams } from '../../src/core/rng.ts';
import { allSuitedCards, cardLabel, countsTowardN, parseCard } from '../../src/sim/cards.ts';
import {
  applyLoki, applyNorns, deckTotal, hpMult, lokiAvailable, newDeck, nornsAvailable, previewRiffleCut,
  riffleShuffle, rollVoidOrder, shuffle, tierOf, washShuffle,
} from '../../src/sim/deck/deck.ts';
import { drawNext, newRun } from '../../src/sim/run.ts';
import type { CardId, DeckState } from '../../src/schema/index.ts';

const FULL = (): CardId[] => [...allSuitedCards(), 'JK1', 'JK2'].sort() as CardId[];
const bare = (draw: CardId[]): DeckState => ({ draw, discard: [], current: null, holo: [], nextLoki: 1, shuffles: 0 });

describe('cards', () => {
  it('parses every kind and labels it', () => {
    expect(parseCard('10H')).toMatchObject({ kind: 'number', suit: 'H', rank: 10, value: 10 });
    expect(parseCard('QS')).toMatchObject({ kind: 'face', value: 12 });
    expect(parseCard('AC').kind).toBe('ace');
    expect(parseCard('JKL2').kind).toBe('joker');
    expect(parseCard('V-HORROR').kind).toBe('void');
    expect(parseCard('GOD').kind).toBe('god');
    expect(() => parseCard('11C')).toThrow();
    expect(cardLabel('4C')).toBe('IV ♣');
    expect(cardLabel('JK1')).toBe('Red Joker');
    expect(cardLabel('JKL1')).toBe("Loki's Joker");
    expect(countsTowardN('AS')).toBe(true);
    expect(countsTowardN('RULES')).toBe(false);
    expect(countsTowardN('V-BISHOP')).toBe(false);
  });
});

describe('deck build & shuffle', () => {
  it('has 54 unique cards: 52 + two jokers', () => {
    const d = newDeck(new RngStreams(1));
    expect(d.draw).toHaveLength(54);
    expect([...d.draw].sort()).toEqual(FULL());
    expect(d.draw.filter((c) => parseCard(c).kind === 'ace')).toHaveLength(4);
  });

  it('seeded order is deterministic and seed-dependent', () => {
    expect(newDeck(new RngStreams(42)).draw).toEqual(newDeck(new RngStreams(42)).draw);
    expect(newDeck(new RngStreams(42)).draw).not.toEqual(newDeck(new RngStreams(43)).draw);
  });

  it('riffles follow GSR: a permutation that keeps each packet in order', () => {
    const s = new RngStreams(9);
    const d = newDeck(s);
    const before = [...d.draw];
    const r = riffleShuffle(d, s.get('deck'));
    expect(r.drops).toHaveLength(54);
    expect(r.drops.filter((t) => t === 'T')).toHaveLength(r.cut);
    const keep = (packet: CardId[]): CardId[] => d.draw.filter((c) => packet.includes(c));
    expect(keep(before.slice(0, r.cut))).toEqual(before.slice(0, r.cut));
    expect(keep(before.slice(r.cut))).toEqual(before.slice(r.cut));
    expect([...d.draw].sort()).toEqual(FULL());
  });

  it('cut is near Binomial(54, 1/2)', () => {
    const rng = new Rng(1);
    let sum = 0;
    for (let i = 0; i < 2000; i++) sum += rng.binomial(54, 0.5);
    expect(sum / 2000).toBeGreaterThan(26);
    expect(sum / 2000).toBeLessThan(28);
  });

  it('wash re-shuffles the whole pile', () => {
    const s = new RngStreams(3);
    const d = newDeck(s);
    const before = [...d.draw];
    washShuffle(d, s.get('deck'));
    expect(d.draw).not.toEqual(before);
  });

  it('previewRiffleCut predicts the next riffle without touching the deck or streams', () => {
    const s = new RngStreams(5);
    const d = newDeck(s);
    const before = [...d.draw];
    const cut = previewRiffleCut(d, s);
    expect(d.draw).toEqual(before);
    expect(previewRiffleCut(d, s)).toBe(cut);
    expect(shuffle(d, s, 'riffle')?.cut).toBe(cut);
    expect(d.shuffles).toBe(1);
  });

  it('every table riffle (key R) reorders the deck, though a riffle keeps the top 3 about 1 time in 8', () => {
    // P2-T11: a riffle that "didn't reorder" was the top 3 of state().run.top staying put, which GSR allows: the top
    // three cards come from one packet with probability ≈ 2 · (1/2)³ ≈ 1/4, and stay in order (the same top 3) ≈ 1/8.
    let sameTop = 0;
    const N = 400;
    for (let seed = 1; seed <= N; seed++) {
      const s = new RngStreams(seed);
      const d = newDeck(s);
      const before = [...d.draw];
      shuffle(d, s, 'riffle');
      expect(d.draw).not.toEqual(before);
      expect([...d.draw].sort()).toEqual([...before].sort());
      if (d.draw.slice(0, 3).join() === before.slice(0, 3).join()) sameTop++;
    }
    expect(sameTop / N).toBeGreaterThan(0.04);
    expect(sameTop / N).toBeLessThan(0.25);
  });
});

describe('holo (§4.5)', () => {
  it('every card can roll holo, ≈ 25% over 10k seeds', () => {
    let holo = 0;
    const kinds = new Set<string>();
    for (let seed = 0; seed < 10000; seed++) {
      const d = newDeck(new RngStreams(seed));
      for (const h of d.holo) kinds.add(parseCard(h).kind);
      holo += d.holo.length;
    }
    const rate = holo / (10000 * 54);
    expect([...kinds].sort()).toEqual(['ace', 'face', 'joker', 'number'].sort());
    expect(rate).toBeGreaterThan(0.24);
    expect(rate).toBeLessThan(0.26);
  });
});

describe('RULES and n', () => {
  it('RULES goes on top and does not count; Aces and Jokers do', () => {
    const run = newRun(5, new RngStreams(5), { rules: true });
    expect(run.deck.draw[0]).toBe('RULES');
    expect(run.deck.draw).toHaveLength(55);
    expect(drawNext(run)).toBe('RULES');
    expect(run.n).toBe(0);
    drawNext(run);
    expect(run.n).toBe(1);
  });

  it('?tier=2 starts at n = 18, so the first card is n = 19 (tier index 1)', () => {
    const run = newRun(1, new RngStreams(1), { tier: 2 });
    expect(run.n).toBe(18);
    drawNext(run);
    expect(tierOf(run.n)).toBe(1);
  });
});

describe('HP tiers (§4.5)', () => {
  it('n = 1/18 → ×1.0, 19/36 → ×1.5, 37/54 → ×2.0', () => {
    expect([1, 18, 19, 36, 37, 54].map(tierOf)).toEqual([0, 0, 1, 1, 2, 2]);
    expect([1, 18, 19, 36, 37, 54].map(hpMult)).toEqual([1, 1, 1.5, 1.5, 2, 2]);
  });
});

describe('Norns: Cheat the Cards', () => {
  it('moves the 3 lowest number/court cards to the top, ascending', () => {
    const s = new RngStreams(11);
    const d = newDeck(s);
    const moved = applyNorns(d, s.get('deck'));
    expect(d.draw.slice(0, 3)).toEqual(moved);
    expect(moved.map((c) => parseCard(c).value)).toEqual([2, 2, 2]);
    expect(d.draw).toHaveLength(54);
  });

  it('skips Aces and Jokers; keeps RULES on top; unavailable when only they remain', () => {
    const d = bare(['RULES', 'AS', 'JK1', 'KH', 'AC', 'QD', 'JC']);
    expect(applyNorns(d, new Rng(2))).toEqual(['JC', 'QD', 'KH']);
    expect(d.draw.slice(0, 4)).toEqual(['RULES', 'JC', 'QD', 'KH']);
    expect(nornsAvailable(bare(['AS', 'JK2']))).toBe(false);
  });

  it('seeds its ties', () => {
    const order = (seed: number): CardId[] => applyNorns(bare(['2H', '2C', '2D', '2S', '3C']), new Rng(seed));
    expect(order(1)).toEqual(order(1));
    const seen = new Set<string>();
    for (let i = 0; i < 20; i++) seen.add(order(i).join());
    expect(seen.size).toBeGreaterThan(1);
  });
});

describe("Loki's Joker", () => {
  it('replaces one number/court card with JKL<n>; the deck stays 54', () => {
    const s = new RngStreams(21);
    const d = newDeck(s);
    const [replaced, joker] = applyLoki(d, s.get('deck'))!;
    expect(['number', 'face']).toContain(parseCard(replaced).kind);
    expect(joker).toBe('JKL1');
    expect(d.draw).not.toContain(replaced);
    expect(d.draw).toHaveLength(54);
    expect(deckTotal(d)).toBe(54);
    expect(applyLoki(d, s.get('deck'))![1]).toBe('JKL2');
  });

  it('is unavailable with only Aces and Jokers left', () => {
    const d = bare(['AH', 'JK1', 'JKL1']);
    expect(lokiAvailable(d)).toBe(false);
    expect(applyLoki(d, new Rng(1))).toBeNull();
  });
});

describe('Void hand (§4.6)', () => {
  it('three bosses in a seeded hidden order, then the God', () => {
    const a = rollVoidOrder(new RngStreams(1));
    expect(a).toHaveLength(4);
    expect(a[3]).toBe('GOD');
    expect([...a.slice(0, 3)].sort()).toEqual(['V-BISHOP', 'V-CULTIST', 'V-HORROR']);
    expect(rollVoidOrder(new RngStreams(1))).toEqual(a);
    const seen = new Set<string>();
    for (let i = 0; i < 50; i++) seen.add(rollVoidOrder(new RngStreams(i)).join());
    expect(seen.size).toBe(6);
  });
});
