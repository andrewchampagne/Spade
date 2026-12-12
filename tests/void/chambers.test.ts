/**
 * The Void hand's three chambers (VOID stream; the user, 2026-12-11: "each of the first 3 chambers are the similar format
 * as jack queen king, but its done sequentially"). Each runs in the real level sim with every suit pack registered.
 */
import { describe, expect, it } from 'vitest';
import clubs from '../../src/content/clubs/index.ts';
import core from '../../src/content/core/index.ts';
import diamonds from '../../src/content/diamonds/index.ts';
import hearts from '../../src/content/hearts/index.ts';
import spades from '../../src/content/spades/index.ts';
import voidPack from '../../src/content/void/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { BISHOP, type BishopState } from '../../src/content/void/bishop.ts';
import { CANDLES, CHOIR, CHOIR_TOTAL, FLOOR_Y, TRIAL, TRIAL_GRID } from '../../src/content/void/chambers.ts';
import { CULTIST, CULTIST_DEF, type CultistState } from '../../src/content/void/cultist.ts';
import { beamDistance, castBeam, HORROR, HORROR_DEF, PILLAR_XS, type HorrorState } from '../../src/content/void/horror.ts';
import { FLAT } from '../../src/content/void/spec.ts';
import { RngStreams } from '../../src/core/rng.ts';
import type { ActorContext, HitInfo, RunState } from '../../src/schema/index.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { rollVoidOrder } from '../../src/sim/deck/deck.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { buildLevel } from '../../src/sim/level/build.ts';
import { createLevelSim, type LevelSim } from '../../src/sim/level/sim.ts';
import { SUB } from '../../src/sim/platformer/collide.ts';
import { NO_INPUT } from '../../src/sim/platformer/controller.ts';
import { newRun } from '../../src/sim/run.ts';
import { BOSS } from '../../src/sim/tuning.ts';

const reg = createRegistry([core, clubs, spades, diamonds, hearts, voidPack]);

const runs = new WeakMap<LevelSim, RunState>();
function start(card: string, seed = 1): LevelSim {
  const run = newRun(seed, new RngStreams(seed), {});
  const sim = createLevelSim(buildLevel(reg.level(card as never), parseCard(card)), run, reg, seed);
  runs.set(sim, run);
  sim.setGod(true);
  return sim;
}
const bossOf = <S>(sim: LevelSim): ActorRecord<S> => sim.actors.list.find((a) => a.kind === 'boss') as ActorRecord<S>;
const foes = (sim: LevelSim): ActorRecord[] => sim.actors.list.filter((a) => a.kind === 'enemy' && !a.dead && a.dying === 0 && a.role !== 'hazard' && a.role !== 'minion');
const strike = (fromX: number, damage = 9999): HitInfo => ({ damage, source: 'melee', fromX, crit: false, stagger: false, breaksShield: true });
const slay = (sim: LevelSim, a: ActorRecord): void => void sim.hits.get(a.uid)?.onHit(strike(a.x - 1));
const step = (sim: LevelSim, n: number): void => {
  for (let i = 0; i < n; i++) sim.step(NO_INPUT);
};
/** Steps until `done` (at most `max` ticks); the ticks it took. */
const until = (sim: LevelSim, done: () => boolean, max = 4000): number => {
  let n = 0;
  while (!done() && n < max) {
    sim.step(NO_INPUT);
    n++;
  }
  return n;
};
const nilX = (sim: LevelSim): number => (sim.state.player.x + sim.state.player.w / 2) / SUB;
const daggers = (sim: LevelSim) => sim.state.projectiles.filter((p) => p.spec.sprite === 'void-dagger');

