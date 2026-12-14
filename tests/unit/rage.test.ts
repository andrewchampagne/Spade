/**
 * The void bar (the user, 2026-12-11): it fills 5% for a hit that costs Nil hearts and 0.1% for every point he deals an
 * enemy; full, X unleashes it: a roar, 15 s untouchable while it drains, the claws on the attack key (a radial void slash,
 * 14 to everything in it) and the void beam on the special key (gathers 0.35 s while he aims, then 15 to everything on its
 * line, through stone; every 3 s). His weapon and its special rest meanwhile.
 */
import { describe, expect, it } from 'vitest';
import core from '../../src/content/core/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { RngStreams } from '../../src/core/rng.ts';
import type { SimEvent } from '../../src/schema/index.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { buildLevel, FRAME } from '../../src/sim/level/build.ts';
import { createLevelSim, type LevelSim } from '../../src/sim/level/sim.ts';
import { SUB } from '../../src/sim/platformer/collide.ts';
import { NO_INPUT, type PlayerInput } from '../../src/sim/platformer/controller.ts';
import { newRun } from '../../src/sim/run.ts';
import { RAGE } from '../../src/sim/tuning.ts';

/** A 2♣-sized room (11×17 interior), floor at row 10; `wall` puts a 1-wide pillar at that column (rows 4–9). */
function room(wall?: number): string[] {
  const rows = new Array<string>(17).fill('...........');
  for (let r = 4; r < 10; r++) if (wall !== undefined) rows[r] = [...rows[r]!].map((c, i) => (i === wall ? '#' : c)).join('');
  for (let r = 10; r < 17; r++) rows[r] = '###########';
  return rows;
}

interface Rig {
  sim: LevelSim;
  events: SimEvent[];
  run: ReturnType<typeof newRun>;
  step(n?: number, inp?: Partial<PlayerInput>): void;
}

function rig(wall?: number): Rig {
  const reg = createRegistry([core]);
  const level = buildLevel({ id: '2C', name: 'Rage test', grid: room(wall), legend: {}, test: true }, parseCard('2C'));
  const run = newRun(1, new RngStreams(1), {});
  const sim = createLevelSim(level, run, reg, 1);
  const events: SimEvent[] = [];
  const step = (n = 1, inp: Partial<PlayerInput> = {}): void => {
    for (let i = 0; i < n; i++) {
      sim.step({ ...NO_INPUT, ...inp });
      events.push(...sim.drainEvents());
    }
  };
  for (let i = 0; i < 240 && sim.state.nil.phase === 'dropin'; i++) step();
  expect(sim.state.nil.phase).toBe('play');
  step(10);
  events.length = 0;
  return { sim, events, run, step };
}

const thaw = (r: Rig, inp: Partial<PlayerInput> = {}): void => {
  for (let i = 0; i < 60 && r.sim.state.hitstop > 0; i++) r.step(1, inp);
};
/** Steps `n` ticks of play (hit-stop ticks do not count). */
const play = (r: Rig, n: number, inp: Partial<PlayerInput> = {}): void => {
  for (let i = 0; i < n; i++) {
    thaw(r, inp);
    r.step(1, inp);
  }
};
const nilX = (sim: LevelSim): number => (sim.state.player.x + sim.state.player.w / 2) / SUB;
const vfx = (events: SimEvent[], id: string): number => events.filter((e) => e.kind === 'vfx' && e.id === id).length;
const cue = (events: SimEvent[], id: string): boolean => events.some((e) => e.kind === 'cue' && e.id === id);

/** A full bar, then X: the unleash, and the roar's hit-stop thawed. */
function unleash(r: Rig): void {
  r.run.rage = 1;
  r.step(1, { unleash: true });
  expect(r.sim.rage.active()).toBe(true);
  thaw(r);
}

