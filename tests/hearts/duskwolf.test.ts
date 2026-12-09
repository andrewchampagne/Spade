/** Duskwolf (♥ crawler M, P3-HE-T03): the crouch's tell, the pounce onto Nil's mark (and up onto a ledge), walls, jumps, determinism. */
import { describe, expect, it } from 'vitest';
import hearts from '../../src/content/hearts/index.ts';
import { DUSKWOLF, type DuskwolfState } from '../../src/content/hearts/enemies/duskwolf.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(40, 14, 10);
const rig = (seed = 1, nil = { x: 15, y: 10 }, grid = GRID) => actorRig({ grid, packs: [hearts], seed, nil });
const st = (a: ActorRecord): DuskwolfState => a.state as DuskwolfState;

describe('duskwolf', () => {
  it('crouches ≥ 54 ticks with the glint and the tell on one tick, the sparkle on the glint frame tick, then leaps', () => {
    const r = rig();
    r.nil.invulnerable = true;
    const a = r.spawn('duskwolf', 11, 10);
    r.step(300);
    const glint = r.of('glint').find((g) => g.actor === a.uid)!;
    const tell = r.of('cue').find((c) => c.id === 'enemy.duskwolf.tell')!;
    const leapAt = r.of('cue').find((c) => c.id === 'enemy.duskwolf.attack')!.tick;
    expect(tell.tick).toBe(glint.tick);
    expect(leapAt - glint.tick).toBeGreaterThanOrEqual(54);
    expect(leapAt - glint.tick).toBe(Math.max(54, DUSKWOLF.windup));
    const sparkle = r.of('vfx').find((v) => v.id === 'hearts.duskwolf.glint')!;
    expect(sparkle.tick - glint.tick).toBe(DUSKWOLF.glintAt);
  });

  it('lopes in from afar at its run speed and stops within reach to crouch', () => {
    const r = rig(1, { x: 30, y: 10 });
    r.nil.invulnerable = true;
    const a = r.spawn('duskwolf', 22, 10);
    let fastest = 0;
    let crouchedAt = -1;
    r.step(240, () => {
      if (st(a).stage === 'ready') fastest = Math.max(fastest, Math.abs(a.vx));
      if (crouchedAt < 0 && st(a).stage === 'windup') crouchedAt = a.x;
    });
    expect(fastest).toBeCloseTo(DUSKWOLF.run, 3);
    expect(30 - crouchedAt).toBeLessThanOrEqual(DUSKWOLF.trigger + 0.1);
    expect(30 - crouchedAt).toBeGreaterThan(3);
  });

  it('the pounce lands on Nil’s mark at the release and bites once', () => {
    const r = rig(1, { x: 15, y: 10 });
    const a = r.spawn('duskwolf', 10.6, 10);
    let landX = -1;
    let rose = false;
    let recoverEnd = -1;
    r.step(400, () => {
      const s = st(a);
      if (s.stage === 'leap' && a.y < 9.5) rose = true;
      if (landX < 0 && s.stage === 'recover') landX = a.x;
      if (landX >= 0 && recoverEnd < 0 && s.stage === 'ready') recoverEnd = r.tick;
    });
    expect(rose).toBe(true);
    expect(Math.abs(landX - 15)).toBeLessThan(0.6);
    expect(r.nilHits.filter((h) => h.tick <= recoverEnd).length).toBe(1);
    expect(r.nilHits[0]!.hearts).toBe(1);
  });

  it('leaps up onto a ledge ≈ 2 tiles higher, aiming at the floor under Nil', () => {
    const grid = room(40, 14, 10).map((row, y) => (y === 8 || y === 9 ? `${row.slice(0, 16)}${'#'.repeat(23)}#` : row));
    const r = rig(1, { x: 18, y: 8 }, grid);
    r.nil.invulnerable = true;
    const a = r.spawn('duskwolf', 12, 10);
    let landed: { x: number; y: number } | null = null;
    r.step(600, () => {
      if (!landed && st(a).stage === 'recover') landed = { x: a.x, y: a.y };
    });
    expect(landed).not.toBeNull();
    expect(landed!.y).toBeCloseTo(8, 2);
    expect(Math.abs(landed!.x - 18)).toBeLessThan(0.8);
  });

  it('a wall cuts the leap short (it drops where it hit; no bite)', () => {
    const r = rig(1, { x: 16, y: 10 });
    const a = r.spawn('duskwolf', 11.5, 10);
    let walled = false;
    let landX = -1;
    r.step(300, () => {
      if (!walled && st(a).stage === 'windup' && st(a).t > 30) {
        for (const y of [6, 7, 8, 9]) r.ctx.setTile(14, y, '#');
        walled = true;
      }
      if (landX < 0 && st(a).stage === 'recover') landX = a.x;
    });
    expect(walled).toBe(true);
    expect(landX).toBeGreaterThan(11.5);
    expect(landX).toBeLessThan(14 - 15 / 16 + 0.05);
    expect(r.nilHits.length).toBe(0);
  });

  it('a jump over the leap is safe (in the air only the jaws hurt, and they pass under)', () => {
    const r = rig(1, { x: 15, y: 10 });
    const a = r.spawn('duskwolf', 11, 10);
    let leapt = false;
    r.step(200, () => {
      const s = st(a);
      if (s.stage === 'leap') leapt = true;
      // Nil hops as the leap starts (4 tiles up, over the jaws), then steps clear of the landing.
      r.nil.y = s.stage === 'leap' ? 6 : 10;
      if (leapt && s.stage !== 'leap') r.nil.x = 24;
      r.nil.onGround = r.nil.y === 10;
    });
    expect(leapt).toBe(true);
    expect(r.nilHits.length).toBe(0);
  });

  it('a hit in the crouch spoils the pounce', () => {
    const r = rig();
    r.nil.invulnerable = true;
    const a = r.spawn('duskwolf', 11, 10);
    r.step(200, () => {
      if (st(a).stage === 'windup' && st(a).t === 20) r.hit(a, { damage: 1 });
    });
    const tell = r.of('cue').find((c) => c.id === 'enemy.duskwolf.tell')!;
    const leap = r.of('cue').find((c) => c.id === 'enemy.duskwolf.attack');
    expect(tell).toBeDefined();
    expect(!leap || leap.tick - tell.tick > 100).toBe(true);
  });

  it('two wolves take turns: never two crouches on the same beat', () => {
    const r = rig(3, { x: 20, y: 10 });
    r.nil.invulnerable = true;
    r.spawn('duskwolf', 15.5, 10);
    r.spawn('duskwolf', 24.5, 10, { facing: -1 });
    r.step(600);
    const tells = r.of('cue').filter((c) => c.id === 'enemy.duskwolf.tell').map((c) => c.tick);
    expect(tells.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < tells.length; i++) expect(tells[i]! - tells[i - 1]!).toBeGreaterThanOrEqual(24);
  });

  it('is deterministic: same seed, same state', () => {
    const go = (): number => {
      const r = rig(7, { x: 18, y: 10 });
      r.nil.invulnerable = true;
      r.spawn('duskwolf', 8, 10);
      r.spawn('duskwolf', 28, 10);
      r.step(1500, (t) => (r.nil.x = 18 + Math.sin(t / 50) * 6));
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});