describe('the Void hand, in sequence', () => {
  it('deals the trial, the assassin and the colossus, then the God', () => {
    expect(rollVoidOrder(new RngStreams(9))).toEqual(['V-BISHOP', 'V-CULTIST', 'V-HORROR', 'GOD']);
  });

  it('each chamber places its own Void boss (900 HP, no tier), never the test boss', () => {
    for (const [card, id] of [['V-BISHOP', 'v-bishop'], ['V-CULTIST', 'v-cultist'], ['V-HORROR', 'v-horror']] as const) {
      const sim = start(card);
      const b = bossOf<unknown>(sim);
      expect(b.defId).toBe(id);
      expect(b.placeholder).toBe(false);
      expect(b.maxHp).toBe(BOSS.hp[id]);
      expect(sim.actors.list.filter((a) => a.kind === 'boss')).toHaveLength(1);
    }
  });
});

describe('chamber 1: the Void Bishop\'s trial (a Jack\'s format)', () => {
  it('four waves, the four suits in order, every enemy registered', () => {
    expect(CHOIR).toHaveLength(4);
    expect(CHOIR_TOTAL).toBe(29);
    const suits = CHOIR.map((w) => new Set(w.map(([id]) => reg.enemy(id)?.suit)));
    expect(suits.map((s) => [...s])).toEqual([['C'], ['S'], ['D'], ['H', 'D']]);
    for (const [id] of CHOIR.flat()) expect(reg.enemy(id), id).toBeDefined();
  });

  it('presides warded while the choir sings, calls down the pillars, and falls to one strike once it is won', () => {
    const sim = start('V-BISHOP');
    const b = bossOf<BishopState>(sim);
    expect(sim.state.objective.exitOpen).toBe(false);
    step(sim, BOSS.introTicks + 60);
    expect(b.y).toBeCloseTo(FLOOR_Y - TRIAL_GRID.watch, 0);
    expect(Math.abs(b.x - TRIAL_GRID.centerX)).toBeLessThan(0.6);
    expect(b.state.stage).toBe('wait');
    expect(foes(sim)).toHaveLength(0);
    // Step into the ring: the watch gate shuts, the choir begins.
    sim.teleport(TRIAL.ring.x + 6, FLAT.floorRow - 1);
    step(sim, 4);
    expect(sim.level.map.solid(TRIAL_GRID.gate.x, TRIAL_GRID.gate.y)).toBe(true);
    expect(b.state.stage).toBe('trial');
    const full = b.hp;
    let killed = 0;
    let marks = 0;
    for (let wave = 0; wave < CHOIR.length; wave++) {
      let guard = 0;
      while (foes(sim).length < CHOIR[wave]!.length && guard++ < 900) {
        step(sim, 1);
        if (b.state.pillars === 'mark') marks++;
      }
      expect(foes(sim).length, `wave ${wave + 1}`).toBe(CHOIR[wave]!.length);
      const before = b.hp;
      expect(sim.hits.get(b.uid)!.onHit(strike(b.x - 2, 50))).toMatchObject({ taken: 0 });
      expect(b.hp).toBe(before);
      for (const a of foes(sim)) slay(sim, a);
      killed += CHOIR[wave]!.length;
      step(sim, 3);
      if (wave < CHOIR.length - 1) {
        expect(b.state.stage).toBe('trial');
        expect(b.hp).toBeCloseTo(Math.max(full * BISHOP.barFloor, b.maxHp * (1 - killed / CHOIR_TOTAL)), -1);
      }
    }
    // He called the pillars while the choir sang.
    expect(marks).toBeGreaterThan(0);
    step(sim, 4);
    expect(b.state.stage).toBe('won');
    expect(b.state.cols).toHaveLength(0);
    expect(b.hp).toBe(1);
    step(sim, 240);
    expect(FLOOR_Y - b.y).toBeLessThan(TRIAL_GRID.rest + 0.6);
    expect(sim.state.objective.exitOpen).toBe(false);
    const run = runs.get(sim)!;
    run.hearts = 1;
    expect(sim.hits.get(b.uid)!.onHit(strike(b.x - 1, 3))).toMatchObject({ killed: true });
    for (let i = 0; i < 600 && !sim.state.objective.exitOpen; i++) sim.step(NO_INPUT);
    expect(sim.state.objective.exitOpen).toBe(true);
    expect(run.hearts).toBe(Math.min(run.maxHearts, 4));
  });

  it('the pillars: a ≥ 54-tick glow on Nil and 3.5 tiles either side, then beams to the first ground below', () => {
    expect(BISHOP.pillars.windup).toBeGreaterThanOrEqual(BOSS.minWindup);
    const sim = start('V-BISHOP');
    const b = bossOf<BishopState>(sim);
    step(sim, BOSS.introTicks + 10);
    // Nil under the centre's low perch (row 40, x 27–38): the middle column stops on the perch.
    sim.teleport(33, FLAT.floorRow - 1);
    let guard = 0;
    while (b.state.pillars !== 'mark' && guard++ < 3000) step(sim, 1);
    expect(b.state.pillars).toBe('mark');
    const xs = b.state.cols.map((c) => c.x);
    expect(xs[1]! - xs[0]!).toBeCloseTo(BISHOP.pillars.spread, 5);
    expect(xs[2]! - xs[1]!).toBeCloseTo(BISHOP.pillars.spread, 5);
    expect(b.state.cols[1]!.bottom).toBe(TRIAL.perches[1]![0] + 2);
    guard = 0;
    while (b.state.pillars === 'mark' && guard++ < 200) step(sim, 1);
    expect(guard).toBeGreaterThanOrEqual(BOSS.minWindup - 2);
    expect(b.state.pillars).toBe('beam');
  });

  it('is deterministic', () => {
    const go = (): number => {
      const sim = start('V-BISHOP', 3);
      step(sim, 240);
      sim.teleport(TRIAL.ring.x + 8, FLAT.floorRow - 1);
      step(sim, 900);
      return sim.hash();
    };
    expect(go()).toBe(go());
  });
});

