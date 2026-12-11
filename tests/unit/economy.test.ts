import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RngStreams } from '../../src/core/rng.ts';
import { AVERAGE_BOON_PRICE, BOONS, boon } from '../../src/sim/boons.ts';
import { applyClear, clearGold, drinkFountain, openChest } from '../../src/sim/economy.ts';
import { newRun } from '../../src/sim/run.ts';
import { HEARTS } from '../../src/sim/tuning.ts';
import { FORTUNE_PRICE, JOKER_WEAPON_CHANCE, buyBoon, buyWare, eligibleBoons, grantBoon, openShop, pullFortune, rollPrismReel } from '../../src/sim/shop.ts';

const fresh = (seed = 1, gold = 0) => {
  const streams = new RngStreams(seed);
  return { run: newRun(seed, streams, { gold }), streams };
};

describe('boons (§8)', () => {
  it('nineteen (Atlas, Athena and Artemis joined on 2026-12-11), prices averaging exactly 200; Fool\'s Fortune price computed from them', () => {
    expect(BOONS).toHaveLength(19);
    expect(BOONS.reduce((s, b) => s + b.price, 0) / 19).toBe(200);
    expect(AVERAGE_BOON_PRICE).toBe(200);
    expect(FORTUNE_PRICE).toBe(200);
    expect(boon('fujin').name).toBe('Boon of Fūjin');
    expect(BOONS.filter((b) => b.kind === 'active').map((b) => [b.id, b.key])).toEqual([['fujin', 'Q'], ['valkyrie', 'Q'], ['zeus', 'E'], ['ra', 'R'], ['chaos', 'Q'], ['chronos', 'E'], ['atlas', 'Q'], ['athena', 'E'], ['artemis', 'Q']]);
  });

  it('copies the CSV verbatim (Yasuo → Fūjin is the only rename)', () => {
    const rows = readFileSync('data/boons.csv', 'utf8').trim().split(/\r?\n/).slice(1);
    expect(rows).toHaveLength(19);
    rows.forEach((row, i) => {
      const m = /^([^,]+),([^,]+),"(.*)"$/.exec(row)!;
      const b = BOONS[i]!;
      expect(m[1]).toBe(b.csvCard);
      expect(m[3]).toBe(b.csvText);
      expect(m[2]).toBe(b.id === 'fujin' ? 'Boon of Yasuo' : b.name);
    });
  });
});

