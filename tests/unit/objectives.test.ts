import { describe, expect, it } from 'vitest';
import core from '../../src/content/core/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { RngStreams } from '../../src/core/rng.ts';
import { objectiveChip, sealArrow } from '../../src/game/hud.ts';
import type { CardId, HitInfo } from '../../src/schema/index.ts';
import { allSuitedCards, parseCard } from '../../src/sim/cards.ts';
import { blobAt } from '../../src/sim/level/breakables.ts';
import { buildLevel, FRAME } from '../../src/sim/level/build.ts';
import { makeGraybox } from '../../src/sim/level/graybox.ts';
import { createLevelSim, type LevelSim } from '../../src/sim/level/sim.ts';
import { Threat } from '../../src/sim/level/threat.ts';
import { SUB } from '../../src/sim/platformer/collide.ts';
import { NO_INPUT } from '../../src/sim/platformer/controller.ts';
import { T } from '../../src/sim/platformer/tilemap.ts';
import { newRun } from '../../src/sim/run.ts';
import { GOLD, OBJECTIVES } from '../../src/sim/tuning.ts';

const reg = createRegistry([core]);
const HIT: HitInfo = { damage: 999, source: 'melee', dir: 'side', fromX: 0, crit: false, stagger: false, breaksShield: false };

const ALL: readonly CardId[] = [...allSuitedCards(), 'JK1', 'JK2', 'RULES', 'V-BISHOP', 'V-CULTIST', 'V-HORROR', 'GOD'];

/** A sim on the card's level (god mode: enemies cannot end the test) and the run it pays into. */
function simWithRun(id: CardId, seed = 1, graybox = false): { sim: LevelSim; run: ReturnType<typeof newRun> } {
  const run = newRun(1, new RngStreams(seed));
  const card = parseCard(id);
  const sim = createLevelSim(buildLevel(graybox ? makeGraybox(card) : reg.level(id), card), run, reg, seed);
  sim.setGod(true);
  return { sim, run };
}
const steps = (sim: LevelSim, n: number): void => {
  for (let i = 0; i < n; i++) sim.step(NO_INPUT);
};
/** Lands one hit on whatever hittable covers the full-grid cell (x, y): an objective (seal, nest, urn, wall) before an actor passing over it. */
function hitCell(sim: LevelSim, x: number, y: number): boolean {
  const actors = new Set(sim.state.actors.map((a) => a.uid));
  const all = sim.hits.all().filter((t) => (t.alive?.() ?? true) && (b => b.x0 < x + 1 && b.x1 > x && b.y0 < y + 1 && b.y1 > y)(t.box()));
  const h = all.find((t) => !actors.has(t.uid)) ?? all[0];
  if (!h) return false;
  h.onHit(HIT);
  return true;
}
/** Puts Nil on (full-grid) cell x standing at feet y, out of the drop-in. */
function place(sim: LevelSim, x: number, feet: number): void {
  sim.teleport(x + 0.5 - FRAME, feet - FRAME);
  steps(sim, 1);
}
const liveEnemies = (sim: LevelSim): number => sim.state.actors.filter((a) => !a.dead && a.dying === 0).length;

describe('seals and the exit (BIBLE §5.4, §11.1)', () => {
  it('a seal pays 1 gold; the last opens the exit; the chip and arrow follow', () => {
    const { sim, run } = simWithRun('2C');
    const gold = run.gold;
    const [a, b] = sim.level.seals;
    expect(sealArrow(sim)).not.toBeNull();
    hitCell(sim, a!.x, a!.y);
    expect(run.gold - gold).toBe(GOLD.seal);
    expect(sim.state.objective.exitOpen).toBe(false);
    hitCell(sim, b!.x, b!.y);
    expect(sim.state.objective.sealsLeft).toBe(0);
    expect(sim.state.objective.exitOpen).toBe(true);
    expect(sim.drainEvents().some((e) => e.kind === 'cue' && e.id === 'level.exit-open')).toBe(true);
    expect(objectiveChip(2, 0, true)).toEqual({ text: 'The way is open', open: true });
  });
});

