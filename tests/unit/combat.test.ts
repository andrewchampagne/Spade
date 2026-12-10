import { describe, expect, it } from 'vitest';
import core from '../../src/content/core/index.ts';
import { EDGE } from '../../src/content/core/weapons.ts';
import { HAMMER } from '../../src/content/bazaar/weapons/hammer.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { RngStreams } from '../../src/core/rng.ts';
import type { ContentPack, HitInfo, SimEvent, WeaponDef } from '../../src/schema/index.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { buildLevel, FRAME } from '../../src/sim/level/build.ts';
import { scaleBox, scaleSwing, swingTicks, weaponScale } from '../../src/sim/level/combat.ts';
import { damageMods, resolveDamage } from '../../src/sim/level/damage.ts';
import { knockbackFor } from '../../src/sim/level/hits.ts';
import { createLevelSim, type LevelSim } from '../../src/sim/level/sim.ts';
import { SUB } from '../../src/sim/platformer/collide.ts';
import { NO_INPUT, type PlayerInput } from '../../src/sim/platformer/controller.ts';
import { newRun } from '../../src/sim/run.ts';
import { COMBAT, FEEL } from '../../src/sim/tuning.ts';

/** A 2♣-sized room (11×17 interior), floor at row 10; `seals` puts a seal ('P') on the floor at those columns. */
function room(seals: number[] = []): string[] {
  const rows = new Array<string>(17).fill('...........');
  rows[9] = [...'...........'].map((c, i) => (seals.includes(i) ? 'P' : c)).join('');
  rows[10] = '###########';
  for (let r = 11; r < 17; r++) rows[r] = '###########';
  return rows;
}

function makeSim(opts: { seals?: number[]; weapon?: WeaponDef } = {}): { sim: LevelSim; events: SimEvent[] } {
  const packs: ContentPack[] = [core];
  if (opts.weapon) packs.push({ id: 'bazaar', weapons: [opts.weapon] });
  const reg = createRegistry(packs);
  const level = buildLevel({ id: '2C', name: 'Combat test', grid: room(opts.seals), legend: {}, test: true }, parseCard('2C'));
  const run = newRun(1, new RngStreams(1), {});
  if (opts.weapon) run.weapon = opts.weapon.id;
  const sim = createLevelSim(level, run, reg, 1);
  const events: SimEvent[] = [];
  const step = sim.step.bind(sim);
  sim.step = (inp) => {
    step(inp);
    events.push(...sim.drainEvents());
  };
  for (let i = 0; i < 240 && sim.state.nil.phase === 'dropin'; i++) sim.step(NO_INPUT);
  expect(sim.state.nil.phase).toBe('play');
  for (let i = 0; i < 10; i++) sim.step(NO_INPUT);
  events.length = 0;
  return { sim, events };
}

const input = (p: Partial<PlayerInput> = {}): PlayerInput => ({ ...NO_INPUT, ...p });
/** Nil's centre and feet in interior tiles. */
const nilAt = (sim: LevelSim): { x: number; feet: number } => {
  const p = sim.state.player;
  return { x: (p.x + p.w / 2) / SUB - FRAME, feet: (p.y + p.h) / SUB - FRAME };
};
/** Steps until hit-stop is over (the sim is frozen during it). */
const thaw = (sim: LevelSim): void => {
  for (let i = 0; i < 60 && sim.state.hitstop > 0; i++) sim.step(NO_INPUT);
};

