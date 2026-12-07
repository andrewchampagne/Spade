/** Pendulum Axe (♦ hazard, BIOME_KIT §4): hung from the ceiling, 2.4 s at 70°, the blade's hurtbox on the drawn angle, 1 heart, creak and whoosh cues, phases, glancing blows, determinism. */
import { describe, expect, it } from 'vitest';
import diamonds from '../../src/content/diamonds/index.ts';
import { bladeOffset, PENDULUM, PENDULUM_BRAIN, pendulumAngle, pendulumFrame, type PendulumState } from '../../src/content/diamonds/enemies/pendulum.ts';
import type { Actor } from '../../src/schema/index.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, fakeContext, room } from '../helpers/actor.ts';

/** A ceiling (rows 0–1), air rows 2–12, the floor from row 13: an axe in row 2 swings over a Nil standing on row 13. */
const GRID = room(30, 16, 13).map((row, y) => (y < 2 ? '#'.repeat(30) : row));
const X = 14.5;
const rig = (nil: { x: number; y: number }, seed = 1) => actorRig({ grid: GRID, packs: [diamonds], seed, nil });
const st = (a: ActorRecord): PendulumState => a.state as PendulumState;
/** Length 10: the blade's centre at row 12, through a standing Nil's body (feet on 13, 21 px tall). */
const hang = (r: ReturnType<typeof rig>, props: Record<string, unknown> = {}) => r.spawn('pendulum', X, 3, { ceiling: true, length: 10, ...props });

describe('pendulum', () => {
  it('hangs from the ceiling underside and never moves; the drawn angle sweeps −70° … 70° every 2.4 s', () => {
    const r = rig({ x: 28, y: 13 });
    const a = hang(r);
    expect(a.y).toBe(2);
    const seen = new Set<number>();
    const byTick: number[] = [];
    r.step(PENDULUM.period * 2, () => {
      seen.add(st(a).k);
      byTick.push(st(a).k);
      expect(a.x).toBe(X);
      expect(a.y).toBe(2);
    });
    expect(Math.min(...seen)).toBe(0);
    expect(Math.max(...seen)).toBe(28);
    expect(PENDULUM.period).toBe(288);
    for (let t = 0; t < PENDULUM.period; t++) expect(byTick[t + PENDULUM.period]).toBe(byTick[t]);
    expect(a.anim).toBe(`swing${st(a).k}`);
  });

  it('puts the blade hurtbox on the drawn angle, never a finer one', () => {
    const { ctx, log } = fakeContext({ grid: GRID });
    const self = { uid: 1, defId: 'pendulum', x: X, y: 3, vx: 0, vy: 0, gravity: 1, collides: true, facing: 1, hp: 1, maxHp: 1, onGround: false, anim: 'idle', stun: 0, dead: false, state: undefined, props: { length: 4 } } as unknown as Actor<PendulumState>;
    self.state = PENDULUM_BRAIN.init(self, ctx);
    for (let t = 0; t < PENDULUM.period; t++) {
      ctx.tick = t;
      PENDULUM_BRAIN.tick(self, ctx);
      const k = pendulumFrame(pendulumAngle(t, 0));
      const { dx, dy } = bladeOffset(k, 4);
      const box = log.attacks[log.attacks.length - 1]!.box;
      expect(box.x + box.w / 2).toBeCloseTo(dx * 16, 6);
      expect(box.y + box.h / 2).toBeCloseTo(dy * 16, 6);
      expect(box.w).toBe(PENDULUM.blade);
      expect(log.attacks[log.attacks.length - 1]!.hearts).toBe(1);
    }
    // At the ends the blade rides high and wide; at the bottom it hangs straight down.
    expect(bladeOffset(0, 4).dx).toBeCloseTo(-4 * Math.sin((70 * Math.PI) / 180), 6);
    expect(bladeOffset(14, 4)).toEqual({ dx: 0, dy: 4 });
  });

  it('hits a Nil standing in its path for 1 heart, and never one beyond its reach', () => {
    const r = rig({ x: X + 1, y: 13 });
    hang(r);
    r.step(PENDULUM.period);
    expect(r.nilHits.length).toBeGreaterThanOrEqual(1);
    expect(r.nilHits.every((h) => h.hearts === 1)).toBe(true);
    const far = rig({ x: X + 10 * Math.sin((70 * Math.PI) / 180) + 1.2, y: 13 });
    hang(far);
    far.step(PENDULUM.period * 2);
    expect(far.nilHits).toEqual([]);
  });

  it('creaks at each end and whooshes through the bottom, twice a period each', () => {
    const r = rig({ x: 28, y: 13 });
    const a = hang(r, { phase: 37 });
    r.step(PENDULUM.period * 3);
    const cues = r.of('cue');
    expect(cues.filter((c) => c.id === 'enemy.pendulum.tell').length).toBe(6);
    expect(cues.filter((c) => c.id === 'enemy.pendulum.attack').length).toBe(6);
    // The creak comes as the blade turns: on an end frame (the glinting ones) or one step in.
    for (const c of cues.filter((e) => e.id === 'enemy.pendulum.tell')) {
      const k = pendulumFrame(pendulumAngle(c.tick, st(a).phase));
      expect(k <= 1 || k >= 27).toBe(true);
    }
  });

  it('swings half a period apart with phase 144 (mirror images), and the same on every run of a seed', () => {
    const r = rig({ x: 28, y: 13 });
    const a = hang(r);
    const b = r.spawn('pendulum', X - 8, 3, { ceiling: true, length: 10, phase: 144 });
    r.step(PENDULUM.period, () => expect(st(a).k + st(b).k).toBe(28));
    const h = (seed: number) => {
      const q = rig({ x: X + 1, y: 13 }, seed);
      hang(q, { phase: 50 });
      q.step(500);
      return q.hash();
    };
    expect(h(3)).toBe(h(3));
  });

  it('lets blows glance off: it never takes damage or dies', () => {
    const r = rig({ x: 28, y: 13 });
    const a = hang(r);
    r.hit(a, { damage: 99 });
    r.step(10);
    expect(a.hp).toBe(a.maxHp);
    expect(a.dead).toBe(false);
  });
});
