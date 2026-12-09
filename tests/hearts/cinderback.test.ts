/** Cinderback (♥ ranged L, P3-HE-T06): spacing, the dart (and cornering it), the rear-up's tell, the fan of three lobbed globs, pogo, determinism. */
import { describe, expect, it } from 'vitest';
import hearts from '../../src/content/hearts/index.ts';
import { CINDERBACK, CINDERBACK_DEF, type CinderbackState } from '../../src/content/hearts/enemies/cinderback.ts';
import type { ProjectileSpec } from '../../src/schema/index.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(40, 14, 10);
const rig = (seed = 1, nil = { x: 18, y: 10 }, grid = GRID) => actorRig({ grid, packs: [hearts], seed, nil });
const st = (a: ActorRecord): CinderbackState => a.state as CinderbackState;

/** Runs a Cinderback against a still Nil; records every glob (spec, tick, where it ended). */
function spit(nilX = 18, x = 11, ticks = 300) {
  const r = rig(1, { x: nilX, y: 10 });
  r.nil.invulnerable = true;
  const a = r.spawn('cinderback', x, 10);
  const shots = new Map<number, { spec: ProjectileSpec; tick: number; x: number; y: number }>();
  let tellAt = -1;
  r.step(ticks, (t) => {
    for (const p of r.sys.projectiles.list) {
      const s = shots.get(p.uid);
      if (s) (s.x = p.x), (s.y = p.y);
      else shots.set(p.uid, { spec: p.spec, tick: t, x: p.x, y: p.y });
    }
    if (tellAt < 0 && st(a).stage === 'windup') tellAt = t;
  });
  return { r, a, shots: [...shots.values()], tellAt };
}