describe('arena lock (BIBLE §6.2)', () => {
  it('a seal locks the gates; wave 1 then wave 2 spawn after a 0.6 s glow; the gates open after the last', () => {
    // The graybox 4♣ (its wave shapes are the fixture); the authored 4♣ (P2-T09) has its own waves.
    const { sim } = simWithRun('4C', 1, true);
    const arena = sim.level.arenas[0]!;
    // P2-T16.3: the graybox also has rolled mob slots outside the arena; count the waves on top of them.
    const base = liveEnemies(sim);
    expect(arena.trigger).toBe('seal');
    const gates = sim.level.gates;
    expect(gates.length).toBeGreaterThan(0);
    expect(gates.every(([x, y]) => !sim.level.map.solid(x, y))).toBe(true); // open until the lock
    hitCell(sim, arena.sealAt!.x, arena.sealAt!.y);
    steps(sim, 1);
    expect(gates.every(([x, y]) => sim.level.map.solid(x, y))).toBe(true);
    expect(sim.state.objective.arena).toEqual({ id: 'ambush', wave: 1, waves: 2 });
    expect(objectiveChip(4, 3, false, sim.state.objective.arena)).toEqual({ text: 'Wave 1/2', open: false });
    const glows = sim.drainEvents().filter((e) => e.kind === 'vfx' && e.id === 'arena.glow');
    expect(glows.length).toBe(1);
    expect(liveEnemies(sim)).toBe(base);
    steps(sim, OBJECTIVES.spawnGlowTicks);
    expect(liveEnemies(sim)).toBe(base + 1); // the second spawn has a 30-tick delay
    steps(sim, 30);
    expect(liveEnemies(sim)).toBe(base + 2);
    sim.killAll();
    steps(sim, 2);
    expect(sim.state.objective.arena?.wave).toBe(2);
    steps(sim, OBJECTIVES.spawnGlowTicks + 1);
    const wave2 = sim.state.actors.filter((a) => !a.dead && a.dying === 0);
    expect(wave2.map((a) => a.role)).toEqual(['ranged']);
    expect(gates.every(([x, y]) => sim.level.map.solid(x, y))).toBe(true);
    sim.killAll();
    steps(sim, 2);
    expect(sim.state.objective.arena).toBeNull();
    expect(gates.every(([x, y]) => !sim.level.map.solid(x, y))).toBe(true);
  });
});

describe('nests (BIBLE §6.2)', () => {
  it('hatch every 4 s while Nil is near, never more than 2 live; half HP, no gold; 3 hits break one', () => {
    const { sim, run } = simWithRun('9C');
    const n = sim.level.seals[0]!;
    expect(sim.level.seals.every((s) => s.kind === 'nest')).toBe(true);
    // Stand 3 tiles away on the nest's floor.
    place(sim, n.x + 3, n.y + 1);
    const nests = sim.objectives.nests;
    const first = nests.list[0]!;
    const before = sim.state.actors.length;
    steps(sim, OBJECTIVES.nestCadence - 2);
    expect(first.kids.length).toBe(0);
    steps(sim, 2);
    expect(first.kids.length).toBe(1);
    const kid = sim.state.actors.find((a) => a.uid === first.kids[0])!;
    expect(kid.props['hatchling']).toBe(true);
    expect(kid.maxHp).toBe(Math.round(20 * OBJECTIVES.hatchlingHp));
    steps(sim, OBJECTIVES.nestCadence);
    expect(first.kids.length).toBe(2);
    steps(sim, OBJECTIVES.nestCadence * 3);
    expect(first.kids.length).toBe(2); // capped
    expect(nests.liveKids(first)).toBe(2);
    // Kill one: the next hatch comes a full cadence later.
    const gold = run.gold;
    sim.hits.get(first.kids[0]!)!.onHit(HIT);
    expect(run.gold).toBe(gold); // hatchlings pay nothing
    steps(sim, 1);
    steps(sim, OBJECTIVES.nestCadence - 3);
    expect(first.kids.length).toBe(2);
    steps(sim, 3);
    expect(first.kids.length).toBe(3);
    expect(sim.state.actors.length).toBeGreaterThan(before);
    // Three hits break it (a seal).
    const left = sim.state.objective.sealsLeft;
    hitCell(sim, n.x, n.y);
    hitCell(sim, n.x, n.y);
    expect(sim.state.objective.sealsLeft).toBe(left);
    hitCell(sim, n.x, n.y);
    expect(sim.state.objective.sealsLeft).toBe(left - 1);
    expect(sim.state.sealsStanding[0]).toBe(false);
  });

  it('do not hatch while Nil is out of range', () => {
    const { sim } = simWithRun('9C');
    steps(sim, OBJECTIVES.nestCadence * 2);
    // The drop-in is far from every nest but the nearest top one; count only those > 10 tiles away.
    const p = sim.state.player;
    const px = (p.x + p.w / 2) / SUB;
    const py = (p.y + p.h) / SUB;
    for (const nest of sim.objectives.nests.list) {
      const far = Math.hypot(px - (nest.x + 0.5), py - (nest.y + 1)) > OBJECTIVES.nestRange + 1;
      if (far) expect(nest.kids.length).toBe(0);
    }
  });
});