describe('chamber 2: the Void Cultist (a Queen\'s format)', () => {
  /** The duel begun: Nil on the floor left of the middle, the Cultist past her intro. */
  function duel(seed = 1): { sim: LevelSim; c: ActorRecord<CultistState> } {
    const sim = start('V-CULTIST', seed);
    step(sim, 30);
    sim.teleport(18, FLAT.floorRow - 1);
    step(sim, BOSS.introTicks);
    return { sim, c: bossOf<CultistState>(sim) };
  }

  it('every move is telegraphed ≥ 54 ticks, she never repeats one, and phase 2 (at 50%) plays the harder variants', () => {
    for (const a of Object.values(CULTIST_DEF.attacks)) expect(a.windup, a.id).toBeGreaterThanOrEqual(BOSS.minWindup);
    expect(CULTIST_DEF.phases.map((p) => p.at)).toEqual([1, 0.5]);
    const { sim, c } = duel();
    const seen: string[] = [];
    for (let i = 0; i < 4000; i++) {
      sim.step(NO_INPUT);
      if (c.state.attack && c.state.attack !== seen[seen.length - 1]) seen.push(c.state.attack);
    }
    expect(seen.length).toBeGreaterThan(5);
    expect(new Set(seen)).toEqual(new Set(['dash', 'flurry', 'blink', 'fan']));
    // Into phase 2: every move after the roar is a variant.
    until(sim, () => !c.state.hidden && c.state.stage !== 'idle');
    expect(sim.hits.get(c.uid)!.onHit(strike(c.x - 1, Math.ceil(c.maxHp * 0.55)))).toMatchObject({ killed: false });
    expect(c.state.phase).toBe(2);
    const late: string[] = [];
    for (let i = 0; i < 3000; i++) {
      sim.step(NO_INPUT);
      if (c.state.attack && c.state.attack !== late[late.length - 1]) late.push(c.state.attack);
    }
    expect(late.length).toBeGreaterThan(3);
    for (const id of late) expect(id.endsWith('2'), id).toBe(true);
  });

  it('Dash Slash: the line locks, then she streaks through Nil\'s spot and on past it', () => {
    const { sim, c } = duel(2);
    expect(until(sim, () => c.state.attack === 'dash' && c.state.tell === 'line', 12000)).toBeLessThan(12000);
    const from = c.state.ox;
    const to = c.state.tx;
    const want = Math.min(CULTIST.dash.max, Math.max(CULTIST.dash.min, Math.abs(nilX(sim) - from) + CULTIST.dash.past));
    expect(Math.abs(to - from)).toBeCloseTo(want, 0);
    expect(Math.sign(to - from)).toBe(Math.sign(nilX(sim) - from));
    const locked = until(sim, () => c.state.tell !== 'line', 100);
    expect(locked).toBeGreaterThanOrEqual(CULTIST.dash.windup - CULTIST.dash.lock);
    until(sim, () => c.state.k >= 0, 120);
    expect(Math.abs(c.x - to)).toBeLessThan(0.6);
  });

  it('Candle Blink: untouchable in the smoke, the mark tracks behind Nil, locks, and she re-forms on it', () => {
    const { sim, c } = duel(3);
    expect(until(sim, () => c.state.attack === 'blink' && c.state.hidden, 12000)).toBeLessThan(12000);
    expect(c.state.tell).toBe('mark');
    expect(sim.hits.get(c.uid)!.onHit(strike(c.x - 1, 50))).toMatchObject({ taken: 0 });
    expect(c.hp).toBe(c.maxHp);
    step(sim, 2);
    const facing = sim.state.player.facing;
    expect(c.state.tx).toBeCloseTo(nilX(sim) - facing * CULTIST.blink.behind, 1);
    until(sim, () => c.state.locked, 100);
    const mark = c.state.tx;
    expect(until(sim, () => !c.state.hidden, 100)).toBeGreaterThan(0);
    expect(c.x).toBeCloseTo(mark, 5);
    until(sim, () => c.state.tell === 'none', 100);
    expect(c.state.stage).toBe('active');
  });

  it('The Dagger Fan: five light daggers fanned at Nil; in phase 2 a second fan from the farthest candle', () => {
    const { sim, c } = duel(4);
    expect(until(sim, () => daggers(sim).length > 0, 12000)).toBeLessThan(12000);
    const fan = daggers(sim);
    expect(fan).toHaveLength(CULTIST.fan.n);
    for (const d of fan) expect(d.spec.heavy ?? false).toBe(false);
    // Angles about the first dagger's, wrapped to (−π, π] (a fan thrown left straddles ±π).
    const a0 = Math.atan2(fan[0]!.vy, fan[0]!.vx);
    const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
    const angles = fan.map((d) => wrap(Math.atan2(d.vy, d.vx) - a0)).sort((a, b) => a - b);
    expect(angles[angles.length - 1]! - angles[0]!).toBeCloseTo(CULTIST.fan.spread, 2);
    // Phase 2: the fan twice, the second from a candle's perch.
    until(sim, () => !c.state.hidden && c.state.stage !== 'idle');
    sim.hits.get(c.uid)!.onHit(strike(c.x - 1, Math.ceil(c.maxHp * 0.55)));
    expect(until(sim, () => c.state.attack === 'fan2' && c.state.stage === 'windup', 20000)).toBeLessThan(20000);
    let thrown = 0;
    let prev = new Set(daggers(sim).map((d) => d.uid));
    while (c.state.attack === 'fan2' && c.state.stage !== 'recover') {
      sim.step(NO_INPUT);
      const now = daggers(sim);
      thrown += now.filter((d) => !prev.has(d.uid)).length;
      prev = new Set(now.map((d) => d.uid));
    }
    expect(thrown).toBe(CULTIST.fan.n * 2);
    expect(CANDLES.some((k) => Math.abs(k.x - c.x) < 0.01 && Math.abs(k.y - c.y) < 0.01)).toBe(true);
  });

  it('falls like a court face: the exit opens and the win heals 3 hearts', () => {
    const { sim, c } = duel(5);
    until(sim, () => !c.state.hidden);
    const run = runs.get(sim)!;
    run.hearts = 1;
    expect(sim.state.objective.exitOpen).toBe(false);
    expect(sim.hits.get(c.uid)!.onHit(strike(c.x - 1))).toMatchObject({ killed: true });
    for (let i = 0; i < 600 && !sim.state.objective.exitOpen; i++) sim.step(NO_INPUT);
    expect(sim.state.objective.exitOpen).toBe(true);
    expect(run.hearts).toBe(Math.min(run.maxHearts, 4));
  });

  it('is deterministic', () => {
    const go = (): number => {
      const { sim } = duel(6);
      step(sim, 2400);
      return sim.hash();
    };
    expect(go()).toBe(go());
  });
});

