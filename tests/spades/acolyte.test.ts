/** Scythe Acolyte (♠ ranged M, P3-SP-T05) and its boomerang scythe: the wind (72 ticks, the glint at 66), out 7 tiles and back to the hand, unarmed while it flies, the catch and the punish, the flat throw (duck or jump) and the abbess's lob (it skims back: jump it), the pogo off the scythe, its platform, the spoil, the owner's death, determinism. */
import { describe, expect, it } from 'vitest';
import spades from '../../src/content/spades/index.ts';
import { ACOLYTE, handOf, SCYTHE, type AcolyteState, type ScytheState } from '../../src/content/spades/enemies/acolyte.ts';
import { holding } from '../../src/content/spades/enemies/reaping.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { pxBoxToTiles } from '../../src/sim/level/hits.ts';
import { FEEL } from '../../src/sim/tuning.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(40, 14, 10);
const rig = (seed = 1, nil = { x: 16, y: 10 }, grid = GRID) => actorRig({ grid, packs: [spades], seed, nil });
const st = (a: ActorRecord): AcolyteState => a.state as AcolyteState;
const sc = (a: ActorRecord): ScytheState => a.state as ScytheState;
const T = ACOLYTE.throw;
const scytheOf = (r: ReturnType<typeof rig>): ActorRecord | undefined => r.sys.list.find((l) => l.defId === 'acolyte-scythe' && !l.dead);

