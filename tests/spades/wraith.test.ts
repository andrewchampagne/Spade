/** Wraith (♠ flitter S, P3-SP-T05): the hover, the Swipe (tell, glint, the 3-tile lunge, the drift back), the step back, the spoil, intangibility (timing, never in a swipe, hits pass), walls, tokens, determinism. */
import { describe, expect, it } from 'vitest';
import spades from '../../src/content/spades/index.ts';
import { faded, WRAITH, type WraithState } from '../../src/content/spades/enemies/wraith.ts';
import { holding } from '../../src/content/spades/enemies/reaping.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(40, 14, 10);
const rig = (seed = 1, nil = { x: 15, y: 10 }, grid = GRID) => actorRig({ grid, packs: [spades], seed, nil });
const st = (a: ActorRecord): WraithState => a.state as WraithState;
const S = WRAITH.swipe;
const F = WRAITH.phase;

describe('wraith', () => {
  it('drifts no faster than 2 tiles/s to its hover point 2.6 tiles off Nil, level with his head', () => {
    const r = rig(1, { x: 20, y: 10 });
    r.nil.invulnerable = true;
    const a = r.spawn('wraith', 12, 8.5);
    let max = 0;
    let at: { dx: number; dy: number } | null = null;
    let last: [number, number] = [st(a).fx, st(a).fy];
    r.step(600, () => {
      // Its exact position (the brain flies it): the step per tick in its drifting.
      if (st(a).stage === 'ready' && !at) max = Math.max(max, Math.hypot(st(a).fx - last[0], st(a).fy - last[1]) * 120);
      last = [st(a).fx, st(a).fy];
      if (!at && st(a).stage === 'windup') at = { dx: Math.abs(a.x - 20), dy: 10 - 0.66 - (a.y - 0.5) };
    });
    expect(max).toBeLessThanOrEqual(WRAITH.drift + 1e-9);
    expect(at).not.toBeNull();
    expect(at!.dx).toBeGreaterThan(WRAITH.near - 0.3);
    expect(at!.dx).toBeLessThanOrEqual(S.trigger);
    expect(at!.dy).toBeCloseTo(WRAITH.lift, 0);
  });

  it('Swipe: a 60-tick rear-back with the glint and the tell on one tick, the claws’ glint on tick 54, then the lunge', () => {
    const r = rig();
    r.nil.invulnerable = true;
    const a = r.spawn('wraith', 10, 8.5);
    r.step(500);
    const glint = r.of('glint').find((g) => g.actor === a.uid)!;
    const tell = r.of('cue').find((c) => c.id === 'enemy.wraith.tell')!;
    const lunge = r.of('cue').find((c) => c.id === 'enemy.wraith.attack')!;
    expect(tell.tick).toBe(glint.tick);
    expect(lunge.tick - glint.tick).toBe(S.windup);
    expect(S.windup).toBeGreaterThanOrEqual(54);
    const sparkle = r.of('vfx').find((v) => v.id === 'spades.wraith.glint')!;
    expect(sparkle.tick - glint.tick).toBe(S.glintAt);
    expect(S.windup - S.glintAt).toBe(6);
  });

  it('the lunge carries it 3 tiles and lands 1 heart; then a 0.6 s drift back away from Nil (the punish)', () => {
    const r = rig();
    const a = r.spawn('wraith', 10, 8.5);
    let from: [number, number] | null = null;
    let to: [number, number] | null = null;
    let drift = 0;
    let away = true;
    let was = '';
    let prevX = a.x;
    r.step(600, () => {
      const s = st(a);
      if (s.stage === 'lunge' && was === 'windup' && !from) from = [s.fx, s.fy];
      if (s.stage === 'recover' && was === 'lunge' && from && !to) to = [s.fx, s.fy];
      if (s.stage === 'recover' && to && drift < S.recover) {
        drift++;
        // After it bleeds off the lunge, it floats away from him.
        if (s.t > 20 && Math.sign(s.fx - prevX) !== Math.sign(a.x - r.nil.x)) away = false;
      }
      was = s.stage;
      prevX = s.fx;
    });
    expect(from && to).toBeTruthy();
    expect(Math.hypot(to![0] - from![0], to![1] - from![1])).toBeCloseTo(S.lunge, 0);
    expect(r.nilHits.length).toBeGreaterThanOrEqual(1);
    expect(r.nilHits[0]!.hearts).toBe(1);
    expect(drift).toBe(S.recover);
    expect(away).toBe(true);
  });

  it('is fair: two tiles back as the claws glint and the lunge misses', () => {
    const r = rig(1, { x: 15, y: 10 });
    const a = r.spawn('wraith', 10, 8.5);
    let dodged = 0;
    r.step(900, () => {
      const s = st(a);
      if (s.stage === 'windup' && s.t === S.glintAt) {
        r.nil.x += Math.sign(r.nil.x - a.x) * 2;
        dodged++;
      }
    });
    expect(dodged).toBeGreaterThanOrEqual(2);
    expect(r.nilHits.length).toBe(0);
  });

  it('a hit in the rear-back spoils it and gives the token back', () => {
    const r = rig();
    r.nil.invulnerable = true;
    const a = r.spawn('wraith', 10, 8.5);
    let spoiled = false;
    r.step(500, () => {
      if (!spoiled && st(a).stage === 'windup' && st(a).t === 20) {
        expect(holding(a, r.ctx)).toBe(true);
        const res = r.hit(a, { damage: 1 });
        expect(res.taken).toBe(1);
        expect(st(a).stage).toBe('ready');
        expect(holding(a, r.ctx)).toBe(false);
        spoiled = true;
      }
    });
    expect(spoiled).toBe(true);
  });

  it('intangible 1 s in every 3 s of drifting: hits pass through it then (blocked), and land otherwise', () => {
    // Unaware (Nil out of sight behind a wall): no swipes, so the clock runs on.
    const grid = room(40, 14, 10).map((row, y) => (y > 0 && y < 10 ? `${row.slice(0, 25)}#${row.slice(26)}` : row));
    const r = rig(1, { x: 34, y: 10 }, grid);
    const a = r.spawn('wraith', 10, 8.5);
    const runs: [boolean, number][] = [];
    r.step(1500, () => {
      const f = faded(st(a));
      const last = runs[runs.length - 1];
      if (last && last[0] === f) last[1]++;
      else runs.push([f, 1]);
    });
    const inner = runs.slice(1, -1);
    expect(inner.length).toBeGreaterThanOrEqual(6);
    for (const [f, n] of inner) expect(n).toBe(f ? F.faded : F.solid);
    expect(['vanish', 'intangible', 'reform']).toContain(((): string => {
      while (!faded(st(a))) r.step(1);
      r.step(30);
      return a.anim;
    })());
    const pass = r.hit(a, { damage: 1 });
    expect(pass.taken).toBe(0);
    expect(pass.blocked).toBe(true);
    while (faded(st(a))) r.step(1);
    r.step(5);
    expect(r.hit(a, { damage: 1 }).taken).toBe(1);
  });

  it('never fades in a swipe or its drift back, and never starts one faded', () => {
    const r = rig(2, { x: 16, y: 10 });
    r.nil.invulnerable = true;
    const a = r.spawn('wraith', 10, 8.5);
    let prev = '';
    let starts = 0;
    r.step(2400, (t) => {
      r.nil.x = 16 + Math.sin(t / 90) * 4;
      const s = st(a);
      if (s.stage !== 'ready') expect(['vanish', 'intangible', 'reform']).not.toContain(a.anim);
      if (s.stage === 'windup' && s.t === 1) {
        starts++;
        expect(['vanish', 'intangible', 'reform']).not.toContain(prev);
      }
      prev = a.anim;
    });
    expect(starts).toBeGreaterThanOrEqual(3);
  });

  it('drifts through walls after Nil', () => {
    // A wall from the ceiling to the floor at x = 20, a window at its top so it sees him first.
    const grid = room(40, 14, 10).map((row, y) => (y >= 4 && y < 10 ? `${row.slice(0, 20)}#${row.slice(21)}` : row));
    const r = rig(1, { x: 18, y: 10 }, grid);
    r.nil.invulnerable = true;
    const a = r.spawn('wraith', 10, 8.5);
    r.step(200);
    expect(st(a).mem.aware).toBe(true);
    r.nil.x = 26;
    let inWall = false;
    r.step(480, () => {
      if (r.map.solid(Math.floor(a.x), Math.floor(a.y - 0.5))) inWall = true;
    });
    expect(inWall).toBe(true);
    expect(a.x).toBeGreaterThan(21);
  });

  it('one heavy at a time: two Wraiths either side of Nil never swipe on the same beat', () => {
    const r = rig(3, { x: 20, y: 10 });
    r.nil.invulnerable = true;
    r.spawn('wraith', 15, 8.5);
    r.spawn('wraith', 25, 8.5);
    r.step(2000);
    const starts = r.of('cue').filter((c) => c.id === 'enemy.wraith.tell');
    expect(starts.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < starts.length; i++) expect(starts[i]!.tick - starts[i - 1]!.tick).toBeGreaterThanOrEqual(S.windup);
  });

  it('is deterministic: same seed, same state', () => {
    const go = (): number => {
      const r = rig(7, { x: 18, y: 10 });
      r.nil.invulnerable = true;
      r.spawn('wraith', 12, 8.5);
      r.spawn('wraith', 26, 8.5);
      r.step(1500, (t) => (r.nil.x = 18 + Math.sin(t / 60) * 6));
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});
