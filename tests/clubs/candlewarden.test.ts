/** Candlewarden (♣ warden, DESIGN_BIBLE §13.2): patrol, the shove (≥ 54-tick tell, glint, 2-tile push, no damage), the shield rules and its flare, the Maul, the slow turn, determinism. */
import { describe, expect, it } from 'vitest';
import clubs from '../../src/content/clubs/index.ts';
import { shieldUp, WARDEN, type WardenState } from '../../src/content/clubs/enemies/candlewarden.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(40, 16, 13);
const rig = (seed = 1, nil = { x: 36, y: 13 }) => actorRig({ grid: GRID, packs: [clubs], seed, nil });
const st = (a: ActorRecord): WardenState => a.state as WardenState;

describe('candlewarden', () => {
  it('patrols at 1.5 tiles/s within its reach while Nil is away', () => {
    const r = rig(1, { x: 37, y: 13 });
    const a = r.spawn('candlewarden', 12, 13);
    let fastest = 0;
    let lo = 99;
    let hi = 0;
    r.step(900, () => {
      fastest = Math.max(fastest, Math.abs(a.vx));
      lo = Math.min(lo, a.x);
      hi = Math.max(hi, a.x);
    });
    expect(fastest).toBeCloseTo(WARDEN.patrolSpeed, 6);
    expect(hi - lo).toBeGreaterThan(WARDEN.patrolRange);
    expect(hi).toBeLessThanOrEqual(12 + WARDEN.patrolRange + 0.1);
    expect(st(a).mem.aware).toBe(false);
  });

  it('shoves after a 72-tick tell (glint + cue): Nil is pushed 2 tiles away, with no damage', () => {
    const r = rig(1, { x: 14, y: 13 });
    const a = r.spawn('candlewarden', 12, 13, { facing: 1 });
    let tellAt = -1;
    let fireAt = -1;
    r.step(400, (t) => {
      if (tellAt < 0 && st(a).cyc.stage === 'windup') tellAt = t;
      if (tellAt >= 0 && fireAt < 0 && st(a).cyc.stage === 'active') fireAt = t;
    });
    expect(fireAt - tellAt).toBeGreaterThanOrEqual(54);
    expect(fireAt - tellAt).toBe(WARDEN.windup);
    const g = r.of('glint').find((e) => e.actor === a.uid)!;
    expect(r.of('cue').some((c) => c.id === 'enemy.candlewarden.tell' && c.tick === g.tick)).toBe(true);
    expect(r.pushes.length).toBeGreaterThanOrEqual(1);
    const p = r.pushes[0]!;
    expect(p.vx).toBeGreaterThan(0);
    expect((p.vx * p.ticks) / 120).toBeCloseTo(WARDEN.push.tiles, 6);
    expect(r.nilHits).toEqual([]);
    // One push per thrust.
    expect(r.of('cue').filter((c) => c.id === 'enemy.candlewarden.impact').length).toBe(r.of('cue').filter((c) => c.id === 'enemy.candlewarden.attack').length);
  });

  it('blocks a front hit and flares: 0 damage, Nil’s light → 2 tiles for 2 s; the back, a pogo and the recovery go through', () => {
    const r = rig(1, { x: 14, y: 13 });
    const a = r.spawn('candlewarden', 12, 13, { facing: 1 });
    r.step(2);
    const hp = a.hp;
    const front = r.hit(a, { fromX: 13.5 });
    expect(front).toMatchObject({ taken: 0, blocked: true });
    expect(a.hp).toBe(hp);
    expect(r.of('playerLight').at(-1)).toMatchObject({ radius: 2, ticks: 240 });
    expect(r.of('cue').some((c) => c.id === 'enemy.candlewarden.flare')).toBe(true);
    expect(r.of('light').some((l) => l.radius === WARDEN.flare.burst.radius)).toBe(true);
    const flares = r.of('playerLight').length;
    expect(r.hit(a, { fromX: 10.5 }).taken).toBe(10);
    expect(r.hit(a, { fromX: 13, dir: 'down', source: 'pogo' }).taken).toBe(10);
    expect(r.of('playerLight').length).toBe(flares);
    // The recovery after a shove: the shield is swung wide.
    r.step(400, () => {
      if (st(a).cyc.stage === 'recover' && !shieldUp(st(a)) && a.hp === hp - 20) {
        expect(r.hit(a, { fromX: 13.5 }).taken).toBe(10);
      }
    });
    expect(a.hp).toBe(hp - 30);
  });

  it('the Maul breaks the shield for good: the flame goes out, no more blocks or flares', () => {
    const r = rig(1, { x: 14, y: 13 });
    const a = r.spawn('candlewarden', 12, 13, { facing: 1 });
    r.step(2);
    expect(r.hit(a, { fromX: 13.5, breaksShield: true, damage: 20 }).taken).toBe(20);
    expect(st(a).shield).toBe(false);
    expect(r.of('cue').some((c) => c.id === 'enemy.candlewarden.break')).toBe(true);
    expect(r.hit(a, { fromX: 13.5 }).taken).toBe(10);
    expect(r.of('playerLight')).toEqual([]);
    r.step(30);
    expect(a.anim.startsWith('bare')).toBe(true);
  });

  it('turns to a Nil behind it only after 0.6 s (the window to strike its back)', () => {
    const r = rig(1, { x: 15, y: 13 });
    const a = r.spawn('candlewarden', 12, 13, { facing: 1 });
    r.step(5);
    expect(st(a).mem.aware).toBe(true);
    r.nil.x = 9;
    let turnedAt = -1;
    const t0 = r.tick;
    r.step(200, (t) => {
      if (turnedAt < 0 && a.facing === -1) turnedAt = t;
    });
    expect(turnedAt - t0).toBeGreaterThanOrEqual(WARDEN.turn);
    expect(turnedAt - t0).toBeLessThanOrEqual(WARDEN.turn + 2);
  });

  it('is deterministic: same seed, same state', () => {
    const go = (): number => {
      const r = rig(3, { x: 16, y: 13 });
      r.spawn('candlewarden', 10, 13);
      r.spawn('candlewarden', 24, 13, { facing: -1 });
      r.step(1200, (t) => (r.nil.x = 17 + Math.sin(t / 60) * 6));
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});
