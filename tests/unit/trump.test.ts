/**
 * The Razor Deck's special, the Trump Card (the user, 2026-12-11: "hold a charge of a card that becomes bigger and bigger
 * (like 3 stages) where the buildup is super big and the release determines the size, blast radius, and damage of the
 * projectile"): L lifts a card over Nil's head; it swells at once, at 0.55 s and at 1.25 s; letting go throws it toward
 * the cursor, cutting what it meets (10 / 22 / 40) and bursting on stone or at the end of its flight (5 / 11 / 22 in
 * 1.4 / 2.6 / 4.2 tiles). He walks slowly and cannot swing while it is up; a knock-back drops it; 5 s from the throw.
 */
import { describe, expect, it } from 'vitest';
import bazaar from '../../src/content/bazaar/index.ts';
import { WEAPON_CUES } from '../../src/content/bazaar/weapons/cues.ts';
import core from '../../src/content/core/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { RngStreams } from '../../src/core/rng.ts';
import type { RunState, SimEvent } from '../../src/schema/index.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { buildLevel, FRAME } from '../../src/sim/level/build.ts';
import { createLevelSim, type LevelSim } from '../../src/sim/level/sim.ts';
import { trumpStage } from '../../src/sim/level/trump.ts';
import { SUB } from '../../src/sim/platformer/collide.ts';
import { NO_INPUT, type PlayerInput } from '../../src/sim/platformer/controller.ts';
import { newRun } from '../../src/sim/run.ts';
import { TICK_HZ, TRUMP } from '../../src/sim/tuning.ts';

/** A wide room (floor at row 10) with a wall at column 20. */
function room(): string[] {
  const rows = new Array<string>(17).fill('....................#');
  for (let r = 10; r < 17; r++) rows[r] = '#'.repeat(21);
  return rows;
}