describe('Pip-Bearers (BIBLE §6.2, ARCH §4.3)', () => {
  it('a bearer flees Nil and drops its seal where it dies; the dropped seal breaks on one hit', () => {
    const { sim } = simWithRun('6C');
    const bi = sim.level.seals.findIndex((s) => s.kind === 'bearer');
    expect(sim.level.seals.filter((s) => s.kind === 'bearer').length).toBe(3);
    const b = sim.objectives.bearers.find((x) => x.seal === bi)!;
    const a = sim.state.actors.find((x) => x.uid === b.uid)!;
    expect(a.props['bearer']).toBe(true);
    steps(sim, 30); // let it settle on the floor
    place(sim, Math.floor(a.x) - 3, Math.round(a.y));
    const x0 = a.x;
    steps(sim, 30);
    expect(a.x).toBeGreaterThan(x0); // ran away (Nil is to its left)
    // Kill it: the seal drops on the floor below.
    const left = sim.state.objective.sealsLeft;
    sim.hits.get(a.uid)!.onHit(HIT);
    expect(b.carrying).toBe(false);
    expect(sim.state.sealsStanding[bi]).toBe(true);
    expect(sim.state.objective.sealsLeft).toBe(left);
    const at = sim.state.objective.sealPos[bi]!;
    expect(sim.level.map.solid(at.x, at.y + 1) || sim.level.map.oneWay(at.x, at.y + 1)).toBe(true);
    expect(Math.abs(at.x - Math.floor(a.x))).toBeLessThanOrEqual(1);
    expect(hitCell(sim, at.x, at.y)).toBe(true);
    expect(sim.state.sealsStanding[bi]).toBe(false);
    expect(sim.state.objective.sealsLeft).toBe(left - 1);
  });
});

describe('the rising threat (BIBLE §6.3)', () => {
  for (const id of ['7C', '7S'] as const) {
    it(`${id}: wakes on the first seal, never covers an unbroken seal, recedes after the last`, () => {
      const { sim } = simWithRun(id);
      const th = sim.objectives.threat!;
      expect(th.state.from).toBe(id === '7C' ? 'below' : 'above');
      expect(th.state.phase).toBe('asleep');
      const seals = sim.level.seals;
      hitCell(sim, seals[0]!.x, seals[0]!.y);
      expect(th.state.phase).toBe('grace');
      steps(sim, OBJECTIVES.threatGrace + 1);
      expect(th.state.phase).toBe('moving');
      for (let t = 0; t < 1200; t++) {
        sim.step(NO_INPUT);
        seals.forEach((s, i) => {
          if (sim.state.sealsStanding[i]) expect(th.covers(s.y) || th.covers(s.y + 1)).toBe(false);
        });
      }
      seals.forEach((s, i) => sim.state.sealsStanding[i] && hitCell(sim, s.x, s.y));
      expect(th.state.phase).toBe('receding');
      steps(sim, OBJECTIVES.threatRecedeTicks + 20); // the last seal's hit-stop freezes 14 ticks first
      expect(th.state.phase).toBe('gone');
      expect(seals.some((s) => th.covers(s.y))).toBe(false);
    });
  }

  it('a touch costs a heart; the front backs off when the safe ground is too close', () => {
    const run = newRun(1, new RngStreams(1));
    const sim = createLevelSim(buildLevel(reg.level('7C'), parseCard('7C')), run, reg, 1);
    steps(sim, 200); // drop in and land
    const th = sim.objectives.threat!;
    // Stand on the bottom corridor's floor, under the lowest seal's stop line; then the top seal wakes it ('below').
    const feet = sim.level.h - FRAME;
    place(sim, FRAME + 8, feet);
    steps(sim, 4);
    hitCell(sim, sim.level.seals[0]!.x, sim.level.seals[0]!.y);
    expect(th.state.phase).toBe('grace');
    const lowest = Math.max(...sim.level.seals.filter((_, i) => sim.state.sealsStanding[i]).map((s) => s.y));
    expect(feet).toBeGreaterThan(lowest + 1 + OBJECTIVES.threatSealGap + 0.2);
    const hearts = run.hearts;
    th.state.phase = 'moving';
    th.state.front = feet - 2; // covering him (the clamp keeps it at the stop line)
    steps(sim, 1);
    expect(run.hearts).toBe(hearts - 1);
    expect(sim.state.nil.phase).toBe('respawn');
    // His safe ground was under the front: it backed off past it (to the card's edge here).
    expect(th.state.front).toBeGreaterThanOrEqual(Math.min(sim.level.h + 1, feet + OBJECTIVES.threatSafeAhead) - 1e-9);
  });

  it('holds still while an arena is locked (a lock is never a dead end), then moves on', () => {
    const level = buildLevel(reg.level('7C'), parseCard('7C'));
    const th = new Threat(level, { from: 'below', speed: OBJECTIVES.threatSpeed, graceTicks: OBJECTIVES.threatGrace }, {
      nil: () => ({ top: 2, feet: 3.3, inPlay: true }),
      safeFeet: () => 3.3,
      standingSeals: () => [],
      hazard: () => undefined,
      event: () => undefined,
    });
    th.wake();
    for (let t = 0; t < OBJECTIVES.threatGrace + 240; t++) th.tick(true);
    expect(th.state.phase).toBe('grace'); // the grace waits for the lock too
    const front = th.state.front;
    for (let t = 0; t < OBJECTIVES.threatGrace + 1; t++) th.tick();
    expect(th.state.phase).toBe('moving');
    const moving = th.state.front;
    for (let t = 0; t < 240; t++) th.tick(true);
    expect(th.state.front).toBe(moving);
    for (let t = 0; t < 120; t++) th.tick();
    expect(moving - th.state.front).toBeCloseTo(OBJECTIVES.threatSpeed, 1);
    expect(front).toBeGreaterThanOrEqual(moving);
  });
});