describe('the Edge (DESIGN_BIBLE §7.2)', () => {
  it('has a 34-tick cycle: active 0–6, 27 recovery, 10 damage, and the chain resets after 0.35 s', () => {
    for (const sw of [...EDGE.chain, EDGE.up, EDGE.down]) {
      expect(swingTicks(sw)).toBe(34);
      expect(sw).toMatchObject({ damage: 10, startup: 0, active: 7, recovery: 27 });
    }
    expect(EDGE.chain).toHaveLength(3);
    expect(EDGE.chainWindow).toBe(42);
    expect(EDGE.chain[2]!.knockback).toBe(EDGE.chain[0]!.knockback * 1.5);
  });

  it('mashing chains side 1 → 2 → 3 → 1 on exactly 34-tick swings', () => {
    const { sim } = makeSim();
    const starts: { tick: number; index: number }[] = [];
    let last = 0;
    for (let t = 0; t < 34 * 4 + 5; t++) {
      sim.step(input({ attackPressed: true }));
      const w = sim.state.weapon;
      if (w.swings !== last && w.swing) {
        last = w.swings;
        starts.push({ tick: sim.state.tick, index: w.swing.index });
      }
    }
    expect(starts.map((s) => s.index)).toEqual([0, 1, 2, 0, 1]);
    for (let i = 1; i < starts.length; i++) expect(starts[i]!.tick - starts[i - 1]!.tick).toBe(34);
  });

  it('buffers a press made during the recovery (fires the tick the swing ends)', () => {
    const { sim } = makeSim();
    sim.step(input({ attackPressed: true }));
    const t0 = sim.state.tick;
    for (let t = 1; t < 34; t++) sim.step(input({ attackPressed: t === 12 }));
    expect(sim.state.weapon.swings).toBe(1);
    sim.step(NO_INPUT);
    expect(sim.state.weapon.swings).toBe(2);
    expect(sim.state.tick - t0).toBe(34);
    expect(sim.state.weapon.swing?.index).toBe(1);
  });

  it('holds a press made early in a long recovery until the swing ends (the Hammer, 2026-12-10)', () => {
    const { sim } = makeSim({ weapon: HAMMER });
    sim.step(input({ attackPressed: true }));
    const t0 = sim.state.tick;
    const total = swingTicks(HAMMER.chain[0]!);
    for (let t = 1; t < total; t++) sim.step(input({ attackPressed: t === 20 })); // 70 ticks before it ends
    expect(sim.state.weapon.swings).toBe(1);
    sim.step(NO_INPUT);
    expect(sim.state.weapon.swings).toBe(2);
    expect(sim.state.tick - t0).toBe(total);
  });

  it('continues the chain 0.35 s (42 ticks) after a swing ends, and restarts at 43', () => {
    for (const [idle, want] of [[42, 1], [43, 0]] as const) {
      const { sim } = makeSim();
      sim.step(input({ attackPressed: true }));
      for (let t = 1; t < 34; t++) sim.step(NO_INPUT); // the swing's last tick
      for (let t = 0; t < idle; t++) sim.step(NO_INPUT); // ends on the first, then idle - 1 more
      sim.step(input({ attackPressed: true }));
      expect(sim.state.weapon.swing?.index).toBe(want);
    }
  });

  it('up and down swings play their clips and restart the chain', () => {
    const { sim } = makeSim();
    sim.step(input({ attackPressed: true }));
    for (let t = 1; t < 34; t++) sim.step(NO_INPUT);
    sim.step(input({ attackPressed: true, up: true }));
    expect(sim.state.weapon.swing?.kind).toBe('up');
    expect(sim.state.nil.clip).toBe('up');
    for (let t = 1; t < 40; t++) sim.step(NO_INPUT);
    sim.step(input({ attackPressed: true }));
    expect(sim.state.weapon.swing?.index).toBe(0);
  });

  it('Fenrir divides the cycle by 1.25 (min 8 ticks)', () => {
    expect(swingTicks(scaleSwing(EDGE.chain[0]!, 1.25))).toBe(27);
    expect(swingTicks(scaleSwing(EDGE.chain[0]!, 10))).toBe(8);
    expect(scaleSwing(EDGE.chain[0]!, 1)).toBe(EDGE.chain[0]);
  });
});

describe('the damage pipeline (DESIGN_BIBLE §7.1)', () => {
  const none = { bonus: 0, critChance: 0 };
  it('applies the bonus bucket as × (1 + sum), then rounds once (minimum 1)', () => {
    expect(resolveDamage(10, none, 1, {}).damage).toBe(10);
    expect(resolveDamage(10, { bonus: 0.25, critChance: 0 }, 1, {}).damage).toBe(13); // 12.5 → 13
    expect(resolveDamage(10, { bonus: 0.2 + 0.3, critChance: 0 }, 1, {}).damage).toBe(15); // summed, not compounded
    expect(resolveDamage(0.2, none, 1, {}).damage).toBe(1);
  });

  it('crits after the bucket: ×2 on bosses (rounded once at the end), outright kills otherwise', () => {
    const crit = { bonus: 0.1, critChance: 0.1 };
    expect(resolveDamage(7, crit, 0.05, { boss: true })).toEqual({ damage: 15, crit: true }); // 7 × 1.1 × 2 = 15.4
    expect(resolveDamage(7, crit, 0.05, { hp: 80 })).toEqual({ damage: 80, crit: true });
    expect(resolveDamage(7, crit, 0.5, { hp: 80 })).toEqual({ damage: 8, crit: false });
  });

  it('adds percent effects (Ra) of the tier-scaled max HP after crits', () => {
    expect(resolveDamage(0, none, 1, { maxHp: 300 }, 0.35).damage).toBe(105);
  });

  it('Size Charms grow the weapon 15% each about Nil\'s hand (no damage bonus)', () => {
    const run = newRun(1, new RngStreams(1), {});
    run.charms = 3;
    expect(damageMods({ run, levelTick: 0 }).bonus).toBe(0);
    expect(weaponScale(run)).toBeCloseTo(1.45);
    expect(scaleBox({ x: -3, y: -30, w: 41, h: 25 }, 2)).toEqual({ x: -6, y: -48, w: 82, h: 50 });
  });

  it('knockback dealt by size: S full + 10 ticks of stagger, M half, L none', () => {
    const hit: HitInfo = { damage: 10, source: 'melee', dir: 'side', fromX: 5, crit: false, stagger: false, breaksShield: false, knockback: 7 };
    expect(knockbackFor('S', hit, 6)).toEqual({ vx: 7, stun: COMBAT.staggerTicks });
    expect(knockbackFor('M', hit, 4)).toEqual({ vx: -3.5, stun: 5 });
    expect(knockbackFor('L', hit, 6)).toEqual({ vx: 0, stun: 0 });
  });
});

