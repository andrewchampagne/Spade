import { describe, expect, it } from 'vitest';
import core from '../../src/content/core/index.ts';
import { TEST_BOSS_ATTACKS, testBossFor } from '../../src/content/core/testBoss.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { Rng, RngStreams } from '../../src/core/rng.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { buildLevel } from '../../src/sim/level/build.ts';
import { chooseAttack, phaseFor, windupOf, type BossRun } from '../../src/sim/level/boss.ts';
import { createLevelSim } from '../../src/sim/level/sim.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { NO_INPUT } from '../../src/sim/platformer/controller.ts';
import { newRun } from '../../src/sim/run.ts';
import { BOSS } from '../../src/sim/tuning.ts';
import { actorRig, room } from '../helpers/actor.ts';

const machine = (a: ActorRecord): BossRun => (a as unknown as { boss: BossRun }).boss;

function bossRig(id = 'test-boss', seed = 3) {
  const rig = actorRig({ seed, grid: room(48, 16, 12), nil: { x: 12, y: 12 } });
  rig.nil.invulnerable = true;
  const boss = rig.spawn(id, 30, 12);
  return { rig, boss };
}

describe('the shared boss state machine (DESIGN_BIBLE §14.2)', () => {
  it('never picks the same attack twice in a row (1,000 seeded choices)', () => {
    const def = testBossFor('knave');
    const rng = new Rng(99);
    let last: string | null = null;
    const seen = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      const a = chooseAttack(def, 1, last, () => rng.next());
      expect(a.id).not.toBe(last);
      seen.add(a.id);
      last = a.id;
    }
    expect(seen.size).toBe(2);
  });

  it('phases begin at their HP fractions', () => {
    const def = testBossFor('v-bishop');
    expect(phaseFor(def, 900, 900)).toBe(1);
    expect(phaseFor(def, 451, 900)).toBe(1);
    expect(phaseFor(def, 450, 900)).toBe(2);
  });

  it('the intro is inactive; every windup is ≥ 54 ticks and opens with a glint and a tell; recover is the punish window', () => {
    for (const a of Object.values(TEST_BOSS_ATTACKS)) expect(windupOf(a)).toBeGreaterThanOrEqual(54);
    const { rig, boss } = bossRig();
    const run = machine(boss);
    expect(run.stage).toBe('intro');
    expect(rig.hit(boss)).toMatchObject({ taken: 0, blocked: true });
    rig.step(BOSS.introTicks);
    expect(run.stage).toBe('idle');
    // Track stage lengths over a few cycles.
    const spans: { stage: string; attack: string | null; start: number; end: number }[] = [];
    let cur = run.stage as string;
    let start = rig.tick;
    rig.step(2400, () => {
      if (run.stage !== cur) {
        spans.push({ stage: cur, attack: run.attack?.id ?? null, start, end: rig.tick });
        cur = run.stage;
        start = rig.tick;
      }
    });
    const windups = spans.filter((s) => s.stage === 'windup');
    expect(windups.length).toBeGreaterThan(3);
    for (const w of windups) expect(w.end - w.start).toBeGreaterThanOrEqual(54);
    const glints = rig.of('glint').filter((g) => g.actor === boss.uid);
    expect(glints.length).toBe(windups.length + (run.stage === 'windup' ? 1 : 0));
    for (const w of windups) expect(glints.some((g) => g.tick === w.start - 1)).toBe(true);
    expect(rig.of('cue').some((c) => c.id.startsWith('boss.test-boss.') && c.id.endsWith('.tell'))).toBe(true);
    // Consecutive attacks differ (no repeats).
    for (let i = 1; i < windups.length; i++) expect(windups[i]!.attack).not.toBe(windups[i - 1]!.attack);
    // The recover window lasts the attack's `recover` and the boss takes damage in it.
    const rec = spans.find((s) => s.stage === 'recover')!;
    expect(rec.end - rec.start).toBe(TEST_BOSS_ATTACKS[spans[spans.indexOf(rec) - 1]!.attack!]!.recover);
    for (let i = 0; i < 2400 && run.stage !== 'recover'; i++) rig.step();
    expect(rig.hit(boss)).toMatchObject({ taken: 10, killed: false });
  });

  it('roars at the phase threshold (invulnerable, pushes an adjacent Nil), then dies into the defeat beat', () => {
    const { rig, boss } = bossRig('v-cultist');
    rig.step(BOSS.introTicks + 1);
    const run = machine(boss);
    rig.nil.x = boss.x - 2;
    rig.hit(boss, { damage: boss.maxHp / 2 });
    expect(run.stage).toBe('roar');
    expect(run.phase).toBe(2);
    expect(rig.hit(boss)).toMatchObject({ blocked: true });
    rig.step(1);
    expect(rig.pushes.length).toBe(1);
    expect(rig.pushes[0]!.vx).toBeLessThan(0);
    rig.step(BOSS.roarTicks);
    expect(run.stage).toBe('idle');
    const hearts = (rig.run.hearts = 5);
    expect(rig.hit(boss, { damage: 9999 })).toMatchObject({ killed: true });
    expect(run.stage).toBe('defeat');
    rig.step(BOSS.defeatTicks + 1);
    expect(rig.sys.boss()).toBeNull();
    expect(rig.run.hearts).toBe(hearts + 3); // a Void win heals 3
    expect(rig.of('hitstop').length).toBeGreaterThanOrEqual(BOSS.defeatTicks);
  });

  it('Void and God cards spawn their boss (the test boss stands in) and keep the exit sealed until it falls', () => {
    const reg = createRegistry([core]);
    for (const id of ['V-BISHOP', 'GOD', 'JC'] as const) {
      const card = parseCard(id);
      const level = buildLevel(reg.level(id), card);
      const run = newRun(1, new RngStreams(1), {});
      const sim = createLevelSim(level, run, reg, 1);
      expect(sim.state.boss).not.toBeNull();
      expect(sim.state.objective.exitOpen).toBe(false);
      if (id === 'GOD') expect(sim.state.boss).toMatchObject({ id: 'god', max: 2700, bar: 'wide' });
      if (id === 'JC') expect(sim.state.boss).toMatchObject({ id: 'knave', max: 300 });
      sim.killAll();
      for (let i = 0; i < 400 && !sim.state.objective.exitOpen; i++) sim.step(NO_INPUT);
      expect(sim.state.objective.exitOpen).toBe(true);
      expect(sim.state.boss).toBeNull();
    }
  });

  it('Nil pogoes off the Monk hood in a level (and the hit lands)', () => {
    const reg = createRegistry([core]);
    const grid = Array.from({ length: 17 }, (_, y) => (y >= 14 ? '###########' : y === 13 ? '.....M.....' : '...........'));
    const level = buildLevel({ id: '2C', name: 'Pogo test', grid, legend: { M: 'lantern-monk' }, test: true }, parseCard('2C'));
    const sim = createLevelSim(level, newRun(1, new RngStreams(1), {}), reg, 1);
    for (let i = 0; i < 240 && sim.state.nil.phase === 'dropin'; i++) sim.step(NO_INPUT);
    const monk = sim.state.actors[0]!;
    const fx = monk.x - 2;
    sim.teleport(fx, monk.y - 2 - 30 / 16 - 0.4);
    let bounced = false;
    for (let i = 0; i < 30 && !bounced; i++) {
      sim.step({ ...NO_INPUT, down: true, attackPressed: i === 1 });
      bounced = sim.state.player.vy < -10;
    }
    expect(bounced).toBe(true);
    expect(monk.hp).toBeLessThan(monk.maxHp);
  });

  it('a level places enemies by legend letter', () => {
    const reg = createRegistry([core]);
    const grid = Array.from({ length: 17 }, (_, y) => (y >= 10 ? '###########' : y === 9 ? '..M.....g..' : '...........'));
    const level = buildLevel({ id: '2C', name: 'Monk test', grid, legend: { M: 'lantern-monk', g: 'glowmite' }, test: true }, parseCard('2C'));
    const sim = createLevelSim(level, newRun(1, new RngStreams(1), {}), reg, 1);
    expect(sim.state.actors.map((a) => a.defId)).toEqual(['lantern-monk', 'glowmite']);
    const a = sim.spawn('wisp', 5, 5);
    expect(a?.role).toBe('flitter');
    expect(sim.state.actors.length).toBe(3);
    const h1 = sim.hash();
    sim.step(NO_INPUT);
    expect(sim.hash()).not.toBe(h1);
  });
});
