/**
 * The Shade, the 7s' boss (`src/content/court/bosses/shade.ts`; the user, 2026-12-12): the Queens' rules at a faster
 * tempo (windups ≥ 54, every cue registered, deterministic), "a little less health", the Flurry combo, and Limbo Lines
 * flown high over the room ("make sure he flies up so you cant really attack him"): untouchable while he rises and
 * hangs, open to a hit from the moment he starts back down. The room is the court footprint (`arenaSpec.ts`), flat.
 */
import { describe, expect, it } from 'vitest';
import court from '../../src/content/court/index.ts';
import { ARENA } from '../../src/content/court/arenaSpec.ts';
import { BOSS_CONTENT } from '../../src/content/court/bosses/index.ts';
import { SHADE, SHADE_DEF, SHADE_ID, type ShadeState } from '../../src/content/court/bosses/shade.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { windupOf, type BossRun } from '../../src/sim/level/boss.ts';
import { BOSS } from '../../src/sim/tuning.ts';
import { actorRig, type ActorRig } from '../helpers/actor.ts';

/** The limbo hall: walls 3 thick, a roof 3 thick (air from row 3), the floor from row 23, no perches. */
const GRID = Array.from({ length: 28 }, (_, y) => (y <= 2 || y >= ARENA.floorY ? '#'.repeat(52) : `###${'.'.repeat(46)}###`));
const machine = (a: ActorRecord): BossRun => (a as unknown as { boss: BossRun }).boss;
const st = (a: ActorRecord): ShadeState => a.state as ShadeState;

function rig(seed = 5, invulnerable = true): { r: ActorRig; boss: ActorRecord } {
  const r = actorRig({ grid: GRID, packs: [court], seed, nil: { x: 14, y: ARENA.floorY } });
  r.nil.invulnerable = invulnerable;
  return { r, boss: r.spawn(SHADE_ID, ARENA.bossX + 0.5, ARENA.floorY) };
}

/** Steps until `pred` holds (or `max` ticks); returns the ticks stepped. */
function until(r: ActorRig, pred: () => boolean, max = 12000): number {
  let n = 0;
  while (!pred() && n < max) {
    r.step();
    n++;
  }
  return n;
}
const at = (boss: ActorRecord, attack: string, stage: string, t = 0) => (): boolean => {
  const m = machine(boss);
  return m.attack?.id === attack && m.stage === stage && m.t >= t;
};

describe('the Shade: the rules', () => {
  it('has less health than before (240, was 300), six moves in each phase, every windup ≥ 54', () => {
    expect(SHADE_DEF.hp).toBe(240);
    expect(SHADE_DEF.phases[0]!.attacks).toEqual(['rend', 'flurry', 'grasp', 'ambush', 'sig', 'edge']);
    for (const p of SHADE_DEF.phases) for (const a of p.attacks) expect(SHADE_DEF.attacks[a]).toBeDefined();
    for (const a of Object.values(SHADE_DEF.attacks)) expect(windupOf(a)).toBeGreaterThanOrEqual(54);
  });

  it('every cue the brain can emit is registered', () => {
    const cues = new Set(BOSS_CONTENT.cues.map((c) => c.id));
    for (const a of Object.keys(SHADE_DEF.attacks)) for (const k of ['tell', 'attack']) expect(cues.has(`boss.${SHADE_ID}.${a}.${k}`)).toBe(true);
    for (const k of ['roar', 'defeat', 'shatter', 'lunge', 'cut', 'thrust', 'mark', 'lift', 'touch', 'land', 'bar', 'barHigh', 'cleave']) expect(cues.has(`boss.${SHADE_ID}.${k}`)).toBe(true);
  });

  it('is deterministic and uses every move', () => {
    const run = (seed: number) => {
      const { r, boss } = rig(seed);
      const seen = new Set<string>();
      r.step(BOSS.introTicks + 6000, () => {
        const id = machine(boss).attack?.id;
        if (id) seen.add(id);
      });
      return { h: r.hash(), seen };
    };
    const a = run(11);
    expect(run(11).h).toBe(a.h);
    expect([...a.seen].sort()).toEqual(['ambush', 'edge', 'flurry', 'grasp', 'rend', 'sig']);
  });
});