describe('the void bar fills (the user, 2026-12-11)', () => {
  it('a hit that costs hearts adds 5%; the i-frames after it add nothing', () => {
    const r = rig();
    expect(r.run.rage ?? 0).toBe(0);
    r.sim.hurt(1, nilX(r.sim) + 1);
    expect(r.run.rage).toBeCloseTo(RAGE.perHit, 9);
    r.sim.hurt(1, nilX(r.sim) + 1); // untouchable for a moment: no hearts, no fill
    expect(r.run.rage).toBeCloseTo(RAGE.perHit, 9);
  });

  it('every point he deals an enemy adds 0.1% (the Edge\'s 10 on a monk: 1%); a training dummy adds none', () => {
    const r = rig();
    const x = nilX(r.sim) - FRAME;
    const monk = r.sim.spawn('lantern-monk', x + 1.2, 10)!;
    const hp = monk.hp;
    r.step(1, { attackPressed: true });
    for (let i = 0; i < 30 && monk.hp === hp; i++) r.step();
    expect(monk.hp).toBe(hp - 10);
    expect(r.run.rage).toBeCloseTo(10 * RAGE.perDamage, 9);
    const r2 = rig();
    r2.sim.spawnDummy(nilX(r2.sim) - FRAME + 1.2, 10);
    r2.step(1, { attackPressed: true });
    play(r2, 40);
    expect(r2.sim.state.dummies[0]!.hits).toBe(1);
    expect(r2.run.rage ?? 0).toBe(0);
  });

  it('20 hits taken fill it: it says so once and stays full', () => {
    const r = rig();
    for (let i = 0; i < 19; i++) r.sim.rage.wounded();
    r.step();
    expect(r.run.rage).toBeCloseTo(0.95, 9);
    expect(vfx(r.events, 'rage.full')).toBe(0);
    r.sim.rage.wounded();
    r.step();
    expect(r.run.rage).toBe(1);
    expect(vfx(r.events, 'rage.full')).toBe(1);
    expect(cue(r.events, 'rage.full')).toBe(true);
    r.sim.rage.wounded();
    r.sim.rage.dealt(50);
    r.step();
    expect(r.run.rage).toBe(1);
    expect(vfx(r.events, 'rage.full')).toBe(1);
  });

  it('X short of full is refused and spends nothing', () => {
    const r = rig();
    r.run.rage = 0.6;
    r.step(1, { unleash: true });
    expect(r.sim.rage.active()).toBe(false);
    expect(r.run.rage).toBeCloseTo(0.6, 9);
    expect(cue(r.events, 'rage.denied')).toBe(true);
    expect(vfx(r.events, 'rage.denied')).toBe(1);
  });
});

