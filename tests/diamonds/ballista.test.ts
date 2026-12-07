/** Ballista (♦ sentinel, DESIGN_BIBLE §13.4): the crank's tell, the flat heavy bolts, bolts as ledges, the repeater's racks, determinism. */
import { describe, expect, it } from 'vitest';
import diamonds from '../../src/content/diamonds/index.ts';
import { BALLISTA, BALLISTA_DEF, type BallistaState } from '../../src/content/diamonds/enemies/ballista.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { T } from '../../src/sim/platformer/tilemap.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(40, 14, 10);
const rig = (seed = 1, nil = { x: 18, y: 10 }) => actorRig({ grid: GRID, packs: [diamonds], seed, nil });
const st = (a: ActorRecord): BallistaState => a.state as BallistaState;

describe('ballista', () => {
  it('cranks for ≥ 54 ticks (its variant crank) with a glint and the tell on the same tick, every 3.5 s', () => {
    for (const variant of ['ballista', 'repeater'] as const) {
      const r = rig();
      r.nil.invulnerable = true;
      const a = r.spawn('ballista', 10, 10, { variant });
      r.step(1000);
      const fireAt = r.of('cue').find((c) => c.id === 'enemy.ballista.attack')!.tick;
      const glints = r.of('glint').filter((g) => g.actor === a.uid);
      const tells = r.of('cue').filter((c) => c.id === 'enemy.ballista.tell');
      expect(glints.length).toBeGreaterThanOrEqual(2);
      expect(tells.map((t) => t.tick)).toEqual(glints.map((g) => g.tick));
      expect(fireAt - glints[0]!.tick).toBe(BALLISTA.variants[variant].windup);
      expect(fireAt - glints[0]!.tick).toBeGreaterThanOrEqual(54);
      expect(glints[1]!.tick - glints[0]!.tick).toBeCloseTo(BALLISTA.period, -1);
      expect(a.x).toBeCloseTo(10, 5);
    }
    expect(BALLISTA.variants.repeater.windup).toBeGreaterThan(BALLISTA.variants.ballista.windup);
  });

  it('looses one flat, heavy bolt at 20 tiles/s that sticks in the wall as a 2-tile one-way ledge for 3 s', () => {
    const r = rig();
    r.nil.invulnerable = true; // the bolt flies through him to the wall
    const a = r.spawn('ballista', 10, 10, { variant: 'ballista' });
    let shotAt = -1;
    r.step(400, () => {
      const p = r.sys.projectiles.list[0];
      if (shotAt < 0 && p) {
        shotAt = r.tick;
        expect(p.spec.vx).toBe(20);
        expect(p.spec.vy).toBe(0);
        expect(p.spec.gravity).toBe(0);
        expect(p.spec.heavy).toBe(true);
        expect(p.spec.sprite).toBe('diamonds-ballista-bolt-r');
        expect(p.y).toBeCloseTo(10 - 12 / 16, 5);
      }
    });
    expect(shotAt).toBeGreaterThan(0);
    const stuck = r.of('cue').find((c) => c.id === 'enemy.ballista.stick')!;
    expect(stuck).toBeDefined();
    // The right wall is column 39: the shaft juts back over columns 38 and 37, in the bolt's row (9).
    expect(r.map.get(38, 9)).toBe(T.OneWay);
    expect(r.map.get(37, 9)).toBe(T.OneWay);
    expect(r.map.get(36, 9)).toBe(T.Empty);
    // It sticks on the tick the real projectile hits the wall (its impact), and lasts 3 s.
    const impact = r.of('vfx').find((v) => v.id === 'proj.diamonds-ballista-bolt-r')!;
    expect(impact.tick).toBe(stuck.tick);
    expect(impact.x).toBeGreaterThan(38.5);
    // The Weald's ballista shoots again before 3 s are up (T27's 2.6 s period) and would re-stick the ledge: kill it.
    r.hit(a, { damage: 1000 });
    const left = BALLISTA.variants.ballista.stick - (r.tick - stuck.tick);
    r.step(left - 2);
    expect(r.map.get(38, 9)).toBe(T.OneWay);
    r.step(3);
    expect(r.map.get(38, 9)).toBe(T.Empty);
    expect(r.map.get(37, 9)).toBe(T.Empty);
    expect(st(a).variant).toBe('ballista');
  });

  it('a bolt that hits Nil never reaches the wall: a heart lost, no ledge; facing left it flies its left sprite', () => {
    const r = rig(1, { x: 4, y: 10 });
    r.spawn('ballista', 12, 10, { variant: 'ballista' });
    let sprite = '';
    r.step(300, () => {
      const p = r.sys.projectiles.list[0];
      if (p) sprite = p.spec.sprite;
    });
    expect(sprite).toBe('diamonds-ballista-bolt-l');
    expect(r.nilHits.length).toBe(1);
    expect(r.nilHits[0]!.hearts).toBe(1);
    expect(r.of('cue').some((c) => c.id === 'enemy.ballista.stick')).toBe(false);
    for (let x = 1; x < 12; x++) expect(r.map.get(x, 9)).toBe(T.Empty);
  });

  it('the repeater looses its upper rack, then its lower one 0.25 s later: a two-step stair that lasts 2 s', () => {
    const r = rig();
    r.nil.invulnerable = true;
    const a = r.spawn('ballista', 10, 10, { variant: 'repeater' });
    const shots: { tick: number; y: number; sprite: string }[] = [];
    const seen = new Set<number>();
    r.step(460, () => {
      for (const p of r.sys.projectiles.list)
        if (!seen.has(p.uid)) {
          seen.add(p.uid);
          shots.push({ tick: r.tick, y: p.y, sprite: p.spec.sprite });
        }
    });
    expect(shots.length).toBe(2);
    expect(shots[1]!.tick - shots[0]!.tick).toBe(BALLISTA.variants.repeater.spacing);
    expect(shots[0]!.y).toBeCloseTo(10 - 28 / 16, 5);
    expect(shots[1]!.y).toBeCloseTo(10 - 12 / 16, 5);
    expect(shots[0]!.y).toBeLessThan(shots[1]!.y - 0.99);
    expect(shots.every((s) => s.sprite === 'diamonds-repeater-bolt-r')).toBe(true);
    // Upper step: one tile against the wall, row 8; lower step: two tiles, row 9.
    expect(r.map.get(38, 8)).toBe(T.OneWay);
    expect(r.map.get(37, 8)).toBe(T.Empty);
    expect(r.map.get(38, 9)).toBe(T.OneWay);
    expect(r.map.get(37, 9)).toBe(T.OneWay);
    const sticks = r.of('cue').filter((c) => c.id === 'enemy.ballista.stick');
    expect(sticks.length).toBe(2);
    r.step(Math.max(0, BALLISTA.variants.repeater.stick - (r.tick - sticks[1]!.tick)) + 2);
    expect(r.map.get(38, 8)).toBe(T.Empty);
    expect(r.map.get(37, 9)).toBe(T.Empty);
    expect(BALLISTA.variants.repeater.stick).toBeLessThan(BALLISTA.variants.ballista.stick);
    expect(st(a).variant).toBe('repeater');
  });

  it('the high rack passes over a standing Nil; the low one is the one to jump', () => {
    const r = rig(1, { x: 18, y: 10 });
    r.spawn('ballista', 10, 10, { variant: 'repeater' });
    r.step(460);
    // Only the lower bolt hits him; the upper one flies on to the wall and sticks.
    expect(r.nilHits.length).toBe(1);
    expect(r.map.get(38, 8)).toBe(T.OneWay);
    expect(r.map.get(38, 9)).toBe(T.Empty);
  });

  it('it never moves, and sleeps until Nil is in sight within 10 tiles', () => {
    const r = rig(1, { x: 30, y: 10 });
    const a = r.spawn('ballista', 10, 10, { variant: 'ballista' });
    r.step(600);
    expect(r.of('glint').length).toBe(0);
    expect(a.x).toBeCloseTo(10, 5);
  });

  it('forced variants play their own clips; every clip has a view anim', () => {
    const r = rig();
    const a = r.spawn('ballista', 10, 10, { variant: 'repeater' });
    const b = r.spawn('ballista', 20, 10, { variant: 'ballista' });
    r.step(30);
    expect(a.anim).toMatch(/Repeater$/);
    expect(b.anim).not.toMatch(/Repeater$/);
    for (const k of ['idle', 'move', 'windup', 'attack', 'recover', 'hurt', 'death', 'idleRepeater', 'windupRepeater', 'attackRepeater', 'deathRepeater'])
      expect(BALLISTA_DEF.view.anims[k]).toBeDefined();
  });

  it('the crewman (T28, presentational): the glint sparkles on the bolt tip on the glint frame tick, each rack release has its effect, each variant dies in its own clip', () => {
    for (const variant of ['ballista', 'repeater'] as const) {
      const r = rig();
      r.nil.invulnerable = true;
      const a = r.spawn('ballista', 10, 10, { variant });
      r.step(700);
      const start = r.of('glint').find((g) => g.actor === a.uid)!.tick;
      const sparkle = r.of('vfx').find((v) => v.id === 'diamonds.ballista.glint')!;
      expect(sparkle.tick - start).toBe(BALLISTA.glintAt[variant]);
      expect(sparkle.x).toBeCloseTo(10 + BALLISTA.mouth / 16, 5);
      expect(sparkle.y).toBeCloseTo(10 - BALLISTA.variants[variant].racks[0]!.y / 16, 5);
      const looses = r.of('vfx').filter((v) => v.id.startsWith(`diamonds.${variant}.loose`));
      const fires = r.of('cue').filter((c) => c.id === 'enemy.ballista.attack');
      expect(looses.map((l) => l.tick)).toEqual(fires.map((f) => f.tick));
      if (variant === 'repeater') expect(looses.slice(0, 2).map((l) => l.id)).toEqual(['diamonds.repeater.looseHigh', 'diamonds.repeater.loose']);
      r.hit(a, { damage: 999 });
      expect(a.anim).toBe(variant === 'ballista' ? 'death' : 'deathRepeater');
    }
  });

  it('is deterministic: same seed, same state (variants rolled by the seed)', () => {
    const go = (): number => {
      const r = rig(7, { x: 18, y: 10 });
      r.spawn('ballista', 8, 10);
      r.spawn('ballista', 30, 10);
      r.step(1500, (t) => (r.nil.x = 18 + Math.sin(t / 60) * 5));
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});
