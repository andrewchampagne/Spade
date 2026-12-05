import { beforeEach, describe, expect, it } from 'vitest';
import bazaar from '../../src/content/bazaar/index.ts';
import core from '../../src/content/core/index.ts';
import { ARDOR, ardorCount, resetArdor } from '../../src/content/bazaar/weapons/ardor.ts';
import { RAPIER, RAPIER_LUNGE } from '../../src/content/bazaar/weapons/rapier.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { RngStreams } from '../../src/core/rng.ts';
import type { RunState } from '../../src/schema/index.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { buildLevel, FRAME } from '../../src/sim/level/build.ts';
import { swingTicks } from '../../src/sim/level/combat.ts';
import { createLevelSim } from '../../src/sim/level/sim.ts';
import { NO_INPUT, teleport } from '../../src/sim/platformer/controller.ts';
import { newRun } from '../../src/sim/run.ts';
import { rig } from './weaponHarness.ts';

const freshRun = (hearts: number): RunState => {
  const run = newRun(1, new RngStreams(1), {});
  run.weapon = 'rapier';
  run.hearts = hearts;
  return run;
};

/** Swings at the rig's dummy until `n` more hits have landed (Nil set back in front of it before each swing). */
function land(r: ReturnType<typeof rig>, n: number): void {
  const goal = r.w.state.hitsLanded + n;
  for (let k = 0; k < 4 * n && r.w.state.hitsLanded < goal; k++) {
    teleport(r.p, FRAME + 10.5, FRAME + 20);
    r.p.facing = 1;
    r.step({ attackPressed: true });
    for (let t = 0; t < 60 && r.w.state.swing; t++) r.step();
  }
}

describe('the Ardent Rapier (DESIGN_BIBLE §7.2)', () => {
  beforeEach(() => resetArdor());

  it('thrusts 7, 7, 7 on 24-tick cycles, then lunges 2.5 tiles over 0.12 s for 14 (36 ticks)', () => {
    expect(RAPIER.chain.map((s) => s.damage)).toEqual([7, 7, 7, 14]);
    expect(RAPIER.chain.slice(0, 3).map(swingTicks)).toEqual([24, 24, 24]);
    expect(swingTicks(RAPIER_LUNGE)).toBe(36);
    expect(RAPIER_LUNGE).toMatchObject({ lunge: 40, active: 14 });
    const r = rig(RAPIER, { run: freshRun(10) });
    const before = r.target({ x0: 11, x1: 11.8, y0: 18.6, y1: 20 });
    const passed = r.target({ x0: 13.5, x1: 14, y0: 18.6, y1: 20 }); // past the thrusts' reach
    // Three thrusts (only the near target is in reach), then the lunge carries Nil through both.
    for (let t = 0; t < 72; t++) r.step({ attackPressed: t % 24 === 0 });
    expect(before.hits.map((h) => h.damage)).toEqual([7, 7, 7]);
    const x0 = r.at().x;
    r.step({ attackPressed: true });
    let iframes = true;
    for (let t = 0; t < RAPIER_LUNGE.startup + RAPIER_LUNGE.active; t++) {
      r.step();
      if (t >= RAPIER_LUNGE.startup && r.p.iframes === 0) iframes = false;
    }
    // 2.5 tiles (40 px), less the sub-pixel remainder and the side hit's recoil (§7.1: 4 tiles/s for 3 ticks).
    expect(r.at().x - x0).toBeGreaterThan(2.3);
    expect(r.at().x - x0).toBeLessThanOrEqual(2.5);
    expect(iframes).toBe(true);
    expect(passed.hits.map((h) => h.damage)).toEqual([14]);
    expect(r.cues('weapon.rapier.swing')).toEqual(['weapon.rapier.swing.1', 'weapon.rapier.swing.2', 'weapon.rapier.swing.3', 'weapon.rapier.swing.4']);
  });

  it('Ardor: every 40 hits heals 1 heart, at most 2 a level; the count carries over to the next level', () => {
    expect(ARDOR).toEqual({ every: 40, perLevel: 2 });
    const run = freshRun(4);
    const a = rig(RAPIER, { run });
    a.dummy(12);
    land(a, 39);
    expect(run.hearts).toBe(4);
    land(a, 1);
    expect(run.hearts).toBe(5);
    expect(a.cues('weapon.rapier.ardor')).toHaveLength(1);
    land(a, 40);
    expect(run.hearts).toBe(6);
    // The level's cap: the next 40 heal nothing, and Ardor waits full.
    land(a, 45);
    expect(run.hearts).toBe(6);
    expect(ardorCount(run)).toBe(ARDOR.every);
    // A new level: the waiting Ardor heals on the first hit.
    const b = rig(RAPIER, { run });
    b.dummy(12);
    land(b, 1);
    expect(run.hearts).toBe(7);
    // Carry-over mid-count: 25 here, 15 in the next level.
    land(b, 25);
    const c = rig(RAPIER, { run });
    c.dummy(12);
    land(c, 14);
    expect(run.hearts).toBe(7);
    land(c, 1);
    expect(run.hearts).toBe(8);
  });

  it('Ardor waits full at full hearts', () => {
    const run = freshRun(10);
    const r = rig(RAPIER, { run });
    r.dummy(12);
    land(r, 45);
    expect(run.hearts).toBe(10);
    expect(ardorCount(run)).toBe(ARDOR.every);
    run.hearts = 9;
    land(r, 1);
    expect(run.hearts).toBe(10);
  });

  it('heals through the framework’s plain weapon path too (the registered hook, a module count)', () => {
    const reg = createRegistry([core, bazaar]);
    expect(reg.weapon('rapier')).toBe(RAPIER);
    const rows = new Array<string>(17).fill('...........');
    rows[10] = '###########';
    for (let i = 11; i < 17; i++) rows[i] = '###########';
    rows[9] = '......D....'; // the dummy at column 6; Nil is set at 4.5
    const level = buildLevel({ id: '2C', name: 'Ardor', grid: rows, legend: { D: 'dummy' }, test: true }, parseCard('2C'));
    const run = freshRun(3);
    for (const lvl of [0, 1]) {
      const sim = createLevelSim(level, run, reg, 1);
      for (let i = 0; i < 240 && sim.state.nil.phase === 'dropin'; i++) sim.step(NO_INPUT);
      const goal = lvl === 0 ? 30 : 10;
      for (let t = 0; t < 4000 && sim.state.weapon.hitsLanded < goal; t++) {
        // Back in front of the dummy whenever a swing has ended (the lunge carries Nil past it).
        if (!sim.state.weapon.swing) {
          teleport(sim.state.player, FRAME + 4.5, FRAME + 10);
          sim.state.player.facing = 1;
        }
        sim.step({ ...NO_INPUT, attackPressed: !sim.state.weapon.swing });
      }
      expect(sim.state.weapon.hitsLanded).toBe(goal);
      expect(run.hearts).toBe(lvl === 0 ? 3 : 4);
    }
  });
});
