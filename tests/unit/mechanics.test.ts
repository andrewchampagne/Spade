/**
 * P2-T08 part A: every movement mechanic (DESIGN_BIBLE §3.1, §12, §15.2) and the interactables on F (§3.3, §9, §10).
 * Controller pieces run on hand-built maps; the level pieces run the real level sim on the showcase (`JKL99`).
 */
import { describe, expect, it } from 'vitest';
import core from '../../src/content/core/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { RngStreams } from '../../src/core/rng.ts';
import type { RunState, SimEvent } from '../../src/schema/index.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { tierOf } from '../../src/sim/deck/deck.ts';
import { buildLevel, FRAME } from '../../src/sim/level/build.ts';
import { createLevelSim, type LevelSim } from '../../src/sim/level/sim.ts';
import { validateLevel } from '../../src/sim/level/validate.ts';
import { SUB } from '../../src/sim/platformer/collide.ts';
import {
  BASE_MODS, createPlayer, GRAVITY, JUMP_V, NO_INPUT, pushPlayer, setGravity, stepPlayer, type ControllerEnv, type PlayerInput, type PlayerState,
} from '../../src/sim/platformer/controller.ts';
import { createRope, ropeAmplitude, ropeEndVelocity } from '../../src/sim/platformer/rope.ts';
import { T, TileMap } from '../../src/sim/platformer/tilemap.ts';
import { newRun } from '../../src/sim/run.ts';
import { FEEL, MECHANICS, SANCTUM } from '../../src/sim/tuning.ts';
import { ware } from '../../src/sim/wares.ts';
import { boon } from '../../src/sim/boons.ts';

const reg = createRegistry([core]);
const input = (p: Partial<PlayerInput> = {}): PlayerInput => ({ ...NO_INPUT, ...p });
const feet = (p: PlayerState): number => (p.y + p.h) / SUB;
const cx = (p: PlayerState): number => (p.x + p.w / 2) / SUB;
const DEG = Math.PI / 180;

/** A 40×24 box: frame-solid walls, a floor at row `floor`. */
function room(floor = 20, w = 40, h = 24): TileMap {
  const m = new TileMap(w, h);
  for (let x = 0; x < w; x++) for (let y = floor; y < h; y++) m.set(x, y, T.Solid);
  for (let y = 0; y < h; y++) {
    m.set(0, y, T.Solid);
    m.set(w - 1, y, T.Solid);
  }
  for (let x = 0; x < w; x++) m.set(x, 0, T.Solid);
  return m;
}

function settle(p: PlayerState, env: ControllerEnv, ticks = 120): void {
  for (let i = 0; i < ticks; i++) stepPlayer(p, NO_INPUT, env);
}