function makeSim(trophies?: RunState['trophies']): { sim: LevelSim; events: SimEvent[] } {
  const reg = createRegistry([core, bazaar]);
  const level = buildLevel({ id: '2C', name: 'Trump test', grid: room(), legend: {}, test: true }, parseCard('2C'));
  const run = newRun(1, new RngStreams(1), {});
  run.weapon = 'cards';
  if (trophies) run.trophies = { ...trophies };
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
const HELD: Partial<PlayerInput> = { specialHeld: true };
const nilAt = (sim: LevelSim): { x: number; feet: number } => {
  const p = sim.state.player;
  return { x: (p.x + p.w / 2) / SUB - FRAME, feet: (p.y + p.h) / SUB - FRAME };
};
const vfx = (events: SimEvent[], id: string): number => events.filter((e) => e.kind === 'vfx' && e.id === id).length;
const thaw = (sim: LevelSim, p: Partial<PlayerInput> = {}): void => {
  for (let i = 0; i < 60 && sim.state.hitstop > 0; i++) sim.step(input(p));
};
/** `n` ticks of play (hit-stop ticks do not count), with `p` held throughout. */
const play = (sim: LevelSim, n: number, p: Partial<PlayerInput> = {}): void => {
  for (let i = 0; i < n; i++) {
    thaw(sim, p);
    sim.step(input(p));
  }
};
const until = (sim: LevelSim, done: () => boolean, max = 600): void => {
  for (let i = 0; i < max && !done(); i++) play(sim, 1);
};
/** Presses L and holds it for `ticks` of play, then lets go aiming `dx`, `dy` tiles from the held card (none: no cursor). */
function throwAfter(sim: LevelSim, ticks: number, dx?: number, dy?: number): void {
  sim.step(input({ special: true, ...HELD }));
  play(sim, ticks, HELD);
  thaw(sim, HELD);
  const n = nilAt(sim);
  const aim = dx === undefined ? {} : { aimX: n.x + FRAME + TRUMP.ahead + dx, aimY: n.feet + FRAME - TRUMP.height + (dy ?? 0) };
  sim.step(input(aim));
}

describe('the Trump Card (the Razor Deck\'s special)', () => {
  it('is the Razor Deck\'s: L lifts a card over his head and it swells through three stages as he holds it', () => {
    const { sim, events } = makeSim();
    expect(sim.special().state).toBe('ready');
    expect([trumpStage(0), trumpStage(TRUMP.stages[1]!.at - 1), trumpStage(TRUMP.stages[1]!.at), trumpStage(TRUMP.stages[2]!.at)]).toEqual([0, 0, 1, 2]);
    sim.step(input({ special: true, ...HELD }));
    expect(sim.state.trump.charge).toMatchObject({ stage: 0 });
    expect(sim.state.nil.clip).toBe('castR');
    expect(vfx(events, 'trump.charge')).toBe(1);
    expect(sim.special().state).toBe('cooling'); // the slot shows it in hand
    play(sim, TRUMP.stages[1]!.at - 1, HELD);
    expect(sim.state.trump.charge!.stage).toBe(0);
    play(sim, 1, HELD);
    expect(sim.state.trump.charge!.stage).toBe(1);
    expect(vfx(events, 'trump.stage')).toBe(1);
    play(sim, TRUMP.stages[2]!.at - TRUMP.stages[1]!.at, HELD);
    expect(sim.state.trump.charge!.stage).toBe(2);
    expect(vfx(events, 'trump.stage')).toBe(2);
    expect(events.filter((e) => e.kind === 'cue').map((e) => e.id)).toEqual(
      expect.arrayContaining(['weapon.cards.trump.charge', 'weapon.cards.trump.stage2', 'weapon.cards.trump.stage3']),
    );
  });

  it('with the card up he walks at 55% of his pace and does not swing', () => {
    const a = makeSim();
    const b = makeSim();
    a.sim.step(input({ special: true, ...HELD }));
    b.sim.step(input());
    const xa = nilAt(a.sim).x;
    const xb = nilAt(b.sim).x;
    play(a.sim, 50, { ...HELD, right: true, attackPressed: true });
    play(b.sim, 50, { right: true });
    const da = nilAt(a.sim).x - xa;
    const db = nilAt(b.sim).x - xb;
    expect(da).toBeGreaterThan(0);
    expect(da / db).toBeGreaterThan(0.45);
    expect(da / db).toBeLessThan(0.7);
    expect(a.sim.state.weapon.swings).toBe(0);
  });

  it('let go at once: a small card flies toward the cursor, cuts what it meets for 10 and bursts on the floor', () => {
    const { sim, events } = makeSim();
    const n = nilAt(sim);
    sim.spawnDummy(n.x + 4, n.feet);
    const d = sim.state.dummies[0]!;
    throwAfter(sim, 0, 8, 2);
    expect(sim.state.trump.charge).toBeNull();
    expect(sim.state.trump.card).toMatchObject({ stage: 0 });
    expect(sim.state.trump.card!.vx).toBeGreaterThan(0);
    expect(sim.state.trump.card!.vy).toBeGreaterThan(0);
    expect(vfx(events, 'trump.throw')).toBe(1);
    expect(sim.special()).toMatchObject({ state: 'cooling', secs: 5 });
    until(sim, () => sim.state.trump.bursts > 0, 120);
    expect([d.hits, d.last]).toEqual([1, TRUMP.stages[0]!.damage]);
    expect(sim.state.trump.strikes).toBe(1);
    expect(events.find((e) => e.kind === 'vfx' && e.id === 'trump.burst')).toMatchObject({ dir: TRUMP.stages[0]!.blast.radius });
    // It burst on the floor, past the dummy.
    expect(sim.state.trump.burst!.x - FRAME).toBeGreaterThan(n.x + 7);
  });

  it('held to the third stage: a huge card that cuts for 40, then bursts for 22 on what it did not cut within 4.2 tiles', () => {
    const { sim, events } = makeSim();
    const n = nilAt(sim);
    sim.spawnDummy(n.x + 3, n.feet); // in its path
    sim.spawnDummy(n.x + 9, n.feet); // by the burst
    sim.spawnDummy(n.x + 14, n.feet); // too far
    const [cut, blast, far] = sim.state.dummies;
    throwAfter(sim, TRUMP.stages[2]!.at, 8, 3);
    expect(sim.state.trump.card).toMatchObject({ stage: 2 });
    until(sim, () => sim.state.trump.bursts > 0, 200);
    expect([cut!.hits, cut!.last, blast!.hits, blast!.last, far!.hits]).toEqual([1, 40, 1, 22, 0]);
    expect(events.find((e) => e.kind === 'vfx' && e.id === 'trump.burst')).toMatchObject({ dir: TRUMP.stages[2]!.blast.radius });
    expect(events.some((e) => e.kind === 'cue' && e.id === 'weapon.cards.trump.burst3')).toBe(true);
  });

  it('held past 4 s it throws itself; with no cursor it flies the way he faces', () => {
    const { sim, events } = makeSim();
    sim.step(input({ special: true, ...HELD }));
    play(sim, TRUMP.maxHold, HELD);
    expect(sim.state.trump.throws).toBe(1);
    expect(sim.state.trump.card).toMatchObject({ stage: 2, vy: 0 });
    expect(sim.state.trump.card!.vx).toBeGreaterThan(0);
    expect(vfx(events, 'trump.throw')).toBe(1);
  });

  it('a blow that knocks him back drops the card, and nothing is spent', () => {
    const { sim, events } = makeSim();
    sim.step(input({ special: true, ...HELD }));
    play(sim, 20, HELD);
    sim.hurt(1, nilAt(sim).x + FRAME + 1);
    play(sim, 2, HELD);
    expect(sim.state.trump.charge).toBeNull();
    expect(sim.state.trump.throws).toBe(0);
    expect(vfx(events, 'trump.drop')).toBe(1);
    expect(sim.special().state).toBe('ready');
  });

  it('recharges 5 s from the throw: a press before then is refused', () => {
    const { sim, events } = makeSim();
    throwAfter(sim, 0);
    expect(sim.state.trump.cd).toBe(TRUMP.cooldown);
    play(sim, 30);
    sim.step(input({ special: true }));
    expect(vfx(events, 'trump.denied')).toBe(1);
    expect(sim.state.trump.charge).toBeNull();
    play(sim, TRUMP.cooldown);
    expect(sim.special().state).toBe('ready');
    expect(vfx(events, 'trump.ready')).toBe(1);
  });

  it('the courts\' trophies: +20% special damage a pick (10 → 12) and a 10% shorter recharge a pick', () => {
    const { sim } = makeSim({ specialDamage: 1, specialCooldown: 1 });
    const n = nilAt(sim);
    sim.spawnDummy(n.x + 4, n.feet);
    const d = sim.state.dummies[0]!;
    throwAfter(sim, 0, 8, 2);
    expect(sim.state.trump.cd).toBe(Math.round(TRUMP.cooldown * 0.9));
    expect(sim.special()).toMatchObject({ state: 'cooling', secs: Math.ceil((TRUMP.cooldown * 0.9) / TICK_HZ) });
    until(sim, () => sim.state.trump.bursts > 0, 120);
    expect(d.last).toBe(12);
  });

  it('only the Razor Deck has it, and every cue it plays is defined', () => {
    // A run on the Edge (the default weapon): no Trump Card.
    const reg = createRegistry([core, bazaar]);
    const level = buildLevel({ id: '2C', name: 'Trump test', grid: room(), legend: {}, test: true }, parseCard('2C'));
    const other = createLevelSim(level, newRun(1, new RngStreams(1), {}), reg, 1);
    expect(other.trump.slot().state).toBe('unclaimed');
    // Every cue a full charge, throw and burst plays is a defined cue.
    const { sim, events } = makeSim();
    sim.spawnDummy(nilAt(sim).x + 3, nilAt(sim).feet);
    throwAfter(sim, TRUMP.stages[2]!.at, 8, 3);
    until(sim, () => sim.state.trump.bursts > 0, 200);
    play(sim, TRUMP.cooldown + 2);
    const ids = new Set(WEAPON_CUES.map((c) => c.id));
    const cues = events.flatMap((e) => (e.kind === 'cue' ? [e.id] : []));
    const played = [...new Set(cues.filter((id) => id.startsWith('weapon.cards.trump')))];
    expect(played.length).toBeGreaterThanOrEqual(6);
    for (const id of played) expect(ids.has(id), id).toBe(true);
  });
});
