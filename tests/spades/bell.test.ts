/** The pogo bell (♠ hazard, P3-SP-T05): seated on its chain under the anchor, never dies, rings and swings away on every hit, the toll steps down, a down strike pogoes Nil, determinism. */
import { describe, expect, it } from 'vitest';
import spades from '../../src/content/spades/index.ts';
import { BELL, ringTicks, type BellState } from '../../src/content/spades/enemies/bell.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { pxBoxToTiles } from '../../src/sim/level/hits.ts';
import { actorRig, room } from '../helpers/actor.ts';

// A ceiling at row 1 (solid), so the cell right under the anchor is row 2; the floor at row 10.
/** A room with a ceiling: rows 0–1 solid. */
const roof = (w: number, h: number, floor: number): string[] => room(w, h, floor).map((row, y) => (y <= 1 ? '#'.repeat(w) : row));
const GRID = roof(30, 12, 10);
const rig = (seed = 1) => actorRig({ grid: GRID, packs: [spades], seed });
const st = (a: ActorRecord): BellState => a.state as BellState;
/** Placed in the cell directly under the anchor (row 2: feet y 3), as the levels place it. */
const place = (r: ReturnType<typeof rig>, hang?: number): ActorRecord => r.spawn('bell', 10.5, 3, hang === undefined ? { ceiling: true } : { ceiling: true, hang });

describe('bell', () => {
  it('hangs `hang` tiles of chain below its anchor (default 1), fixed in place, never falling', () => {
    for (const [hang, y] of [[0, 3], [1, 4], [2, 5], [3, 6], [undefined, 4], [9, 6]] as const) {
      const r = rig();
      const a = place(r, hang);
      r.step(240);
      expect(a.y, `hang ${hang}`).toBeCloseTo(y, 6);
      expect(a.x).toBeCloseTo(10.5, 6);
      expect(a.anim).toBe(st(a).hang === 1 ? 'idle' : `idleH${st(a).hang}`);
    }
  });

  it('survives any number of hits (0 taken, a side hit is blocked), ringing and swinging away from each blow', () => {
    const r = rig();
    const a = place(r, 1);
    const anims: string[] = [];
    for (let i = 0; i < 40; i++) {
      const fromX = i % 2 === 0 ? 9 : 12;
      const res = r.hit(a, { damage: 999, fromX, crit: i === 5 });
      expect(res.taken).toBe(0);
      expect(res.blocked).toBe(true);
      expect(a.facing).toBe(fromX < a.x ? 1 : -1);
      anims.push(a.anim);
      r.step(3);
      expect(a.anim.startsWith('ring')).toBe(true);
    }
    expect(a.hp).toBe(a.maxHp);
    expect(a.dead).toBe(false);
    // The ring clips alternate so each hit restarts the swing.
    for (let i = 1; i < anims.length; i++) expect(anims[i]).not.toBe(anims[i - 1]);
    // The toll steps down the chime and comes round again; a vfx per hit.
    const tolls = r.of('cue').map((c) => c.id);
    expect(tolls.slice(0, 5)).toEqual([...BELL.tolls, BELL.tolls[0]]);
    expect(r.of('vfx').filter((v) => v.id === 'spades.bell.ring').length).toBe(40);
    // Left alone, the ring settles back to the sway.
    r.step(ringTicks(1) + 1);
    expect(a.anim).toBe('idle');
  });

  it('a strike from straight above swings it the other way from its last swing', () => {
    const r = rig();
    const a = place(r, 2);
    const f0 = a.facing;
    r.hit(a, { source: 'pogo', dir: 'down', fromX: a.x });
    expect(a.facing).toBe(-f0);
    r.hit(a, { source: 'pogo', dir: 'down', fromX: a.x });
    expect(a.facing).toBe(f0);
    expect(a.anim).toMatch(/^ringB?H2$/);
  });

  it('a hang-1 bell is pogoable from above: Nil over it, his down strike finds it as a pogo surface', () => {
    const r = rig();
    const a = place(r, 1);
    r.step(2);
    // Nil airborne beside the chain, his feet a little over the bell's top (row 3); the down swing's box under his feet.
    const nil = { x: a.x + 0.2, y: a.y - 1 };
    const swing = pxBoxToTiles(nil.x, nil.y, 1, { x: -8, y: -2, w: 16, h: 16 });
    const h = r.hits.pogoAt(swing);
    expect(h?.uid).toBe(a.uid);
    expect(h?.surface).toBe(true);
    // The chain is not solid: Nil's head room beside it is open air.
    expect(r.ctx.solid(Math.floor(a.x), Math.floor(a.y - 1.5))).toBe(false);
    // The strike rings it.
    const res = r.hit(a, { source: 'pogo', dir: 'down', fromX: nil.x });
    expect(res.taken).toBe(0);
    expect(a.anim.startsWith('ring')).toBe(true);
  });

  it('a flush bell (hang 0) can be seated; the chain never runs the bell into the floor', () => {
    const low = actorRig({ grid: roof(20, 6, 4), packs: [spades] });
    // Ceiling row 1 → placement row 2; the floor at row 4: hang 3 shortens to 1.
    const a = low.spawn('bell', 5.5, 3, { ceiling: true, hang: 3 });
    expect(st(a).hang).toBe(1);
    expect(a.y).toBeCloseTo(4, 6);
  });

  it('is deterministic', () => {
    const run = (): number => {
      const r = rig(7);
      const a = place(r, 1);
      r.step(50);
      for (let i = 0; i < 5; i++) {
        r.hit(a, { fromX: i % 2 ? 9 : 12 });
        r.step(37);
      }
      return r.hash();
    };
    expect(run()).toBe(run());
  });
});
