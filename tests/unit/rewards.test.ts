/**
 * The exit gate's rewards (src/sim/rewards.ts) and the boon upgrade tracks (`BOON_TRACKS`, src/sim/boons.ts): the
 * user, 2026-12-09 ("a hades like system ... ♦ an upgrade to one of your boons ... ♣ 3 health, 20 gold, and 10 gems
 * ... ♠ a new boon (choose between 2) ... ♥ one extra heart permanently").
 */
import { describe, expect, it } from 'vitest';
import core from '../../src/content/core/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { RngStreams } from '../../src/core/rng.ts';
import { clearLine, rewardData, rewardLine } from '../../src/game/rewardUi.ts';
import { buildStatus } from '../../src/game/menus.ts';
import type { BoonId, CardId } from '../../src/schema/index.ts';
import {
  BOON, BOON_TRACKS, BOONS, MAX_BOON_LEVEL, boonLevel, boonValue, canUpgrade, claimBoon, heraclesRate, raShare, upgradeBoon, upgradePreview,
} from '../../src/sim/boons.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { clearGold } from '../../src/sim/economy.ts';
import { buildLevel, FRAME } from '../../src/sim/level/build.ts';
import { damageMods, heraclesBonus } from '../../src/sim/level/damage.ts';
import { createLevelSim, moveModsFor } from '../../src/sim/level/sim.ts';
import { SUB } from '../../src/sim/platformer/collide.ts';
import { BASE_MODS, NO_INPUT, type PlayerInput } from '../../src/sim/platformer/controller.ts';
import { rewardSuit, rollReward, takeReward, upgradeable } from '../../src/sim/rewards.ts';
import { newRun } from '../../src/sim/run.ts';
import { FAFNIR, HEARTS, REWARD, secs, TICK_HZ } from '../../src/sim/tuning.ts';

const fresh = (boons: BoonId[] = [], seed = 3) => {
  const streams = new RngStreams(seed);
  return { run: newRun(seed, streams, { boons }), streams };
};