describe('shop (§9)', () => {
  it('altar offers 2 eligible unowned boons; Norns and Loki drop out when no card qualifies', () => {
    const { run, streams } = fresh(2);
    grantBoon(run, streams, 'hermes');
    openShop(run, streams);
    expect(run.shop!.altar).toHaveLength(2);
    expect(run.shop!.altar).not.toContain('hermes');
    run.deck.draw = ['AS', 'JK1'];
    expect(eligibleBoons(run)).not.toContain('norns');
    expect(eligibleBoons(run)).not.toContain('loki');
  });

  it('buys wares with stock and caps', () => {
    const { run, streams } = fresh(3, 1000);
    openShop(run, streams);
    run.hearts = 4;
    expect(buyWare(run, 'heart-tonic')).toBe('ok');
    expect(run.hearts).toBe(7);
    expect(buyWare(run, 'heart-tonic')).toBe('ok');
    expect(buyWare(run, 'heart-tonic')).toBe('sold-out');
    expect(run.hearts).toBe(10);
    expect(buyWare(run, 'heart-vessel')).toBe('ok');
    expect([run.hearts, run.maxHearts]).toEqual([11, 11]);
    for (let i = 0; i < 5; i++) expect(buyWare(run, 'size-charm')).toBe('ok'); // never sells out
    expect(run.charms).toBe(5);
    expect(buyWare(run, 'death-defiance')).toBe('ok');
    expect(run.deathDefiance).toBe(true);
    expect(run.gold).toBe(1000 - 45 - 45 - 110 - 5 * 70 - 180);
    run.gold = 10;
    expect(buyWare(run, 'invincibility-potion')).toBe('too-poor');
  });

  it('buying Norns weaves fate; buying needs the altar and the gold', () => {
    const { run, streams } = fresh(4, 0);
    openShop(run, streams);
    run.shop!.altar = ['norns', 'zeus'];
    expect(buyBoon(run, streams, 'norns')).toEqual({ ok: false, reason: 'too-poor' });
    run.gold = 500;
    const r = buyBoon(run, streams, 'norns');
    expect(r.ok && r.grant.norns?.length).toBe(3);
    expect(buyBoon(run, streams, 'ra')).toEqual({ ok: false, reason: 'not-offered' });
  });

  it("Fool's Fortune: one pull, result among eligible boons, jackpot iff worth the price", () => {
    let jackpots = 0;
    for (let seed = 0; seed < 200; seed++) {
      const { run, streams } = fresh(seed, 400);
      openShop(run, streams);
      const p = pullFortune(run, streams);
      if (!p.ok) throw new Error(p.reason);
      expect(run.boons).toContain(p.boon);
      expect(p.jackpot).toBe(boon(p.boon).price >= 200);
      expect(p.tease).toBe('ra');
      if (p.jackpot) jackpots++;
      expect(pullFortune(run, streams)).toEqual({ ok: false, reason: 'pulled' });
      expect(run.gold).toBe(200);
    }
    expect(jackpots).toBeGreaterThan(60); // 8 of 16 boons cost ≥ 200
    expect(jackpots).toBeLessThan(150);
  });

  it('the Prism Reel always lands on another weapon: the Joker\'s Razor Deck 10%, the other three 30% each', () => {
    const N = 6000;
    const counts: Record<string, number> = {};
    for (let seed = 0; seed < N; seed++) {
      const w = rollPrismReel('edge', new RngStreams(seed));
      counts[w] = (counts[w] ?? 0) + 1;
    }
    expect(counts['edge']).toBeUndefined();
    expect(JOKER_WEAPON_CHANCE).toBe(0.1);
    expect(counts['cards']! / N).toBeGreaterThan(0.08);
    expect(counts['cards']! / N).toBeLessThan(0.12);
    for (const w of ['hammer', 'shotgun', 'staff']) {
      expect(counts[w]! / N, w).toBeGreaterThan(0.27);
      expect(counts[w]! / N, w).toBeLessThan(0.33);
    }
  });

  it('holding the Razor Deck, the reel lands on the four suit weapons, 25% each', () => {
    const N = 4000;
    const counts: Record<string, number> = {};
    for (let seed = 0; seed < N; seed++) {
      const w = rollPrismReel('cards', new RngStreams(seed));
      counts[w] = (counts[w] ?? 0) + 1;
    }
    expect(counts['cards']).toBeUndefined();
    for (const w of ['edge', 'hammer', 'shotgun', 'staff']) {
      expect(counts[w]! / N, w).toBeGreaterThan(0.22);
      expect(counts[w]! / N, w).toBeLessThan(0.28);
    }
  });
});

describe('economy (§10, §11)', () => {
  it('clear gold: 5 + 2r, courts with a heart, Fafnir ×1.4 + 5', () => {
    const { run, streams } = fresh();
    expect(clearGold(run, '2C')).toBe(9);
    expect(clearGold(run, '10C')).toBe(25);
    run.hearts = 5;
    expect(applyClear(run, 'QH')).toEqual({ gold: 40, healed: 1 });
    grantBoon(run, streams, 'fafnir');
    expect(clearGold(run, '10C')).toBe(40);
    expect(clearGold(run, 'AC')).toBe(0);
  });

  it('fountain: heal 5 below max, not used up at full', () => {
    const { run } = fresh();
    expect(drinkFountain(run)).toEqual({ kind: 'full' });
    run.hearts = 7;
    expect(drinkFountain(run)).toEqual({ kind: 'gulp', healed: 3 });
  });

  it('chest: 80 + 20 × tier plus one eligible ware (a Size Charm always is)', () => {
    const { run, streams } = fresh(9);
    run.n = 40;
    const r = openChest(run, streams);
    expect(r.gold).toBe(120);
    expect(r.ware).not.toBe('heart-tonic'); // full hearts
    const { run: maxed, streams: s2 } = fresh(9);
    Object.assign(maxed, { n: 1, potions: 2, maxHearts: HEARTS.cap, hearts: HEARTS.cap });
    expect(openChest(maxed, s2)).toEqual({ gold: 80, ware: 'size-charm' });
    expect(maxed.charms).toBe(1);
  });
});