describe('bounce, updraft and crumble (DESIGN_BIBLE §3.1, §12; the demo tiles)', () => {
  it('a bounce pad launches Nil 30 tiles/s up: ≈ 6.9 tiles high', () => {
    const map = room();
    map.set(10, 20, T.Bounce);
    const env = { map, mods: BASE_MODS };
    const p = createPlayer(10.5, 16);
    let peak = 99;
    let launched = 0;
    for (let t = 0; t < 120; t++) {
      stepPlayer(p, NO_INPUT, env);
      if (p.vy <= -FEEL.bounceVy + 1e-6) launched++;
      if (launched) peak = Math.min(peak, feet(p));
    }
    expect(launched).toBeGreaterThan(0);
    const height = 20 - peak;
    expect(height).toBeGreaterThan(6.5);
    expect(height).toBeLessThan(7.3);
  });

  it('an updraft lifts Nil, capped at 14 tiles/s up', () => {
    const map = room();
    for (let y = 4; y < 20; y++) map.set(10, y, T.Updraft);
    const env = { map, mods: BASE_MODS };
    const p = createPlayer(10.5, 20);
    let minVy = 0;
    let top = 99;
    for (let t = 0; t < 240; t++) {
      stepPlayer(p, NO_INPUT, env);
      minVy = Math.min(minVy, p.vy);
      top = Math.min(top, feet(p));
    }
    expect(minVy).toBeCloseTo(-FEEL.updraftMax, 5);
    expect(top).toBeLessThan(4); // rode it out of the top of the column (then bobs back into it)
  });

  it('crumbles give way after the biome delay, stay gone, and reform only when clear', () => {
    const delay = 96; // ♠ dissolving clouds (BIOME_KIT §2)
    const gone = 360;
    const map = room();
    for (let x = 8; x < 14; x++) map.set(x, 20, T.Crumble);
    for (let x = 8; x < 14; x++) for (let y = 21; y < 24; y++) map.set(x, y, T.Empty);
    map.crumbleDelay = delay;
    map.crumbleGone = gone;
    const env = { map, mods: BASE_MODS };
    const p = createPlayer(10.5, 20);
    stepPlayer(p, NO_INPUT, env);
    expect(map.crumbleState(10, 20)).toBe('shaking');
    let t = 1;
    while (map.crumbleState(10, 20) === 'shaking' && t < 400) {
      map.tick(() => false);
      stepPlayer(p, NO_INPUT, env);
      t++;
    }
    expect(t).toBe(delay + 1);
    expect(map.crumbleState(10, 20)).toBe('gone');
    // Respawn waits while something overlaps the cell, then reforms.
    for (let i = 0; i < gone; i++) map.tick(() => true);
    expect(map.crumbleState(10, 20)).toBe('gone');
    for (let i = 0; i < 12; i++) map.tick(() => false);
    expect(map.crumbleState(10, 20)).toBe('solid');
  });

  it("the level sim takes the biome's crumble timing", () => {
    const biomeReg = createRegistry([core, { id: 'spades', biomes: [{ ...core.biomes![0]!, id: 'S', crumble: { delay: 96, gone: 360 } }] }]);
    const sim = createLevelSim(buildLevel(biomeReg.level('2S'), parseCard('2S')), newRun(1, new RngStreams(1)), biomeReg, 1);
    expect(sim.level.map.crumbleDelay).toBe(96);
  });
});

describe('vines (DESIGN_BIBLE §12.4)', () => {
  function vineRoom(): TileMap {
    const map = room();
    for (let y = 8; y < 20; y++) map.set(10, y, T.Vine);
    return map;
  }

  it('catches while airborne, climbs 4 tiles/s, holds at the tip, jumps off a full jump + 6 tiles/s sideways', () => {
    const map = vineRoom();
    const env = { map, mods: BASE_MODS };
    const p = createPlayer(10.3, 15);
    stepPlayer(p, NO_INPUT, env);
    expect(p.vine).toBe(10);
    expect(cx(p)).toBeCloseTo(10.5, 1);
    const y0 = feet(p);
    settle(p, env, 60);
    expect(feet(p)).toBe(y0); // no gravity on the vine
    for (let t = 0; t < 30; t++) stepPlayer(p, input({ up: true }), env);
    expect(y0 - feet(p)).toBeCloseTo(1, 1); // 30 ticks at 4 tiles/s
    for (let t = 0; t < 600; t++) stepPlayer(p, input({ up: true }), env);
    expect(map.get(10, Math.floor((p.y + p.h / 2) / SUB))).toBe(T.Vine); // still on it, at the tip
    expect(p.vine).toBe(10);
    stepPlayer(p, input({ jumpPressed: true, jumpHeld: true, right: true }), env);
    expect(p.vine).toBe(-1);
    expect(p.jumping).toBe(true);
    expect(p.vx).toBeGreaterThanOrEqual(MECHANICS.vineJumpVx - 1);
    expect(p.vy).toBeLessThan(-JUMP_V * 0.9);
  });

  it('S + Space lets go; holding S never catches', () => {
    const map = vineRoom();
    const env = { map, mods: BASE_MODS };
    const p = createPlayer(10.5, 15);
    stepPlayer(p, NO_INPUT, env);
    stepPlayer(p, input({ down: true, jumpPressed: true }), env);
    expect(p.vine).toBe(-1);
    for (let t = 0; t < 40; t++) stepPlayer(p, input({ down: true }), env);
    expect(p.vine).toBe(-1);
    expect(p.grounded).toBe(true);
  });

  it('the validator climbs vines: a wall only a vine gets over is beatable, and not without it', () => {
    // A Joker-sized box (no seals): a 28-tall wall at x 24–25; the vine at x 22 reaches row 4, above its top (row 6).
    const grid = (vine: boolean): string[] =>
      Array.from({ length: 34 }, (_, y) =>
        Array.from({ length: 50 }, (_, x) => (x >= 24 && x <= 25 && y >= 6 ? '#' : vine && x === 22 && y >= 4 ? '|' : '.')).join(''),
      );
    const check = (vine: boolean) =>
      validateLevel(buildLevel({ id: 'JK1', name: 'vine fixture', test: true, legend: {}, grid: grid(vine) }, parseCard('JK1')), reg);
    expect(check(false).errors.some((e) => e.includes('exit is not reachable'))).toBe(true);
    expect(check(true).errors).toEqual([]);
  });
});

