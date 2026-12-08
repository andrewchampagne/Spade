/** Archangel (♠ flitter M, P3-SP-T05): the station, the Judgement Dive (tell, glint, the lock, the lodged punish), heavy windups, line of sight, the Sanctus Pillar (follow, lock, the step out), tokens, determinism. */
import { describe, expect, it } from 'vitest';
import spades from '../../src/content/spades/index.ts';
import { ARCHANGEL, type ArchangelState } from '../../src/content/spades/enemies/archangel.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(40, 14, 10);
const rig = (seed = 1, nil = { x: 15, y: 10 }, grid = GRID) => actorRig({ grid, packs: [spades], seed, nil });
const st = (a: ActorRecord): ArchangelState => a.state as ArchangelState;
const D = ARCHANGEL.dive;
const P = ARCHANGEL.pillar;

describe('archangel', () => {
  it('keeps station about 3 tiles over Nil’s floor, 4–5.5 tiles off, drifting no faster than 1.5 tiles/s; it backs off as he comes in', () => {
    const r = rig(1, { x: 20, y: 10 });
    r.nil.invulnerable = true;
    const a = r.spawn('archangel', 12, 8);
    let max = 0;
    let at: { dx: number; up: number } | null = null;
    let was = '';
    r.step(900, () => {
      // Velocities set in a ready tick that followed a ready tick (the rise's last tick hands over at its speed).
      if (st(a).stage === 'ready' && was === 'ready') max = Math.max(max, Math.hypot(a.vx, a.vy));
      was = st(a).stage;
      if (!at && st(a).stage === 'windup') at = { dx: Math.abs(a.x - 20), up: 10 - a.y };
    });
    expect(max).toBeLessThanOrEqual(ARCHANGEL.drift + 1e-9);
    expect(at).not.toBeNull();
    expect(at!.dx).toBeGreaterThanOrEqual(ARCHANGEL.near - 0.05);
    expect(at!.dx).toBeLessThanOrEqual(ARCHANGEL.far + 0.05);
    expect(at!.up).toBeCloseTo(ARCHANGEL.hover, 0);
    // Unaware of him, a fresh one: Nil walks under it and it drifts away from him.
    const q = rig(1, { x: 30, y: 10 });
    q.nil.invulnerable = true;
    const b = q.spawn('archangel', 20, 6.9);
    q.step(30, () => (q.nil.x = 21));
    const x0 = b.x;
    q.step(40);
    expect(Math.abs(b.x - 21)).toBeGreaterThan(Math.abs(x0 - 21));
  });

  it('Judgement: an 84-tick windup with the glint and the tell on one tick, the spear’s glint on tick 78, then the dive', () => {
    const r = rig();
    r.nil.invulnerable = true;
    const a = r.spawn('archangel', 10, 6.9);
    r.step(400);
    const glint = r.of('glint').find((g) => g.actor === a.uid)!;
    const tell = r.of('cue').find((c) => c.id === 'enemy.archangel.tell')!;
    const dive = r.of('cue').find((c) => c.id === 'enemy.archangel.attack')!;
    expect(tell.tick).toBe(glint.tick);
    expect(dive.tick - glint.tick).toBe(D.windup);
    const sparkle = r.of('vfx').find((v) => v.id === 'spades.archangel.glint')!;
    expect(sparkle.tick - glint.tick).toBe(D.glintAt);
    expect(D.windup - D.glintAt).toBe(6);
  });

  it('the dive lands 1 heart and a shove, lodges in the floor, hangs 0.9 s (the punish), then rises back up', () => {
    const r = rig();
    const a = r.spawn('archangel', 10, 6.9);
    let hung = 0;
    let lodged = false;
    r.step(500, () => {
      if (st(a).stage === 'hang') {
        hung++;
        lodged ||= st(a).lodged;
      }
    });
    expect(r.nilHits.length).toBeGreaterThanOrEqual(1);
    expect(r.nilHits[0]!.hearts).toBe(1);
    expect(r.pushes.length).toBe(1);
    expect(r.pushes[0]!.vx).toBeGreaterThan(0);
    expect(lodged).toBe(true);
    expect(hung).toBe(D.hang);
    expect(r.of('cue').some((c) => c.id === 'enemy.archangel.impact')).toBe(true);
    expect(r.of('shake').some((s) => s.trauma === D.shake)).toBe(true);
    // Back up over the floor afterwards.
    expect(10 - a.y).toBeGreaterThan(1.5);
  });

  it('the dive’s line locks at the windup’s end: Nil stepping 3 tiles back as the glint shows is never touched', () => {
    const r = rig(1, { x: 15, y: 10 });
    const a = r.spawn('archangel', 10, 6.9);
    r.step(500, () => {
      const s = st(a);
      if ((s.stage === 'dive' || s.stage === 'hang') && r.nil.x < 18.5) r.nil.x = 18.5;
    });
    expect(r.of('cue').some((c) => c.id === 'enemy.archangel.attack')).toBe(true);
    expect(r.nilHits.length).toBe(0);
  });

  it('heavy: a hit in the windup never cancels it (the dive comes, only the hit’s flinch late)', () => {
    const r = rig();
    r.nil.invulnerable = true;
    const a = r.spawn('archangel', 10, 6.9);
    let hitAt = -1;
    r.step(400, () => {
      if (hitAt < 0 && st(a).stage === 'windup' && st(a).t === 30) {
        r.hit(a, { damage: 1, knockback: 7 });
        hitAt = r.tick;
      }
    });
    const glint = r.of('glint').find((g) => g.actor === a.uid)!;
    const dive = r.of('cue').find((c) => c.id === 'enemy.archangel.attack')!;
    expect(hitAt).toBeGreaterThan(0);
    expect(dive.tick - glint.tick).toBeGreaterThanOrEqual(D.windup);
    expect(dive.tick - glint.tick).toBeLessThanOrEqual(D.windup + 4);
  });

  it('never dives without a line of sight: a wall between them, no windup', () => {
    const grid = GRID.map((row, y) => (y >= 2 && y < 10 ? `${row.slice(0, 13)}#${row.slice(14)}` : row));
    const r = rig(1, { x: 16, y: 10 }, grid);
    r.nil.invulnerable = true;
    const a = r.spawn('archangel', 10, 6.9);
    r.step(600);
    expect(r.of('glint').filter((g) => g.actor === a.uid).length).toBe(0);
  });

  it('Sanctus: Nil far off → a 72-tick tell, the marker follows him 40 ticks then locks; the column hits him there', () => {
    const r = rig(1, { x: 17.5, y: 10 });
    const a = r.spawn('archangel', 10, 6.9);
    r.step(600);
    const tell = r.of('cue').find((c) => c.id === 'enemy.archangel.pillar')!;
    const lock = r.of('cue').find((c) => c.id === 'enemy.archangel.lock')!;
    const smite = r.of('cue').find((c) => c.id === 'enemy.archangel.smite')!;
    expect(r.of('glint').find((g) => g.actor === a.uid)!.tick).toBe(tell.tick);
    expect(lock.tick - tell.tick).toBe(P.follow);
    expect(smite.tick - tell.tick).toBe(P.tell);
    expect(r.of('vfx').find((v) => v.id === 'spades.archangel.glint.up')!.tick - tell.tick).toBe(P.glintAt);
    expect(r.nilHits.length).toBeGreaterThanOrEqual(1);
    expect(r.nilHits[0]!.tick - smite.tick).toBeLessThanOrEqual(1);
    const col = r.of('vfx').find((v) => v.id === 'spades.archangel.column')!;
    expect(col.x).toBeCloseTo(17.5, 1);
    expect(col.y).toBe(10);
  });

  it('Sanctus is fair: after the lock, a 1.5-tile step out of the marker is safe', () => {
    const r = rig(1, { x: 17.5, y: 10 });
    const a = r.spawn('archangel', 10, 6.9);
    r.step(700, () => {
      const s = st(a);
      if (s.stage === 'pillar' && s.t >= P.follow) r.nil.x = 19;
      else if (s.stage !== 'pillar' && s.stage !== 'smite') r.nil.x = 17.5;
    });
    const smites = r.of('cue').filter((c) => c.id === 'enemy.archangel.smite');
    expect(smites.length).toBeGreaterThanOrEqual(1);
    for (const sm of smites) expect(r.nilHits.some((h) => Math.abs(h.tick - sm.tick) <= P.active)).toBe(false);
  });

  it('one heavy at a time: two Archangels either side of Nil never dive on the same beat (the reaping token)', () => {
    const r = rig(3, { x: 20, y: 10 });
    r.nil.invulnerable = true;
    const a = r.spawn('archangel', 15, 6.9);
    const b = r.spawn('archangel', 25, 6.9);
    r.step(2000);
    const starts = r.of('cue').filter((c) => c.id === 'enemy.archangel.tell');
    expect(starts.length).toBeGreaterThanOrEqual(2);
    expect(new Set(r.of('glint').filter((g) => g.actor === a.uid || g.actor === b.uid).map((g) => g.actor)).size).toBe(2);
    for (let i = 1; i < starts.length; i++) expect(starts[i]!.tick - starts[i - 1]!.tick).toBeGreaterThanOrEqual(D.windup);
  });

  it('is deterministic: same seed, same state', () => {
    const go = (): number => {
      const r = rig(7, { x: 18, y: 10 });
      r.nil.invulnerable = true;
      r.spawn('archangel', 12, 6.9);
      r.spawn('archangel', 26, 6.9);
      r.step(1500, (t) => (r.nil.x = 18 + Math.sin(t / 60) * 6));
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});