describe('the upgrade tracks (Hades\'s Pom of Power)', () => {
  it('every boon but Loki and the Norns has one: six levels, Lv 1 is the boon as bought', () => {
    for (const b of BOONS) {
      const t = BOON_TRACKS[b.id];
      if (b.kind === 'onBuy') {
        expect(t, b.id).toBeUndefined();
        continue;
      }
      expect(t!.values, b.id).toHaveLength(MAX_BOON_LEVEL);
    }
    expect(BOON_TRACKS.hermes!.values[0]).toBe(BOON.hermesSpeed);
    // Iris's track is her aura's damage (2026-12-11: the double jump is everyone's).
    expect(BOON_TRACKS.iris!.values[0]).toBe(BOON.iris.damage);
    expect(BOON_TRACKS.fafnir!.values[0]).toBe(FAFNIR.mult);
    expect(BOON_TRACKS.beowulf!.values[0]).toBe(BOON.beowulfCrit);
    expect(BOON_TRACKS.fenrir!.values[0]).toBe(BOON.fenrirBonus);
    expect(secs(BOON_TRACKS.achilles!.values[0]!)).toBe(BOON.achillesTicks);
    expect(BOON_TRACKS.heracles!.values[0]).toBe(BOON.heraclesCap);
    expect(BOON_TRACKS.valkyrie!.values[0]).toBe(BOON.valkyrie.damage);
    expect(BOON_TRACKS.zeus!.values[0]).toBe(BOON.zeus.damage);
    expect(BOON_TRACKS.fujin!.values[0]).toBe(BOON.fujin.damage);
    expect(BOON_TRACKS.ra!.values[0]).toBe(BOON.ra.court);
    expect(secs(BOON_TRACKS.poseidon!.values[0]!)).toBe(BOON.poseidon.reform);
    expect(BOON_TRACKS.chaos!.values[0]).toBe(BOON.chaos.damage);
    expect(secs(BOON_TRACKS.chronos!.values[0]!)).toBe(BOON.chronos.ticks);
    // Atlas: two thirds of Chaos at the same level; Athena: ×3; Artemis: ten arrows.
    expect(BOON_TRACKS.atlas!.values[0]).toBeCloseTo(BOON.chaos.damage * BOON.atlas.share, 9);
    BOON_TRACKS.atlas!.values.forEach((v, i) => expect(v).toBe(Math.round(BOON_TRACKS.chaos!.values[i]! * BOON.atlas.share * 10) / 10));
    expect(BOON_TRACKS.athena!.values[0]).toBe(BOON.athena.mult);
    expect(BOON_TRACKS.artemis!.values[0]).toBe(10);
  });

  it('every step helps, and each is smaller than the one before (diminishing returns)', () => {
    for (const [id, t] of Object.entries(BOON_TRACKS)) {
      const dir = id === 'poseidon' ? -1 : 1; // the bubble's wait shrinks
      const steps = t!.values.slice(1).map((v, i) => (v - t!.values[i]!) * dir);
      for (const s of steps) expect(s, id).toBeGreaterThan(0);
      for (let i = 1; i < steps.length; i++) expect(steps[i]!, `${id} step ${i + 1}`).toBeLessThan(steps[i - 1]! - 1e-9);
    }
  });

  it('upgrades climb to Lv 6 and stop; Loki, the Norns, unowned and spent-Ra boons cannot', () => {
    const { run } = fresh(['zeus', 'loki', 'ra']);
    expect(boonLevel(run, 'zeus')).toBe(1);
    expect(boonLevel(run, 'iris')).toBe(0);
    for (let lv = 2; lv <= MAX_BOON_LEVEL; lv++) {
      expect(upgradeBoon(run, 'zeus')).toBe(true);
      expect(boonLevel(run, 'zeus')).toBe(lv);
    }
    expect(upgradeBoon(run, 'zeus')).toBe(false);
    expect(boonValue(run, 'zeus')).toBe(27);
    expect(canUpgrade(run, 'loki')).toBe(false);
    expect(canUpgrade(run, 'iris')).toBe(false);
    expect(canUpgrade(run, 'ra')).toBe(true);
    run.raUsed = true;
    expect(canUpgrade(run, 'ra')).toBe(false);
    expect(upgradeable(run)).toEqual([]);
  });

  it('a Q/E active swapped out loses its levels (won back, it starts at Lv 1)', () => {
    const { run } = fresh(['zeus', 'valkyrie']);
    upgradeBoon(run, 'zeus');
    upgradeBoon(run, 'valkyrie');
    // Zeus took E, Valkyrie Q; a third active swaps out the one held longer: Zeus.
    const out = claimBoon(run, 'chronos');
    expect(out).toBe('zeus');
    expect(run.boonLevels.zeus).toBeUndefined();
    expect(run.boonLevels.valkyrie).toBe(2);
  });

  it('the preview names the stat and both values', () => {
    const { run } = fresh(['valkyrie', 'poseidon', 'hermes']);
    expect(upgradePreview(run, 'valkyrie')).toEqual({ stat: 'Damage per strike', from: '15', to: '20', level: 1 });
    expect(upgradePreview(run, 'poseidon')).toEqual({ stat: 'Bubble re-forms in', from: '20 s', to: '17 s', level: 1 });
    expect(upgradePreview(run, 'hermes')).toEqual({ stat: 'Run speed', from: '+20%', to: '+26%', level: 1 });
  });
});

