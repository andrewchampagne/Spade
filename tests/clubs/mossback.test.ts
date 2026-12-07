/**
 * Mossback (♣ sentinel, P3-AN-T05, in the Prism Sentinel's place): it sleeps until Nil is in sight, winds up 150 ticks
 * (≥ 54) with a glint, the tell and a growing light, lobs a heavy shell onto the ground under Nil (2 hearts) with the
 * landing marked, wastes the shot if he gets behind it, turns slowly, plods ≤ 0.45 tiles/s, and one-way shelves stop
 * its shells. Deterministic.
 */
import { describe, expect, it } from 'vitest';
import clubs from '../../src/content/clubs/index.ts';
import { MOSS, muzzleAt, raised, type MossState } from '../../src/content/clubs/enemies/mossback.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(40, 16, 13);
const rig = (seed = 1, nil = { x: 22, y: 13 }, grid: readonly string[] = GRID) => actorRig({ grid, packs: [clubs], seed, nil });
const st = (a: ActorRecord): MossState => a.state as MossState;

describe('mossback', () => {
  it('sleeps until Nil is in sight within 13 tiles', () => {
    const r = rig(1, { x: 37, y: 13 });
    const a = r.spawn('mossback', 12, 13, { facing: 1 });
    r.step(300);
    expect(r.of('glint')).toEqual([]);
    r.nil.x = a.x + 10;
    r.step(300);
    expect(r.of('glint').some((g) => g.actor === a.uid)).toBe(true);
  });

  it('winds up 150 ticks (≥ 54) with a glint, the groan and a light growing in the rising bore, then fires', () => {
    const r = rig();
    const a = r.spawn('mossback', 12, 13, { facing: 1 });
    let tellAt = -1;
    let fireAt = -1;
    let at = { x: 0, y: 0 };
    r.step(600, (t) => {
      if (tellAt < 0 && st(a).cyc.stage === 'windup') tellAt = t;
      if (tellAt >= 0 && fireAt < 0 && st(a).cyc.stage === 'active') {
        fireAt = t;
        at = { x: a.x, y: a.y };
      }
    });
    expect(MOSS.windup).toBeGreaterThanOrEqual(54);
    expect(fireAt - tellAt).toBe(MOSS.windup);
    const g = r.of('glint').find((e) => e.actor === a.uid)!;
    expect(r.of('cue').some((c) => c.id === 'enemy.mossback.tell' && c.tick === g.tick)).toBe(true);
    expect(r.of('cue').some((c) => c.id === 'enemy.mossback.attack' && c.tick === fireAt - 1)).toBe(true);
    const charge = r.of('light').filter((l) => l.tick > g.tick && l.tick < fireAt && l.color === MOSS.charge.color);
    expect(charge.length).toBeGreaterThanOrEqual(20);
    expect(charge.at(-1)!.radius).toBeGreaterThan(charge[0]!.radius);
    // The light rides the barrel up: from the resting bore to the raised one.
    const top = muzzleAt(at, 1, 1);
    expect(charge.at(-1)!.x).toBeCloseTo(top.x, 6);
    expect(charge.at(-1)!.y).toBeCloseTo(top.y, 6);
    expect(raised(0)).toBe(0);
    expect(raised(MOSS.windup)).toBe(1);
    expect(r.of('vfx').filter((v) => v.id === 'mossback.charge').length).toBeGreaterThanOrEqual(10);
  });

  it('lobs a heavy shell onto the ground under a standing Nil (2 hearts), the landing marked for the flight', () => {
    const r = rig(1, { x: 21, y: 13 });
    r.spawn('mossback', 12, 13, { facing: 1 });
    let apex = Infinity;
    let maxVx = 0;
    r.step(700, () => {
      for (const p of r.sys.projectiles.list) {
        expect(p.spec.heavy).toBe(true);
        expect(p.spec.damage).toBe(2);
        apex = Math.min(apex, p.y);
        maxVx = Math.max(maxVx, Math.abs(p.vx));
      }
    });
    const mark = r.of('vfx').find((v) => v.id === 'mossback.mark')!;
    expect(mark.x).toBeCloseTo(21, 6);
    expect(mark.y).toBe(13);
    expect(mark.dir).toBeGreaterThan(60);
    expect(r.of('vfx').some((v) => v.id === 'mossback.fire')).toBe(true);
    // A high arc: well over its own barrel.
    expect(apex).toBeLessThan(13 - 35 / 16 - 2.5);
    expect(maxVx).toBeLessThanOrEqual(MOSS.shell.maxVx + 1e-9);
    expect(r.nilHits.length).toBeGreaterThanOrEqual(1);
    expect(r.nilHits[0]!.hearts).toBe(2);
    expect(r.of('cue').some((c) => c.id === 'enemy.mossback.impact')).toBe(true);
  });

  it('wastes the shot if Nil gets behind it during the windup (the barrel coughs)', () => {
    const r = rig(1, { x: 22, y: 13 });
    const a = r.spawn('mossback', 12, 13, { facing: 1 });
    r.step(400, () => {
      if (st(a).cyc.stage === 'windup') r.nil.x = 6;
    });
    expect(r.of('vfx').some((v) => v.id === 'mossback.dud')).toBe(true);
    expect(r.of('cue').some((c) => c.id === 'enemy.mossback.dud')).toBe(true);
    expect(r.of('vfx').some((v) => v.id === 'mossback.fire')).toBe(false);
    expect(r.nilHits).toEqual([]);
  });

  it('turns slowly: it plants for half a second before facing about', () => {
    const r = rig(1, { x: 24, y: 13 });
    const a = r.spawn('mossback', 18, 13, { facing: 1 });
    r.step(2);
    r.nil.x = 10;
    let flipped = -1;
    r.step(240, (t) => {
      if (flipped < 0 && a.facing === -1) flipped = t;
    });
    expect(flipped).toBeGreaterThanOrEqual(2 + MOSS.turn - 1);
    expect(flipped).toBeLessThan(2 + 240);
  });

  it('plods: never faster than 0.45 tiles/s, creeping in only while Nil is farther than 9 tiles', () => {
    const r = rig(1, { x: 24.5, y: 13 });
    r.nil.invulnerable = true;
    const a = r.spawn('mossback', 12, 13, { facing: 1 });
    let fastest = 0;
    r.step(1500, () => (fastest = Math.max(fastest, Math.abs(a.vx))));
    expect(fastest).toBeGreaterThan(0);
    expect(fastest).toBeLessThanOrEqual(MOSS.walkSpeed + 1e-9);
    expect(a.x).toBeGreaterThan(12.5);
    expect(r.nil.x - a.x).toBeGreaterThan(MOSS.far - 0.5);
  });

  it('one-way shelves are roofs: a shell coming down on a shelf over Nil bursts there', () => {
    const grid = GRID.map((row, y) => (y === 10 ? `${row.slice(0, 16)}${'='.repeat(9)}${row.slice(25)}` : row));
    const r = rig(1, { x: 20, y: 13 }, grid);
    r.spawn('mossback', 8, 13, { facing: 1 });
    r.step(700);
    expect(r.of('cue').some((c) => c.id === 'enemy.mossback.attack')).toBe(true);
    expect(r.of('cue').some((c) => c.id === 'enemy.mossback.impact')).toBe(true);
    expect(r.nilHits).toEqual([]);
  });

  it('is deterministic: same seed, same state', () => {
    const go = (): number => {
      const r = rig(7, { x: 20, y: 13 });
      r.spawn('mossback', 9, 13, { facing: 1 });
      r.spawn('mossback', 31, 13, { facing: -1 });
      r.step(1500, (t) => (r.nil.x = 20 + Math.sin(t / 90) * 5));
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});
