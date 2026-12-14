import { describe, expect, it } from 'vitest';
import core from '../../src/content/core/index.ts';
import { EDGE } from '../../src/content/core/weapons.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { RngStreams } from '../../src/core/rng.ts';
import type { SimEvent } from '../../src/schema/index.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { buildLevel, FRAME } from '../../src/sim/level/build.ts';
import { createLevelSim, type LevelSim } from '../../src/sim/level/sim.ts';
import { SUB } from '../../src/sim/platformer/collide.ts';
import { NO_INPUT, type PlayerInput } from '../../src/sim/platformer/controller.ts';
import { newRun } from '../../src/sim/run.ts';
import { COMBAT, WHIRL } from '../../src/sim/tuning.ts';

/** A 2♣-sized room (11×17 interior), floor at row 10. */
function room(): string[] {
  const rows = new Array<string>(17).fill('...........');
  for (let r = 10; r < 17; r++) rows[r] = '###########';
  return rows;
}

function makeSim(weapon = 'edge'): { sim: LevelSim; events: SimEvent[] } {
  const reg = createRegistry([core]);
  const level = buildLevel({ id: '2C', name: 'Whirl test', grid: room(), legend: {}, test: true }, parseCard('2C'));
  const run = newRun(1, new RngStreams(1), {});
  run.weapon = weapon as typeof run.weapon;
  const sim = createLevelSim(level, run, reg, 1);
  const events: SimEvent[] = [];
  const step = sim.step.bind(sim);
  sim.step = (inp) => {
    step(inp);
    events.push(...sim.drainEvents());
  };
  for (let i = 0; i < 240 && sim.state.nil.phase === 'dropin'; i++) sim.step(NO_INPUT);
  for (let i = 0; i < 10; i++) sim.step(NO_INPUT);
  events.length = 0;
  return { sim, events };
}

const input = (p: Partial<PlayerInput> = {}): PlayerInput => ({ ...NO_INPUT, ...p });
const nilAt = (sim: LevelSim): { x: number; feet: number } => {
  const p = sim.state.player;
  return { x: (p.x + p.w / 2) / SUB - FRAME, feet: (p.y + p.h) / SUB - FRAME };
};
const vfx = (events: SimEvent[], id: string): number => events.filter((e) => e.kind === 'vfx' && e.id === id).length;
/** Steps until `done` (or `max` ticks), through hit-stop. */
const until = (sim: LevelSim, done: () => boolean, max = 1200): void => {
  for (let i = 0; i < max && !done(); i++) sim.step(NO_INPUT);
};

