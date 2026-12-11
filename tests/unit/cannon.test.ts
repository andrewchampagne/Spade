/**
 * The Shotgun's special, the Cannonball (the user, 2026-12-11: "a special that fires a cannonball style shot that
 * knocks people back"): L shoulders the gun through a short fuse, then an iron ball leaves toward the cursor, plows
 * through every enemy on its way (26 each, a daze and a shove by size, §7.1) and bursts on stone or at the end of its
 * flight (10 to what it did not strike); the kick shoves Nil back; 6 s cooldown from the shot.
 */
import { describe, expect, it } from 'vitest';
import bazaar from '../../src/content/bazaar/index.ts';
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
import { CANNON, COMBAT, TICK_HZ } from '../../src/sim/tuning.ts';

/** A wide room (floor at row 10) with a wall at column 20. */
function room(): string[] {
  const rows = new Array<string>(17).fill('....................#');
  for (let r = 10; r < 17; r++) rows[r] = '#'.repeat(21);
  return rows;
}

function makeSim(weapon = 'shotgun'): { sim: LevelSim; events: SimEvent[] } {
  const reg = createRegistry([core, bazaar]);
  const level = buildLevel({ id: '2C', name: 'Cannon test', grid: room(), legend: {}, test: true }, parseCard('2C'));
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
/** Presses L aiming at (dx, dy) tiles from Nil's feet, and steps through the fuse. */
function fireAt(sim: LevelSim, dx: number, dy: number): void {
  const n = nilAt(sim);
  sim.step(input({ special: true, aimX: n.x + FRAME + dx, aimY: n.feet + FRAME + dy }));
  until(sim, () => !!sim.state.cannon.ball, CANNON.charge + 4);
}

describe('the Cannonball (the Shotgun\'s special)', () => {
  it('is the Shotgun\'s: the slot is ready, L lights the fuse, and the ball leaves after it', () => {
    const { sim, events } = makeSim();
    expect(sim.special().state).toBe('ready');
    sim.step(input({ special: true }));
    expect(sim.state.cannon.charge).toBeTruthy();
    expect(sim.state.cannon.ball).toBeNull();
    expect(vfx(events, 'cannon.charge')).toBe(1);
    until(sim, () => !!sim.state.cannon.ball, CANNON.charge + 4);
    const b = sim.state.cannon.ball!;
    expect(b).toBeTruthy();
    expect(b.vx).toBeGreaterThan(0);
    expect(vfx(events, 'cannon.fire')).toBe(1);
    expect(events.filter((e) => e.kind === 'cue').map((e) => e.id)).toEqual(
      expect.arrayContaining(['weapon.shotgun.cannon.charge', 'weapon.shotgun.cannon.fire']),
    );
    expect(sim.special()).toMatchObject({ state: 'cooling' });
    expect(sim.whirl.slot().state).toBe('unclaimed');
    expect(sim.laser.slot().state).toBe('unclaimed');
    expect(sim.grenade.slot().state).toBe('unclaimed');
  });

  it('plows through every enemy on its way, 26 each and once, then bursts on stone', () => {
    const { sim, events } = makeSim();
    const n = nilAt(sim);
    sim.spawnDummy(n.x + 4, n.feet);
    sim.spawnDummy(n.x + 7, n.feet);
    sim.spawnDummy(n.x + 5.5, n.feet - 6); // far above the line
    fireAt(sim, 7, -0.8);
    until(sim, () => !sim.state.cannon.ball);
    const [a, b, off] = sim.state.dummies;
    expect(CANNON.damage).toBe(26);
    expect(a!.hits).toBe(1);
    expect(a!.last).toBe(26);
    expect(b!.hits).toBe(1);
    expect(b!.last).toBe(26);
    expect(off!.hits).toBe(0);
    expect(sim.state.cannon.strikes).toBe(2);
    expect(vfx(events, 'cannon.hit')).toBe(2);
    expect(sim.state.cannon.bursts).toBe(1);
    expect(events.find((e) => e.kind === 'vfx' && e.id === 'cannon.burst')).toMatchObject({ dir: CANNON.blast.radius });
    // It burst on stone, past the dummies, well before the end of its flight.
    const burst = sim.state.cannon.burst!;
    expect(burst.x - FRAME).toBeGreaterThan(n.x + 7);
  });

  it('knocks an enemy back the way it flies, dazes it, and the enemy keeps its feet when it survives', () => {
    const { sim } = makeSim();
    const n = nilAt(sim);
    const monk = sim.spawn('lantern-monk', n.x + 3.5, n.feet)!;
    const hp = monk.hp;
    const x0 = monk.x;
    fireAt(sim, 6, -0.8);
    until(sim, () => sim.state.cannon.strikes > 0, 60);
    expect(monk.hp).toBe(hp - CANNON.damage);
    expect(monk.stun).toBeGreaterThan(0);
    for (let i = 0; i < 40; i++) sim.step(NO_INPUT);
    // A medium body takes half the shove (§7.1): still well over a tile.
    expect(monk.x - x0).toBeGreaterThan(1);
  });

  it('the burst hits what the ball did not strike, for 10, and nothing farther than its radius', () => {
    const { sim } = makeSim();
    const n = nilAt(sim);
    // Aimed into the floor 5 tiles ahead: a dummy beside the impact (above the ball's path), one far off.
    const near = n.x + 6;
    sim.spawnDummy(near, n.feet);
    sim.spawnDummy(n.x + 14, n.feet);
    fireAt(sim, 4.6, 0);
    until(sim, () => !sim.state.cannon.ball);
    const [d, far] = sim.state.dummies;
    expect(sim.state.cannon.bursts).toBe(1);
    expect(d!.hits).toBe(1);
    expect([CANNON.damage, CANNON.blast.damage]).toContain(d!.last);
    expect(far!.hits).toBe(0);
  });

  it('kicks Nil back, away from the shot', () => {
    const { sim } = makeSim();
    const x0 = nilAt(sim).x;
    fireAt(sim, 8, -0.8);
    for (let i = 0; i < CANNON.recoilTicks + 4; i++) sim.step(NO_INPUT);
    expect(nilAt(sim).x).toBeLessThan(x0 - 0.3);
  });

  it('a 6 s cooldown counts from the shot; an early press is denied; the ready glint; then it fires again', () => {
    expect(CANNON.cooldown).toBe(6 * TICK_HZ);
    const { sim, events } = makeSim();
    fireAt(sim, 5, -0.8);
    expect(sim.state.cannon.cd).toBe(CANNON.cooldown);
    until(sim, () => !sim.state.cannon.ball);
    events.length = 0;
    sim.step(input({ special: true }));
    expect(sim.state.cannon.charge).toBeNull();
    expect(vfx(events, 'cannon.denied')).toBe(1);
    until(sim, () => sim.state.cannon.cd === 0);
    expect(vfx(events, 'cannon.ready')).toBe(1);
    sim.step(input({ special: true }));
    expect(sim.state.cannon.charge).toBeTruthy();
    until(sim, () => !!sim.state.cannon.ball, CANNON.charge + 4);
    expect(sim.state.cannon.shots).toBe(2);
  });

  it('a press just before the cooldown ends is remembered', () => {
    const { sim } = makeSim();
    fireAt(sim, 5, -0.8);
    until(sim, () => sim.state.cannon.cd === COMBAT.bufferTicks - 2);
    sim.step(input({ special: true }));
    until(sim, () => sim.state.cannon.cd === 0, 60);
    for (let i = 0; i < 4; i++) sim.step(NO_INPUT);
    expect(sim.state.cannon.charge ?? sim.state.cannon.ball).toBeTruthy();
    expect(sim.state.cannon.shots + (sim.state.cannon.charge ? 1 : 0)).toBe(2);
  });

  it('only the Shotgun has it', () => {
    for (const w of ['edge', 'hammer', 'staff', 'cards']) {
      const { sim } = makeSim(w);
      sim.step(input({ special: true }));
      for (let i = 0; i < 60; i++) sim.step(NO_INPUT);
      expect(sim.state.cannon.shots, w).toBe(0);
      expect(sim.cannon.slot().state, w).toBe('unclaimed');
    }
  });

  it('is deterministic: the same presses give the same hash', () => {
    const run = (): number => {
      const { sim } = makeSim();
      const n = nilAt(sim);
      sim.spawnDummy(n.x + 5, n.feet);
      sim.spawn('lantern-monk', n.x + 8, n.feet);
      for (let i = 0; i < 400; i++) sim.step(i === 3 ? input({ special: true, aimX: n.x + FRAME + 5, aimY: n.feet + FRAME - 0.8 }) : NO_INPUT);
      return sim.hash();
    };
    expect(run()).toBe(run());
  });
});
