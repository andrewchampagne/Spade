/** Hollow Reaper (♠ Elite L, P3-SP-T19): every windup ≥ 54 with its glint and tell, the heavy hits (2 hearts) and shoves, the ink pools (never onto Nil, never into a wall), the Reaping Line every third move (a jump clears it, the whole floor wide), no immediate repeats, committed windups, determinism. */
import { describe, expect, it } from 'vitest';
import spades from '../../src/content/spades/index.ts';
import { findPools, glintOf, HOLLOW_REAPER, lineSpan, pickMove, pickPool, windupOf, type ReaperMove, type ReaperState } from '../../src/content/spades/enemies/hollowReaper.ts';
import { holding } from '../../src/content/spades/enemies/reaping.ts';
import { RngStreams } from '../../src/core/rng.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { FEEL, TICK_HZ } from '../../src/sim/tuning.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(48, 16, 12);
const FLOOR = 12;
const rig = (seed = 1, nil = { x: 27, y: FLOOR }, grid: readonly string[] = GRID) => actorRig({ grid, packs: [spades], seed, nil });
const st = (a: ActorRecord): ReaperState => a.state as ReaperState;
const CUE = 'enemy.hollow-reaper';
const R = HOLLOW_REAPER;

/** Waits out the intro, then makes `move` the next one (as the idle's choice). */
function force(r: ReturnType<typeof rig>, a: ActorRecord, move: ReaperMove): void {
  r.step(R.intro + 2);
  const s = st(a);
  s.next = move;
  s.t = s.idleFor + R.close + 1;
}

/** Nil's base jump height (tiles) `t` seconds after take-off (FEEL: the rise, then the heavier fall), never below 0. */
function jumpH(t: number): number {
  const T = FEEL.jumpTime;
  const H = FEEL.jumpHeight;
  if (t <= T) return (2 * H * t) / T - (H * t * t) / (T * T);
  const g = ((2 * H) / (T * T)) * FEEL.fallMult;
  return Math.max(0, H - (g * (t - T) ** 2) / 2);
}

/** A long fight with Nil invulnerable, moved round the room every `every` ticks; every move started, with its tick. */
function fight(seed: number, ticks = 9000, every = 260) {
  const r = rig(seed);
  const a = r.spawn('hollow-reaper', 24, FLOOR);
  r.nil.invulnerable = true;
  const spots = [27, 20, 36, 12, 30, 41, 6, 25];
  const moves: { move: ReaperMove; tick: number }[] = [];
  const rises: { x: number; nilX: number }[] = [];
  let k = 0;
  r.step(ticks, (tick) => {
    const s = st(a);
    if (s.stage === 'windup' && s.t === 0) moves.push({ move: s.move, tick: tick - 1 });
    if (s.stage === 'rise' && s.t === 0 && s.move === 'pool' && tick > R.intro) rises.push({ x: a.x, nilX: r.nil.x });
    if (tick > 0 && tick % every === 0) r.nil.x = spots[k++ % spots.length]!;
  });
  return { r, a, moves, rises };
}

