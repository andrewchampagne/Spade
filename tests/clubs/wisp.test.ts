/** Wisp (♣ flitter, DESIGN_BIBLE §13.2): drift, the dive's tell (≥ 54 ticks, glint, cue), the douse, the hover, determinism. */
import { describe, expect, it } from 'vitest';
import clubs from '../../src/content/clubs/index.ts';
import { isDoused, WISP, type WispState } from '../../src/content/clubs/enemies/wisp.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(40, 16, 13);
const rig = (seed = 1, nil = { x: 30, y: 13 }) => actorRig({ grid: GRID, packs: [clubs], seed, nil });
const st = (a: ActorRecord): WispState => a.state as WispState;

describe('wisp', () => {
  it('bobs at home while Nil is away, and drifts to its perch over him at ≤ 2.5 tiles/s once he is within 8', () => {
    const r = rig(1, { x: 37, y: 13 });
    const w = r.spawn('wisp', 10, 8);
    r.step(400);
    expect(Math.abs(w.x - 10)).toBeLessThan(0.3);
    expect(Math.abs(w.y - 8)).toBeLessThan(0.4);
    r.nil.x = 16;
    let fastest = 0;
    r.step(80, () => (fastest = Math.max(fastest, Math.hypot(w.vx, w.vy))));
    expect(st(w).mem.aware).toBe(true);
    expect(fastest).toBeLessThanOrEqual(WISP.drift + 1e-9);
    expect(w.x).toBeGreaterThan(10.5);
  });

  it('dives after a ≥ 54-tick tell with a glint and a cue, doused all through it', () => {
    const r = rig(1, { x: 14, y: 13 });
    const w = r.spawn('wisp', 10, 9);
    let tellAt = -1;
    let fireAt = -1;
    const lightsWhileDoused: number[] = [];
    r.step(900, (t) => {
      if (tellAt < 0 && st(w).cyc.stage === 'windup') tellAt = t;
      if (tellAt >= 0 && fireAt < 0 && st(w).cyc.stage === 'active') fireAt = t;
    });
    expect(tellAt).toBeGreaterThan(0);
    expect(fireAt - tellAt).toBeGreaterThanOrEqual(54);
    expect(fireAt - tellAt).toBeGreaterThanOrEqual(WISP.windup);
    const glint = r.of('glint').find((g) => g.actor === w.uid)!;
    expect(glint).toBeDefined();
    expect(r.of('cue').some((c) => c.id === 'enemy.wisp.tell' && c.tick === glint.tick)).toBe(true);
    expect(r.of('cue').some((c) => c.id === 'enemy.wisp.attack')).toBe(true);
    // The douse: no light pools from the tell's first tick to the dive's end.
    for (const l of r.of('light')) if (l.tick > glint.tick && l.tick < fireAt) lightsWhileDoused.push(l.tick);
    expect(lightsWhileDoused).toEqual([]);
    // Lit otherwise: pools every few ticks before the tell.
    expect(r.of('light').filter((l) => l.tick < glint.tick).length).toBeGreaterThan(10);
  });

  it('dives at 12 tiles/s toward where Nil stood at the end of the tell, hurts on contact, then hovers relit (the punish)', () => {
    const r = rig(1, { x: 15, y: 13 });
    const w = r.spawn('wisp', 10, 9);
    let speed = 0;
    let hoverTicks = 0;
    r.step(900, () => {
      if (st(w).cyc.stage === 'active' && st(w).cyc.t > 0) speed = Math.max(speed, Math.hypot(w.vx, w.vy));
      if (st(w).cyc.stage === 'recover') hoverTicks++;
    });
    expect(speed).toBeCloseTo(WISP.dive.speed, 5);
    expect(r.nilHits.length).toBeGreaterThanOrEqual(1);
    expect(r.nilHits[0]!.hearts).toBe(1);
    expect(hoverTicks).toBeGreaterThanOrEqual(WISP.hover);
  });

  it('ends a dive early on terrain and hovers in place for the punish window', () => {
    const r = rig(1, { x: 14, y: 13 });
    r.nil.invulnerable = true;
    const w = r.spawn('wisp', 10, 9);
    let ended = -1;
    r.step(900, (t) => {
      if (ended < 0 && st(w).cyc.stage === 'recover') ended = t;
    });
    expect(ended).toBeGreaterThan(0);
    expect(r.of('cue').some((c) => c.id === 'enemy.wisp.impact')).toBe(true);
    expect(isDoused(st(w))).toBe(false);
  });

  it('is deterministic: same seed, same state', () => {
    const go = (): number => {
      const r = rig(5, { x: 16, y: 13 });
      r.spawn('wisp', 8, 8);
      r.spawn('wisp', 22, 7);
      r.step(1200, (t) => (r.nil.x = 16 + Math.sin(t / 50) * 4));
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});
