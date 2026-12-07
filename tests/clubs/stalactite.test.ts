/** Stalactite (♣ hazard, BIOME_KIT §4): hangs until Nil is beneath, a ≥ 54-tick shake with a glint, the fall (max fall speed, 1 heart, pogo grace), the shatter, the 4 s regrow, determinism. */
import { describe, expect, it } from 'vitest';
import clubs from '../../src/content/clubs/index.ts';
import { STALACTITE, type StalactiteState } from '../../src/content/clubs/enemies/stalactite.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

/** A ceiling (rows 0–1), air rows 2–12, the floor from row 13: a stalactite in row 2 hangs 10 tiles over the floor. */
const GRID = room(24, 16, 13).map((row, y) => (y < 2 ? '#'.repeat(24) : row));
const X = 10.5;
const rig = (nil: { x: number; y: number }, seed = 1) => actorRig({ grid: GRID, packs: [clubs], seed, nil });
const st = (a: ActorRecord): StalactiteState => a.state as StalactiteState;
const hang = (r: ReturnType<typeof rig>, props: Record<string, unknown> = {}) => r.spawn('stalactite', X, 3, { ceiling: true, ...props });

describe('stalactite', () => {
  it('hangs from the ceiling and stays put while Nil is not beneath (beside, or out of reach)', () => {
    const r = rig({ x: 20, y: 13 });
    const a = hang(r);
    expect(a.y).toBe(3);
    r.step(240);
    r.nil.x = X + 2;
    r.step(240);
    expect(st(a).stage).toBe('hang');
    expect(a.y).toBe(3);
    expect(r.of('glint')).toEqual([]);
    expect(a.anim).toBe('idle');
  });

  it('shakes for 60 ticks (≥ 54) with a glint and the tell before it falls, only once Nil is beneath', () => {
    const r = rig({ x: 20, y: 13 });
    const a = hang(r);
    r.step(30);
    r.nil.x = X + 0.5;
    let shakeAt = -1;
    let fallAt = -1;
    r.step(120, (t) => {
      if (shakeAt < 0 && st(a).stage === 'shake') shakeAt = t;
      if (fallAt < 0 && st(a).stage === 'fall') fallAt = t;
      if (st(a).stage === 'shake') expect(a.y).toBe(3);
    });
    expect(shakeAt).toBeGreaterThan(0);
    expect(fallAt - shakeAt).toBeGreaterThanOrEqual(54);
    expect(fallAt - shakeAt).toBe(STALACTITE.shake);
    const g = r.of('glint').find((e) => e.actor === a.uid)!;
    expect(g.tick).toBe(shakeAt - 1);
    expect(r.of('cue').some((c) => c.id === 'enemy.stalactite.tell' && c.tick === g.tick)).toBe(true);
    expect(r.of('cue').some((c) => c.id === 'enemy.stalactite.attack')).toBe(true);
  });

  it('falls at the max fall speed, hits a Nil standing beneath for 1 heart, and shatters on landing', () => {
    const r = rig({ x: X, y: 13 });
    const a = hang(r);
    let fastest = 0;
    r.step(STALACTITE.shake + 60, () => (fastest = Math.max(fastest, a.vy)));
    expect(fastest).toBe(STALACTITE.fallSpeed);
    expect(r.nilHits.length).toBe(1);
    expect(r.nilHits[0]!.hearts).toBe(1);
    expect(st(a).stage).toBe('shatter');
    expect(a.y).toBe(13);
    expect(r.of('cue').some((c) => c.id === 'enemy.stalactite.impact')).toBe(true);
    expect(a.dead).toBe(false);
  });

  it('a down-strike on a falling one is a pogo: no damage taken, it spares Nil for a beat, and it never dies', () => {
    const r = rig({ x: 20, y: 13 });
    const a = hang(r);
    r.nil.x = X;
    r.step(STALACTITE.shake + 3);
    expect(st(a).stage).toBe('fall');
    const res = r.hit(a, { source: 'pogo', dir: 'down', damage: 50 });
    expect(res.taken).toBe(0);
    expect(st(a).grace).toBe(STALACTITE.pogoGrace);
    r.nil.y = a.y + 0.3;
    r.step(STALACTITE.pogoGrace - 2);
    expect(r.nilHits).toEqual([]);
    expect(a.hp).toBe(a.maxHp);
  });

  it('regrows 4 s after it shatters, in place and visibly, then can fall again', () => {
    const r = rig({ x: X, y: 13 });
    const a = hang(r);
    let shatterAt = -1;
    r.step(STALACTITE.shake + 60, (t) => {
      if (shatterAt < 0 && st(a).stage === 'shatter') shatterAt = t;
    });
    r.nil.x = 20;
    r.step(STALACTITE.shatter + 10);
    expect(st(a).stage).toBe('gone');
    expect(a.y).toBe(3);
    expect(a.anim).toBe('gone');
    r.step(STALACTITE.regrowAfter);
    const cue = r.of('cue').find((c) => c.id === 'enemy.stalactite.regrow')!;
    expect(cue.tick - (shatterAt - 1)).toBe(STALACTITE.regrowAfter);
    r.step(STALACTITE.regrow);
    expect(st(a).stage).toBe('hang');
    r.nil.x = X;
    r.step(STALACTITE.shake + 10);
    expect(st(a).stage).toBe('fall');
  });

  it('a `reach` prop wakes it from further aside (5♣ rows that drop ahead of Nil)', () => {
    const r = rig({ x: X + 3, y: 13 });
    const a = hang(r, { reach: 4 });
    r.step(5);
    expect(st(a).stage).toBe('shake');
  });

  it('is deterministic: same seed, same run', () => {
    const run = () => {
      const r = rig({ x: 20, y: 13 }, 7);
      hang(r);
      const out: number[] = [];
      r.step(1400, (t) => {
        r.nil.x = 4 + ((t >> 3) % 16);
        if (t % 50 === 0) out.push(r.hash());
      });
      return out;
    };
    expect(run()).toEqual(run());
  });
});
