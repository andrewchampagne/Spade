/** Scythebearer (♠ brute L, P3-SP-T16): the sweep and the chop (windups ≥ 54 with their glints), the heavy hits (2 hearts) and shoves, the arc's reach, the cloud cut (and its re-forming, held open while Nil is in it), the headsman's jumpable shockwave, committed windups, the slow turn, determinism. */
import { describe, expect, it } from 'vitest';
import spades from '../../src/content/spades/index.ts';
import { cloudCells, SCYTHEBEARER, type ScythebearerState } from '../../src/content/spades/enemies/scythebearer.ts';
import L8S from '../../src/content/spades/levels/8S.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(48, 16, 12);
const rig = (seed = 1, nil = { x: 22, y: 12 }, grid: readonly string[] = GRID) => actorRig({ grid, packs: [spades], seed, nil });
const st = (a: ActorRecord): ScythebearerState => a.state as ScythebearerState;
const S = SCYTHEBEARER.sweep;
const C = SCYTHEBEARER.chop;
const shoves = (r: ReturnType<typeof rig>) => r.pushes.filter((p) => p.ticks > 1);
/** 8♠ inside its 2-tile bound, so the rig's tiles are the level's full-grid tiles. */
const nave = (): string[] => {
  const w = L8S.grid[0]!.length + 4;
  const wall = '#'.repeat(w);
  return [wall, wall, ...L8S.grid.map((row) => `##${row}##`), wall, wall];
};