describe('ropes (DESIGN_BIBLE §12.4)', () => {
  function ropeEnv(len = 5): { env: ControllerEnv; map: TileMap } {
    const map = room();
    const ropes = [createRope(20, 4, len)];
    return { map, env: { map, mods: BASE_MODS, ropes } };
  }

  it('grabs the end on contact and swings; pumping adds 15° per half-swing up to 60°', () => {
    const { env } = ropeEnv();
    const r = env.ropes![0]!;
    const p = createPlayer(20.5, 9.2);
    p.vy = 2;
    stepPlayer(p, NO_INPUT, env);
    expect(p.rope).toBe(0);
    expect(r.held).toBe(true);
    // Pump with the swing: the amplitude climbs in 15° steps and caps at 60°.
    const amps: number[] = [];
    let last = Math.sign(r.theta);
    for (let t = 0; t < 1200; t++) {
      const dir = r.omega > 0 ? 1 : r.omega < 0 ? -1 : 1;
      stepPlayer(p, input({ right: dir > 0, left: dir < 0 }), env);
      const s = Math.sign(r.theta);
      if (s !== last && s !== 0) amps.push(ropeAmplitude(r, GRAVITY) / DEG);
      if (s !== 0) last = s;
    }
    expect(amps.length).toBeGreaterThan(4);
    expect(amps[0]!).toBeGreaterThan(10);
    expect(amps[1]! - amps[0]!).toBeGreaterThan(10);
    expect(Math.max(...amps)).toBeLessThanOrEqual(60.5);
    expect(amps.at(-1)!).toBeGreaterThan(55);
    // Nil hangs at the end the whole time.
    expect(p.rope).toBe(0);
  });

  it('jumping off carries the swing velocity plus 80% of a jump', () => {
    const { env } = ropeEnv();
    const r = env.ropes![0]!;
    const p = createPlayer(20.5, 9.2);
    stepPlayer(p, NO_INPUT, env);
    r.theta = 0;
    r.omega = 1.5; // swinging right through the bottom
    const [vx, vy] = ropeEndVelocity(r);
    stepPlayer(p, input({ jumpPressed: true, jumpHeld: true }), env);
    expect(p.rope).toBe(-1);
    expect(r.held).toBe(false);
    expect(Math.abs(p.vx - vx)).toBeLessThan(1); // the same tick's air drag applies
    expect(p.vy).toBeLessThan(vy - MECHANICS.ropeJump * JUMP_V + GRAVITY / 60);
    // It does not re-grab at once.
    for (let t = 0; t < MECHANICS.regrabTicks - 1; t++) stepPlayer(p, input({ jumpHeld: true }), env);
    expect(p.rope).toBe(-1);
  });
});

