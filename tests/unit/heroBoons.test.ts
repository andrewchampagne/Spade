/**
 * The boons of 2026-12-11 (the user): Iris's wind aura on the double jump (the double jump itself is now everyone's),
 * Atlas's falling void sphere (once a level, 67% of Chaos in a wider blast), Athena's empowered next hit (×3 for 3 s,
 * 10 s recharge) and Artemis's ten seeking arrows (2 each, 10 s recharge; with nothing to seek they fade).
 */
import { describe, expect, it } from 'vitest';
import core from '../../src/content/core/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { RngStreams } from '../../src/core/rng.ts';
import type { BoonId, SimEvent } from '../../src/schema/index.ts';
import { BOON, boonValue } from '../../src/sim/boons.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { buildLevel, FRAME } from '../../src/sim/level/build.ts';
import { createLevelSim, type LevelSim } from '../../src/sim/level/sim.ts';
import { SUB } from '../../src/sim/platformer/collide.ts';
import { NO_INPUT, type PlayerInput } from '../../src/sim/platformer/controller.ts';
import { newRun } from '../../src/sim/run.ts';
import { secs } from '../../src/sim/tuning.ts';

/** A 2♣-sized room (11×17 interior), floor at row 10; `ceiling` lays a stone row across at that row. */
function room(ceiling?: number): string[] {
  const rows = new Array<string>(17).fill('...........');
  if (ceiling !== undefined) rows[ceiling] = '###########';
  for (let r = 10; r < 17; r++) rows[r] = '###########';
  return rows;
}

interface Rig {
  sim: LevelSim;
  events: SimEvent[];
  run: ReturnType<typeof newRun>;
  step(n?: number, inp?: Partial<PlayerInput>): void;
}

