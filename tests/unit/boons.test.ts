import { describe, expect, it } from 'vitest';
import core from '../../src/content/core/index.ts';
import { EDGE } from '../../src/content/core/weapons.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { RngStreams } from '../../src/core/rng.ts';
import { hudFromRun } from '../../src/game/hud.ts';
import type { BoonId, CardId, SimEvent } from '../../src/schema/index.ts';
import { BOON, BOONS, boon } from '../../src/sim/boons.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { idleSlot } from '../../src/sim/level/abilities.ts';
import { buildLevel, FRAME } from '../../src/sim/level/build.ts';
import { scaleSwing, swingTicks } from '../../src/sim/level/combat.ts';
import { damageMods, resolveDamage } from '../../src/sim/level/damage.ts';
import { createLevelSim, moveModsFor, type LevelSim } from '../../src/sim/level/sim.ts';
import { SUB } from '../../src/sim/platformer/collide.ts';
import { NO_INPUT, type PlayerInput } from '../../src/sim/platformer/controller.ts';
import { newRun } from '../../src/sim/run.ts';
import { buyBoon, openShop } from '../../src/sim/shop.ts';
import { FEEL, secs } from '../../src/sim/tuning.ts';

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

function rig(boons: BoonId[], opts: { wall?: number; card?: CardId } = {}): Rig {
  const reg = createRegistry([core]);
  const card = parseCard(opts.card ?? '2C');
  const level = opts.card ? buildLevel(reg.level(opts.card), card) : buildLevel({ id: '2C', name: 'Boon test', grid: room(opts.wall), legend: {}, test: true }, card);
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
const thaw = (r: Rig): void => {
  for (let i = 0; i < 60 && r.sim.state.hitstop > 0; i++) r.step();
};
/** Steps `n` ticks of play (hit-stop ticks do not count). */
const play = (r: Rig, n: number, inp: Partial<PlayerInput> = {}): void => {
  for (let i = 0; i < n; i++) {
    thaw(r);
    r.step(1, inp);
  }
};
const nilX = (sim: LevelSim): number => (sim.state.player.x + sim.state.player.w / 2) / SUB;

describe('the passives (DESIGN_BIBLE §8.2)', () => {
  it('Hermes and Fenrir set the movement mods; the dash (2026-12-05) and the double jump (2026-12-11) are everyone\'s', () => {
    const m = moveModsFor(newRun(1, new RngStreams(1), { boons: ['hermes', 'iris', 'fenrir'] }));
    expect(m).toMatchObject({ moveSpeed: 1.2, accel: 1.15, airJumps: 1, dash: true, attackSpeed: 1.25 });
    expect(moveModsFor(newRun(1, new RngStreams(1), {}))).toMatchObject({ moveSpeed: 1, accel: 1, airJumps: 1, dash: true, attackSpeed: 1 });
    // Fenrir: the Edge's 34-tick cycle → 27; never below 8.
    expect(swingTicks(scaleSwing(EDGE.chain[0]!, 1.25))).toBe(27);
    expect(swingTicks(scaleSwing({ ...EDGE.chain[0]!, startup: 2, active: 2, recovery: 5 }, 1.25))).toBe(8);
  });

  it('the bonus bucket: Fenrir +20%, Heracles +1%/s capped at +50% (resets with the level tick); Size Charms add none', () => {
    const run = newRun(1, new RngStreams(1), { boons: ['fenrir', 'heracles'] });
    expect(damageMods({ run, levelTick: 0 }).bonus).toBeCloseTo(0.2);
    expect(damageMods({ run, levelTick: secs(10) }).bonus).toBeCloseTo(0.3);
    expect(damageMods({ run, levelTick: secs(10) - 1 }).bonus).toBeCloseTo(0.29); // whole seconds only
    expect(damageMods({ run, levelTick: secs(300) }).bonus).toBeCloseTo(0.7);
    run.charms = 2;
    expect(damageMods({ run, levelTick: 0 }).bonus).toBeCloseTo(0.2);
    // The Edge's 10 with Fenrir: 12.
    expect(resolveDamage(10, damageMods({ run: newRun(1, new RngStreams(1), { boons: ['fenrir'] }), levelTick: 0 }), 1, {}).damage).toBe(12);
  });

  it('Beowulf: 10% to crit; a crit kills a non-boss outright and doubles on a boss (never kills it outright)', () => {
    const mods = damageMods({ run: newRun(1, new RngStreams(1), { boons: ['beowulf'] }), levelTick: 0 });
    expect(mods.critChance).toBe(0.1);
    expect(resolveDamage(10, mods, 0.05, { hp: 80 })).toEqual({ damage: 80, crit: true });
    expect(resolveDamage(10, mods, 0.05, { boss: true, hp: 15 })).toEqual({ damage: 20, crit: true });
    expect(resolveDamage(10, mods, 0.1, { hp: 80 })).toEqual({ damage: 10, crit: false });
    expect(damageMods({ run: newRun(1, new RngStreams(1), {}), levelTick: 0 }).critChance).toBe(0);
  });

  it('Heracles grows in a level: a swing late in the level hits harder than the first', () => {
    const r = rig(['heracles']);
    r.sim.spawnDummy(nilX(r.sim) - FRAME + 1.2, 10);
    const d = r.sim.state.dummies[0]!;
    r.step(1, { attackPressed: true });
    play(r, 40);
    expect(d.last).toBe(10);
    play(r, secs(20));
    r.step(1, { attackPressed: true });
    play(r, 40);
    expect(d.last).toBe(12); // 10 × (1 + 0.2), the level is ≈ 20 s old
  });
});

describe('Loki and the Norns run on buy (§4.5)', () => {
  it('buying Norns moves the 3 lowest cards to the top; buying Loki puts a Joker in the deck', () => {
    const streams = new RngStreams(7);
    const run = newRun(7, streams, { gold: 1000 });
    openShop(run, streams);
    run.shop!.altar = ['norns', 'loki'];
    const norns = buyBoon(run, streams, 'norns');
    expect(norns.ok && norns.grant.norns?.length).toBe(3);
    expect(run.deck.draw.slice(0, 3)).toEqual(norns.ok ? [...norns.grant.norns!] : []);
    const loki = buyBoon(run, streams, 'loki');
    expect(loki.ok && loki.grant.loki?.[1]).toMatch(/^JK/);
    expect(run.boons).toEqual(['norns', 'loki']);
    expect(run.gold).toBe(1000 - boon('norns').price - boon('loki').price);
  });

  it('the prices average 200 and the actives carry their keys and recharges', () => {
    expect(BOONS.reduce((s, b) => s + b.price, 0) / BOONS.length).toBe(200);
    expect([boon('valkyrie').key, boon('valkyrie').cooldown]).toEqual(['Q', secs(20)]);
    expect([boon('zeus').key, boon('zeus').cooldown]).toEqual(['E', secs(5)]);
    expect([boon('ra').key, boon('ra').usesPerRun]).toEqual(['R', 1]);
  });
});

describe('Achilles (§8.2)', () => {
  it('a drop below 20% of max (10 → 1 heart) gives 3 s of invulnerability, once per level; 2 hearts does not', () => {
    const r = rig(['achilles']);
    r.run.hearts = 3;
    r.sim.hurt(1, 0); // → 2: 20% of 10, not below
    play(r, 5);
    expect(r.sim.boons.state.achillesUsed).toBe(false);
    play(r, FEEL.iframesTicks);
    r.sim.hurt(1, 0); // → 1
    play(r, 2);
    expect(r.sim.boons.state.achillesUsed).toBe(true);
    expect(r.events.some((e) => e.kind === 'vfx' && e.id === 'boon.achilles')).toBe(true);
    play(r, BOON.achillesTicks - 30); // long after the hit's own i-frames
    expect(r.sim.state.nil.invulnerable).toBe(true);
    play(r, 40);
    expect(r.sim.state.nil.invulnerable).toBe(false);
    r.run.hearts = 2;
    r.step();
    r.sim.hurt(1, 0);
    play(r, 3);
    expect(r.sim.state.nil.invuln).toBe(0); // once per level
  });

  it('does nothing without the boon, and counts against the current max (14 max → 2 hearts triggers)', () => {
    const r = rig([]);
    r.run.hearts = 2;
    r.sim.hurt(1, 0);
    play(r, 3);
    expect(r.sim.boons.state.achillesUsed).toBe(false);
    const big = rig(['achilles']);
    big.run.maxHearts = 14;
    big.run.hearts = 3;
    big.step();
    big.sim.hurt(1, 0);
    play(big, 3);
    expect(big.sim.boons.state.achillesUsed).toBe(true);
  });
});

describe('Q · Valkyrie (§8.2)', () => {
  it('a sword falls 3 tiles ahead: 5 strikes of 15 in a 4×3 area, the first at 0.4 s, then 0.12 s apart; 20 s recharge', () => {
    const r = rig(['valkyrie']);
    const x = nilX(r.sim) - FRAME;
    r.sim.spawnDummy(x + 3, 10); // facing right: in the area
    r.sim.spawnDummy(x + 6.5, 10); // outside it
    const [near, far] = r.sim.state.dummies;
    r.step(1, { abilityQ: true });
    expect(r.sim.state.nil.clip).toBe('castQ');
    expect(r.sim.boons.slot('q')).toMatchObject({ state: 'cooling', secs: 20 });
    play(r, BOON.valkyrie.first - 1); // the press tick is tick 0: the first strike lands 48 ticks (0.4 s) after it
    expect(near!.hits).toBe(0);
    play(r, 1);
    expect(near!.hits).toBe(1);
    play(r, BOON.valkyrie.gap * 4 + 2);
    expect([near!.hits, near!.total, far!.hits]).toEqual([5, 75, 0]);
    // On cooldown: a press does nothing; after 20 s it is ready again.
    r.step(1, { abilityQ: true });
    expect(r.sim.boons.state.casts.q).toBe(1);
    play(r, secs(20));
    expect(r.sim.boons.slot('q').state).toBe('ready');
    r.step(1, { abilityQ: true });
    expect(r.sim.boons.state.casts.q).toBe(2);
  });

  it('Nil keeps moving through the cast', () => {
    const r = rig(['valkyrie']);
    r.step(1, { abilityQ: true, right: true });
    play(r, 8, { right: true });
    expect(r.sim.state.player.vx).toBeGreaterThan(5);
  });

  it('strikes seals in its area (one hit breaks a seal, like any weapon)', () => {
    const reg = createRegistry([core]);
    const grid = room();
    grid[9] = '......P....';
    const level = buildLevel({ id: '2C', name: 'Seal test', grid, legend: {}, test: true }, parseCard('2C'));
    const sim = createLevelSim(level, newRun(1, new RngStreams(1), { boons: ['valkyrie'] }), reg, 1);
    for (let i = 0; i < 240 && sim.state.nil.phase === 'dropin'; i++) sim.step(NO_INPUT);
    sim.teleport(3, 10);
    sim.step({ ...NO_INPUT, abilityQ: true });
    for (let i = 0; i < 120; i++) sim.step(NO_INPUT);
    expect(sim.state.objective.sealsLeft).toBe(0);
  });
});

describe('E · Zeus (§8.2)', () => {
  it('a homing bolt through walls: 2 hits of 12 at the target nearest the cursor; 5 s recharge', () => {
    const r = rig(['zeus'], { wall: 6 });
    r.sim.teleport(3, 10);
    r.sim.spawnDummy(9, 10); // behind the pillar
    r.sim.spawnDummy(1, 10);
    const [behind, other] = r.sim.state.dummies;
    r.step(1, { abilityE: true, aimX: 9 + FRAME, aimY: 9 + FRAME });
    expect(r.sim.state.nil.clip).toBe('castE');
    expect(r.sim.boons.slot('e')).toMatchObject({ state: 'cooling', secs: 5 });
    play(r, 120);
    expect([behind!.hits, behind!.total, other!.hits]).toEqual([2, 24, 0]);
    expect(r.sim.boons.state.bolts.length).toBe(0);
    play(r, secs(5));
    expect(r.sim.boons.slot('e').state).toBe('ready');
  });

  it('with nothing within 20 tiles it flies 12 tiles toward the cursor and fizzles (the recharge is spent)', () => {
    const r = rig(['zeus']);
    r.step(1, { abilityE: true, aimX: 20, aimY: 5 });
    play(r, 60);
    expect(r.events.some((e) => e.kind === 'vfx' && e.id === 'boon.zeus.fizzle')).toBe(true);
    expect(r.sim.boons.slot('e').state).toBe('cooling');
  });
});

describe('R · Ra (§8.2)', () => {
  it('with nothing alive it is not spent', () => {
    const r = rig(['ra']);
    r.step(1, { abilityR: true });
    play(r, 100);
    expect(r.run.raUsed).toBe(false);
    expect(r.sim.boons.slot('r').state).toBe('ready');
    expect(r.events.some((e) => e.kind === 'cue' && e.id === 'ability.ra')).toBe(false);
  });

  it('after a 0.6 s windup every living non-boss dies; once per run', () => {
    const r = rig(['ra']);
    const a = r.sim.spawn('lantern-monk', 8, 10)!;
    const b = r.sim.spawn('lantern-monk', 4, 10)!;
    r.step(1, { abilityR: true });
    expect(r.run.raUsed).toBe(true);
    expect(r.sim.state.nil.clip).toBe('castR');
    play(r, BOON.ra.windup - 2);
    expect(a.hp).toBe(a.maxHp);
    play(r, 2);
    expect([a.hp, b.hp]).toEqual([0, 0]);
    expect(r.sim.boons.slot('r').state).toBe('spent');
    expect(idleSlot(r.run, 'r').state).toBe('spent');
    // Enemies that arrive later are untouched, and R does nothing now.
    const c = r.sim.spawn('lantern-monk', 6, 10)!;
    r.step(1, { abilityR: true });
    play(r, 100);
    expect(c.hp).toBe(c.maxHp);
  });

  it('courts lose 35% of max HP, the Void and the God 20%', () => {
    for (const [card, pct] of [['JC', 0.35], ['GOD', 0.2], ['V-BISHOP', 0.2]] as const) {
      const r = rig(['ra'], { card });
      const boss = r.sim.state.boss!;
      // In its intro the boss cannot be hurt: R is not spent on it.
      expect(boss.stage).toBe('intro');
      r.step(1, { abilityR: true });
      expect(r.run.raUsed).toBe(false);
      for (let i = 0; i < 2000 && r.sim.state.boss!.stage === 'intro'; i++) r.step();
      r.step(1, { abilityR: true });
      play(r, BOON.ra.windup + 2);
      expect(r.sim.state.boss!.hp).toBe(boss.max - Math.round(boss.max * pct));
    }
  });
});

describe('Excommunicate (§8.2 edge rules: the Void Bishop)', () => {
  it('seals Valkyrie or Zeus if owned for 8 s: no casts, the slot shows "sealed", then it is back', () => {
    const r = rig(['valkyrie']);
    expect(r.sim.boons.excommunicate()).toBe('valkyrie');
    expect(r.sim.boons.slot('q')).toMatchObject({ state: 'sealed', cooldown: 1, secs: 8 });
    r.step(1, { abilityQ: true });
    expect(r.sim.boons.state.casts.q).toBe(0);
    play(r, BOON.excommunicateTicks);
    expect(r.sim.boons.slot('q').state).toBe('ready');
    r.step(1, { abilityQ: true });
    expect(r.sim.boons.state.casts.q).toBe(1);
  });

  it('seals a slotted Q/E active (Fūjin too; the dash is never sealed), else nothing; two slotted → one of them', () => {
    const r = rig(['fujin']);
    expect(r.sim.boons.excommunicate(secs(1))).toBe('fujin');
    r.step(1, { abilityQ: true });
    expect(r.sim.boons.state.thrust).toBeNull();
    r.step(1, { dashPressed: true });
    expect(r.sim.state.player.dashTicks).toBeGreaterThan(0);
    expect(rig([]).sim.boons.excommunicate()).toBeNull();
    // A third Q/E active swaps out the first: Fūjin replaces Valkyrie on Q.
    expect(['zeus', 'fujin']).toContain(rig(['valkyrie', 'zeus', 'fujin']).sim.boons.excommunicate());
  });
});

describe('Q/E · Fūjin and the slots (the user, 2026-12-05)', () => {
  it('a wind thrust: lunges 5 tiles, pierces each target once for 20, untouchable mid-lunge; 4 s recharge', () => {
    const r = rig(['fujin']);
    r.sim.teleport(2, 10);
    r.sim.spawnDummy(4.5, 10);
    const [d] = r.sim.state.dummies;
    const x0 = r.sim.state.player.x / SUB;
    r.step(1, { abilityQ: true, right: true });
    expect(r.sim.boons.state.thrust).not.toBeNull();
    expect(r.sim.state.nil.invulnerable).toBe(true);
    expect(r.sim.boons.slot('q')).toMatchObject({ boon: 'fujin', state: 'cooling', secs: 4 });
    play(r, BOON.fujin.ticks + 4);
    expect(r.sim.state.player.x / SUB - x0).toBeGreaterThan(4.5);
    expect([d!.hits, d!.total]).toEqual([1, 20]);
    expect(r.sim.boons.state.thrust).toBeNull();
    play(r, secs(4));
    expect(r.sim.boons.slot('q').state).toBe('ready');
  });

  it('Q/E fill in claim order; a third swaps out the one held longer, and the altar warns first', () => {
    const run = newRun(1, new RngStreams(1), { boons: ['zeus', 'fujin'] });
    expect(run.slots).toEqual({ q: 'fujin', e: 'zeus' });
    expect(idleSlot(run, 'q').boon).toBe('fujin');
    const streams = new RngStreams(1);
    run.gold = 1000;
    openShop(run, streams);
    run.shop!.altar = ['valkyrie', 'hermes'];
    const b = buyBoon(run, streams, 'valkyrie');
    expect(b.ok && b.grant.replaced).toBe('zeus');
    expect(run.boons).toEqual(['fujin', 'valkyrie']);
    expect(run.slots).toEqual({ q: 'fujin', e: 'valkyrie' });
  });
});

describe('the HUD slots (§17.2) and determinism', () => {
  it('cooldowns flow into the HUD state: unclaimed, ready, cooling with whole seconds', () => {
    const r = rig(['zeus']);
    expect(hudFromRun(r.run, r.sim).cooldowns).toMatchObject({ q: { state: 'unclaimed' }, e: { state: 'ready' }, r: { state: 'unclaimed' } });
    r.step(1, { abilityE: true });
    play(r, secs(1));
    const e = hudFromRun(r.run, r.sim).cooldowns.e;
    expect(e.state).toBe('cooling');
    expect(e.secs).toBe(4);
    expect(e.cooldown).toBeCloseTo(0.8, 1);
    expect(hudFromRun(r.run, null).cooldowns.e.state).toBe('ready'); // on the table: owned = ready
  });

  it('two sims casting the same inputs hash the same', () => {
    const hashes = [0, 1].map(() => {
      const r = rig(['valkyrie', 'zeus', 'ra', 'beowulf']);
      r.sim.spawn('lantern-monk', 8, 10);
      r.sim.spawnDummy(5, 10);
      r.step(1, { abilityQ: true });
      r.step(30, { right: true });
      r.step(1, { abilityE: true, aimX: 10, aimY: 11 });
      r.step(60);
      r.step(1, { abilityR: true });
      r.step(120);
      return r.sim.hash();
    });
    expect(hashes[0]).toBe(hashes[1]);
  });
});

describe('Boon of Poseidon (the user, 2026-12-08)', () => {
  it('the bubble takes one hit (no hearts, no knock-back), the i-frames cover a multi-hit, and a second hit lands', () => {
    const r = rig(['poseidon']);
    expect(r.sim.boons.state.shield.up).toBe(true);
    const hearts = r.run.hearts;
    expect(r.sim.hurt(1, 0)).toBe(true);
    expect(r.run.hearts).toBe(hearts);
    expect(r.sim.state.player.knock).toBe(0);
    expect(r.sim.boons.state.shield).toMatchObject({ up: false, pops: 1 });
    r.step(); // the pop's events leave the sim on the next step
    expect(r.events.some((e) => e.kind === 'vfx' && e.id === 'boon.poseidon.pop')).toBe(true);
    play(r, 2);
    expect(r.sim.hurt(1, 0)).toBe(false); // the grace after the pop
    play(r, BOON.poseidon.grace + 2);
    expect(r.sim.hurt(1, 0)).toBe(true);
    expect(r.run.hearts).toBe(hearts - 1);
  });

  it('re-forms 20 s after it pops, and without the boon a hit costs hearts', () => {
    const r = rig(['poseidon']);
    r.sim.hurt(1, 0);
    play(r, BOON.poseidon.reform - 4);
    expect(r.sim.boons.state.shield.up).toBe(false);
    play(r, 6);
    expect(r.sim.boons.state.shield.up).toBe(true);
    expect(r.events.some((e) => e.kind === 'cue' && e.id === 'boon.poseidon.ready')).toBe(true);
    const bare = rig([]);
    const hearts = bare.run.hearts;
    bare.sim.hurt(1, 0);
    expect(bare.run.hearts).toBe(hearts - 1);
    expect(bare.sim.boons.state.shield.up).toBe(false);
  });
});

describe('Q/E · Boon of Chaos (the user, 2026-12-08)', () => {
  it('roots Nil for a 2 s channel, then a geyser hits everything in its column for 10; once per level', () => {
    const r = rig(['chaos']);
    const x = nilX(r.sim) - FRAME;
    r.sim.spawnDummy(x + 0.8, 10); // inside the column (half-width 1.5)
    r.sim.spawnDummy(x + 4, 10); // outside it
    const [inside, outside] = r.sim.state.dummies;
    expect(r.sim.boons.slot('q')).toMatchObject({ boon: 'chaos', state: 'ready' });
    r.step(1, { abilityQ: true });
    expect(r.sim.boons.rooted()).toBe(true);
    expect(r.sim.boons.slot('q').state).toBe('cooling');
    const x0 = nilX(r.sim);
    play(r, 60, { right: true, attackPressed: true });
    expect(Math.abs(nilX(r.sim) - x0)).toBeLessThan(0.05); // walking and swinging are ignored while he channels
    expect(inside!.hits).toBe(0);
    play(r, BOON.chaos.channel + BOON.chaos.rise);
    expect([inside!.hits, inside!.total, outside!.hits]).toEqual([1, 10, 0]);
    expect(r.sim.boons.state.chaosUsed).toBe(true);
    expect(r.sim.boons.slot('q').state).toBe('spent');
    expect(r.events.some((e) => e.kind === 'vfx' && e.id === 'boon.chaos.erupt')).toBe(true);
    // The geyser burns out; one use a level.
    play(r, BOON.chaos.rise + BOON.chaos.hold + BOON.chaos.fade);
    expect(r.sim.boons.state.chaos).toBeNull();
    r.step(1, { abilityQ: true });
    expect(r.sim.boons.state.casts.q).toBe(1);
    expect(r.sim.boons.rooted()).toBe(false);
  });

  it('a jump breaks the channel and spends nothing', () => {
    const r = rig(['chaos']);
    r.step(1, { abilityQ: true });
    play(r, 30);
    r.step(1, { jumpPressed: true, jumpHeld: true });
    expect(r.sim.boons.rooted()).toBe(false);
    expect(r.sim.boons.state.chaosUsed).toBe(false);
    expect(r.sim.boons.slot('q').state).toBe('ready');
    play(r, 150);
    r.step(1, { abilityQ: true });
    expect(r.sim.boons.rooted()).toBe(true);
  });
});

describe('Q/E · Boon of Chronos (the user, 2026-12-08)', () => {
  it('destroys every hostile shot, freezes enemies, makes him untouchable for 2 s, and he still attacks (the user, 2026-12-10); 20 s recharge', () => {
    const r = rig(['chronos']);
    const x = nilX(r.sim) - FRAME;
    const monk = r.sim.spawn('lantern-monk', x + 6, 10)!;
    r.sim.spawnDummy(x + 1.2, 10);
    const dummy = r.sim.state.dummies[0]!;
    r.sim.actors.projectiles.fire({ sprite: 'orb', x: nilX(r.sim) + 4, y: 9, vx: -3, vy: 0, damage: 1, radius: 4, life: 600 }, monk.uid);
    r.sim.actors.projectiles.fire({ sprite: 'boulder', x: nilX(r.sim) + 5, y: 8, vx: -2, vy: 0, damage: 2, radius: 6, life: 600, heavy: true }, monk.uid);
    expect(r.sim.state.projectiles).toHaveLength(2);
    r.step(1, { abilityE: true });
    expect(r.sim.state.projectiles).toHaveLength(0); // light and heavy alike
    expect(r.sim.boons.state.chronos).not.toBeNull();
    expect(r.sim.boons.slot('e')).toMatchObject({ boon: 'chronos', state: 'cooling' });
    expect(r.events.filter((e) => e.kind === 'vfx' && e.id === 'boon.chronos.shot')).toHaveLength(2);
    // Untouchable, and the monk's clock stands still.
    const anim = monk.animTick;
    const hearts = r.run.hearts;
    play(r, 20);
    expect(r.sim.hurt(1, 0)).toBe(false);
    expect(r.run.hearts).toBe(hearts);
    expect(monk.animTick).toBe(anim);
    // He still swings in stopped time, and the world stays stopped around it.
    r.step(1, { attackPressed: true });
    play(r, 40);
    expect(dummy.hits).toBe(1);
    expect(monk.animTick).toBe(anim);
    expect(r.sim.boons.state.chronos).not.toBeNull();
    // Two seconds after the cast time runs again: the monk moves on.
    play(r, BOON.chronos.ticks);
    expect(r.sim.boons.state.chronos).toBeNull();
    expect(r.events.some((e) => e.kind === 'cue' && e.id === 'ability.chronos.end')).toBe(true);
    play(r, BOON.chronos.grace + 4);
    expect(monk.animTick).not.toBe(anim);
    // The 20 s recharge counts from the cast.
    expect(r.sim.boons.slot('e').state).toBe('cooling');
    play(r, secs(20));
    expect(r.sim.boons.slot('e').state).toBe('ready');
    r.step(1, { abilityE: true });
    expect(r.sim.boons.state.casts.e).toBe(2);
  });

  it('a Q/E active claims its slot like the others: Chaos and Chronos fill Q and E, a third swaps out the older', () => {
    const run = newRun(1, new RngStreams(1), { boons: ['chaos', 'chronos'] });
    expect(run.slots).toEqual({ q: 'chaos', e: 'chronos' });
    const third = newRun(1, new RngStreams(1), { boons: ['chaos', 'chronos', 'zeus'] });
    expect(third.slots).toEqual({ q: 'zeus', e: 'chronos' });
    expect(third.boons).toEqual(['chronos', 'zeus']);
  });
});
