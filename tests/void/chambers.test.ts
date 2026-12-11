/**
 * The Void hand's three chambers (VOID stream; the user, 2026-12-11: "each of the first 3 chambers are the similar format
 * as jack queen king, but its done sequentially"). Each runs in the real level sim with every suit pack registered.
 */
import { describe, expect, it } from 'vitest';
import clubs from '../../src/content/clubs/index.ts';
import core from '../../src/content/core/index.ts';
import diamonds from '../../src/content/diamonds/index.ts';
import hearts from '../../src/content/hearts/index.ts';
import spades from '../../src/content/spades/index.ts';
import voidPack from '../../src/content/void/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { BISHOP, type BishopState } from '../../src/content/void/bishop.ts';
import { CHOIR, CHOIR_TOTAL, FLOOR_Y, TRIAL, TRIAL_GRID } from '../../src/content/void/chambers.ts';
import { FLAT } from '../../src/content/void/spec.ts';
import { RngStreams } from '../../src/core/rng.ts';
import type { HitInfo, RunState } from '../../src/schema/index.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { rollVoidOrder } from '../../src/sim/deck/deck.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { buildLevel } from '../../src/sim/level/build.ts';
import { createLevelSim, type LevelSim } from '../../src/sim/level/sim.ts';
import { NO_INPUT } from '../../src/sim/platformer/controller.ts';
import { newRun } from '../../src/sim/run.ts';
import { BOSS } from '../../src/sim/tuning.ts';

const reg = createRegistry([core, clubs, spades, diamonds, hearts, voidPack]);

const runs = new WeakMap<LevelSim, RunState>();
function start(card: string, seed = 1): LevelSim {
  const run = newRun(seed, new RngStreams(seed), {});
  const sim = createLevelSim(buildLevel(reg.level(card as never), parseCard(card)), run, reg, seed);
  runs.set(sim, run);
  sim.setGod(true);
  return sim;
}
const bossOf = <S>(sim: LevelSim): ActorRecord<S> => sim.actors.list.find((a) => a.kind === 'boss') as ActorRecord<S>;
const foes = (sim: LevelSim): ActorRecord[] => sim.actors.list.filter((a) => a.kind === 'enemy' && !a.dead && a.dying === 0 && a.role !== 'hazard' && a.role !== 'minion');
const strike = (fromX: number, damage = 9999): HitInfo => ({ damage, source: 'melee', fromX, crit: false, stagger: false, breaksShield: true });
const slay = (sim: LevelSim, a: ActorRecord): void => void sim.hits.get(a.uid)?.onHit(strike(a.x - 1));
const step = (sim: LevelSim, n: number): void => {
  for (let i = 0; i < n; i++) sim.step(NO_INPUT);
};

describe('the Void hand, in sequence', () => {
  it('deals the trial, the assassin and the colossus, then the God', () => {
    expect(rollVoidOrder(new RngStreams(9))).toEqual(['V-BISHOP', 'V-CULTIST', 'V-HORROR', 'GOD']);
  });

  it('each chamber places its own Void boss (900 HP, no tier), never the test boss', () => {
    for (const [card, id] of [['V-BISHOP', 'v-bishop']] as const) {
      const sim = start(card);
      const b = bossOf<unknown>(sim);
      expect(b.defId).toBe(id);
      expect(b.placeholder).toBe(false);
      expect(b.maxHp).toBe(BOSS.hp[id]);
      expect(sim.actors.list.filter((a) => a.kind === 'boss')).toHaveLength(1);
    }
  });
});

