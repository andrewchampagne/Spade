/**
 * The Jacks' swarm trials (the user, 2026-12-10: "make the jack a swarming trial chamber"): each J card places its
 * Trial Seal, whose bar is the trial's progress. The real levels in a full level sim with every suit's enemies: step
 * into the ring, the waves pour in one after another, the Seal can't be hurt until the last falls, then it descends and
 * one strike claims the trial and opens the gate.
 */
import { describe, expect, it } from 'vitest';
import clubs from '../../src/content/clubs/index.ts';
import core from '../../src/content/core/index.ts';
import court from '../../src/content/court/index.ts';
import diamonds from '../../src/content/diamonds/index.ts';
import hearts from '../../src/content/hearts/index.ts';
import spades from '../../src/content/spades/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { SEAL, type SealState } from '../../src/content/court/bosses/trial.ts';
import { TRIAL, TRIAL_GRID, TRIALS, trialTotal } from '../../src/content/court/trialSpec.ts';
import { RngStreams } from '../../src/core/rng.ts';
import type { HitInfo, RunState } from '../../src/schema/index.ts';
import { parseCard } from '../../src/sim/cards.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { buildLevel } from '../../src/sim/level/build.ts';
import { createLevelSim, type LevelSim } from '../../src/sim/level/sim.ts';
import { NO_INPUT } from '../../src/sim/platformer/controller.ts';
import { newRun } from '../../src/sim/run.ts';
import { BOSS, GOLD } from '../../src/sim/tuning.ts';

const reg = createRegistry([core, clubs, spades, diamonds, hearts, court]);

const runs = new WeakMap<LevelSim, RunState>();
function start(card: string): LevelSim {
  const run = newRun(1, new RngStreams(1), {});
  const sim = createLevelSim(buildLevel(reg.level(card as never), parseCard(card)), run, reg, 1);
  runs.set(sim, run);
  sim.setGod(true);
  return sim;
}
const seal = (sim: LevelSim): ActorRecord<SealState> | undefined => sim.actors.list.find((a) => a.kind === 'boss') as ActorRecord<SealState> | undefined;
const foes = (sim: LevelSim): ActorRecord[] => sim.actors.list.filter((a) => a.kind === 'enemy' && !a.dead && a.dying === 0 && a.role !== 'hazard' && a.role !== 'minion');
const strike = (fromX: number, damage = 9999): HitInfo => ({ damage, source: 'melee', fromX, crit: false, stagger: false, breaksShield: true });
const slay = (sim: LevelSim, a: ActorRecord): void => void sim.hits.get(a.uid)?.onHit(strike(a.x - 1));
const step = (sim: LevelSim, n: number): void => {
  for (let i = 0; i < n; i++) sim.step(NO_INPUT);
};

describe('the Jacks\' swarm trials', () => {
  it('four trials, one per suit, each with four waves of the suit\'s own enemies (all registered)', () => {
    expect(TRIALS.map((t) => t.card)).toEqual(['JC', 'JS', 'JD', 'JH']);
    for (const t of TRIALS) {
      expect(t.waves).toHaveLength(4);
      expect(trialTotal(t)).toBeGreaterThanOrEqual(24);
      for (const [id] of t.waves.flat()) {
        const def = reg.enemy(id);
        expect(def, `${t.card}: ${id}`).toBeDefined();
        expect(def!.suit).toBe(t.suit);
      }
    }
  });

  it.each(TRIALS.map((t) => [t.card, t] as const))('%s: the Seal watches from above, unhurt, until the swarm is beaten; one strike claims it', (card, t) => {
    const sim = start(card);
    const s = seal(sim)!;
    expect(s.defId).toBe(t.boss);
    expect(sim.state.boss).toMatchObject({ id: t.boss });
    expect(sim.state.objective.exitOpen).toBe(false);
    // It floats at its post over the ring's centre, high out of reach, and nothing spawns before Nil steps in.
    step(sim, BOSS.introTicks + 30);
    expect(s.y).toBeCloseTo(TRIAL_GRID.floorY - TRIAL_GRID.watch, 0);
    expect(Math.abs(s.x - TRIAL_GRID.centerX)).toBeLessThan(0.6);
    expect(foes(sim)).toHaveLength(0);
    expect(s.state.stage).toBe('wait');
    // Step into the ring: the watch gate shuts, the trial begins.
    sim.teleport(TRIAL.ring.x + 4, TRIAL.floorRow - 1);
    step(sim, 4);
    expect(sim.level.map.solid(TRIAL_GRID.gate.x, TRIAL_GRID.gate.y)).toBe(true);
    expect(s.state.stage).toBe('trial');
    const full = s.hp;
    // Every wave, in turn: the Seal blocks every hit, its bar drains with each kill.
    let killedAll = 0;
    for (let wave = 0; wave < t.waves.length; wave++) {
      let guard = 0;
      while (foes(sim).length < t.waves[wave]!.length && guard++ < 600) step(sim, 1);
      expect(foes(sim).length, `${card} wave ${wave + 1}`).toBe(t.waves[wave]!.length);
      const before = s.hp;
      expect(sim.hits.get(s.uid)!.onHit(strike(s.x - 2, 50))).toMatchObject({ taken: 0 });
      expect(s.hp).toBe(before);
      for (const a of foes(sim)) slay(sim, a);
      killedAll += t.waves[wave]!.length;
      step(sim, 3);
      if (wave < t.waves.length - 1) {
        expect(s.state.stage).toBe('trial');
        expect(s.hp).toBeLessThan(before);
        expect(s.hp).toBeCloseTo(Math.max(full * SEAL.barFloor, s.maxHp * (1 - killedAll / trialTotal(t))), -1);
      }
    }
    // Won: the gate opens, the Seal settles low at one strike's worth, and the exit still waits for it.
    step(sim, 4);
    expect(sim.level.map.solid(TRIAL_GRID.gate.x, TRIAL_GRID.gate.y)).toBe(false);
    expect(s.state.stage).toBe('won');
    expect(s.hp).toBe(1);
    step(sim, SEAL.descend + 120);
    expect(TRIAL_GRID.floorY - s.y).toBeLessThan(TRIAL_GRID.rest + 0.6);
    expect(sim.state.objective.exitOpen).toBe(false);
    const run = runs.get(sim)!;
    const gold = run.gold;
    const hp = run.hearts;
    expect(sim.hits.get(s.uid)!.onHit(strike(s.x - 1, 3))).toMatchObject({ killed: true });
    for (let i = 0; i < 600 && !sim.state.objective.exitOpen; i++) sim.step(NO_INPUT);
    expect(sim.state.objective.exitOpen).toBe(true);
    expect(sim.state.boss).toBeNull();
    expect(run.gold - gold).toBeGreaterThanOrEqual(GOLD.courtClear.J);
    expect(run.hearts).toBeGreaterThanOrEqual(hp);
  });

  it('is deterministic: the same seed and inputs give the same hash', () => {
    const run = (): number => {
      const sim = start('JD');
      step(sim, 240);
      sim.teleport(TRIAL.ring.x + 6, TRIAL.floorRow - 1);
      step(sim, 900);
      return sim.hash();
    };
    expect(run()).toBe(run());
  });
});
