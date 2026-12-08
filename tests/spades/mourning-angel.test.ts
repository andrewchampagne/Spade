/** Mourning Angel (♠ sentinel L, P3-SP-T12): the raise's tell and glint, the cleave (arc, crack, shove, shake), the stuck punish and pogo, heavy (a hit never cancels), the slow turn, never moves, the reaping token, determinism. */
import { describe, expect, it } from 'vitest';
import spades from '../../src/content/spades/index.ts';
import { MOURNING_ANGEL, MOURNING_ANGEL_DEF, type MourningAngelState } from '../../src/content/spades/enemies/mourningAngel.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(40, 14, 10);
const rig = (seed = 1, nil = { x: 12.5, y: 10 }) => actorRig({ grid: GRID, packs: [spades], seed, nil });
const st = (a: ActorRecord): MourningAngelState => a.state as MourningAngelState;
const M = MOURNING_ANGEL;

describe('mourning-angel', () => {
  it('raises ≥ 54 ticks: the glint and the tell on one tick, the blade’s sparkle 6 ticks before the cleave', () => {
    const r = rig();
    r.nil.invulnerable = true;
    const a = r.spawn('mourning-angel', 10, 10, { facing: 1 });
    r.step(400);
    const glint = r.of('glint').find((g) => g.actor === a.uid)!;
    const tell = r.of('cue').find((c) => c.id === 'enemy.mourning-angel.tell')!;
    const cleave = r.of('cue').find((c) => c.id === 'enemy.mourning-angel.attack')!;
    expect(tell.tick).toBe(glint.tick);
    expect(cleave.tick - glint.tick).toBe(M.windup);
    expect(M.windup).toBeGreaterThanOrEqual(54);
    const sparkle = r.of('vfx').find((v) => v.id === 'spades.mourning-angel.glint')!;
    expect(sparkle.tick - glint.tick).toBe(M.glintAt);
    expect(M.windup - M.glintAt).toBe(6);
  });

  it('the cleave: one heart, a 2.5-tile shove away, shake 0.3; then the sword stuck 0.8 s before the wrench', () => {
    const r = rig();
    const a = r.spawn('mourning-angel', 10, 10, { facing: 1 });
    let stuckFor = 0;
    r.step(500, () => {
      if (st(a).stage === 'stuck') stuckFor++;
    });
    expect(r.nilHits.length).toBeGreaterThanOrEqual(1);
    expect(r.nilHits[0]!.hearts).toBe(1);
    expect(r.pushes.length).toBe(1);
    expect(r.pushes[0]!.vx).toBeGreaterThan(0);
    expect((r.pushes[0]!.vx * r.pushes[0]!.ticks) / 120).toBeCloseTo(M.push, 5);
    expect(r.of('shake').some((s) => s.trauma === M.shake)).toBe(true);
    expect(stuckFor).toBe(M.stuck);
    expect(r.of('cue').some((c) => c.id === 'enemy.mourning-angel.wrench')).toBe(true);
  });

  it('reaches ≈ 3.5 tiles along the floor (the crack), but a hop clears the crack’s far end; out of reach it never raises', () => {
    const hits = (dx: number, hopY?: number): number => {
      const r = rig(1, { x: 10 + dx, y: 10 });
      const a = r.spawn('mourning-angel', 10, 10, { facing: 1 });
      r.step(400, () => {
        if (hopY !== undefined) r.nil.y = st(a).stage === 'strike' ? hopY : 10;
      });
      return r.nilHits.length;
    };
    expect(hits(3.3)).toBeGreaterThanOrEqual(1);
    expect(hits(3.3, 9.2)).toBe(0);
    expect(hits(1.5, 9.2)).toBeGreaterThanOrEqual(1);
    const r = rig(1, { x: 14, y: 10 });
    r.spawn('mourning-angel', 10, 10, { facing: 1 });
    r.step(600);
    expect(r.of('glint').length).toBe(0);
  });

  it('heavy: a hit in the raise never cancels it; the punish is real (it stands stuck, and its head is a pogo target)', () => {
    const r = rig();
    r.nil.invulnerable = true;
    const a = r.spawn('mourning-angel', 10, 10, { facing: 1 });
    let hitAt = -1;
    let pogo = 0;
    r.step(500, () => {
      if (hitAt < 0 && st(a).stage === 'windup' && st(a).t === 30) {
        r.hit(a, { damage: 1 });
        hitAt = r.tick;
      }
      if (st(a).stage === 'stuck' && st(a).t === 20 && pogo === 0) pogo = r.hit(a, { damage: 3, source: 'pogo', dir: 'down' }).taken;
    });
    const glint = r.of('glint').find((g) => g.actor === a.uid)!;
    const cleave = r.of('cue').find((c) => c.id === 'enemy.mourning-angel.attack')!;
    expect(cleave.tick - glint.tick).toBe(M.windup);
    expect(pogo).toBe(3);
    expect(MOURNING_ANGEL_DEF.pogo ?? true).toBe(true);
    // The cleave's end → the next raise: 2.4 s.
    const glints = r.of('glint').filter((g) => g.actor === a.uid);
    expect(glints.length).toBeGreaterThanOrEqual(2);
    expect(glints[1]!.tick - (cleave.tick + M.strike)).toBe(M.between);
  });

  it('turns about in 0.8 s with Nil behind it (no raise meanwhile); Nil back in front stops the turn', () => {
    const r = rig(1, { x: 8, y: 10 });
    r.nil.invulnerable = true;
    const a = r.spawn('mourning-angel', 10, 10, { facing: 1 });
    let turnedAt = -1;
    r.step(200, () => {
      if (turnedAt < 0 && a.facing === -1) turnedAt = r.tick;
    });
    const start = r.of('cue').find((c) => c.id === 'enemy.mourning-angel.turn')!;
    const settle = r.of('vfx').find((v) => v.id === 'spades.mourning-angel.settle')!;
    expect(settle.tick - start.tick).toBe(M.turn);
    expect(turnedAt).toBe(settle.tick + 1);
    expect(r.of('glint').every((g) => g.tick > turnedAt)).toBe(true);
    // Back round in front of it mid-turn: it keeps facing the way it was.
    const q = rig(1, { x: 8, y: 10 });
    const b = q.spawn('mourning-angel', 10, 10, { facing: 1 });
    q.step(60);
    expect(st(b).stage).toBe('turn');
    q.nil.x = 16;
    q.step(120);
    expect(b.facing).toBe(1);
  });

  it('never moves, whatever hits it; one heavy at a time with a Gravedigger beside Nil', () => {
    const r = rig(3, { x: 12.5, y: 10 });
    r.nil.invulnerable = true;
    const a = r.spawn('mourning-angel', 10, 10, { facing: 1 });
    const g = r.spawn('gravedigger', 14.5, 10, { variant: 'digger' });
    r.step(1500, (t) => {
      if (t % 97 === 0) r.hit(a, { damage: 1, knockback: 8 });
    });
    expect(a.x).toBe(10);
    const starts = r.of('glint').filter((e) => e.actor === a.uid || e.actor === g.uid);
    expect(new Set(starts.map((e) => e.actor)).size).toBe(2);
    for (let i = 1; i < starts.length; i++) {
      const prev = starts[i - 1]!;
      if (prev.actor === starts[i]!.actor) continue;
      expect(starts[i]!.tick - prev.tick).toBeGreaterThanOrEqual(prev.actor === a.uid ? M.windup + M.strike : 78 + 18);
    }
  });

  it('is deterministic: same seed, same state', () => {
    const go = (): number => {
      const r = rig(7, { x: 12, y: 10 });
      r.spawn('mourning-angel', 10, 10, { facing: 1 });
      r.spawn('mourning-angel', 30, 10, { facing: -1 });
      r.step(1500, (t) => (r.nil.x = 20 + Math.sin(t / 70) * 9));
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});