function rig(boons: BoonId[], ceiling?: number): Rig {
  const reg = createRegistry([core]);
  const level = buildLevel({ id: '2C', name: 'Boon test', grid: room(ceiling), legend: {}, test: true }, parseCard('2C'));
  const run = newRun(1, new RngStreams(1), { boons });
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

/** Steps until hit-stop is over (the sim is frozen during it). */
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
/** Plays until `done` (at most `max` ticks). */
const until = (r: Rig, done: () => boolean, max = 600): void => {
  for (let i = 0; i < max && !done(); i++) play(r, 1);
};
const nilX = (sim: LevelSim): number => (sim.state.player.x + sim.state.player.w / 2) / SUB;
const vfx = (events: SimEvent[], id: string): number => events.filter((e) => e.kind === 'vfx' && e.id === id).length;
const cue = (events: SimEvent[], id: string): boolean => events.some((e) => e.kind === 'cue' && e.id === id);

describe('Iris: the wind aura on the double jump (the user, 2026-12-11)', () => {
  it('the air jump bursts a ring of wind round his chest: 5 to everything within 2.75 tiles, behind him too; the jump off the floor none', () => {
    const r = rig(['iris']);
    r.sim.teleport(4, 10);
    play(r, 6);
    const x = nilX(r.sim) - FRAME;
    r.sim.spawnDummy(x + 1.5, 10);
    r.sim.spawnDummy(x - 1.5, 10); // behind him: the aura is round
    r.sim.spawnDummy(x + 5.5, 10); // outside it
    const [ahead, behind, far] = r.sim.state.dummies;
    r.step(1, { jumpPressed: true, jumpHeld: true });
    play(r, 6, { jumpHeld: true });
    expect(r.sim.state.player.grounded).toBe(false);
    expect(vfx(r.events, 'boon.iris.aura')).toBe(0); // the jump off the floor is a plain jump
    r.step(1, { jumpPressed: true, jumpHeld: true });
    expect(vfx(r.events, 'boon.iris.aura')).toBe(1);
    expect(cue(r.events, 'ability.iris')).toBe(true);
    expect([ahead!.hits, ahead!.last, behind!.hits, behind!.last, far!.hits]).toEqual([1, BOON.iris.damage, 1, BOON.iris.damage, 0]);
    expect(vfx(r.events, 'boon.iris.hit')).toBe(2);
    expect(r.sim.boons.state.gusts.length).toBe(1);
    // A third press in the same airtime is no jump and no aura; the gust fades.
    play(r, 3, { jumpHeld: true });
    r.step(1, { jumpPressed: true, jumpHeld: true });
    expect(vfx(r.events, 'boon.iris.aura')).toBe(1);
    play(r, BOON.iris.life + 1, { jumpHeld: true });
    expect(r.sim.boons.state.gusts.length).toBe(0);
  });

  it('without Iris the double jump is the same jump, with no aura', () => {
    const r = rig([]);
    r.sim.teleport(4, 10);
    play(r, 6);
    r.sim.spawnDummy(nilX(r.sim) - FRAME + 1.5, 10);
    const d = r.sim.state.dummies[0]!;
    r.step(1, { jumpPressed: true, jumpHeld: true });
    play(r, 6, { jumpHeld: true });
    r.step(1, { jumpPressed: true, jumpHeld: true });
    expect(r.sim.state.player.vy).toBeLessThan(0); // rising again
    expect(r.events.some((e) => e.kind === 'vfx' && e.id.startsWith('boon.iris'))).toBe(false);
    expect(d.hits).toBe(0);
  });
});

describe('Atlas: the falling void sphere (the user, 2026-12-11)', () => {
  it('Lv 1 strikes for 67% of Chaos (6.7 → 7)', () => {
    const run = newRun(1, new RngStreams(1), { boons: ['atlas', 'chaos'] });
    expect(boonValue(run, 'atlas')).toBeCloseTo(boonValue(run, 'chaos') * BOON.atlas.share, 5);
    expect(Math.round(boonValue(run, 'atlas'))).toBe(7);
  });

  it('a short cast, then a sphere falls onto the floor under the cursor: 7 to everything within 4 tiles, once; once a level', () => {
    const r = rig(['atlas']);
    r.sim.teleport(2, 10);
    play(r, 6);
    r.sim.spawnDummy(8, 10); // under the sphere
    r.sim.spawnDummy(5, 10); // 3 tiles off: inside the wide blast
    r.sim.spawnDummy(1, 10); // 7 tiles off: outside it
    const [under, wide, far] = r.sim.state.dummies;
    r.step(1, { abilityQ: true, aimX: 8 + FRAME, aimY: 9 + FRAME });
    expect(r.sim.state.nil.clip).toBe('castR');
    expect(r.sim.boons.slot('q')).toMatchObject({ boon: 'atlas', state: 'spent' });
    expect(r.sim.boons.state.atlas).toMatchObject({ phase: 'cast', floor: 10 + FRAME });
    expect(vfx(r.events, 'boon.atlas.mark')).toBe(1);
    expect(cue(r.events, 'ability.atlas')).toBe(true);
    play(r, BOON.atlas.cast);
    expect(r.sim.boons.state.atlas!.phase).toBe('fall');
    expect(vfx(r.events, 'boon.atlas.form')).toBe(1);
    expect(under!.hits).toBe(0);
    until(r, () => vfx(r.events, 'boon.atlas.impact') > 0, 240);
    const a = r.sim.boons.state.atlas!;
    expect(a.phase).toBe('burst');
    expect(a.y + a.r).toBeCloseTo(10 + FRAME, 5); // it lands with its bottom on the floor
    expect(a.x).toBeCloseTo(8 + FRAME, 5);
    expect([under!.hits, under!.total, wide!.hits, wide!.total, far!.hits]).toEqual([1, 7, 1, 7, 0]);
    expect(vfx(r.events, 'boon.atlas.hit')).toBe(2);
    expect(cue(r.events, 'ability.atlas.impact')).toBe(true);
    // The crater fades; there is no second sphere this level.
    play(r, secs(2));
    expect(r.sim.boons.state.atlas).toBeNull();
    r.step(1, { abilityQ: true, aimX: 8 + FRAME, aimY: 9 + FRAME });
    play(r, secs(1));
    expect(r.sim.boons.state.casts.q).toBe(1);
    expect(under!.hits).toBe(1);
  });

  it('under a low ceiling it forms beneath the stone and still lands on the floor', () => {
    const r = rig(['atlas'], 6); // four open rows over the floor
    r.sim.teleport(2, 10);
    play(r, 6);
    r.sim.spawnDummy(7, 10);
    const d = r.sim.state.dummies[0]!;
    r.step(1, { abilityQ: true, aimX: 7 + FRAME, aimY: 9 + FRAME });
    expect(r.sim.boons.state.atlas!.y).toBeGreaterThan(6 + FRAME); // below the ceiling row
    until(r, () => vfx(r.events, 'boon.atlas.impact') > 0, 240);
    const a = r.sim.boons.state.atlas!;
    expect(a.y + a.r).toBeCloseTo(10 + FRAME, 5);
    expect([d.hits, d.total]).toEqual([1, 7]);
  });

  it('with no cursor it falls 6 tiles ahead of him', () => {
    const r = rig(['atlas']);
    r.sim.teleport(2, 10);
    play(r, 6);
    const x = nilX(r.sim);
    r.step(1, { abilityQ: true });
    expect(r.sim.boons.state.atlas!.x).toBeCloseTo(x + BOON.atlas.ahead, 5);
  });
});

describe('Athena: the empowered next hit (the user, 2026-12-11)', () => {
  it('for 3 s the next hit that lands deals ×3 (the Edge: 30) with its impact frame; the one after is plain; 10 s recharge', () => {
    const r = rig(['athena']);
    r.sim.spawnDummy(nilX(r.sim) - FRAME + 1.2, 10);
    const d = r.sim.state.dummies[0]!;
    r.step(1, { abilityE: true });
    expect(r.sim.boons.slot('e')).toMatchObject({ boon: 'athena', state: 'cooling', secs: 10 });
    expect(r.sim.state.weapon.empower).toMatchObject({ mult: 3 });
    expect(vfx(r.events, 'boon.athena.cast')).toBe(1);
    play(r, 30);
    r.step(1, { attackPressed: true });
    play(r, 60);
    expect([d.hits, d.last]).toEqual([1, 30]);
    expect(vfx(r.events, 'boon.athena.impact')).toBe(1);
    expect(cue(r.events, 'ability.athena.impact')).toBe(true);
    expect(r.events.some((e) => e.kind === 'hitstop' && e.ticks === BOON.athena.hitstop)).toBe(true);
    expect(r.sim.state.weapon.empower).toBeNull();
    r.step(1, { attackPressed: true });
    play(r, 60);
    expect([d.hits, d.last]).toEqual([2, 10]);
    expect(vfx(r.events, 'boon.athena.impact')).toBe(1);
    play(r, secs(10));
    expect(r.sim.boons.slot('e').state).toBe('ready');
  });

  it('unused, the charge fades after 3 s and the next hit is plain', () => {
    const r = rig(['athena']);
    r.sim.spawnDummy(nilX(r.sim) - FRAME + 1.2, 10);
    const d = r.sim.state.dummies[0]!;
    r.step(1, { abilityE: true });
    play(r, BOON.athena.ticks - 2);
    expect(r.sim.state.weapon.empower).not.toBeNull();
    play(r, 3);
    expect(r.sim.state.weapon.empower).toBeNull();
    expect(vfx(r.events, 'boon.athena.fade')).toBe(1);
    r.step(1, { attackPressed: true });
    play(r, 60);
    expect([d.hits, d.last]).toEqual([1, 10]);
    expect(vfx(r.events, 'boon.athena.impact')).toBe(0);
  });
});

describe('Artemis: ten seeking arrows (the user, 2026-12-11)', () => {
  it('the volley fans out and seeks the enemies nearest him, shared round: 10 arrows of 2; 10 s recharge', () => {
    const r = rig(['artemis']);
    r.sim.teleport(2, 10);
    play(r, 6);
    r.sim.spawnDummy(6, 10);
    r.sim.spawnDummy(9, 10);
    const [near, far] = r.sim.state.dummies;
    r.step(1, { abilityQ: true, aimX: 9 + FRAME, aimY: 8 + FRAME });
    expect(r.sim.boons.slot('q')).toMatchObject({ boon: 'artemis', state: 'cooling', secs: 10 });
    expect(vfx(r.events, 'boon.artemis.draw')).toBe(1);
    play(r, BOON.artemis.cast + 1);
    expect(vfx(r.events, 'boon.artemis.loose')).toBe(1);
    until(r, () => near!.hits + far!.hits >= 10, 400);
    expect([near!.hits, far!.hits]).toEqual([5, 5]);
    expect(near!.total + far!.total).toBe(10 * BOON.artemis.damage);
    expect(vfx(r.events, 'boon.artemis.hit')).toBe(10);
    play(r, 4);
    expect(r.sim.boons.state.arrows.length).toBe(0);
    play(r, secs(10));
    expect(r.sim.boons.slot('q').state).toBe('ready');
  });

  it('with nothing to seek the arrows slow, hang and fade after a short while', () => {
    const r = rig(['artemis']);
    r.step(1, { abilityQ: true });
    play(r, BOON.artemis.cast + BOON.artemis.stagger * 10 + 2);
    expect(r.sim.boons.state.arrows.length).toBe(10);
    play(r, BOON.artemis.life + 4);
    expect(r.sim.boons.state.arrows.length).toBe(0);
    expect(vfx(r.events, 'boon.artemis.fade')).toBe(10);
  });
});
