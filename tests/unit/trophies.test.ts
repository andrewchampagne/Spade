/**
 * The courts' trophies (the user, 2026-12-11: "after every face card wins you can permanently upgrade your attack speed
 * (by 10 percent) your damage (by 10 percent each time), special damage, or special cooldown"): a face card won offers
 * all four; each pick stacks for the rest of the run.
 */
import { describe, expect, it } from 'vitest';
import core from '../../src/content/core/index.ts';
import { EDGE } from '../../src/content/core/weapons.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { RngStreams } from '../../src/core/rng.ts';
import type { CardId } from '../../src/schema/index.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { buildLevel, FRAME } from '../../src/sim/level/build.ts';
import { scaleSwing, swingTicks } from '../../src/sim/level/combat.ts';
import { damageMods, resolveDamage } from '../../src/sim/level/damage.ts';
import { createLevelSim, moveModsFor } from '../../src/sim/level/sim.ts';
import { SUB } from '../../src/sim/platformer/collide.ts';
import { NO_INPUT } from '../../src/sim/platformer/controller.ts';
import { rollTrophy, takeReward } from '../../src/sim/rewards.ts';
import { newRun } from '../../src/sim/run.ts';
import {
  specialCooldown, specialDamage, takeTrophy, trophyCount, trophyDamage, trophyPreview, trophySpeed, TROPHY_IDS,
} from '../../src/sim/trophies.ts';
import { BOON } from '../../src/sim/boons.ts';
import { TROPHY } from '../../src/sim/tuning.ts';

describe('the courts\' trophies (the user, 2026-12-11)', () => {
  it('a face card won offers all four; number cards, Aces and Jokers do not', () => {
    for (const card of ['JS', 'QH', 'KD', 'JC'] as CardId[]) expect(rollTrophy(card)).toMatchObject({ kind: 'trophy', trophies: TROPHY_IDS });
    for (const card of ['5H', 'AS', '9C', 'JK1'] as CardId[]) expect(rollTrophy(card)).toBeNull();
    expect(TROPHY_IDS).toEqual(['attackSpeed', 'damage', 'specialDamage', 'specialCooldown']);
  });

  it('each pick stacks: +10% attack speed, +10% damage, +20% special damage, a 10% shorter special recharge (compounding)', () => {
    const run = newRun(1, new RngStreams(1), {});
    expect(trophyCount(run, 'damage')).toBe(0);
    expect(TROPHY).toMatchObject({ attackSpeed: 0.1, damage: 0.1 });
    // Damage: +10% a pick, in the §7.1 bonus bucket (the Edge's 10 → 11 → 12).
    expect(takeTrophy(run, 'damage')).toBe(1);
    expect(resolveDamage(10, damageMods({ run, levelTick: 0 }), 1, {}).damage).toBe(11);
    expect(takeTrophy(run, 'damage')).toBe(2);
    expect(trophyDamage(run)).toBeCloseTo(0.2, 9);
    expect(resolveDamage(10, damageMods({ run, levelTick: 0 }), 1, {}).damage).toBe(12);
    // Attack speed: ×1.1 a pick, on top of Fenrir's ×1.25.
    takeTrophy(run, 'attackSpeed');
    expect(trophySpeed(run)).toBeCloseTo(1.1, 9);
    expect(moveModsFor(run).attackSpeed).toBeCloseTo(1.1, 9);
    expect(swingTicks(scaleSwing(EDGE.chain[0]!, moveModsFor(run).attackSpeed))).toBeLessThan(swingTicks(EDGE.chain[0]!));
    run.boons.push('fenrir');
    expect(moveModsFor(run).attackSpeed).toBeCloseTo(BOON.fenrirSpeed * 1.1, 9);
    // The specials: +20% damage a pick; −10% recharge a pick, compounding (never zero).
    expect(specialDamage(run, 10)).toBe(10);
    takeTrophy(run, 'specialDamage');
    expect(specialDamage(run, 10)).toBeCloseTo(12, 9);
    expect(specialCooldown(run, 600)).toBe(600);
    takeTrophy(run, 'specialCooldown');
    takeTrophy(run, 'specialCooldown');
    expect(specialCooldown(run, 600)).toBe(486);
    for (let i = 0; i < 60; i++) takeTrophy(run, 'specialCooldown');
    expect(specialCooldown(run, 600)).toBeGreaterThanOrEqual(1);
  });

  it('taking the offer adds the pick to the run; the card says what one more gives', () => {
    const streams = new RngStreams(3);
    const run = newRun(3, streams, {});
    const got = takeReward(run, streams, rollTrophy('KH')!, 1);
    expect(got).toMatchObject({ kind: 'trophy', trophy: 'damage', count: 1 });
    expect(run.trophies).toEqual({ damage: 1 });
    expect(trophyPreview(run, 'damage')).toEqual({ name: 'Honed Edge', gain: '+10% damage', from: '+10%', to: '+20%' });
    expect(trophyPreview(run, 'attackSpeed')).toMatchObject({ gain: '+10% attack speed', from: '0%', to: '+10%' });
    expect(trophyPreview(run, 'specialDamage')).toMatchObject({ gain: '+20% special damage', to: '+20%' });
    takeReward(run, streams, rollTrophy('QS')!, 3);
    expect(trophyPreview(run, 'specialCooldown')).toMatchObject({ from: '-10%', to: '-19%' });
  });

  it('in a level: two damage picks make the Edge\'s swing 12', () => {
    const rows = new Array<string>(17).fill('...........');
    for (let r = 10; r < 17; r++) rows[r] = '###########';
    const level = buildLevel({ id: '2C', name: 'Trophy test', grid: rows, legend: {}, test: true }, parseCard('2C'));
    const run = newRun(1, new RngStreams(1), {});
    run.trophies = { damage: 2 };
    const sim = createLevelSim(level, run, createRegistry([core]), 1);
    for (let i = 0; i < 260; i++) sim.step(NO_INPUT);
    sim.spawnDummy((sim.state.player.x + sim.state.player.w / 2) / SUB - FRAME + 1.2, 10);
    sim.step({ ...NO_INPUT, attackPressed: true });
    for (let i = 0; i < 60; i++) sim.step(NO_INPUT);
    expect(sim.state.dummies[0]!.last).toBe(12);
  });
});