describe('scythebearer', () => {
  it('reaper: a 108-tick wind, the glint and the tell on one tick, the blade’s sparkle 6 ticks before the sweep', () => {
    const r = rig();
    const a = r.spawn('scythebearer', 20, 12, { facing: 1, variant: 'reaper' });
    r.step(300);
    expect(st(a).variant).toBe('reaper');
    const glint = r.of('glint').find((g) => g.actor === a.uid)!;
    expect(r.of('cue').find((c) => c.id === 'enemy.scythebearer.tell')!.tick).toBe(glint.tick);
    expect(S.windup).toBeGreaterThanOrEqual(54);
    expect(r.of('cue').find((c) => c.id === 'enemy.scythebearer.attack')!.tick - glint.tick).toBe(S.windup);
    expect(r.of('vfx').find((v) => v.id === 'spades.scythebearer.glint')!.tick - glint.tick).toBe(S.glintAt);
    expect(S.windup - S.glintAt).toBe(6);
  });

  it('the sweep is heavy: 2 hearts, a 2.5-tile shove away, shake 0.3; then a 1 s haul (the punish)', () => {
    const r = rig();
    const a = r.spawn('scythebearer', 20, 12, { facing: 1, variant: 'reaper' });
    let hauled = 0;
    r.step(400, () => {
      if (st(a).stage === 'recover') hauled++;
    });
    expect(r.nilHits.length).toBe(1);
    expect(r.nilHits[0]!.hearts).toBe(2);
    expect(shoves(r).length).toBe(1);
    const s = shoves(r)[0]!;
    expect((s.vx * s.ticks) / 120).toBeCloseTo(S.push, 5);
    expect(r.of('shake').some((e) => e.trauma === S.shake)).toBe(true);
    expect(hauled).toBe(S.recover);
  });

  it('the arc: radius 4 tiles about his shoulders in front, over his head too; nothing behind him', () => {
    const hitAt = (dx: number, dy: number): number => {
      const r = rig();
      const a = r.spawn('scythebearer', 20, 12, { facing: 1, variant: 'reaper' });
      let swung = false;
      r.step(400, () => {
        if (st(a).stage === 'windup' && st(a).t >= S.windup - 2) {
          r.nil.x = 20 + dx;
          r.nil.y = 12 - dy;
        }
        if (st(a).stage === 'strike') swung = true;
        // Only this sweep counts (he turns on a Nil left behind him, and sweeps again).
        if (swung && st(a).stage === 'recover') r.nil.invulnerable = true;
      });
      return r.nilHits.length;
    };
    expect(hitAt(3.9, 0)).toBe(1);
    expect(hitAt(4.6, 0)).toBe(0);
    expect(hitAt(2, 3)).toBe(1);
    expect(hitAt(0.2, 4.5)).toBe(1);
    expect(hitAt(2, 6)).toBe(0);
    expect(hitAt(-1.6, 0)).toBe(0);
  });

  it('heavy: a blow never cancels the wind, and he takes no knockback or stun', () => {
    const r = rig();
    const a = r.spawn('scythebearer', 20, 12, { facing: 1, variant: 'reaper' });
    let struck = false;
    r.step(300, () => {
      if (!struck && st(a).stage === 'windup' && st(a).t === 40) {
        struck = true;
        r.hit(a, { knockback: 3, stagger: true });
      }
    });
    expect(struck).toBe(true);
    const glint = r.of('glint').find((g) => g.actor === a.uid)!;
    expect(r.of('cue').find((c) => c.id === 'enemy.scythebearer.attack')!.tick - glint.tick).toBe(S.windup);
    expect(a.hp).toBeLessThan(a.maxHp);
  });

  it('cuts away the dissolving clouds its sweep touches (8♠’s crossing ledge), and they re-form after 3 s, held open while Nil is in one', () => {
    const r = rig(1, { x: 43.5, y: 22 }, nave());
    r.run.deck.current = '8S';
    const cells = cloudCells(r.ctx);
    expect(cells.some(([x, y]) => x === 42 && y === 19)).toBe(true);
    const a = r.spawn('scythebearer', 46.5, 22, { facing: -1, variant: 'reaper' });
    r.step(260);
    expect(st(a).cuts.length).toBeGreaterThan(0);
    expect(r.map.solid(42, 19)).toBe(false);
    // Out of reach (4.5 tiles) and behind him: still standing.
    expect(r.map.solid(41, 19)).toBe(true);
    expect(r.map.solid(51, 19)).toBe(true);
    expect(r.of('vfx').some((v) => v.id === 'spades.scythebearer.cut')).toBe(true);
    expect(r.of('cue').some((c) => c.id === 'enemy.scythebearer.cut')).toBe(true);
    // Nil jumps into the gap just as it would re-form: it stays open until he is out of it.
    const cut = st(a).cuts.find((c) => c.x === 42 && c.y === 19)!;
    r.nil.invulnerable = true;
    r.step(Math.max(0, cut.at - r.tick - 4));
    r.nil.x = 42.5;
    r.nil.y = 20.2;
    r.step(30);
    expect(r.map.solid(42, 19)).toBe(false);
    r.nil.x = 30;
    r.nil.y = 22;
    let back = false;
    r.step(14, () => {
      back ||= r.map.solid(42, 19);
    });
    expect(back).toBe(true);
  });

  it('cuts nothing outside a ♠ level (no layout to read)', () => {
    const r = rig();
    expect(cloudCells(r.ctx).length).toBe(0);
  });

  it('headsman: a 96-tick raise (the edge’s sparkle on tick 90), a heavy chop (2 hearts, a shove)', () => {
    const r = rig(1, { x: 22.2, y: 12 });
    const a = r.spawn('scythebearer', 20, 12, { facing: 1, variant: 'headsman' });
    r.step(300);
    expect(st(a).variant).toBe('headsman');
    const glint = r.of('glint').find((g) => g.actor === a.uid)!;
    expect(r.of('cue').find((c) => c.id === 'enemy.scythebearer.tell.chop')!.tick).toBe(glint.tick);
    expect(C.windup).toBeGreaterThanOrEqual(54);
    expect(r.of('cue').find((c) => c.id === 'enemy.scythebearer.attack.chop')!.tick - glint.tick).toBe(C.windup);
    expect(r.of('vfx').find((v) => v.id === 'spades.scythebearer.glint.headsman')!.tick - glint.tick).toBe(C.glintAt);
    expect(C.windup - C.glintAt).toBe(6);
    expect(r.nilHits.length).toBe(1);
    expect(r.nilHits[0]!.hearts).toBe(2);
    expect(shoves(r).length).toBe(1);
  });

  it('the headsman’s shockwave runs 3 tiles each way from the bite: 1 heart past the chop’s reach; jumped, it misses', () => {
    const waveHits = (lift: number, dx = 4.6): number[] => {
      const r = rig(1, { x: 22.2, y: 12 });
      const a = r.spawn('scythebearer', 20, 12, { facing: 1, variant: 'headsman' });
      r.step(300, () => {
        if (st(a).stage === 'windup' && st(a).t >= C.windup - 2) {
          r.nil.x = 20 + dx;
          r.nil.y = 12 - lift;
        }
      });
      expect(r.of('cue').some((c) => c.id === 'enemy.scythebearer.wave')).toBe(true);
      return r.nilHits.map((h) => h.hearts);
    };
    expect(waveHits(0)).toEqual([1]);
    expect(waveHits(0.8)).toEqual([]);
    // Beyond the wave's reach (bite 2.4 + 3), and behind him past the backward front: untouched.
    expect(waveHits(0, 6.2)).toEqual([]);
    expect(waveHits(0, -1.4)).toEqual([]);
    // The wave stops at a wall.
    const walled = GRID.map((row, y) => (y >= 9 && y < 12 ? `${row.slice(0, 23)}#${row.slice(24)}` : row));
    const r = rig(1, { x: 22.2, y: 12 }, walled);
    const a = r.spawn('scythebearer', 20, 12, { facing: 1, variant: 'headsman' });
    r.step(300, () => {
      if (st(a).stage === 'windup' && st(a).t >= C.windup - 2) r.nil.x = 24.6;
    });
    expect(r.nilHits.length).toBe(0);
  });

  it('turns only after Nil has stayed behind him 0.5 s', () => {
    const r = rig(1, { x: 22, y: 12 });
    const a = r.spawn('scythebearer', 20, 12, { facing: 1, variant: 'reaper' });
    r.step(10);
    r.nil.x = 17;
    r.step(SCYTHEBEARER.turn - 5);
    expect(a.facing).toBe(1);
    r.step(10);
    expect(a.facing).toBe(-1);
  });

  it('is deterministic: same seed, same state (variants by the seed’s hash)', () => {
    const run = (seed: number): number => {
      const r = rig(seed);
      r.spawn('scythebearer', 20, 12, { facing: 1 });
      r.step(600, (t) => {
        r.nil.x = 22 + Math.sin(t / 40) * 2;
      });
      return r.hash() + r.pushes.length;
    };
    expect(run(7)).toBe(run(7));
    const seen = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) {
      const r = rig(seed);
      seen.add(st(r.spawn('scythebearer', 20, 12, { facing: 1 })).variant);
    }
    expect(seen.size).toBe(2);
  });
});
