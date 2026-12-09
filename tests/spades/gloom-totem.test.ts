/** Gloom Totem (♠ sentinel S, P3-SP-T12): the wake's tell and glint, the gloom every 4 s (radius 3, 1.5 s), the 40% slow as a counter-push (once per tick), no damage, never moves, determinism. */
import { describe, expect, it } from 'vitest';
import spades from '../../src/content/spades/index.ts';
import { GLOOM_TOTEM, GLOOM_TOTEM_DEF, type GloomTotemState } from '../../src/content/spades/enemies/gloomTotem.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(40, 14, 10);
const rig = (seed = 1, nil = { x: 12, y: 10 }) => actorRig({ grid: GRID, packs: [spades], seed, nil });
const st = (a: ActorRecord): GloomTotemState => a.state as GloomTotemState;
const G = GLOOM_TOTEM;

describe('gloom-totem', () => {
  it('wakes ≥ 54 ticks: the glint and the tell on one tick, the eye’s sparkle 6 ticks before the gloom', () => {
    const r = rig();
    const a = r.spawn('gloom-totem', 10, 10);
    r.step(300);
    const glint = r.of('glint').find((g) => g.actor === a.uid)!;
    const tell = r.of('cue').find((c) => c.id === 'enemy.gloom-totem.tell')!;
    const gloom = r.of('cue').find((c) => c.id === 'enemy.gloom-totem.attack')!;
    expect(tell.tick).toBe(glint.tick);
    expect(gloom.tick - glint.tick).toBe(G.windup);
    expect(G.windup).toBeGreaterThanOrEqual(54);
    const sparkle = r.of('vfx').find((v) => v.id === 'spades.gloom-totem.glint')!;
    expect(sparkle.tick - glint.tick).toBe(G.glintAt);
    expect(G.windup - G.glintAt).toBe(6);
  });

  it('every 4 s with Nil near: the gloom lasts 1.5 s; never with Nil far off', () => {
    const r = rig();
    const a = r.spawn('gloom-totem', 10, 10);
    let gloomFor = 0;
    r.step(1300, () => {
      if (st(a).stage === 'gloom') gloomFor++;
    });
    const starts = r.of('glint').filter((g) => g.actor === a.uid).map((g) => g.tick);
    expect(starts.length).toBe(3);
    expect(starts[1]! - starts[0]!).toBe(G.period);
    expect(starts[2]! - starts[1]!).toBe(G.period);
    expect(starts[2]! + G.windup + G.zone).toBeLessThan(1300);
    expect(gloomFor).toBe(3 * G.zone);
    const far = rig(1, { x: 20, y: 10 });
    far.spawn('gloom-totem', 10, 10);
    far.step(800);
    expect(far.of('glint').length).toBe(0);
  });

  it('slows Nil 40% inside radius 3 (a push against his motion, side to side only), never outside; no damage', () => {
    const r = rig(1, { x: 12, y: 10 });
    const a = r.spawn('gloom-totem', 10, 10);
    r.nil.vx = 6;
    r.nil.vy = -4;
    r.step(300, () => {
      // Step out of the zone for a while partway through the gloom.
      r.nil.x = st(a).stage === 'gloom' && st(a).t > 60 && st(a).t <= 90 ? 13.5 : 12;
    });
    expect(r.pushes.length).toBeGreaterThan(0);
    for (const p of r.pushes) {
      expect(p.vx).toBeCloseTo(-G.slow * 6, 9);
      expect(p.vy).toBe(0);
      expect(p.ticks).toBe(1);
    }
    // One push per gloom tick spent inside: the 30 ticks outside push nothing.
    expect(r.pushes.length).toBe(G.zone - 30);
    expect(r.nilHits.length).toBe(0);
    expect(GLOOM_TOTEM_DEF.contactDamage).toBe(0);
  });

  it('two totems side by side slow Nil once per tick, not twice', () => {
    const r = rig(1, { x: 11, y: 10 });
    r.spawn('gloom-totem', 10, 10);
    r.spawn('gloom-totem', 12, 10);
    r.nil.vx = -5;
    r.step(300);
    expect(r.pushes.length).toBeGreaterThan(0);
    // Both gloom on the same beats (same spawn tick): one push a tick, however many totems hold Nil.
    expect(new Set(r.of('vfx').filter((v) => v.id === 'spades.gloom-totem.gloom').map((v) => v.tick)).size).toBe(1);
    expect(r.pushes.length).toBe(G.zone);
    for (const p of r.pushes) expect(p.vx).toBeCloseTo(2, 9);
  });

  it('never moves, whatever hits it; a hit never stops the wake', () => {
    const r = rig();
    const a = r.spawn('gloom-totem', 10, 10);
    r.step(400, (t) => {
      if (t % 13 === 0) r.hit(a, { damage: 1, knockback: 8 });
    });
    expect(a.x).toBe(10);
    const glint = r.of('glint').find((g) => g.actor === a.uid)!;
    const gloom = r.of('cue').find((c) => c.id === 'enemy.gloom-totem.attack')!;
    expect(gloom.tick - glint.tick).toBe(G.windup);
  });

  it('is deterministic: same seed, same state', () => {
    const go = (): number => {
      const r = rig(7, { x: 12, y: 10 });
      r.spawn('gloom-totem', 10, 10);
      r.spawn('gloom-totem', 25, 10);
      r.step(1500, (t) => {
        r.nil.x = 18 + Math.sin(t / 70) * 9;
        r.nil.vx = Math.cos(t / 70) * 6;
      });
      return r.hash() + r.pushes.length;
    };
    expect(go()).toBe(go());
  });
});