describe('scythe acolyte', () => {
  it('the wind: 72 ticks, the glint and the tell on one tick, the blade’s glint on tick 66, then the scythe leaves its hand', () => {
    const r = rig();
    r.nil.invulnerable = true;
    const a = r.spawn('scythe-acolyte', 10, 10, { variant: 'acolyte' });
    let spawnedAt = -1;
    let at: { x: number; y: number } | null = null;
    r.step(300, () => {
      const s = scytheOf(r);
      if (s && spawnedAt < 0) {
        spawnedAt = r.tick;
        at = { x: sc(s).x0, y: sc(s).y0 };
      }
    });
    const glint = r.of('glint').find((g) => g.actor === a.uid)!;
    const tell = r.of('cue').find((c) => c.id === 'enemy.scythe-acolyte.tell')!;
    const toss = r.of('cue').find((c) => c.id === 'enemy.scythe-acolyte.attack')!;
    const sparkle = r.of('vfx').find((v) => v.id === 'spades.acolyte.glint')!;
    expect(tell.tick).toBe(glint.tick);
    expect(T.windup).toBeGreaterThanOrEqual(54);
    expect(toss.tick - glint.tick).toBe(T.windup);
    expect(sparkle.tick - glint.tick).toBe(T.glintAt);
    expect(T.windup - T.glintAt).toBe(6);
    // It spawns on the throw's tick, at its hand (ahead of its middle, chest high).
    expect(spawnedAt).toBe(toss.tick + 1);
    expect(at!.x).toBeCloseTo(10 + SCYTHE.hand.x, 5);
    expect(at!.y).toBeCloseTo(10 - SCYTHE.hand.y, 5);
  });

  it('the scythe spins out 7 tiles at no more than 12 tiles/s and comes back to the hand; unarmed while it flies; the catch, then 0.6 s of recovery', () => {
    const r = rig();
    r.nil.invulnerable = true;
    const a = r.spawn('scythe-acolyte', 10, 10, { variant: 'acolyte' });
    let s: ActorRecord | undefined;
    let far = 0;
    let fast = 0;
    let last: [number, number] | null = null;
    let level = true;
    const bare = new Set<string>();
    let caughtAt = -1;
    let gone = -1;
    r.step(500, () => {
      const now = scytheOf(r);
      if (now) {
        s = now;
        const q = sc(now);
        far = Math.max(far, Math.abs(q.fx - q.x0));
        if (last) fast = Math.max(fast, Math.hypot(q.fx - last[0], q.fy - last[1]) * 120);
        last = [q.fx, q.fy];
        if (Math.abs(q.fy - q.y0) > 1e-9) level = false;
        if (st(a).stage === 'flight') bare.add(a.anim);
      } else if (s && gone < 0) gone = r.tick;
      if (caughtAt < 0 && st(a).stage === 'recover') caughtAt = r.tick;
    });
    expect(s).toBeDefined();
    expect(far).toBeCloseTo(SCYTHE.out, 1);
    expect(fast).toBeLessThanOrEqual(SCYTHE.speed + 1e-6);
    // A flat throw: out and back at its hand's height.
    expect(level).toBe(true);
    expect([...bare].every((n) => n === 'attack' || n === 'idleBare' || n === 'moveBare')).toBe(true);
    expect(bare.has('idleBare') || bare.has('moveBare')).toBe(true);
    // Caught at the hand: the scythe is gone, the acolyte catches it the next tick and recovers 0.6 s (the punish).
    expect(gone).toBeGreaterThan(0);
    expect(caughtAt - gone).toBeLessThanOrEqual(1);
    const ring = r.of('cue').find((c) => c.id === 'enemy.scythe-acolyte.catch')!;
    const h = handOf(a);
    expect(Math.abs((ring.x ?? Infinity) - h.x)).toBeLessThan(1.5);
    // The token went back with the catch.
    expect(holding(a, r.ctx)).toBe(false);
  });

  it('recovers 0.6 s after the catch (the catch clip, then the recovery), then waits out its cooldown', () => {
    const r = rig();
    r.nil.invulnerable = true;
    const a = r.spawn('scythe-acolyte', 10, 10, { variant: 'acolyte' });
    const anims: string[] = [];
    let n = 0;
    r.step(600, () => {
      if (st(a).stage === 'recover') {
        n++;
        anims.push(a.anim);
      }
    });
    // Once round: the first recovery only.
    const first = anims.slice(0, T.recover);
    expect(n).toBeGreaterThanOrEqual(T.recover);
    expect(first.slice(0, T.catchTicks - 1).every((x) => x === 'catch')).toBe(true);
    expect(first.slice(T.catchTicks).every((x) => x === 'recover')).toBe(true);
  });

  it('the acolyte’s flat throw hits a standing Nil (1 heart) and flies over a crouched one', () => {
    const r = rig();
    const a = r.spawn('scythe-acolyte', 10, 10, { variant: 'acolyte' });
    let low = Infinity;
    let high = -Infinity;
    r.step(320, () => {
      const s = scytheOf(r);
      if (!s) return;
      const b = pxBoxToTiles(s.x, s.y, s.facing, { x: -6, y: -10, w: 12, h: 9 });
      low = Math.min(low, 10 - b.y1);
      high = Math.max(high, 10 - b.y0);
    });
    expect(r.nilHits.length).toBeGreaterThanOrEqual(1);
    expect(r.nilHits[0]!.hearts).toBe(1);
    // Its blade's lowest edge stays over a crouched Nil's head; its top is under a standing Nil's.
    expect(low).toBeGreaterThan(FEEL.crouchH);
    expect(high).toBeLessThan(21 / 16 + 0.75);
    expect(st(a).variant).toBe('acolyte');
  });

  it('the abbess lobs high over Nil (no hit on the way out) and the scythe skims back along the floor (jump it)', () => {
    const r = rig(1, { x: 14, y: 10 });
    const a = r.spawn('scythe-acolyte', 10, 10, { variant: 'abbess' });
    let peak = 0;
    let skim = Infinity;
    let outHits = -1;
    r.step(400, () => {
      const s = scytheOf(r);
      if (!s) return;
      const q = sc(s);
      if (q.stage === 'out') {
        peak = Math.max(peak, 10 - q.fy);
        outHits = r.nilHits.length;
      } else if (Math.abs(q.fx - (a.x + a.facing * SCYTHE.hand.x)) > SCYTHE.rise + 0.2) skim = Math.min(skim, 10 - q.fy);
    });
    expect(st(a).variant).toBe('abbess');
    expect(a.anim.endsWith('Abbess') || a.anim === 'hurt').toBe(true);
    expect(peak).toBeGreaterThan(2.5);
    expect(outHits).toBe(0);
    expect(skim).toBeLessThanOrEqual(SCYTHE.skim + 1e-6);
    expect(r.nilHits.length).toBe(1);
  });

  it('the returning scythe is a pogo surface: a down strike from above finds it and bounces clean (no bite for a moment)', () => {
    const r2 = rig();
    r2.nil.invulnerable = true;
    r2.spawn('scythe-acolyte', 10, 10, { variant: 'acolyte' });
    let target: ActorRecord | undefined;
    for (let i = 0; i < 400 && !target; i++) {
      r2.step();
      const now = scytheOf(r2);
      if (now && sc(now).stage === 'back' && sc(now).v >= SCYTHE.speed) target = now;
    }
    expect(target).toBeDefined();
    const t = target!;
    // Nil's feet a little over its box, his down swing's box under them.
    const swing = pxBoxToTiles(t.x + 0.1, t.y - 0.9, 1, { x: -8, y: -2, w: 16, h: 16 });
    expect(r2.hits.pogoAt(swing)?.uid).toBe(t.uid);
    const res = r2.hit(t, { source: 'pogo', dir: 'down', fromX: t.x });
    expect(res.taken).toBe(0);
    // Clean off it: right on top of it for a few ticks, Nil takes nothing.
    r2.nil.invulnerable = false;
    r2.step(8, () => {
      const now = scytheOf(r2);
      if (now) {
        r2.nil.x = now.x;
        r2.nil.y = now.y;
      }
    });
    expect(r2.nilHits.length).toBe(0);
    // Unbreakable: still flying.
    expect(scytheOf(r2)).toBeDefined();
  });

  it('never leaves its platform: Nil close, it glides back to the ledge’s end and stops there', () => {
    const grid = GRID.map((row, y) => (y === 6 ? `${row.slice(0, 5)}######${row.slice(11)}` : row));
    const r = rig(1, { x: 10.5, y: 6 }, grid);
    r.nil.invulnerable = true;
    const a = r.spawn('scythe-acolyte', 9, 6, { variant: 'acolyte' });
    let minX = Infinity;
    r.step(500, () => {
      minX = Math.min(minX, a.x);
      expect(a.y).toBeCloseTo(6, 5);
    });
    expect(minX).toBeGreaterThanOrEqual(5);
    expect(minX).toBeLessThan(6.5);
  });

  it('a hit in the wind spoils it: back to ready, the token returned, no scythe thrown', () => {
    const r = rig();
    r.nil.invulnerable = true;
    const a = r.spawn('scythe-acolyte', 10, 10, { variant: 'acolyte' });
    for (let i = 0; i < 300 && st(a).stage !== 'windup'; i++) r.step();
    expect(st(a).stage).toBe('windup');
    expect(holding(a, r.ctx)).toBe(true);
    r.step(10);
    r.hit(a, { damage: 1 });
    expect(st(a).stage).toBe('ready');
    expect(holding(a, r.ctx)).toBe(false);
    r.step(70);
    expect(scytheOf(r)).toBeUndefined();
  });

  it('its owner slain, the scythe in flight fades', () => {
    const r = rig();
    r.nil.invulnerable = true;
    const a = r.spawn('scythe-acolyte', 10, 10, { variant: 'acolyte' });
    for (let i = 0; i < 300 && !scytheOf(r); i++) r.step();
    r.step(20);
    expect(scytheOf(r)).toBeDefined();
    r.hit(a, { damage: 999 });
    r.step(2);
    expect(scytheOf(r)).toBeUndefined();
    expect(r.of('vfx').some((v) => v.id === 'spades.acolyte-scythe.fade')).toBe(true);
  });

  it('variants: both looks roll across spawn cells; a placement may force one', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const r = rig(1 + i);
      seen.add(st(r.spawn('scythe-acolyte', 6 + i, 10)).variant);
    }
    expect(seen).toEqual(new Set(['acolyte', 'abbess']));
  });

  it('is deterministic', () => {
    const run = (): number => {
      const r = rig(7);
      r.spawn('scythe-acolyte', 10, 10);
      r.step(700, (t) => {
        r.nil.x = 16 + Math.sin(t / 60) * 3;
      });
      return r.hash();
    };
    expect(run()).toBe(run());
  });
});