describe('chamber 3: the Void Horror (a King\'s format)', () => {
  function fight(seed = 1, x = 24): { sim: LevelSim; h: ActorRecord<HorrorState> } {
    const sim = start('V-HORROR', seed);
    step(sim, 30);
    sim.teleport(x, FLAT.floorRow - 1);
    step(sim, BOSS.introTicks);
    return { sim, h: bossOf<HorrorState>(sim) };
  }
  const blow = (fromX: number, damage: number, source: HitInfo['source'] = 'melee'): HitInfo => ({ damage, source, fromX, crit: false, stagger: false, breaksShield: false });

  it('every move is telegraphed ≥ 54 ticks, never twice running; phase 2 (at 50%) plays the variants', () => {
    for (const a of Object.values(HORROR_DEF.attacks)) expect(a.windup, a.id).toBeGreaterThanOrEqual(BOSS.minWindup);
    expect(HORROR_DEF.contactDamage).toBe(0);
    const { sim, h } = fight();
    const seen: string[] = [];
    for (let i = 0; i < 6000; i++) {
      sim.step(NO_INPUT);
      if (h.state.attack && h.state.attack !== seen[seen.length - 1]) seen.push(h.state.attack);
    }
    expect(new Set(seen)).toEqual(new Set(['slam', 'sweep', 'gaze']));
    sim.hits.get(h.uid)!.onHit(blow(h.x, Math.ceil(h.maxHp * 0.55), 'pogo'));
    expect(h.state.phase).toBe(2);
    const late: string[] = [];
    for (let i = 0; i < 4000; i++) {
      sim.step(NO_INPUT);
      if (h.state.attack && h.state.attack !== late[late.length - 1]) late.push(h.state.attack);
    }
    expect(late.length).toBeGreaterThan(2);
    for (const id of late) expect(id.endsWith('2'), id).toBe(true);
  });

  it('his front is armoured (blows from in front ring off) except in recovery; his back is open; a pogo strikes the eye ×1.5', () => {
    const { sim, h } = fight(2);
    until(sim, () => h.state.stage === 'windup');
    const hits = sim.hits.get(h.uid)!;
    const before = h.hp;
    expect(hits.onHit(blow(h.x + h.facing * 3, 20))).toMatchObject({ taken: 0 });
    expect(h.hp).toBe(before);
    expect(hits.onHit(blow(h.x - h.facing * 3, 20))).toMatchObject({ taken: 20 });
    expect(hits.onHit(blow(h.x + h.facing * 3, 20, 'pogo'))).toMatchObject({ taken: Math.ceil(20 * HORROR.eye.mult) });
    until(sim, () => h.state.stage === 'recover');
    expect(hits.onHit(blow(h.x + h.facing * 3, 20))).toMatchObject({ taken: 20 });
  });

  it('Tentacle Slam: the spot locks 2.5–9 tiles ahead on Nil, the slam sends a shockwave each way at 12 tiles/s', () => {
    const { sim, h } = fight(3);
    expect(until(sim, () => h.state.attack === 'slam' && h.state.marked, 12000)).toBeLessThan(12000);
    const ahead = (h.state.spot - h.x) * h.facing;
    expect(ahead).toBeGreaterThanOrEqual(HORROR.slam.near - 1e-9);
    expect(ahead).toBeLessThanOrEqual(HORROR.slam.far + 1e-9);
    expect(until(sim, () => h.state.waves.length > 0, 200)).toBeLessThan(200);
    expect(h.state.waves.map((w) => w.dir).sort()).toEqual([-1, 1]);
    const x0 = h.state.waves.map((w) => w.x);
    step(sim, 12);
    h.state.waves.forEach((w, i) => expect(Math.abs(w.x - x0[i]!)).toBeCloseTo((HORROR.wave.speed * 12) / 120, 5));
  });

  it('The Gaze: pillars rise from the shore, stand through the beam, and sink after', () => {
    const { sim, h } = fight(4, 4);
    expect(until(sim, () => h.state.attack === 'gaze' && h.state.stage === 'windup' && h.state.t > HORROR.gaze.rise * 3, 20000)).toBeLessThan(20000);
    expect(h.state.cols.length).toBeGreaterThan(0);
    // They stand until the Gaze is over and its linger more, counted from the windup's start.
    const sinks = HORROR.gaze.windup + HORROR.gaze.active + HORROR.gaze.recover + HORROR.gaze.linger - h.state.t;
    for (const cx of h.state.cols) for (let r = 1; r <= 3; r++) expect(sim.level.map.solid(Math.floor(cx), FLOOR_Y - r), `pillar ${cx} row ${r}`).toBe(true);
    for (const cx of PILLAR_XS) expect(sim.level.map.solid(Math.floor(cx), FLOOR_Y - 4)).toBe(false);
    const waited = until(sim, () => h.state.stage === 'active', 200);
    expect(h.state.beam).not.toBeNull();
    const cols = [...h.state.cols];
    step(sim, sinks - waited - 3);
    for (const cx of cols) expect(sim.level.map.solid(Math.floor(cx), FLOOR_Y - 1)).toBe(true);
    step(sim, 4);
    for (const cx of cols) expect(sim.level.map.solid(Math.floor(cx), FLOOR_Y - 1)).toBe(false);
  });

  it('the beam stops at the first wall: behind a pillar Nil is safe', () => {
    const wall = new Set([`${Math.floor(PILLAR_XS[1]!)},${FLOOR_Y - 1}`, `${Math.floor(PILLAR_XS[1]!)},${FLOOR_Y - 2}`, `${Math.floor(PILLAR_XS[1]!)},${FLOOR_Y - 3}`]);
    const ctx = { solid: (x: number, y: number) => wall.has(`${x},${y}`) || y >= FLOOR_Y } as unknown as ActorContext;
    const eye = { x: PILLAR_XS[1]! + 12, y: FLOOR_Y - HORROR.eye.up };
    const nil = { x: PILLAR_XS[1]! - 1.3, y: FLOOR_Y };
    // Swept across the floor past him, the beam never reaches his chest.
    for (let bx = eye.x - 2; bx > nil.x - 6; bx -= 0.25) expect(beamDistance(castBeam(ctx, eye.x, eye.y, bx), nil.x, nil.y - 0.9)).toBeGreaterThan(HORROR.gaze.width);
    // In the open, it does.
    const open = { solid: (_x: number, y: number) => y >= FLOOR_Y } as unknown as ActorContext;
    let hit = false;
    for (let bx = eye.x - 2; bx > nil.x - 6; bx -= 0.25) hit ||= beamDistance(castBeam(open, eye.x, eye.y, bx), nil.x, nil.y - 0.9) < HORROR.gaze.width;
    expect(hit).toBe(true);
  });

  it('falls like a court face: the exit opens and the win heals 3 hearts', () => {
    const { sim, h } = fight(5);
    const run = runs.get(sim)!;
    run.hearts = 1;
    expect(sim.hits.get(h.uid)!.onHit(blow(h.x - h.facing * 3, 99999))).toMatchObject({ killed: true });
    for (let i = 0; i < 600 && !sim.state.objective.exitOpen; i++) sim.step(NO_INPUT);
    expect(sim.state.objective.exitOpen).toBe(true);
    expect(run.hearts).toBe(Math.min(run.maxHearts, 4));
  });

  it('is deterministic', () => {
    const go = (): number => {
      const { sim } = fight(6);
      step(sim, 3000);
      return sim.hash();
    };
    expect(go()).toBe(go());
  });
});