describe('the levels reach the sim', () => {
  it('Hermes, Iris, Fenrir, Beowulf, Heracles, Fafnir and Ra read their level', () => {
    const { run } = fresh(['hermes', 'iris', 'fenrir', 'beowulf', 'heracles', 'fafnir', 'ra']);
    expect(moveModsFor(run)).toMatchObject({ moveSpeed: 1.2, accel: 1.15, airJumpHeight: 0.85 });
    expect(damageMods({ run, levelTick: 0 })).toEqual({ bonus: 0.2, critChance: 0.1 });
    expect(clearGold(run, '5C')).toBe(Math.round(15 * 1.4) + 5);
    expect(raShare(run, 'court')).toBe(0.35);
    expect(raShare(run, 'void')).toBeCloseTo(0.2, 9);
    for (const id of ['hermes', 'iris', 'fenrir', 'beowulf', 'heracles', 'fafnir', 'ra'] as const) {
      upgradeBoon(run, id);
      upgradeBoon(run, id);
    }
    const m = moveModsFor(run);
    expect(m.moveSpeed).toBe(1.31);
    expect(m.accel).toBeCloseTo(1 + 0.31 * 0.75, 9);
    // Iris Lv 3: the jump is the base one (everyone's); her aura hits harder.
    expect(m.airJumpHeight).toBe(BASE_MODS.airJumpHeight);
    expect(boonValue(run, 'iris')).toBe(BOON_TRACKS.iris!.values[2]);
    expect(damageMods({ run, levelTick: 0 })).toEqual({ bonus: 0.34, critChance: 0.19 });
    expect(clearGold(run, '5C')).toBe(Math.round(15 * 1.68) + 5);
    expect(raShare(run, 'court')).toBe(0.47);
    expect(raShare(run, 'void')).toBeCloseTo((0.47 * 0.2) / 0.35, 9);
    // Heracles Lv 3: cap +72%, reached after the same 50 s.
    const rate = heraclesRate(run);
    expect(rate.cap).toBe(0.72);
    expect(heraclesBonus(TICK_HZ * 25, rate)).toBeCloseTo(0.36, 9);
    expect(heraclesBonus(TICK_HZ * 50, rate)).toBeCloseTo(0.72, 9);
    expect(heraclesBonus(TICK_HZ * 90, rate)).toBeCloseTo(0.72, 9);
  });

  it('Valkyrie strikes harder and Chronos stops time longer in a level', () => {
    const reg = createRegistry([core]);
    const card = parseCard('2C');
    const grid = [...new Array<string>(10).fill('...........'), ...new Array<string>(7).fill('###########')];
    const level = buildLevel({ id: '2C', name: 'Upgrade test', grid, legend: {}, test: true }, card);
    const { run } = fresh(['valkyrie', 'chronos']);
    upgradeBoon(run, 'valkyrie'); // Lv 2: 20 a strike
    upgradeBoon(run, 'chronos');
    upgradeBoon(run, 'chronos'); // Lv 3: 4.1 s
    const sim = createLevelSim(level, run, reg, 1);
    const step = (n: number, inp: Partial<PlayerInput> = {}): void => {
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 60 && sim.state.hitstop > 0; k++) sim.step(NO_INPUT);
        sim.step({ ...NO_INPUT, ...inp });
      }
    };
    for (let i = 0; i < 240 && sim.state.nil.phase === 'dropin'; i++) sim.step(NO_INPUT);
    step(10);
    const x = (sim.state.player.x + sim.state.player.w / 2) / SUB - FRAME;
    sim.spawnDummy(x + 3, 10);
    const q = run.slots.q === 'valkyrie' ? { abilityQ: true } : { abilityE: true };
    step(1, q);
    step(BOON.valkyrie.first + BOON.valkyrie.gap * 4 + 4);
    expect(sim.state.dummies[0]!.total).toBe(5 * 20);
    const e = run.slots.e === 'chronos' ? { abilityE: true } : { abilityQ: true };
    step(1, e);
    expect(sim.boons.state.chronos).toMatchObject({ total: secs(4.1) });
  });
});