describe('Limbo Lines: he flies up out of reach', () => {
  it('rises high over the floor, untouchable through the windup and the slabs; hittable from his way down; lands', () => {
    const { r, boss } = rig(3);
    expect(until(r, at(boss, 'sig', 'windup', 30))).toBeLessThan(12000);
    expect(st(boss).aloft).toBe(true);
    expect(r.hit(boss, { fromX: boss.x - 1, source: 'melee' })).toMatchObject({ taken: 0, blocked: true });
    until(r, at(boss, 'sig', 'active', 20));
    // Hanging out of reach: well above a standing (or jumping) Nil's swing.
    expect(ARENA.floorY - boss.y).toBeGreaterThan(SHADE.sig.fly.up - 1);
    const hp = boss.hp;
    expect(r.hit(boss, { fromX: boss.x - 1, source: 'melee' })).toMatchObject({ taken: 0, blocked: true });
    expect(boss.hp).toBe(hp);
    // The recover: he sinks back down, open to a hit at once, and lands.
    until(r, at(boss, 'sig', 'recover', 2));
    expect(boss.y).toBeLessThan(ARENA.floorY - 1);
    expect(r.hit(boss, { fromX: boss.x - 1, source: 'melee' }).taken).toBeGreaterThan(0);
    until(r, () => !st(boss).aloft, 120);
    expect(boss.y).toBeCloseTo(ARENA.floorY, 1);
    expect(r.of('cue').some((c) => c.id === `boss.${SHADE_ID}.touch`)).toBe(true);
  });
});

describe('Flurry: in to arm\'s length, then the cuts', () => {
  it('dashes at a standing Nil, cuts slash, thrust, rake, and lands a hit', () => {
    const { r, boss } = rig(7, false);
    expect(until(r, at(boss, 'flurry', 'windup'))).toBeLessThan(12000);
    // Nil stands 5 tiles off, on whichever side has the room; the guard turns to him before it locks.
    r.nil.x = boss.x - 5 > ARENA.minX + 2 ? boss.x - 5 : boss.x + 5;
    r.nil.y = ARENA.floorY;
    const from = boss.x;
    const hits = r.nilHits.length;
    const clips: string[] = [];
    until(r, () => {
      if (machine(boss).stage === 'active' && clips.at(-1) !== boss.anim) clips.push(boss.anim);
      return at(boss, 'flurry', 'recover')();
    }, 600);
    expect(Math.abs(boss.x - from)).toBeGreaterThan(2);
    expect(Math.sign(boss.x - from)).toBe(Math.sign(r.nil.x - from));
    // (The first active tick still shows the stance; the dash runs; the guard is open for the move's last ticks.)
    expect(clips.filter((c) => c !== 'stance' && c !== 'run')).toEqual(['slashA', 'slashB', 'rake', 'recover']);
    expect(r.nilHits.length).toBeGreaterThan(hits);
  });
});

describe('the Black Edge: cleaves that run on along the floor', () => {
  it('cleaves twice, each launching a crescent toward Nil that hits a standing Nil; the crescents die at the wall', () => {
    const { r, boss } = rig(7, false);
    expect(until(r, at(boss, 'edge', 'windup'))).toBeLessThan(12000);
    // Nil stands 8 tiles off, on whichever side has the room.
    r.nil.x = boss.x - 8 > ARENA.minX + 2 ? boss.x - 8 : boss.x + 8;
    r.nil.y = ARENA.floorY;
    const way = Math.sign(r.nil.x - boss.x);
    const hits = r.nilHits.length;
    let launched = 0;
    let seen = 0;
    const clips = new Set<string>();
    until(r, () => {
      const w = st(boss).waves;
      if (w.length > seen) launched += w.length - seen;
      seen = w.length;
      for (const c of w) expect(c.dir).toBe(way);
      if (machine(boss).stage === 'active') clips.add(boss.anim);
      return at(boss, 'edge', 'recover')();
    }, 600);
    expect(launched).toBe(SHADE.edge.cleaves[0]);
    expect(clips.has('cleave') && clips.has('heft')).toBe(true);
    expect(r.nilHits.length).toBeGreaterThan(hits);
    until(r, () => st(boss).waves.length === 0, 600);
    expect(st(boss).waves).toEqual([]);
  });
});