describe('the Whirling Blade (the Edge\'s special)', () => {
  it('is the Edge\'s: L throws it ahead; the slot cools while it flies', () => {
    expect(EDGE.special).toBe('whirl');
    const { sim, events } = makeSim();
    expect(sim.whirl.slot().state).toBe('ready');
    const start = nilAt(sim);
    sim.step(input({ special: true }));
    const w = sim.state.whirl.whirl!;
    expect(w).toBeTruthy();
    expect(w.phase).toBe('out');
    expect(w.vx).toBeGreaterThan(0);
    expect(vfx(events, 'whirl.cast')).toBe(1);
    expect(sim.whirl.slot()).toMatchObject({ state: 'cooling', cooldown: 1 });
    for (let i = 0; i < 20; i++) sim.step(NO_INPUT);
    expect(sim.state.whirl.whirl!.x - FRAME).toBeGreaterThan(start.x + 1.5);
  });

  it('flies out, hangs, swoops back and is caught; then a 3 s cooldown, and an early press is denied', () => {
    const { sim, events } = makeSim();
    sim.step(input({ special: true }));
    const phases = new Set<string>();
    until(sim, () => {
      const w = sim.state.whirl.whirl;
      if (w) phases.add(w.phase);
      return !w;
    });
    expect([...phases]).toEqual(['out', 'hang', 'back']);
    expect(vfx(events, 'whirl.turn')).toBe(1);
    expect(vfx(events, 'whirl.catch')).toBe(1);
    expect(sim.state.whirl.cd).toBe(WHIRL.cooldown);
    expect(WHIRL.cooldown).toBe(360);
    // Pressed early: denied, nothing thrown.
    events.length = 0;
    sim.step(input({ special: true }));
    expect(sim.state.whirl.whirl).toBeNull();
    expect(vfx(events, 'whirl.denied')).toBe(1);
    // Cooldown over: the ready glint, and it throws again.
    until(sim, () => sim.state.whirl.cd === 0);
    expect(vfx(events, 'whirl.ready')).toBe(1);
    sim.step(input({ special: true }));
    expect(sim.state.whirl.whirl).toBeTruthy();
    expect(sim.state.whirl.throws).toBe(2);
  });

  it('grinds a target for 9 on the rehit beat, and bursts once on first impact: 9 to everything in the blast', () => {
    const { sim, events } = makeSim();
    const n = nilAt(sim);
    sim.spawnDummy(n.x + 3, n.feet); // in its path
    sim.spawnDummy(n.x + 3, n.feet); // a second, on the same spot
    sim.spawnDummy(n.x + 4.4, n.feet); // within the blast's reach (2.6 tiles) of where the blade first touches
    sim.spawnDummy(n.x + 8.2, n.feet); // well outside it
    sim.step(input({ special: true }));
    until(sim, () => sim.state.whirl.whirl!.blasts > 0, 200);
    const w = sim.state.whirl.whirl!;
    expect(w.blasts).toBe(1);
    expect(vfx(events, 'whirl.blast')).toBe(1);
    const [a, b, near, far] = sim.state.dummies;
    // The blade's grind and the blast landed together on the first two (9 + 9); the third only felt the blast.
    expect(a!.hits).toBe(2);
    expect(b!.hits).toBe(2);
    expect(a!.total).toBe(WHIRL.damage + WHIRL.blast.damage);
    expect(near!.hits).toBe(1);
    expect(near!.last).toBe(WHIRL.blast.damage);
    expect(far!.hits).toBe(0);
    // The same target is ground again only after the rehit gap, and the leg's blast does not go off twice.
    const before = a!.hits;
    for (let i = 0; i < WHIRL.rehit - 4; i++) sim.step(NO_INPUT);
    expect(a!.hits).toBe(before);
    expect(sim.state.whirl.whirl!.blasts).toBe(1);
    // (At the longer 0.18 s beat the fast outward pass is over before the next tick: the next grind is on the way back.)
    for (let i = 0; i < 400 && a!.hits === before; i++) sim.step(NO_INPUT);
    expect(a!.hits).toBeGreaterThan(before);
    expect(WHIRL.damage).toBe(9);
    expect(WHIRL.blast.damage).toBe(9);
    // 3x the damage, ticking 2/3 as often (every 0.18 s, not 0.12 s).
    expect(WHIRL.rehit).toBe(Math.round(0.18 * 120));
  });

  it('a wall is an impact: the blast of the first leg goes off against it, once, and the blade turns', () => {
    const { sim, events } = makeSim();
    sim.teleport(9, nilAt(sim).feet);
    for (let i = 0; i < 4; i++) sim.step(NO_INPUT);
    events.length = 0;
    sim.step(input({ special: true }));
    until(sim, () => sim.state.whirl.whirl!.phase !== 'out');
    const w = sim.state.whirl.whirl!;
    expect(w.phase).toBe('hang');
    expect(vfx(events, 'whirl.wall')).toBe(1);
    expect(vfx(events, 'whirl.blast')).toBe(1);
    expect(w.blasts).toBe(1);
    // On the way back it is armed again: the second leg's impact is another blast.
    until(sim, () => sim.state.whirl.whirl?.phase === 'back', 60);
    expect(sim.state.whirl.whirl!.armed).toBe(true);
  });

  it('is about as big as Nil (25.6 px across against his 21 px)', () => {
    expect(WHIRL.radius * 2 * 16).toBeGreaterThan(21);
    expect(WHIRL.radius * 2 * 16).toBeLessThan(32);
  });

  it('a weapon without the special cannot throw it, and its slot is unclaimed', () => {
    const reg = createRegistry([core, { id: 'bazaar', weapons: [{ ...EDGE, id: 'hammer', name: 'Plain', special: undefined }] }]);
    const level = buildLevel({ id: '2C', name: 'No special', grid: room(), legend: {}, test: true }, parseCard('2C'));
    const run = newRun(1, new RngStreams(1), {});
    run.weapon = 'hammer';
    const sim = createLevelSim(level, run, reg, 1);
    for (let i = 0; i < 300; i++) sim.step(i > 250 ? input({ special: true }) : NO_INPUT);
    expect(sim.state.whirl.whirl).toBeNull();
    expect(sim.whirl.slot().state).toBe('unclaimed');
  });

  it('is deterministic: the same presses give the same hash', () => {
    const run = (): number => {
      const { sim } = makeSim();
      const n = nilAt(sim);
      sim.spawnDummy(n.x + 4, n.feet);
      for (let i = 0; i < 700; i++) sim.step(i === 3 || i === 500 ? input({ special: true }) : NO_INPUT);
      return sim.hash();
    };
    expect(run()).toBe(run());
  });

  it('a press just before the cooldown ends is remembered (the buffer), an earlier one is not', () => {
    const { sim } = makeSim();
    sim.step(input({ special: true }));
    until(sim, () => !sim.state.whirl.whirl);
    until(sim, () => sim.state.whirl.cd === COMBAT.bufferTicks - 2);
    sim.step(input({ special: true }));
    until(sim, () => sim.state.whirl.cd === 0, 60);
    for (let i = 0; i < 4; i++) sim.step(NO_INPUT);
    expect(sim.state.whirl.whirl).toBeTruthy();
  });
});

describe('the Whirling Blade aims at the cursor', () => {
  it('flies toward the cursor, not the way Nil moves, and turns Nil to face it', () => {
    const { sim } = makeSim();
    const n = nilAt(sim);
    // Cursor up and to the left (full-grid tiles) while Nil holds right.
    sim.step(input({ special: true, right: true, aimX: n.x + FRAME - 4, aimY: n.feet + FRAME - 5 }));
    const w = sim.state.whirl.whirl!;
    expect(w.vx).toBeLessThan(0);
    expect(w.vy).toBeLessThan(0);
    expect(w.dir).toBe(-1);
  });
});