describe('the rewards by suit', () => {
  it('number cards and courts give their suit\'s; Aces, Jokers, RULES, the Void and the God give none', () => {
    expect(rewardSuit('7D')).toBe('D');
    expect(rewardSuit('KS')).toBe('S');
    expect(rewardSuit('JH')).toBe('H');
    for (const id of ['AC', 'JK1', 'RULES', 'V-BISHOP', 'GOD'] as CardId[]) {
      const { run, streams } = fresh();
      expect(rewardSuit(id), id).toBeNull();
      expect(rollReward(run, streams, id), id).toBeNull();
    }
  });

  it('♣: 3 hearts, 20 gold and 10 gems', () => {
    const { run, streams } = fresh();
    run.hearts = 5;
    const offer = rollReward(run, streams, '4C')!;
    expect(offer).toMatchObject({ kind: 'spoils', hearts: 3, gold: 20, gems: 10, fallback: false });
    const r = takeReward(run, streams, offer);
    expect(r).toMatchObject({ kind: 'spoils', healed: 3, gold: 20, gems: 10 });
    expect([run.hearts, run.gold, run.gems, run.stats.goldEarned]).toEqual([8, 20, 10, 20]);
    expect(rewardLine(r)).toBe('+3 hearts  +20 gold  +10 gems');
    // The "Cleared" banner sums the reward with the clear's own gold (one "+33 gold", not two gold entries).
    expect(clearLine(r, { gold: 13, healed: 0 })).toBe('+33 gold  +10 gems  +3 hearts');
  });

  it('the banner line: a boon by name, a max heart not counted again as a heal, no reward at all', () => {
    const { run, streams } = fresh();
    const heart = takeReward(run, streams, rollReward(run, streams, '9H')!);
    expect(clearLine(heart, { gold: 9, healed: 0 })).toBe('+1 max heart  +9 gold');
    expect(clearLine(null, { gold: 0, healed: 1 })).toBe('+1 heart');
    const up = takeReward(run, streams, { card: '5S', suit: 'S', kind: 'boon', boons: ['zeus'], hearts: 0, gold: 0, gems: 0, maxHearts: 0, fallback: false });
    expect(clearLine(up, { gold: 12, healed: 0 })).toBe('Boon of Zeus  +12 gold');
  });

  it("♠ cards say 'On take' for the on-buy boons", () => {
    const { run } = fresh();
    const d = rewardData(run, { card: '5S', suit: 'S', kind: 'boon', boons: ['loki', 'norns'], hearts: 0, gold: 0, gems: 0, maxHearts: 0, fallback: false });
    for (const c of d.choices) expect(c.lines[0]!.text).toMatch(/^On take: /);
  });

  it('♥: one more max heart, full; at the cap a heal instead', () => {
    const { run, streams } = fresh();
    const offer = rollReward(run, streams, '9H')!;
    expect(offer).toMatchObject({ kind: 'heart', maxHearts: 1 });
    takeReward(run, streams, offer);
    expect([run.maxHearts, run.hearts]).toEqual([HEARTS.start + 1, HEARTS.start + 1]);
    // Every ♥ room fits under the cap (nine numbers and three courts).
    expect(HEARTS.start + 12 * REWARD.hearts.maxHearts).toBeLessThanOrEqual(HEARTS.cap);
    run.maxHearts = HEARTS.cap;
    run.hearts = HEARTS.cap - 5;
    const capped = rollReward(run, streams, '2H')!;
    expect(capped).toMatchObject({ kind: 'heart', maxHearts: 0, hearts: 3, fallback: true });
    takeReward(run, streams, capped);
    expect([run.maxHearts, run.hearts]).toEqual([HEARTS.cap, HEARTS.cap - 2]);
  });

  it('♠: two random unowned boons; the pick is claimed (Q/E slots, on-buy effects)', () => {
    const { run, streams } = fresh(['hermes']);
    const offer = rollReward(run, streams, '6S')!;
    expect(offer.kind).toBe('boon');
    expect(offer.boons).toHaveLength(2);
    expect(new Set(offer.boons).size).toBe(2);
    expect(offer.boons).not.toContain('hermes');
    const r = takeReward(run, streams, offer, 1);
    expect(r.boon).toBe(offer.boons[1]);
    expect(run.boons).toContain(offer.boons[1]);
    expect(run.boons).not.toContain(offer.boons[0]);
    // Deterministic for a seed and card.
    const again = fresh(['hermes']);
    expect(rollReward(again.run, again.streams, '6S')!.boons).toEqual(offer.boons);
  });

  it('♦: up to three owned boons to upgrade; picking one raises it a level', () => {
    const { run, streams } = fresh(['hermes', 'zeus', 'beowulf', 'poseidon', 'loki']);
    const offer = rollReward(run, streams, '8D')!;
    expect(offer.kind).toBe('upgrade');
    expect(offer.boons).toHaveLength(3);
    expect(offer.boons).not.toContain('loki');
    const id = offer.boons[2]!;
    const r = takeReward(run, streams, offer, 2);
    expect(r).toMatchObject({ kind: 'upgrade', boon: id, level: 2 });
    expect(boonLevel(run, id)).toBe(2);
    expect(rewardLine(r)).toMatch(/ Lv 2$/);
  });

  it('fallbacks: ♦ with nothing to upgrade offers new boons; ♠ with every boon owned offers upgrades; then gold', () => {
    const a = fresh();
    expect(rollReward(a.run, a.streams, '3D')).toMatchObject({ kind: 'boon', fallback: true });
    // Every boon owned (set by hand: the Q/E slots would swap three of the five actives out).
    const b = fresh();
    b.run.boons = BOONS.map((x) => x.id);
    expect(rollReward(b.run, b.streams, '3S')).toMatchObject({ kind: 'upgrade', fallback: true });
    for (const id of b.run.boons) b.run.boonLevels[id] = MAX_BOON_LEVEL;
    const g = rollReward(b.run, b.streams, '3S')!;
    expect(g).toMatchObject({ kind: 'gold', gold: REWARD.fallbackGold, fallback: true });
    const before = b.run.gold;
    takeReward(b.run, b.streams, g);
    expect(b.run.gold).toBe(before + REWARD.fallbackGold);
  });
});