describe('hollow reaper', () => {
  it('rises from the ink on spawn: nothing starts in the intro', () => {
    const r = rig();
    const a = r.spawn('hollow-reaper', 24, FLOOR);
    r.step(R.intro - 1);
    expect(st(a).stage).toBe('intro');
    expect(r.of('glint').length).toBe(0);
    expect(r.of('cue').some((c) => c.id === `${CUE}.intro`)).toBe(true);
    r.step(400);
    expect(r.of('glint').length).toBeGreaterThan(0);
  });

  it('every windup is ≥ 54 ticks: the glint and its tell on one tick, the part’s sparkle 6 ticks before the strike or the rise', () => {
    for (const m of ['pool', 'combo', 'reap', 'line'] as const) {
      expect(windupOf(m)).toBeGreaterThanOrEqual(54);
      expect(windupOf(m) - glintOf(m)).toBe(6);
    }
    expect([R.pool.windup, R.combo.windup, R.reap.windup, R.line.windup]).toEqual([60, 66, 84, 96]);
    const seen = new Set<ReaperMove>();
    for (const seed of [1, 2, 3]) {
      const { r, moves } = fight(seed, 6000);
      for (const { move, tick } of moves) {
        if (tick + windupOf(move) + 2 > r.tick) continue;
        seen.add(move);
        const glint = r.of('glint').find((g) => g.tick === tick);
        expect(glint, `${move} glint at ${tick}`).toBeDefined();
        expect(r.of('cue').some((c) => c.tick === tick && c.id === `${CUE}.${move}.tell`), `${move} tell`).toBe(true);
        expect(r.of('vfx').some((v) => v.tick === tick + glintOf(move) && v.id === `spades.hollow-reaper.glint.${move}`), `${move} sparkle`).toBe(true);
        expect(r.of('cue').some((c) => c.tick === tick + windupOf(move) && c.id === `${CUE}.${move}`), `${move} fires`).toBe(true);
      }
    }
    expect([...seen].sort()).toEqual(['combo', 'line', 'pool', 'reap']);
  });

  it('the combo: two slashes of 1 heart, 30 ticks apart, out to 3 tiles; then a 0.6 s recovery', () => {
    const r = rig(1, { x: 26.5, y: FLOOR });
    const a = r.spawn('hollow-reaper', 24, FLOOR, { facing: 1 });
    force(r, a, 'combo');
    let rec = 0;
    r.step(240, () => {
      if (st(a).stage === 'recover' && st(a).move === 'combo') rec++;
    });
    expect(r.nilHits.length).toBe(1);
    expect(r.nilHits[0]!.hearts).toBe(1);
    expect(rec).toBe(R.combo.recover);
    // The second slash lands on a Nil the first missed (he stepped in after it).
    const r2 = rig(1, { x: 30, y: FLOOR });
    const b = r2.spawn('hollow-reaper', 24, FLOOR, { facing: 1 });
    force(r2, b, 'combo');
    r2.step(200, () => {
      if (st(b).stage === 'active' && st(b).t === R.combo.hits[1]! - 2) r2.nil.x = b.x + 2.5;
    });
    expect(r2.nilHits.length).toBe(1);
    expect(r2.nilHits[0]!.hearts).toBe(1);
    // Out of reach: nothing.
    const r3 = rig(1, { x: 28.2, y: FLOOR });
    const c = r3.spawn('hollow-reaper', 24, FLOOR, { facing: 1 });
    force(r3, c, 'combo');
    r3.step(66, () => {
      if (st(c).stage === 'windup') r3.nil.x = c.x + 4;
    });
    r3.step(80);
    expect(r3.nilHits.length).toBe(0);
  });

  it('the downward reap is heavy: 2 hearts, a 2.5-tile shove, shake 0.35; the blade stuck 1 s (the punish)', () => {
    const r = rig(1, { x: 26.5, y: FLOOR });
    const a = r.spawn('hollow-reaper', 24, FLOOR, { facing: 1 });
    force(r, a, 'reap');
    let stuck = 0;
    r.step(300, () => {
      if (st(a).stage === 'recover' && st(a).move === 'reap') stuck++;
    });
    expect(r.nilHits.length).toBe(1);
    expect(r.nilHits[0]!.hearts).toBe(2);
    const shove = r.pushes.find((p) => p.ticks === R.reap.pushTicks)!;
    expect((shove.vx * shove.ticks) / TICK_HZ).toBeCloseTo(R.reap.push, 5);
    expect(r.of('shake').some((e) => e.trauma === R.reap.shake)).toBe(true);
    expect(stuck).toBe(R.reap.recover);
    // Behind it (it commits to its facing): nothing.
    const r2 = rig(1, { x: 26.5, y: FLOOR });
    const b = r2.spawn('hollow-reaper', 24, FLOOR, { facing: 1 });
    force(r2, b, 'reap');
    r2.step(R.reap.windup, () => {
      if (st(b).stage === 'windup' && st(b).t > 2) r2.nil.x = b.x - 2.2;
    });
    r2.step(60);
    expect(r2.nilHits.length).toBe(0);
  });

  it('the Reaping Line: a 96-tick tell, then 2 hearts at foot height anywhere on its floor, wall to wall', () => {
    for (const nx of [26, 37.5, 10.5]) {
      const r = rig(1, { x: nx, y: FLOOR });
      const a = r.spawn('hollow-reaper', 24, FLOOR);
      force(r, a, 'line');
      r.step(R.line.windup + 30);
      expect(st(a).span).toEqual([1, 47]);
      expect(r.nilHits.length, `nil at ${nx}`).toBe(1);
      expect(r.nilHits[0]!.hearts).toBe(2);
      expect(r.of('shake').some((e) => e.trauma === R.line.shake)).toBe(true);
    }
  });

  it('a jump clears the Reaping Line: Nil’s base jump, taken anywhere from 6 to 48 ticks before the sweep', () => {
    for (const k of [6, 12, 24, 36, 48, 60]) {
      const r = rig(1, { x: 30, y: FLOOR });
      const a = r.spawn('hollow-reaper', 24, FLOOR);
      force(r, a, 'line');
      let fired = -1;
      let jumpAt = -1;
      r.step(R.line.windup + 60, (tick) => {
        const s = st(a);
        if (s.stage === 'windup' && s.move === 'line' && s.t === windupOf('line') + R.line.hitFrom - k) jumpAt = tick;
        if (s.stage === 'active' && s.t === 0) fired = tick;
        r.nil.y = jumpAt >= 0 ? FLOOR - jumpH((tick + 1 - jumpAt) / TICK_HZ) : FLOOR;
      });
      expect(fired).toBeGreaterThan(0);
      expect(r.nilHits.length, `jumped ${k} ticks early`).toBe(0);
    }
    // The sweep is only 12 px high; Nil's base jump rises far over it.
    expect(FEEL.jumpHeight * 16).toBeGreaterThan(R.line.h * 4);
  });

  it('the Reaping Line comes every third move, never otherwise; no move ever follows itself', () => {
    for (const seed of [1, 2, 3, 4]) {
      const { moves } = fight(seed, 9000);
      expect(moves.length).toBeGreaterThan(9);
      moves.forEach(({ move }, i) => {
        expect(move === 'line', `seed ${seed} move ${i}`).toBe(i % 3 === 2);
        if (i > 0) expect(move, `seed ${seed} move ${i}`).not.toBe(moves[i - 1]!.move);
      });
    }
    // 1,000 seeded choices: never the last move again, never the line; the pool only when one is free.
    const rng = new RngStreams(7).get('test:reaper');
    let last: ReaperMove | null = null;
    for (let i = 0; i < 1000; i++) {
      const canPool = i % 5 !== 0;
      const m = pickMove(last, i % 2 === 0, rng.next(), canPool);
      expect(m).not.toBe(last);
      expect(m).not.toBe('line');
      if (!canPool) expect(m).not.toBe('pool');
      last = m;
    }
  });

  it('the ink pools: on its floor, spread ≥ 6 tiles apart and 1.5 off the walls; a pillar or a low roof bounds them', () => {
    const r = rig();
    expect(findPools(r.ctx, 24, FLOOR)).toEqual([10.5, 17.5, 24.5, 31.5, 38.5]);
    // A pillar at x 30 and a low roof over x 8–11: only the floor between them.
    const grid = room(48, 16, 12).map((row, y) => {
      const c = [...row];
      if (y >= 6 && y < 12) c[30] = '#';
      if (y === 9) for (let x = 8; x <= 11; x++) c[x] = '#';
      return c.join('');
    });
    const r2 = rig(1, { x: 27, y: FLOOR }, grid);
    const pools = findPools(r2.ctx, 24, FLOOR);
    expect(pools[0]).toBeCloseTo(13.5, 5);
    expect(pools[pools.length - 1]).toBeCloseTo(28.5, 5);
    for (let i = 1; i < pools.length; i++) expect(pools[i]! - pools[i - 1]!).toBeGreaterThanOrEqual(R.pool.gap - 1e-9);
    // A floor too short for two: one pool, no teleport.
    expect(findPools(rig(1, { x: 6, y: FLOOR }, room(10, 16, 12)).ctx, 5, FLOOR).length).toBe(1);
    // Never where it stands, never within 2.5 of Nil; the one nearest 3 tiles from him.
    expect(pickPool([10.5, 17.5, 24.5, 31.5, 38.5], 24.5, 30)).toBe(4);
    expect(pickPool([10.5, 24.5], 24.5, 11)).toBe(-1);
  });

  it('the teleport: a 60-tick tell at the far pool, then it rises there, never on Nil, never in a wall', () => {
    const { rises } = fight(5, 9000, 200);
    expect(rises.length).toBeGreaterThan(2);
    for (const { x, nilX } of rises) {
      expect(Math.abs(x - nilX)).toBeGreaterThanOrEqual(R.pool.clear);
      expect([10.5, 17.5, 24.5, 31.5, 38.5]).toContain(x);
    }
    // Nil walks onto the pool it is bound for: it rises from another, clear of him.
    const r = rig(1, { x: 36, y: FLOOR });
    const a = r.spawn('hollow-reaper', 24, FLOOR);
    force(r, a, 'pool');
    r.step(1);
    expect(st(a).stage).toBe('windup');
    const to = st(a).pools![st(a).to]!;
    expect(r.of('vfx').some((v) => v.id === 'spades.hollow-reaper.bubble' && v.x === to)).toBe(true);
    r.nil.x = to;
    r.step(windupOf('pool'));
    expect(st(a).stage).toBe('rise');
    expect(Math.abs(a.x - r.nil.x)).toBeGreaterThanOrEqual(R.pool.clear);
    for (let k = 1; k <= R.pool.head; k++) expect(r.map.solid(Math.floor(a.x), FLOOR - k)).toBe(false);
    r.step(R.pool.rise + 2);
    expect(st(a).stage).toBe('idle');
  });

  it('claims the melee token by right for each strike, and gives it back when the strike is done', () => {
    const r = rig(1, { x: 26.5, y: FLOOR });
    const a = r.spawn('hollow-reaper', 24, FLOOR, { facing: 1 });
    force(r, a, 'reap');
    r.step(2);
    expect(holding(a, r.ctx)).toBe(true);
    r.step(windupOf('reap') + R.reap.active);
    expect(holding(a, r.ctx)).toBe(false);
  });

  it('committed: a blow never cancels a windup, and it takes no knockback or stun', () => {
    const r = rig(1, { x: 26.5, y: FLOOR });
    const a = r.spawn('hollow-reaper', 24, FLOOR, { facing: 1 });
    force(r, a, 'reap');
    const x0 = a.x;
    let struck = false;
    r.step(200, () => {
      if (!struck && st(a).stage === 'windup' && st(a).t === 40) {
        struck = true;
        r.hit(a, { knockback: 3, stagger: true });
      }
    });
    expect(struck).toBe(true);
    const glint = r.of('glint').find((g) => g.actor === a.uid)!;
    expect(r.of('cue').find((c) => c.id === `${CUE}.reap`)!.tick - glint.tick).toBe(windupOf('reap'));
    expect(a.hp).toBeLessThan(a.maxHp);
    expect(a.x).toBe(x0);
    expect(lineSpan(r.ctx, 24, FLOOR)).toEqual([1, 47]);
  });

  it('is deterministic: the same seed and script, the same fight', () => {
    const a = fight(9, 4000);
    const b = fight(9, 4000);
    expect(a.r.hash()).toBe(b.r.hash());
    expect(a.moves).toEqual(b.moves);
  });
});
