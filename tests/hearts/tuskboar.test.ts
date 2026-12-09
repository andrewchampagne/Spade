/** Tuskboar (♥ crawler L, P3-HE-T04): the hoof-scrape's tell, the charge through and past Nil, jumps, ledge ends, the wall daze, determinism. */
import { describe, expect, it } from 'vitest';
import hearts from '../../src/content/hearts/index.ts';
import { TUSKBOAR, type TuskboarState } from '../../src/content/hearts/enemies/tuskboar.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(40, 14, 10);
const rig = (seed = 1, nil = { x: 15, y: 10 }, grid = GRID) => actorRig({ grid, packs: [hearts], seed, nil });
const st = (a: ActorRecord): TuskboarState => a.state as TuskboarState;
const HALF_W = 22 / 16;

describe('tuskboar', () => {
  it('scrapes ≥ 54 ticks with the glint and the tell on one tick, the sparkle on the glint frame tick, then charges', () => {
    const r = rig();
    r.nil.invulnerable = true;
    const a = r.spawn('tuskboar', 9, 10);
    r.step(300);
    const glint = r.of('glint').find((g) => g.actor === a.uid)!;
    const tell = r.of('cue').find((c) => c.id === 'enemy.tuskboar.tell')!;
    const chargeAt = r.of('cue').find((c) => c.id === 'enemy.tuskboar.attack')!.tick;
    expect(tell.tick).toBe(glint.tick);
    expect(chargeAt - glint.tick).toBeGreaterThanOrEqual(54);
    expect(chargeAt - glint.tick).toBe(Math.max(54, TUSKBOAR.windup));
    const sparkle = r.of('vfx').find((v) => v.id === 'hearts.tuskboar.glint')!;
    expect(sparkle.tick - glint.tick).toBe(TUSKBOAR.glintAt);
  });

  it('charges at its speed through Nil’s mark and on past it (one heart)', () => {
    const r = rig(1, { x: 15, y: 10 });
    const a = r.spawn('tuskboar', 9, 10);
    let fastest = 0;
    let end = -1;
    r.step(400, () => {
      if (st(a).stage === 'charge') fastest = Math.max(fastest, Math.abs(a.vx));
      if (end < 0 && st(a).stage === 'recover') end = a.x;
    });
    expect(fastest).toBeCloseTo(TUSKBOAR.speed, 3);
    expect(end).toBeGreaterThan(15 + TUSKBOAR.past - 0.6);
    expect(r.nilHits.length).toBeGreaterThanOrEqual(1);
    expect(r.nilHits[0]!.hearts).toBe(1);
  });

  it('a jump clears the charge: Nil in the air as it passes takes nothing', () => {
    const r = rig(1, { x: 15, y: 10 });
    const a = r.spawn('tuskboar', 9, 10);
    let passed = false;
    r.step(260, () => {
      const s = st(a);
      // Nil hops (2.5 tiles up: under his 4.2-tile jump) while it runs under him.
      r.nil.y = s.stage === 'charge' || (s.stage === 'recover' && s.t < 6) ? 7.5 : 10;
      r.nil.onGround = r.nil.y === 10;
      if (a.x - HALF_W > 15.5) passed = true;
    });
    expect(passed).toBe(true);
    expect(r.nilHits.length).toBe(0);
  });

  it('pulls up at a ledge end in a skid and never runs off it', () => {
    const grid = room(40, 14, 10).map((row, y) => (y >= 10 ? `${row.slice(0, 21)}${'.'.repeat(7)}${row.slice(28)}` : row));
    const r = rig(1, { x: 18, y: 10 }, grid);
    r.nil.invulnerable = true;
    const a = r.spawn('tuskboar', 9, 10);
    let maxX = 0;
    let skidded = false;
    let lowest = 0;
    r.step(500, () => {
      maxX = Math.max(maxX, a.x);
      lowest = Math.max(lowest, a.y);
      if (st(a).stage === 'recover') skidded = true;
    });
    expect(skidded).toBe(true);
    expect(maxX).toBeGreaterThan(18);
    expect(maxX + HALF_W).toBeLessThanOrEqual(21.05);
    expect(lowest).toBeCloseTo(10, 3);
  });

  it('a wall dazes it for 1.2 s (no contact, free hits), with the impact cue and a shake', () => {
    const wall = room(40, 14, 10).map((row, y) => (y < 10 && y > 0 ? `${row.slice(0, 20)}#${row.slice(21)}` : row));
    const r = rig(1, { x: 15, y: 10 }, wall);
    const a = r.spawn('tuskboar', 9, 10);
    let from = -1;
    let to = -1;
    let hitsDuring = -1;
    let x = 0;
    r.step(600, () => {
      const s = st(a);
      if (from < 0 && s.stage === 'dazed') {
        from = r.tick;
        hitsDuring = r.nilHits.length;
        x = a.x;
      }
      if (from >= 0 && to < 0 && s.stage !== 'dazed') to = r.tick;
      // Nil stands right on it while it is dazed: it does him no harm.
      if (s.stage === 'dazed') {
        r.nil.x = a.x;
        r.nil.y = 10;
      }
    });
    expect(from).toBeGreaterThan(0);
    expect(to - from).toBe(TUSKBOAR.daze);
    expect(x + HALF_W).toBeLessThanOrEqual(20.01);
    expect(r.nilHits.filter((h) => h.tick > from && h.tick < to).length).toBe(0);
    expect(hitsDuring).toBeGreaterThanOrEqual(0);
    expect(r.of('cue').some((c) => c.id === 'enemy.tuskboar.impact')).toBe(true);
    expect(r.of('shake').length).toBeGreaterThan(0);
  });

  it('a hit in the windup spoils the charge', () => {
    const r = rig();
    r.nil.invulnerable = true;
    const a = r.spawn('tuskboar', 9, 10);
    r.step(200, () => {
      if (st(a).stage === 'windup' && st(a).t === 20) r.hit(a, { damage: 1 });
    });
    const tell = r.of('cue').find((c) => c.id === 'enemy.tuskboar.tell')!;
    const charge = r.of('cue').find((c) => c.id === 'enemy.tuskboar.attack');
    expect(tell).toBeDefined();
    expect(!charge || charge.tick - tell.tick > 100).toBe(true);
  });

  it('is deterministic: same seed, same state', () => {
    const go = (): number => {
      const r = rig(7, { x: 18, y: 10 });
      r.nil.invulnerable = true;
      r.spawn('tuskboar', 6, 10);
      r.spawn('tuskboar', 30, 10);
      r.spawn('duskwolf', 24, 10);
      r.step(1500, (t) => (r.nil.x = 18 + Math.sin(t / 50) * 6));
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});