describe('hits (P2-T06)', () => {
  it('hits each target once per swing, with hit-stop, trauma, a spark and a cue', () => {
    const { sim, events } = makeSim();
    const at = nilAt(sim);
    sim.spawnDummy(at.x + 1.1, at.feet);
    sim.step(input({ attackPressed: true, right: true }));
    expect(sim.state.dummies[0]!.hits).toBe(1);
    expect(sim.state.hitstop).toBe(EDGE.chain[0]!.hitstop);
    expect(events).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: 'hitstop', ticks: 6 }),
      expect.objectContaining({ kind: 'shake', trauma: COMBAT.hitTrauma }),
      expect.objectContaining({ kind: 'vfx', id: 'hit.spark.side' }),
      expect.objectContaining({ kind: 'cue', id: 'weapon.edge.hit' }),
    ]));
    // Frozen: hit-stop skips ticks.
    const tick = sim.state.tick;
    sim.step(NO_INPUT);
    expect(sim.state.tick).toBe(tick);
    thaw(sim);
    for (let t = 0; t < 30; t++) sim.step(NO_INPUT);
    expect(sim.state.dummies[0]!.hits).toBe(1); // the rest of the active window did not hit again
    expect(sim.state.dummies[0]!.flash).toBe(0);
    for (let t = 0; t < 10; t++) sim.step(input({ attackPressed: t === 0 })); // buffered until the swing ends
    thaw(sim);
    expect(sim.state.dummies[0]!.hits).toBe(2);
    expect(sim.state.dummies[0]!.total).toBe(20);
  });

  it('misses a target out of reach and pushes Nil back on a side hit', () => {
    const { sim } = makeSim();
    const at = nilAt(sim);
    // The Edge reaches about 4.2 tiles ahead (EDGE_SIZE, the user 2026-12-09).
    sim.spawnDummy(at.x + 5.5, at.feet);
    sim.step(input({ attackPressed: true }));
    for (let t = 0; t < 10; t++) sim.step(NO_INPUT);
    expect(sim.state.dummies[0]!.hits).toBe(0);
    const { sim: sim2 } = makeSim();
    const at2 = nilAt(sim2);
    sim2.spawnDummy(at2.x + 1, at2.feet);
    sim2.step(input({ attackPressed: true }));
    thaw(sim2);
    for (let t = 0; t < 4; t++) sim2.step(NO_INPUT);
    expect(nilAt(sim2).x).toBeLessThan(at2.x);
  });

  it('enemy boxes hurt Nil through attackNil only when they overlap his hurtbox', () => {
    const { sim } = makeSim();
    const p = sim.state.player;
    const x = (p.x + p.w / 2) / SUB;
    const y = (p.y + p.h) / SUB;
    expect(sim.attackNil({ x0: x + 2, y0: y - 1, x1: x + 3, y1: y }, 1, x + 2.5)).toBe(false);
    expect(sim.attackNil({ x0: x, y0: y - 1, x1: x + 1, y1: y }, 1, x + 1)).toBe(true);
    expect(sim.state.player.vx).toBeLessThan(0);
  });
});