describe('gusts and pushes (DESIGN_BIBLE §12.5, BIOME_KIT §4)', () => {
  it('a gust zone telegraphs 0.8 s, then pushes 12 tiles/s² up to 6 tiles/s for 1.5 s', () => {
    const sim = showcase();
    const g = sim.state.mechanics.gusts[0]!;
    const mid = { x: (g.x0 + g.x1) / 2, y: (g.y0 + g.y1) / 2 };
    const seen: Record<string, number> = { calm: 0, tell: 0, blow: 0 };
    for (let t = 0; t < MECHANICS.gustPeriod; t++) {
      sim.mechanics.step(t, true);
      seen[g.now]!++;
      const a = sim.mechanics.windAt(mid.x, mid.y);
      expect(a).toBe(g.now === 'blow' ? MECHANICS.gustAccel : 0);
    }
    expect(seen['tell']).toBe(MECHANICS.gustTell);
    expect(seen['blow']).toBe(MECHANICS.gustBlow);
    expect(sim.mechanics.windAt(g.x0 - 1, mid.y)).toBe(0);
  });

  it('a standing Nil drifts with the wind, capped at 6 tiles/s, and stops after it', () => {
    const map = room();
    let blowing = true;
    const env: ControllerEnv = { map, mods: BASE_MODS, windAt: () => (blowing ? MECHANICS.gustAccel : 0) };
    const p = createPlayer(10.5, 20);
    settle(p, { map, mods: BASE_MODS }, 10);
    const x0 = cx(p);
    for (let t = 0; t < MECHANICS.gustBlow; t++) stepPlayer(p, NO_INPUT, env);
    expect(p.windVx).toBeCloseTo(MECHANICS.gustMax, 5);
    expect(cx(p) - x0).toBeGreaterThan(5);
    blowing = false;
    for (let t = 0; t < 60; t++) stepPlayer(p, NO_INPUT, env);
    expect(p.windVx).toBe(0);
    // Running into it still makes headway (6 against 9).
    blowing = true;
    const p2 = createPlayer(30.5, 20);
    settle(p2, env, 120);
    const x1 = cx(p2);
    for (let t = 0; t < 120; t++) stepPlayer(p2, input({ left: true }), { ...env, windAt: () => MECHANICS.gustAccel });
    expect(x1 - cx(p2)).toBeGreaterThan(2);
  });

  it('ctx.push moves Nil without taking his control', () => {
    const map = room();
    const env = { map, mods: BASE_MODS };
    const p = createPlayer(10.5, 20);
    settle(p, env, 10);
    const x0 = cx(p);
    pushPlayer(p, 4, 0, 60); // "pushes 2 tiles" = 4 tiles/s over 60 ticks
    for (let t = 0; t < 80; t++) stepPlayer(p, NO_INPUT, env);
    expect(cx(p) - x0).toBeCloseTo(2, 1);
    expect(p.pushTicks).toBe(0);
  });
});

describe("the God's Flip (DESIGN_BIBLE §15.2)", () => {
  it('gravity inverts: Nil falls up, stands on the ceiling, jumps down, and back', () => {
    const map = room(20);
    const env = { map, mods: BASE_MODS };
    const p = createPlayer(10.5, 20);
    settle(p, env, 10);
    setGravity(p, env, true);
    settle(p, env, 120);
    expect(p.grounded).toBe(true);
    expect(p.y / SUB).toBeCloseTo(1, 5); // head on the ceiling row's underside
    stepPlayer(p, input({ jumpPressed: true, jumpHeld: true }), env);
    expect(p.vy).toBeGreaterThan(0); // a jump goes down
    let low = 0;
    for (let t = 0; t < 120; t++) {
      stepPlayer(p, input({ jumpHeld: true }), env);
      low = Math.max(low, p.y / SUB);
    }
    expect(low - 1).toBeGreaterThan(4);
    expect(p.grounded).toBe(true);
    setGravity(p, env, false);
    settle(p, env, 120);
    expect(feet(p)).toBe(20);
  });

  it('the level sim flips Nil and reports it for the actors', () => {
    const sim = showcase();
    sim.flipGravity(true);
    expect(sim.state.mechanics.gravity).toBe(-1);
    expect(sim.state.player.grav).toBe(-1);
    sim.flipGravity(false);
    expect(sim.state.player.grav).toBe(1);
  });
});