describe('urns and breakable walls (BIBLE §5.3, §11.1)', () => {
  it('an urn pays 2–5 gold from the loot stream, the same for the same seed', () => {
    const golds = [1, 1, 2].map((seed) => {
      const { sim, run } = simWithRun('3C', seed);
      const urn = sim.objectives.breakables.urns[0]!;
      const g = run.gold;
      expect(hitCell(sim, urn.x, urn.y)).toBe(true);
      expect(urn.broken).toBe(true);
      return run.gold - g;
    });
    for (const g of golds) {
      expect(g).toBeGreaterThanOrEqual(GOLD.urnMin);
      expect(g).toBeLessThanOrEqual(GOLD.urnMax);
    }
    expect(golds[0]).toBe(golds[1]);
  });

  it('a % wall breaks as one after 3 hits and its neighbours re-blob', () => {
    const { sim } = simWithRun('3C');
    const w = sim.objectives.breakables.walls[0]!;
    const map = sim.level.map;
    const [cx, cy] = w.cells[0]!;
    // The terrain cell left of the wall: it gains an open edge once the wall goes.
    const nx = cx - 1;
    const before = blobAt(map, nx, cy);
    expect(before).toBe(sim.level.blob[cy * sim.level.w + nx]);
    hitCell(sim, cx, cy);
    hitCell(sim, cx, cy);
    expect(w.cells.every(([x, y]) => map.solid(x, y))).toBe(true);
    hitCell(sim, cx, cy);
    expect(w.broken).toBe(true);
    expect(w.cells.every(([x, y]) => !map.solid(x, y) && map.get(x, y) === T.Breakable)).toBe(true);
    expect(blobAt(map, cx, cy)).toBe(255);
    expect(blobAt(map, nx, cy)).not.toBe(before);
  });
});

describe('every graybox clears (P2-T08 done check)', () => {
  it('clearLevel() opens the exit (felling a boss, if any) and W in it clears', () => {
    for (const id of ALL) {
      const { sim } = simWithRun(id);
      sim.clearSeals();
      expect(sim.state.objective.exitOpen, id).toBe(true);
      const e = sim.level.exit;
      sim.teleport(e.x - FRAME + 1.5, e.y - FRAME + e.h);
      for (let t = 0; t < 60 && !sim.state.atExit; t++) sim.step(NO_INPUT);
      expect(sim.state.atExit, id).toBe(true);
      // A press during a hit-stop (a court's defeat beat) is held until the sim runs again.
      sim.step({ ...NO_INPUT, up: true, upPressed: true });
      for (let t = 0; t < 60 && !sim.result; t++) sim.step(NO_INPUT);
      expect(sim.result, id).toBe('clear');
    }
  });
});
