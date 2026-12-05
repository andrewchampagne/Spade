/** Quartz Hulk (♣ brute, DESIGN_BIBLE §13.2): patrol, the charge (≥ 54-tick stamp, glint, 10 tiles/s, heavy), the wall (1.2 s stun, exactly 3 shards), the skid, determinism. */
import { describe, expect, it } from 'vitest';
import clubs from '../../src/content/clubs/index.ts';
import { HULK, type HulkState } from '../../src/content/clubs/enemies/quartzHulk.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(40, 16, 13);
const rig = (nil: { x: number; y: number }, seed = 1, grid = GRID) => actorRig({ grid, packs: [clubs], seed, nil });
const st = (a: ActorRecord): HulkState => a.state as HulkState;
const shards = (r: ReturnType<typeof rig>) => r.sys.projectiles.list.filter((p) => p.spec.sprite === HULK.shards.sprite);
/** The right wall's inner face in GRID (x = 39 is solid). */
const WALL = 39;

describe('quartz-hulk', () => {
  it('patrols at 1.5 tiles/s within its reach while Nil is away', () => {
    const r = rig({ x: 37, y: 13 });
    const a = r.spawn('quartz-hulk', 12, 13);
    let fastest = 0;
    let lo = 99;
    let hi = 0;
    r.step(1200, () => {
      fastest = Math.max(fastest, Math.abs(a.vx));
      lo = Math.min(lo, a.x);
      hi = Math.max(hi, a.x);
    });
    expect(fastest).toBeCloseTo(HULK.walkSpeed, 6);
    expect(hi - lo).toBeGreaterThan(HULK.patrolRange);
    expect(st(a).mem.aware).toBe(false);
    expect(r.of('glint')).toEqual([]);
  });

  it('stamps for 84 ticks (≥ 54) with a glint and the tell, then charges at 10 tiles/s for a heavy 2-heart hit', () => {
    const r = rig({ x: 20, y: 13 });
    const a = r.spawn('quartz-hulk', 12, 13, { facing: 1 });
    let tellAt = -1;
    let fireAt = -1;
    let fastest = 0;
    r.step(240, (t) => {
      if (tellAt < 0 && st(a).stage === 'windup') tellAt = t;
      if (tellAt >= 0 && fireAt < 0 && st(a).stage === 'charge') fireAt = t;
      if (st(a).stage === 'windup') expect(a.vx).toBe(0);
      fastest = Math.max(fastest, Math.abs(a.vx));
    });
    expect(fireAt - tellAt).toBeGreaterThanOrEqual(54);
    expect(fireAt - tellAt).toBe(HULK.windup);
    const g = r.of('glint').find((e) => e.actor === a.uid)!;
    expect(g.tick).toBe(tellAt - 1);
    expect(r.of('cue').some((c) => c.id === 'enemy.quartz-hulk.tell' && c.tick === g.tick)).toBe(true);
    expect(fastest).toBe(HULK.chargeSpeed);
    expect(r.nilHits.length).toBe(1);
    expect(r.nilHits[0]!.hearts).toBe(2);
  });

  it('a wall stuns it for 1.2 s and throws exactly 3 shards (1 heart, light) back over its shoulders; the spot at its back is safe', () => {
    const r = rig({ x: 34, y: 13 });
    const a = r.spawn('quartz-hulk', 28, 13, { facing: 1 });
    // Nil hops over the charge (3 tiles up while it passes), then stands at its back to punish.
    let crashAt = -1;
    let stunTicks = 0;
    const landed = new Map<number, number>();
    r.step(600, (t) => {
      const s = st(a).stage;
      if (s === 'charge') r.nil.y = 10;
      if (s === 'stun') {
        stunTicks++;
        if (crashAt < 0) {
          crashAt = t;
          r.nil.y = 13;
          r.nil.x = a.x - 22 / 16 - 0.5;
        }
      }
      for (const p of shards(r)) landed.set(p.uid, p.x);
    });
    expect(crashAt).toBeGreaterThan(0);
    expect(stunTicks).toBe(HULK.stun);
    expect(r.of('cue').filter((c) => c.id === 'enemy.quartz-hulk.crash').length).toBe(1);
    // Exactly 3 shards, thrown away from the wall, landing ≈ 4.5, 7, 9.5 tiles out.
    expect(landed.size).toBe(3);
    const xs = [...landed.values()].sort((p, q) => q - p);
    const face = WALL;
    HULK.shards.land.forEach((d, i) => expect(Math.abs(face - xs[i]! - d)).toBeLessThan(0.6));
    expect(r.nilHits).toEqual([]);
    // Back to its feet with the cooldown.
    expect(st(a).stage).toBe('roam');
  });

  it('a shard hits a Nil standing out in the rain for 1 heart; the sword can cut them (not heavy)', () => {
    const r = rig({ x: 34, y: 13 });
    const a = r.spawn('quartz-hulk', 28, 13, { facing: 1 });
    let fired = false;
    r.step(400, () => {
      const s = st(a).stage;
      if (s === 'charge') r.nil.y = 10;
      if (s === 'stun' && !fired) {
        fired = true;
        const sh = shards(r);
        expect(sh.length).toBe(3);
        for (const p of sh) {
          expect(p.spec.damage).toBe(1);
          expect(p.spec.heavy ?? false).toBe(false);
          expect(p.vx).toBeLessThan(0);
        }
        r.nil.y = 13;
        r.nil.x = WALL - HULK.shards.land[1];
      }
    });
    expect(r.nilHits.map((h) => h.hearts)).toEqual([1]);
  });

  it('the 12-tile cap ends the charge in a short skid: no stun, no shards', () => {
    const grid = room(60, 16, 13);
    const r = rig({ x: 21, y: 13 }, 1, grid);
    const a = r.spawn('quartz-hulk', 12, 13, { facing: 1 });
    let from = -1;
    let skidAt = -1;
    r.step(400, () => {
      if (st(a).stage === 'charge') r.nil.y = 9;
      if (from < 0 && st(a).stage === 'charge') from = a.x;
      if (skidAt < 0 && st(a).stage === 'skid') skidAt = a.x;
    });
    expect(skidAt - from).toBeGreaterThanOrEqual(HULK.chargeMax - 0.1);
    expect(skidAt - from).toBeLessThanOrEqual(HULK.chargeMax + 0.2);
    expect(r.of('cue').some((c) => c.id === 'enemy.quartz-hulk.crash')).toBe(false);
    expect(shards(r)).toEqual([]);
  });

  it('is deterministic: same seed, same state', () => {
    const go = (): number => {
      const r = rig({ x: 20, y: 13 }, 3);
      r.spawn('quartz-hulk', 10, 13);
      r.spawn('quartz-hulk', 30, 13, { facing: -1 });
      r.step(1500, (t) => (r.nil.x = 20 + Math.sin(t / 70) * 8));
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});
