/**
 * The Staff's special, the Stun Grenade (the user, 2026-12-08: "a greenish stun grenade that stuns all nearby enemies
 * for 1 second"; 2026-12-09: a fireball, 2 seconds): L flings it toward the cursor; it bursts on stone or an enemy, and
 * freezes every living enemy in its radius for 2 seconds (harmless meanwhile; bosses are not stunned); 6 s cooldown from the burst.
 */
import { describe, expect, it } from 'vitest';
import core from '../../src/content/core/index.ts';
import { STAFF } from '../../src/content/bazaar/weapons/staff.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { RngStreams } from '../../src/core/rng.ts';
import type { SimEvent } from '../../src/schema/index.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { buildLevel, FRAME } from '../../src/sim/level/build.ts';
import { createLevelSim, type LevelSim } from '../../src/sim/level/sim.ts';
import { SUB } from '../../src/sim/platformer/collide.ts';
import { NO_INPUT, type PlayerInput } from '../../src/sim/platformer/controller.ts';
import { newRun } from '../../src/sim/run.ts';
import { COMBAT, GRENADE, TICK_HZ } from '../../src/sim/tuning.ts';

/** A 2♣-sized room (11×17 interior), floor at row 10; wide enough for a throw. */
function room(): string[] {
  const rows = new Array<string>(17).fill('...............');
  for (let r = 10; r < 17; r++) rows[r] = '###############';
  return rows;
}