describe('cinderback', () => {
  it('keeps 5–9 tiles: scurries off when Nil is near, closes when he is far', () => {
    const near = rig(1, { x: 15, y: 10 });
    near.nil.invulnerable = true;
    const a = near.spawn('cinderback', 11, 10);
    let fastest = 0;
    near.step(60, () => (fastest = Math.max(fastest, Math.abs(a.vx))));
    expect(a.x).toBeLessThan(10.2);
    expect(fastest).toBeCloseTo(CINDERBACK.scurry, 3);
    const far = rig(1, { x: 34, y: 10 });
    far.nil.invulnerable = true;
    const b = far.spawn('cinderback', 22, 10);
    far.step(60);
    expect(b.x).toBeGreaterThan(23);
    expect(34 - b.x).toBeGreaterThanOrEqual(CINDERBACK.far - 0.3);
  });

  it('darts away when Nil closes to 3, at its dart speed; a wall stops it (cornered)', () => {
    const r = rig(1, { x: 16, y: 10 });
    r.nil.invulnerable = true;
    const a = r.spawn('cinderback', 13.5, 10);
    let fastest = 0;
    r.step(30, () => (fastest = Math.max(fastest, Math.abs(a.vx))));
    expect(r.of('cue').some((c) => c.id === 'enemy.cinderback.dart')).toBe(true);
    expect(fastest).toBeCloseTo(CINDERBACK.dart.speed, 3);
    expect(a.x).toBeLessThan(13.5 - 2);
    // Run into the room's west wall, the dart stops dead there: cornered, it never gets past.
    const c = rig(1, { x: 7, y: 10 });
    c.nil.invulnerable = true;
    const b = c.spawn('cinderback', 4.5, 10);
    let least = 99;
    let ended = -1;
    c.step(120, (t) => {
      least = Math.min(least, b.x);
      if (ended < 0 && st(b).stage !== 'dart' && t > 2) ended = t;
    });
    expect(least).toBeGreaterThanOrEqual(1 + 22 / 16 - 0.01);
    expect(b.x).toBeLessThan(2.6);
    expect(ended).toBeLessThan(CINDERBACK.dart.ticks);
  });

  it('a ledge end stops the dart: it never runs off', () => {
    const grid = room(40, 14, 10).map((row, y) => (y >= 10 ? `${'#'.repeat(10)}${'.'.repeat(4)}${'#'.repeat(26)}` : row));
    const r = rig(1, { x: 18, y: 10 }, grid);
    r.nil.invulnerable = true;
    const a = r.spawn('cinderback', 16, 10);
    r.step(90);
    expect(a.onGround).toBe(true);
    expect(a.x).toBeGreaterThan(14);
  });

  it('rears up ≥ 54 ticks: the glint and the tell on one tick, the sparkle on the glint frame tick, then the fan', () => {
    const { r, a, shots, tellAt } = spit();
    const glint = r.of('glint').find((g) => g.actor === a.uid)!;
    const tell = r.of('cue').find((c) => c.id === 'enemy.cinderback.tell')!;
    const fire = r.of('cue').find((c) => c.id === 'enemy.cinderback.attack')!;
    expect(tell.tick).toBe(glint.tick);
    expect(tellAt).toBeGreaterThan(0);
    expect(fire.tick - glint.tick).toBeGreaterThanOrEqual(54);
    expect(fire.tick - glint.tick).toBe(Math.max(54, CINDERBACK.windup));
    const sparkle = r.of('vfx').find((v) => v.id === 'hearts.cinderback.glint')!;
    expect(sparkle.tick - glint.tick).toBe(CINDERBACK.glintAt);
    expect(shots.filter((s) => s.tick <= fire.tick + 1).length).toBe(3);
  });

  it('the fan: three light, arcing globs that land short of, on and past Nil’s mark', () => {
    const { shots } = spit(18, 11, 260);
    const fan = shots.slice(0, 3);
    expect(fan.length).toBe(3);
    expect(new Set(fan.map((s) => s.tick)).size).toBe(1);
    for (const { spec } of fan) {
      expect(spec.gravity).toBe(1);
      expect(spec.heavy).toBeFalsy();
      expect(spec.vy).toBeLessThan(0);
      expect(spec.damage).toBe(1);
      expect(spec.sprite).toBe('hearts-cinder');
    }
    const lands = fan.map((s) => s.x).sort((p, q) => p - q);
    expect(lands[0]!).toBeCloseTo(18 - CINDERBACK.spread, 0);
    expect(lands[1]!).toBeCloseTo(18, 0);
    expect(lands[2]!).toBeCloseTo(18 + CINDERBACK.spread, 0);
    for (const s of fan) expect(s.y).toBeGreaterThan(9.3);
  });

  it('the glob on the mark hits a still Nil for 1 heart; a step out of the fan is safe', () => {
    const r = rig(1, { x: 18, y: 10 });
    r.spawn('cinderback', 11, 10);
    r.step(240);
    expect(r.nilHits.length).toBe(1);
    expect(r.nilHits[0]!.hearts).toBe(1);
    const d = rig(1, { x: 18, y: 10 });
    const a = d.spawn('cinderback', 11, 10);
    let fired = false;
    d.step(240, () => {
      if (st(a).stage === 'recover') fired = true;
      if (fired) d.nil.x = 30;
    });
    expect(fired).toBe(true);
    expect(d.nilHits.length).toBe(0);
  });

  it('a hit in the rear-up spoils the spit; its back pogoes', () => {
    const r = rig();
    r.nil.invulnerable = true;
    const a = r.spawn('cinderback', 11, 10);
    r.step(200, () => {
      if (st(a).stage === 'windup' && st(a).t === 20) r.hit(a, { damage: 1 });
    });
    const tell = r.of('cue').find((c) => c.id === 'enemy.cinderback.tell')!;
    const fire = r.of('cue').find((c) => c.id === 'enemy.cinderback.attack');
    expect(tell).toBeDefined();
    expect(!fire || fire.tick - tell.tick > 100).toBe(true);
    expect(CINDERBACK_DEF.pogo).toBe(true);
    expect(r.hit(a, { damage: 1, source: 'pogo', dir: 'down' }).taken).toBe(1);
  });

  it('is deterministic: same seed, same state', () => {
    const go = (): number => {
      const r = rig(7, { x: 18, y: 10 });
      r.nil.invulnerable = true;
      r.spawn('cinderback', 8, 10);
      r.spawn('cinderback', 30, 10, { facing: -1 });
      r.step(1500, (t) => (r.nil.x = 18 + Math.sin(t / 50) * 9));
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});