describe('the unleash: 15 s of the demon (the user, 2026-12-11)', () => {
  it('X with a full bar: a roar that stings and shoves what is near, then 15 s untouchable; the bar empties and does not fill meanwhile', () => {
    const r = rig();
    const x = nilX(r.sim) - FRAME;
    const monk = r.sim.spawn('lantern-monk', x + 3, 10)!;
    const hp = monk.hp;
    const hearts = r.run.hearts;
    r.run.rage = 1;
    r.step(1, { unleash: true });
    expect(r.sim.state.rage.left).toBe(RAGE.ticks);
    expect(r.run.rage).toBe(0);
    expect(r.sim.state.nil.invulnerable).toBe(true);
    expect(monk.hp).toBe(hp - RAGE.roarDamage);
    expect(vfx(r.events, 'rage.unleash')).toBe(1);
    expect(vfx(r.events, 'rage.roar.hit')).toBe(1);
    expect(cue(r.events, 'rage.unleash')).toBe(true);
    expect(r.events.some((e) => e.kind === 'hitstop' && e.ticks === RAGE.roarHitstop)).toBe(true);
    thaw(r);
    play(r, 30);
    expect(monk.x - FRAME).toBeGreaterThan(x + 3.5); // shoved away
    r.sim.hurt(2, nilX(r.sim) + 1);
    expect(r.run.hearts).toBe(hearts);
    r.sim.rage.dealt(200);
    r.sim.rage.wounded();
    expect(r.run.rage).toBe(0);
    expect(r.sim.state.rage.unleashes).toBe(1);
  });

  it('the claws (the attack key): a void slash tears everything within 3.1 tiles of a point ahead of him, 14 each, behind him too; the weapon rests', () => {
    const r = rig();
    r.sim.teleport(4, 10);
    play(r, 6);
    const x = nilX(r.sim) - FRAME;
    r.sim.spawnDummy(x + 1.5, 10); // ahead
    r.sim.spawnDummy(x - 1.2, 10); // behind: the slash is radial
    r.sim.spawnDummy(x + 5.5, 10); // out of reach
    const [ahead, behind, far] = r.sim.state.dummies;
    unleash(r);
    const swings = r.sim.state.weapon.swings;
    r.step(1, { attackPressed: true });
    expect(vfx(r.events, 'rage.claw')).toBe(1);
    play(r, RAGE.claw.cycle);
    expect([ahead!.hits, ahead!.last, behind!.hits, behind!.last, far!.hits]).toEqual([1, RAGE.claw.damage, 1, RAGE.claw.damage, 0]);
    expect(cue(r.events, 'rage.claw.hit')).toBe(true);
    expect(r.sim.state.weapon.swings).toBe(swings);
    // Held, they keep coming, hand after hand; each slash tears each target once.
    play(r, RAGE.claw.cycle * 3, { attackHeld: true });
    play(r, RAGE.claw.cycle * 2);
    const claws = r.sim.state.rage.claws;
    expect(claws).toBeGreaterThanOrEqual(4);
    expect(ahead!.hits).toBe(claws);
    expect(r.sim.state.weapon.swings).toBe(swings);
  });

  it('the void beam (the special key): it gathers 0.35 s while he aims, then 15 to everything on its line, through stone; every 3 s', () => {
    const r = rig(6);
    r.sim.teleport(3, 10);
    play(r, 6);
    r.sim.spawnDummy(5, 10); // on the line
    r.sim.spawnDummy(9, 10); // past the pillar: the beam goes through stone
    r.sim.spawnDummy(1, 10); // behind him
    const [near, past, behind] = r.sim.state.dummies;
    unleash(r);
    const aim = { aimX: 10 + FRAME, aimY: 8.5 + FRAME };
    r.step(1, { special: true, ...aim });
    expect(r.sim.state.rage.beam).toMatchObject({ phase: 'charge' });
    expect(r.sim.rage.rooted()).toBe(true);
    expect(vfx(r.events, 'rage.beam.charge')).toBe(1);
    play(r, RAGE.beam.charge - 2, aim);
    expect(near!.hits).toBe(0);
    play(r, 3, aim);
    expect([near!.hits, near!.last, past!.hits, past!.last, behind!.hits]).toEqual([1, RAGE.beam.damage, 1, RAGE.beam.damage, 0]);
    expect(r.sim.state.rage.beam).toMatchObject({ phase: 'fire', hits: 2 });
    expect(vfx(r.events, 'rage.beam.fire')).toBe(1);
    expect(r.sim.special().state).toBe('ready'); // the Whirling Blade stayed home
    // A press before 3 s is lost; after it, the beam fires again.
    r.step(1, { special: true, ...aim });
    play(r, 30, aim);
    expect(r.sim.state.rage.beams).toBe(1);
    play(r, RAGE.beam.cooldown, aim);
    expect(vfx(r.events, 'rage.beam.ready')).toBe(1);
    r.step(1, { special: true, ...aim });
    play(r, RAGE.beam.charge + 2, aim);
    expect(r.sim.state.rage.beams).toBe(2);
    expect([near!.hits, past!.hits, behind!.hits]).toEqual([2, 2, 0]);
  });

  it('after 15 s it ends: the weapon is his again and the bar fills from empty', () => {
    const r = rig();
    r.run.rage = 1;
    r.step(1, { unleash: true });
    play(r, RAGE.ticks - 1);
    expect(r.sim.rage.active()).toBe(true);
    play(r, 1);
    expect(r.sim.rage.active()).toBe(false);
    expect(vfx(r.events, 'rage.end')).toBe(1);
    expect(r.run.rage).toBe(0);
    const swings = r.sim.state.weapon.swings;
    r.step(1, { attackPressed: true });
    play(r, 4);
    expect(r.sim.state.weapon.swings).toBe(swings + 1);
    r.sim.rage.wounded();
    expect(r.run.rage).toBeCloseTo(RAGE.perHit, 9);
  });

  it('a heartbeat beats under the rush, quicker in its last 2 s (P4-SFX)', () => {
    const r = rig();
    unleash(r);
    const beats = (): number => r.events.filter((e) => e.kind === 'cue' && e.id === 'rage.heartbeat').length;
    play(r, RAGE.ticks - RAGE.fastLast - 2);
    const slow = beats();
    expect(slow).toBe(Math.floor((RAGE.ticks - RAGE.fastLast - 2 - RAGE.firstBeat) / RAGE.beat) + 1);
    play(r, RAGE.fastLast + 2);
    expect(beats() - slow).toBeGreaterThanOrEqual(Math.floor(RAGE.fastLast / RAGE.beatFast));
    expect(r.sim.rage.active()).toBe(false);
    const after = beats();
    play(r, RAGE.beat * 2);
    expect(beats()).toBe(after);
  });

  it('two sims given the same presses hash the same', () => {
    const go = (): number => {
      const r = rig(6);
      r.sim.spawnDummy(5, 10);
      r.sim.spawn('lantern-monk', 8, 10);
      r.run.rage = 1;
      r.step(1, { unleash: true });
      for (let t = 0; t < 400; t++) r.step(1, { attackHeld: t % 50 < 30, special: t % 97 === 0, right: t % 120 < 40, aimX: 9 + FRAME, aimY: 8 + FRAME });
      return r.sim.hash();
    };
    expect(go()).toBe(go());
  });
});