describe('light-bridges and timed tiles (DESIGN_BIBLE §12.2, ctx.setTile)', () => {
  it('striking the glowbloom lights its bridge for 6 s, with a light event; it goes dark after', () => {
    const sim = showcase();
    const b = sim.state.mechanics.blooms[0]!;
    const cells = sim.level.bridgeGroups[b.groups[0]!]!.cells;
    const [bx, by] = cells[3]!;
    expect(sim.level.map.oneWay(bx, by)).toBe(false);
    const h = sim.hits.overlapping({ x0: b.x + 0.2, y0: b.y + 0.2, x1: b.x + 0.8, y1: b.y + 0.8 })[0]!;
    expect(h.pogo).toBe(true);
    h.onHit({ damage: 10, source: 'melee', fromX: b.x, crit: false, stagger: false, breaksShield: false });
    const evs = sim.drainEvents();
    expect(evs.some((e) => e.kind === 'light' && e.radius === MECHANICS.bloomRadius && e.ticks === MECHANICS.bloomTicks)).toBe(true);
    expect(sim.level.map.oneWay(bx, by)).toBe(true);
    for (let t = 0; t < MECHANICS.bloomTicks - 1; t++) sim.mechanics.step(t, true);
    expect(sim.level.map.oneWay(bx, by)).toBe(true);
    sim.mechanics.step(0, true);
    expect(sim.level.map.oneWay(bx, by)).toBe(false);
  });

  it('setTile changes a tile and restores it after its ticks', () => {
    const sim = showcase();
    const m = sim.level.map;
    sim.mechanics.setTile(10, 20, '^', 30);
    expect(m.get(10 + FRAME, 20 + FRAME)).toBe(T.Spike);
    for (let t = 0; t < 29; t++) sim.mechanics.step(t, true);
    expect(m.get(10 + FRAME, 20 + FRAME)).toBe(T.Spike);
    sim.mechanics.step(0, true);
    expect(m.get(10 + FRAME, 20 + FRAME)).toBe(T.Empty);
    expect(sim.state.mechanics.edits.length).toBe(0);
  });
});

// ── Interactables on F ─────────────────────────────────────────────────────────────────────────────────────

function showcase(seed = 1, run: RunState = newRun(1, new RngStreams(1))): LevelSim {
  return createLevelSim(buildLevel(reg.level('JKL99'), parseCard('JKL99')), run, reg, seed);
}

/** Stands Nil one tile left of interior cell x on the bottom band's floor, facing right, in play. */
function standBy(sim: LevelSim, x: number): void {
  sim.teleport(x - 0.6, 34);
  for (let t = 0; t < 80 && sim.state.nil.phase !== 'play'; t++) sim.step(NO_INPUT);
  sim.step(input({ right: true }));
  sim.teleport(x - 0.6, 34);
  for (let t = 0; t < 20; t++) sim.step(NO_INPUT);
  sim.drainEvents();
}

function pressF(sim: LevelSim): SimEvent[] {
  sim.step(input({ interactPressed: true }));
  const evs = sim.drainEvents();
  for (let t = 0; t < 40; t++) sim.step(NO_INPUT);
  return evs;
}

const cues = (evs: SimEvent[]): string[] => evs.flatMap((e) => (e.kind === 'cue' ? [e.id] : []));