function makeSim(weapon = 'staff'): { sim: LevelSim; events: SimEvent[]; run: ReturnType<typeof newRun> } {
  const reg = createRegistry([core, { id: 'bazaar', weapons: [STAFF] }]);
  const level = buildLevel({ id: '2C', name: 'Grenade test', grid: room(), legend: {}, test: true }, parseCard('2C'));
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
  return { sim, events, run };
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

describe('the Stun Grenade (the Staff\'s special)', () => {
  it('is the Staff\'s: L lobs a canister ahead; the slot cools while it flies; the Edge\'s slot is not shown', () => {
    expect(STAFF.special).toBe('grenade');
    const { sim, events } = makeSim();
    expect(sim.special().state).toBe('ready');
    const n = nilAt(sim);
    sim.step(input({ special: true }));
    const g = sim.state.grenade.grenade!;
    expect(g).toBeTruthy();
    expect(g.vx).toBeGreaterThan(0);
    expect(vfx(events, 'grenade.throw')).toBe(1);
    expect(sim.special()).toMatchObject({ state: 'cooling', cooldown: 1 });
    expect(sim.whirl.slot().state).toBe('unclaimed');
    for (let i = 0; i < 12; i++) sim.step(NO_INPUT);
    expect(sim.state.grenade.grenade!.x - FRAME).toBeGreaterThan(n.x + 1);
  });

  it('flies to the cursor, bursts where it strikes the floor, and does no damage', () => {
    const { sim, events } = makeSim();
    const n = nilAt(sim);
    const monk = sim.spawn('lantern-monk', n.x + 9, n.feet)!;
    const hp = monk.hp;
    sim.step(input({ special: true, aimX: n.x + FRAME + 5, aimY: n.feet + FRAME }));
    until(sim, () => !sim.state.grenade.grenade);
    expect(sim.state.grenade.bursts).toBe(1);
    const b = sim.state.grenade.burst!;
    expect(Math.abs(b.x - FRAME - (n.x + 5))).toBeLessThan(2);
    expect(vfx(events, 'grenade.burst')).toBe(1);
    expect(events.find((e) => e.kind === 'vfx' && e.id === 'grenade.burst')).toMatchObject({ dir: GRENADE.radius });
    expect(monk.hp).toBe(hp);
  });

  it('stuns every living enemy in its radius for exactly 2 seconds, and nothing outside it', () => {
    expect(GRENADE.stun).toBe(2 * TICK_HZ);
    const { sim, events } = makeSim();
    const n = nilAt(sim);
    const a = sim.spawn('lantern-monk', n.x + 4.5, n.feet)!;
    const b = sim.spawn('lantern-monk', n.x + 6.5, n.feet)!;
    const far = sim.spawn('lantern-monk', n.x + 13, n.feet)!;
    sim.step(input({ special: true, aimX: n.x + FRAME + 5, aimY: n.feet + FRAME - 0.5 }));
    until(sim, () => sim.state.grenade.bursts > 0);
    expect(a.stun).toBeGreaterThan(GRENADE.stun - 3);
    expect(b.stun).toBeGreaterThan(GRENADE.stun - 3);
    expect(far.stun).toBe(0);
    expect(sim.state.grenade.stunned.map((e) => e.uid).sort()).toEqual([a.uid, b.uid].sort());
    expect(vfx(events, 'grenade.stun')).toBe(2);
    // Frozen: they do not move, and their bodies are harmless, for the second; then it wears off.
    const x0 = a.x;
    for (let i = 0; i < GRENADE.stun - 6; i++) {
      sim.step(NO_INPUT);
      expect(a.numb).toBeGreaterThan(0);
    }
    expect(Math.abs(a.x - x0)).toBeLessThan(0.05);
    until(sim, () => a.stun === 0, 30);
    expect(a.numb).toBe(0);
    for (let i = 0; i < 4; i++) sim.step(NO_INPUT);
    expect(sim.state.grenade.stunned).toHaveLength(0);
  });

  it('a stunned enemy\'s body does not hurt Nil; the same body hurts when it is not stunned', () => {
    const free = makeSim();
    const n = nilAt(free.sim);
    free.sim.spawn('lantern-monk', n.x + 0.1, n.feet);
    const hearts = free.run.hearts;
    for (let i = 0; i < 40; i++) free.sim.step(NO_INPUT);
    expect(free.run.hearts).toBeLessThan(hearts);
    const numb = makeSim();
    const m2 = numb.sim.spawn('lantern-monk', n.x + 0.1, n.feet)!;
    m2.stun = 400;
    m2.numb = 400;
    const h2 = numb.run.hearts;
    for (let i = 0; i < 120; i++) numb.sim.step(NO_INPUT);
    expect(numb.run.hearts).toBe(h2);
  });

  it('bursts at once on touching an enemy, before it has settled', () => {
    const { sim } = makeSim();
    const n = nilAt(sim);
    const monk = sim.spawn('lantern-monk', n.x + 3.2, n.feet)!;
    sim.step(input({ special: true, aimX: n.x + FRAME + 3.2, aimY: n.feet + FRAME - 1 }));
    until(sim, () => sim.state.grenade.bursts > 0, 200);
    expect(sim.state.grenade.bursts).toBe(1);
    expect(sim.state.grenade.burst!.tick).toBeLessThan(5);
    expect(monk.stun).toBeGreaterThan(0);
    expect(sim.state.grenade.burst!.x - FRAME).toBeLessThan(n.x + 4.5);
  });

  it('a boss is not stunned', () => {
    const { sim } = makeSim();
    const n = nilAt(sim);
    const boss = sim.spawn('test-boss', n.x + 5, n.feet);
    expect(boss).toBeTruthy();
    sim.step(input({ special: true, aimX: n.x + FRAME + 5, aimY: n.feet + FRAME - 0.5 }));
    until(sim, () => sim.state.grenade.bursts > 0, 200);
    expect(boss!.stun).toBe(0);
    expect(sim.state.grenade.stunned).toHaveLength(0);
  });

  it('a 6 s cooldown counts from the burst; an early press is denied; the ready glint, then it throws again', () => {
    expect(GRENADE.cooldown).toBe(6 * TICK_HZ);
    const { sim, events } = makeSim();
    sim.step(input({ special: true }));
    until(sim, () => sim.state.grenade.bursts > 0);
    expect(sim.state.grenade.cd).toBe(GRENADE.cooldown);
    events.length = 0;
    sim.step(input({ special: true }));
    expect(sim.state.grenade.grenade).toBeNull();
    expect(vfx(events, 'grenade.denied')).toBe(1);
    until(sim, () => sim.state.grenade.cd === 0);
    expect(vfx(events, 'grenade.ready')).toBe(1);
    sim.step(input({ special: true }));
    expect(sim.state.grenade.grenade).toBeTruthy();
    expect(sim.state.grenade.throws).toBe(2);
  });

  it('a press just before the cooldown ends is remembered', () => {
    const { sim } = makeSim();
    sim.step(input({ special: true }));
    until(sim, () => sim.state.grenade.bursts > 0);
    until(sim, () => sim.state.grenade.cd === COMBAT.bufferTicks - 2);
    sim.step(input({ special: true }));
    until(sim, () => sim.state.grenade.cd === 0, 60);
    for (let i = 0; i < 4; i++) sim.step(NO_INPUT);
    expect(sim.state.grenade.grenade).toBeTruthy();
  });

  it('only the Staff has it: another weapon cannot throw the canister', () => {
    const { sim } = makeSim('edge');
    sim.step(input({ special: true }));
    for (let i = 0; i < 60; i++) sim.step(NO_INPUT);
    expect(sim.state.grenade.throws).toBe(0);
    expect(sim.grenade.slot().state).toBe('unclaimed');
  });

  it('is deterministic: the same presses give the same hash', () => {
    const run = (): number => {
      const { sim } = makeSim();
      const n = nilAt(sim);
      sim.spawn('lantern-monk', n.x + 5, n.feet);
      for (let i = 0; i < 700; i++) sim.step(i === 3 || i === 500 ? input({ special: true, aimX: n.x + FRAME + 5, aimY: n.feet + FRAME }) : NO_INPUT);
      return sim.hash();
    };
    expect(run()).toBe(run());
  });
});