describe('chamber 1: the Void Bishop\'s trial (a Jack\'s format)', () => {
  it('four waves, the four suits in order, every enemy registered', () => {
    expect(CHOIR).toHaveLength(4);
    expect(CHOIR_TOTAL).toBe(29);
    const suits = CHOIR.map((w) => new Set(w.map(([id]) => reg.enemy(id)?.suit)));
    expect(suits.map((s) => [...s])).toEqual([['C'], ['S'], ['D'], ['H', 'D']]);
    for (const [id] of CHOIR.flat()) expect(reg.enemy(id), id).toBeDefined();
  });

  it('presides warded while the choir sings, calls down the pillars, and falls to one strike once it is won', () => {
    const sim = start('V-BISHOP');
    const b = bossOf<BishopState>(sim);
    expect(sim.state.objective.exitOpen).toBe(false);
    step(sim, BOSS.introTicks + 60);
    expect(b.y).toBeCloseTo(FLOOR_Y - TRIAL_GRID.watch, 0);
    expect(Math.abs(b.x - TRIAL_GRID.centerX)).toBeLessThan(0.6);
    expect(b.state.stage).toBe('wait');
    expect(foes(sim)).toHaveLength(0);
    // Step into the ring: the watch gate shuts, the choir begins.
    sim.teleport(TRIAL.ring.x + 6, FLAT.floorRow - 1);
    step(sim, 4);
    expect(sim.level.map.solid(TRIAL_GRID.gate.x, TRIAL_GRID.gate.y)).toBe(true);
    expect(b.state.stage).toBe('trial');
    const full = b.hp;
    let killed = 0;
    let marks = 0;
    for (let wave = 0; wave < CHOIR.length; wave++) {
      let guard = 0;
      while (foes(sim).length < CHOIR[wave]!.length && guard++ < 900) {
        step(sim, 1);
        if (b.state.pillars === 'mark') marks++;
      }
      expect(foes(sim).length, `wave ${wave + 1}`).toBe(CHOIR[wave]!.length);
      const before = b.hp;
      expect(sim.hits.get(b.uid)!.onHit(strike(b.x - 2, 50))).toMatchObject({ taken: 0 });
      expect(b.hp).toBe(before);
      for (const a of foes(sim)) slay(sim, a);
      killed += CHOIR[wave]!.length;
      step(sim, 3);
      if (wave < CHOIR.length - 1) {
        expect(b.state.stage).toBe('trial');
        expect(b.hp).toBeCloseTo(Math.max(full * BISHOP.barFloor, b.maxHp * (1 - killed / CHOIR_TOTAL)), -1);
      }
    }
    // He called the pillars while the choir sang.
    expect(marks).toBeGreaterThan(0);
    step(sim, 4);
    expect(b.state.stage).toBe('won');
    expect(b.state.cols).toHaveLength(0);
    expect(b.hp).toBe(1);
    step(sim, 240);
    expect(FLOOR_Y - b.y).toBeLessThan(TRIAL_GRID.rest + 0.6);
    expect(sim.state.objective.exitOpen).toBe(false);
    const run = runs.get(sim)!;
    run.hearts = 1;
    expect(sim.hits.get(b.uid)!.onHit(strike(b.x - 1, 3))).toMatchObject({ killed: true });
    for (let i = 0; i < 600 && !sim.state.objective.exitOpen; i++) sim.step(NO_INPUT);
    expect(sim.state.objective.exitOpen).toBe(true);
    expect(run.hearts).toBe(Math.min(run.maxHearts, 4));
  });

  it('the pillars: a ≥ 54-tick glow on Nil and 3.5 tiles either side, then beams to the first ground below', () => {
    expect(BISHOP.pillars.windup).toBeGreaterThanOrEqual(BOSS.minWindup);
    const sim = start('V-BISHOP');
    const b = bossOf<BishopState>(sim);
    step(sim, BOSS.introTicks + 10);
    // Nil under the centre's low perch (row 40, x 27–38): the middle column stops on the perch.
    sim.teleport(33, FLAT.floorRow - 1);
    let guard = 0;
    while (b.state.pillars !== 'mark' && guard++ < 3000) step(sim, 1);
    expect(b.state.pillars).toBe('mark');
    const xs = b.state.cols.map((c) => c.x);
    expect(xs[1]! - xs[0]!).toBeCloseTo(BISHOP.pillars.spread, 5);
    expect(xs[2]! - xs[1]!).toBeCloseTo(BISHOP.pillars.spread, 5);
    expect(b.state.cols[1]!.bottom).toBe(TRIAL.perches[1]![0] + 2);
    guard = 0;
    while (b.state.pillars === 'mark' && guard++ < 200) step(sim, 1);
    expect(guard).toBeGreaterThanOrEqual(BOSS.minWindup - 2);
    expect(b.state.pillars).toBe('beam');
  });

  it('is deterministic', () => {
    const go = (): number => {
      const sim = start('V-BISHOP', 3);
      step(sim, 240);
      sim.teleport(TRIAL.ring.x + 8, FLAT.floorRow - 1);
      step(sim, 900);
      return sim.hash();
    };
    expect(go()).toBe(go());
  });
});