describe('interactables on F (ARCHITECTURE §4.3; DESIGN_BIBLE §9, §10)', () => {
  it('the fountain at full hearts is a wimpy sip and is not used up; below max it heals 5 and drains', () => {
    const run = newRun(1, new RngStreams(1));
    const sim = showcase(1, run);
    standBy(sim, 9);
    const fountain = sim.state.interact.list.find((i) => i.kind === 'fountain')!;
    expect(sim.interactions.prompt()?.label).toBe('Drink');
    run.hearts = run.maxHearts;
    const full = pressF(sim);
    expect(cues(full)).toContain('fountain.sip');
    expect(full.some((e) => e.kind === 'say' && e.text === '…already full.')).toBe(true);
    expect(fountain.used).toBe(false);
    expect(run.hearts).toBe(run.maxHearts);
    run.hearts = 3;
    const gulp = pressF(sim);
    expect(cues(gulp)).toContain('fountain.gulp');
    expect(run.hearts).toBe(3 + SANCTUM.fountainHeal);
    expect(fountain.used).toBe(true);
    run.hearts = 3;
    pressF(sim);
    expect(run.hearts).toBe(3); // drained: one use
  });

  it('the chest gives the purse 80 + 20 × tier plus one random ware, once', () => {
    const run = newRun(1, new RngStreams(1));
    run.hearts = 5;
    const sim = showcase(1, run);
    standBy(sim, 13);
    const g0 = run.gold;
    const before = { hearts: run.hearts, maxHearts: run.maxHearts, strength: run.strength, potions: run.potions };
    pressF(sim);
    expect(run.gold - g0).toBe(SANCTUM.chestBase + SANCTUM.chestPerTier * tierOf(run.n));
    const changed = run.hearts !== before.hearts || run.maxHearts !== before.maxHearts || run.strength !== before.strength || run.potions !== before.potions;
    expect(changed).toBe(true);
    const g1 = run.gold;
    pressF(sim);
    expect(run.gold).toBe(g1);
  });

  it('a ware pedestal sells on F (gold out, effect in); too poor changes nothing; the stock runs out', () => {
    const run = newRun(1, new RngStreams(1));
    const sim = showcase(1, run);
    standBy(sim, 18);
    expect(sim.interactions.tooltip()?.id).toBe('heart-tonic');
    run.gold = 10;
    run.hearts = 4;
    const poor = pressF(sim);
    expect(cues(poor)).toContain('shop.kazoo');
    expect(run.hearts).toBe(4);
    run.gold = 200;
    pressF(sim);
    expect(run.gold).toBe(200 - ware('heart-tonic').price);
    expect(run.hearts).toBe(7);
    pressF(sim);
    pressF(sim); // stock 2 per shop
    expect(run.gold).toBe(200 - 2 * ware('heart-tonic').price);
    expect(sim.interactions.tooltip()?.unavailable).toBe('Sold out');
  });

  it('an altar pedestal sells its boon; Fool’s Fortune rolls first, then opens its overlay', () => {
    const run = newRun(1, new RngStreams(1));
    const sim = showcase(1, run);
    expect(run.shop?.altar.length).toBe(2);
    const offered = run.shop!.altar[0]!;
    standBy(sim, 25);
    run.gold = 1000;
    pressF(sim);
    expect(run.boons).toContain(offered);
    expect(run.gold).toBe(1000 - boon(offered).price);
    expect(sim.interactions.tooltip()?.unavailable).toBe('Taken');
    standBy(sim, 32);
    const evs = pressF(sim);
    const ov = evs.find((e) => e.kind === 'overlay');
    expect(ov && ov.kind === 'overlay' && ov.id).toBe('fortune');
    expect(run.shop!.fortunePulled).toBe(true);
    expect(run.boons.length).toBe(2);
  });

  it('a tablet opens its text', () => {
    const sim = showcase();
    standBy(sim, 5);
    const ov = pressF(sim).find((e) => e.kind === 'overlay');
    expect(ov && ov.kind === 'overlay' && ov.id).toBe('tablet');
  });
});

describe('the showcase level (?card=JKL99)', () => {
  it('passes levels:check with the base kit', () => {
    const r = validateLevel(buildLevel(reg.level('JKL99'), parseCard('JKL99')), reg);
    expect(r.errors).toEqual([]);
  });

  it('stays deterministic with ropes, gusts and blooms running', () => {
    const play = (): number => {
      const sim = showcase(3);
      for (let t = 0; t < 900; t++) sim.step(input({ right: t % 300 < 200, jumpPressed: t % 70 === 0, jumpHeld: t % 70 < 25 }));
      return sim.hash();
    };
    expect(play()).toBe(play());
  });
});
