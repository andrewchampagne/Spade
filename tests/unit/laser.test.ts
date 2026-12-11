/**
 * The Hammer's special, the Red Laser (the user, 2026-12-08: "shoot a laser out of it every 10 seconds thats red (the
 * same red as the diamond world), and it deals 2 damage"): L charges the raised hammer for 0.14 s, then a beam leaves it
 * toward the cursor, through every enemy on its line until stone, 24 damage each once (80% of the Hammer, 2026-12-09); 10 s cooldown from the shot.
 */
import { describe, expect, it } from 'vitest';
import bazaar from '../../src/content/bazaar/index.ts';
import core from '../../src/content/core/index.ts';
import { DIAMONDS } from '../../src/content/palettes.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { RngStreams } from '../../src/core/rng.ts';
import type { SimEvent } from '../../src/schema/index.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { buildLevel, FRAME } from '../../src/sim/level/build.ts';
import { createLevelSim, type LevelSim } from '../../src/sim/level/sim.ts';
import { SUB } from '../../src/sim/platformer/collide.ts';
import { NO_INPUT, type PlayerInput } from '../../src/sim/platformer/controller.ts';
import { newRun } from '../../src/sim/run.ts';
import { COMBAT, LASER, TICK_HZ } from '../../src/sim/tuning.ts';

/** A wide room (floor at row 10) with a wall at column 20. */
function room(): string[] {
  const rows = new Array<string>(17).fill('....................#');
  for (let r = 10; r < 17; r++) rows[r] = '#'.repeat(21);
  return rows;
}

function makeSim(weapon = 'hammer'): { sim: LevelSim; events: SimEvent[] } {
  const reg = createRegistry([core, bazaar]);
  const level = buildLevel({ id: '2C', name: 'Laser test', grid: room(), legend: {}, test: true }, parseCard('2C'));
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
const until = (sim: LevelSim, done: () => boolean, max = 1200): void => {
  for (let i = 0; i < max && !done(); i++) sim.step(NO_INPUT);
};
/** Presses L aiming at (dx, dy) tiles from Nil's feet, and steps through the charge. */
function fireAt(sim: LevelSim, dx: number, dy: number): void {
  const n = nilAt(sim);
  sim.step(input({ special: true, aimX: n.x + FRAME + dx, aimY: n.feet + FRAME + dy }));
  until(sim, () => !!sim.state.laser.beam, LASER.charge + 4);
}

describe('the Red Laser (the Hammer\'s special)', () => {
  it('is the Hammer\'s: the slot is ready, L charges, and the beam leaves after 0.14 s', () => {
    const { sim, events } = makeSim();
    expect(sim.special().state).toBe('ready');
    sim.step(input({ special: true }));
    expect(sim.state.laser.charge).toBeTruthy();
    expect(sim.state.laser.beam).toBeNull();
    expect(vfx(events, 'laser.charge')).toBe(1);
    until(sim, () => !!sim.state.laser.beam, LASER.charge + 4);
    expect(sim.state.laser.beam).toBeTruthy();
    expect(vfx(events, 'laser.fire')).toBe(1);
    expect(sim.special()).toMatchObject({ state: 'cooling' });
    expect(sim.whirl.slot().state).toBe('unclaimed');
    expect(sim.grenade.slot().state).toBe('unclaimed');
  });

  it('hits every enemy on its line once for 24 (80% of the Hammer), through the first, and not one off the line', () => {
    const { sim, events } = makeSim();
    const n = nilAt(sim);
    sim.spawnDummy(n.x + 5, n.feet);
    sim.spawnDummy(n.x + 8, n.feet);
    sim.spawnDummy(n.x + 6.5, n.feet - 6); // far above the line
    fireAt(sim, 8, -0.8);
    const [a, b, off] = sim.state.dummies;
    expect(LASER.damage).toBe(24);
    expect(a!.hits).toBe(1);
    expect(a!.last).toBe(24);
    expect(b!.hits).toBe(1);
    expect(b!.last).toBe(24);
    expect(off!.hits).toBe(0);
    expect(vfx(events, 'laser.hit')).toBe(2);
    // It is one shot: the beam lingers for 0.4 s without hitting again.
    until(sim, () => !sim.state.laser.beam, LASER.life + 40);
    expect(a!.hits).toBe(1);
    expect(sim.state.laser.beam).toBeNull();
  });

  it('runs through stone: the beam is not stopped by a wall (the user, 2026-12-08)', () => {
    const { sim, events } = makeSim();
    const n = nilAt(sim);
    fireAt(sim, 8, -0.8);
    const b = sim.state.laser.beam!;
    expect(b.stone).toBe(false);
    expect(Math.hypot(b.x1 - b.x0, b.y1 - b.y0)).toBeCloseTo(18, 1); // the full reach
    expect(b.x1 - FRAME).toBeGreaterThan(n.x + 6);
    expect(vfx(events, 'laser.stone')).toBe(0);
  });

  it('follows the cursor: aimed up and to the left it goes up and to the left', () => {
    const { sim } = makeSim();
    fireAt(sim, -4, -6);
    const b = sim.state.laser.beam!;
    expect(b.dir).toBe(-1);
    expect(b.x1).toBeLessThan(b.x0);
    expect(b.y1).toBeLessThan(b.y0);
  });

  it('a 10 s cooldown counts from the shot; an early press is denied; the ready glint; then it fires again', () => {
    expect(LASER.cooldown).toBe(10 * TICK_HZ);
    const { sim, events } = makeSim();
    fireAt(sim, 5, -0.8);
    expect(sim.state.laser.cd).toBe(LASER.cooldown);
    events.length = 0;
    sim.step(input({ special: true }));
    expect(sim.state.laser.charge).toBeNull();
    expect(vfx(events, 'laser.denied')).toBe(1);
    until(sim, () => sim.state.laser.cd === 0);
    expect(vfx(events, 'laser.ready')).toBe(1);
    sim.step(input({ special: true }));
    expect(sim.state.laser.charge).toBeTruthy();
    expect(sim.state.laser.shots).toBe(1);
  });

  it('a press just before the cooldown ends is remembered', () => {
    const { sim } = makeSim();
    fireAt(sim, 5, -0.8);
    until(sim, () => sim.state.laser.cd === COMBAT.bufferTicks - 2);
    sim.step(input({ special: true }));
    until(sim, () => sim.state.laser.cd === 0, 60);
    for (let i = 0; i < 4; i++) sim.step(NO_INPUT);
    expect(sim.state.laser.charge).toBeTruthy();
  });

  it('only the Hammer has it', () => {
    for (const w of ['edge', 'staff', 'shotgun', 'cards']) {
      const { sim } = makeSim(w);
      sim.step(input({ special: true }));
      for (let i = 0; i < 60; i++) sim.step(NO_INPUT);
      expect(sim.state.laser.shots, w).toBe(0);
      expect(sim.laser.slot().state, w).toBe('unclaimed');
    }
  });

  it('is deterministic: the same presses give the same hash', () => {
    const run = (): number => {
      const { sim } = makeSim();
      const n = nilAt(sim);
      sim.spawnDummy(n.x + 5, n.feet);
      for (let i = 0; i < 400; i++) sim.step(i === 3 ? input({ special: true, aimX: n.x + FRAME + 5, aimY: n.feet + FRAME - 0.8 }) : NO_INPUT);
      return sim.hash();
    };
    expect(run()).toBe(run());
  });

  it('is the Crimson Weald red (the Diamonds\' foliage ramp)', () => {
    expect(DIAMONDS.ramps['foliage']).toEqual(['#571424', '#7a1f30', '#a3303f', '#c8504f']);
  });
});