describe('the reward overlay\'s data', () => {
  it('♠ cards carry the boon, its rule and a swap warning; ♦ cards the level, pips and the stat', () => {
    const { run, streams } = fresh(['valkyrie', 'zeus']);
    const spade = rollReward(run, streams, '5S')!;
    const d = rewardData(run, spade);
    expect(d).toMatchObject({ suit: 'S', title: 'A New Boon' });
    expect(d.choices.map((c) => c.boon)).toEqual(spade.boons);
    for (const c of d.choices) {
      expect(c.lines[0]!.text).toBeTruthy();
      if (['fujin', 'chaos', 'chronos'].includes(c.boon!)) expect(c.warn).toMatch(/^Replaces Boon of /);
    }
    const dia = rewardData(run, { ...spade, suit: 'D', kind: 'upgrade', boons: ['valkyrie'] });
    expect(dia.choices[0]).toMatchObject({ boon: 'valkyrie', tag: 'Lv 1 to Lv 2', pips: { level: 1, max: 6 } });
    expect(dia.choices[0]!.lines.map((l) => l.text)).toEqual(['Damage per strike', '15  to  20']);
  });

  it('the run status names an upgraded boon\'s level and its grown number', () => {
    const { run } = fresh(['zeus']);
    upgradeBoon(run, 'zeus');
    upgradeBoon(run, 'zeus');
    const row = buildStatus(run, null).boons[0]!;
    expect(row.name).toBe('Boon of Zeus Lv 3');
    expect(row.rule).toMatch(/Lv 3: Damage per hit 21\.$/);
  });
});