describe('seals and pogo (DESIGN_BIBLE §5.4, §3.4)', () => {
  it('one hit breaks a seal; the last one opens the exit', () => {
    // Far apart: the Edge reaches about 4.2 tiles (EDGE_SIZE).
    const { sim, events } = makeSim({ seals: [2, 9] });
    expect(sim.state.objective.sealsLeft).toBe(2);
    sim.teleport(1.2, 10);
    sim.step(input({ attackPressed: true, right: true }));
    thaw(sim);
    expect(sim.state.objective.sealsLeft).toBe(1);
    expect(sim.state.sealsStanding).toEqual([false, true]);
    expect(events.some((e) => e.kind === 'cue' && e.id === 'level.seal')).toBe(true);
    expect(sim.state.objective.exitOpen).toBe(false);
    sim.teleport(8.2, 10);
    for (let t = 0; t < 40; t++) sim.step(input({ attackPressed: t === 0, right: t === 0 }));
    expect(sim.state.objective.sealsLeft).toBe(0);
    expect(sim.state.objective.exitOpen).toBe(true);
    expect(events.some((e) => e.kind === 'cue' && e.id === 'level.lastseal')).toBe(true);
    expect(events.some((e) => e.kind === 'cue' && e.id === 'level.exit-open')).toBe(true);
  });

  /** Nil falling just above a seal at column 5, then a down attack. Returns vy after the pogo. */
  function pogoOff(weapon?: WeaponDef, enemy = false): { vy: number; sim: LevelSim } {
    const { sim } = makeSim(enemy ? { weapon } : { seals: [5], weapon });
    if (enemy) {
      // A pogo-able enemy body (not a surface) standing on the floor at column 5.
      const box = { x0: 5 + FRAME, y0: 9 + FRAME, x1: 6 + FRAME, y1: 10 + FRAME };
      sim.hits.add({ uid: sim.hits.uid(), box: () => box, pogo: true, onHit: (h) => ({ taken: h.damage, killed: false }) });
    }
    sim.teleport(5.5, 8.6);
    sim.step(NO_INPUT);
    sim.step(input({ attackPressed: true, down: true }));
    return { vy: sim.state.player.vy, sim };
  }

  it('pogoes off a seal at the base 18 tiles/s and breaks it', () => {
    const { vy, sim } = pogoOff();
    expect(vy).toBeCloseTo(-FEEL.pogoVy, 5);
    expect(sim.state.objective.sealsLeft).toBe(0);
  });

  it('a weapon with a weaker pogo still bounces at least the base off surfaces, its own off enemies', () => {
    const weak: WeaponDef = { ...EDGE, id: 'hammer', name: 'Weak test', pogo: 12 };
    expect(pogoOff(weak).vy).toBeLessThanOrEqual(-FEEL.pogoVy);
    expect(pogoOff(weak, true).vy).toBeCloseTo(-12, 5);
  });

  it('is deterministic through swings, hits and pogo', () => {
    const play = (): number => {
      const { sim } = makeSim({ seals: [6] });
      sim.spawnDummy(3, 10);
      for (let t = 0; t < 600; t++) {
        sim.step(input({ right: t % 200 < 90, left: t % 200 > 120, jumpPressed: t % 60 === 0, jumpHeld: t % 60 < 20, attackPressed: t % 17 === 0, down: t % 60 > 25 }));
      }
      return sim.hash();
    };
    expect(play()).toBe(play());
  });
});

describe('the sword cuts light shots (P2-T16.2, the user\'s ask)', () => {
  it("a swing meeting the Lantern Monk's orb destroys it before it lands on Nil", () => {
    const { sim, events } = makeSim();
    const at = nilAt(sim);
    const dir = at.x < 5.5 ? 1 : -1;
    sim.spawn('lantern-monk', at.x + dir * 5, at.feet);
    let cutAt = -1;
    for (let t = 0; t < 600 && cutAt < 0; t++) {
      const orb = sim.state.projectiles[0];
      const near = orb && Math.abs(orb.x - FRAME - at.x) < 2.2 && orb.y - FRAME > at.feet - 1.8;
      sim.step(input(near ? { attackPressed: true, right: dir > 0, left: dir < 0 } : {}));
      if (near) cutAt = t;
    }
    expect(cutAt).toBeGreaterThanOrEqual(0);
    for (let t = 0; t < 10; t++) sim.step(NO_INPUT);
    expect(sim.state.projectiles).toHaveLength(0);
    expect(events.some((e) => e.kind === 'cue' && e.id.startsWith('player.hurt'))).toBe(false);
    expect(events.some((e) => e.kind === 'hitstop' && e.ticks === COMBAT.cutHitstop)).toBe(true);
  });

  it('without the swing, that same orb lands on Nil (so the cut is what saved him)', () => {
    const { sim, events } = makeSim();
    const at = nilAt(sim);
    sim.spawn('lantern-monk', at.x + (at.x < 5.5 ? 5 : -5), at.feet);
    for (let t = 0; t < 400; t++) sim.step(NO_INPUT);
    expect(events.some((e) => e.kind === 'cue' && e.id.startsWith('player.hurt'))).toBe(true);
  });
});
