/** War Hawk (♦ flitter, DESIGN_BIBLE §13.4): the high circle, the swoop's tell (≥ 54 ticks, glint, cue, shadow), the stoop, the falcon's skim, determinism. */
import { describe, expect, it } from 'vitest';
import diamonds from '../../src/content/diamonds/index.ts';
import { WAR_HAWK, type HawkState, type HawkVariant } from '../../src/content/diamonds/enemies/warHawk.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(48, 20, 17);
const rig = (seed = 1, nil = { x: 20, y: 17 }) => actorRig({ grid: GRID, packs: [diamonds], seed, nil });
const st = (a: ActorRecord): HawkState => a.state as HawkState;

/** Runs one swoop and records its stages. */
function swoop(variant: HawkVariant, invulnerable = false) {
  const r = rig(1, { x: 20, y: 17 });
  r.nil.invulnerable = invulnerable;
  const a = r.spawn('war-hawk', 16, 11, { variant });
  let tellAt = -1;
  let fireAt = -1;
  let climbAt = -1;
  let fastest = 0;
  let skimTiles = 0;
  let climbTicks = 0;
  r.step(1200, (t) => {
    const s = st(a);
    if (tellAt < 0 && s.cyc.stage === 'windup') tellAt = t;
    if (tellAt >= 0 && fireAt < 0 && s.cyc.stage === 'active') fireAt = t;
    if (fireAt >= 0 && climbAt < 0 && s.cyc.stage === 'recover') climbAt = t;
    if (fireAt >= 0 && climbAt < 0 && s.cyc.stage === 'active' && s.cyc.t > 0) fastest = Math.max(fastest, Math.hypot(a.vx, a.vy));
    // The first swoop's skim only (the Weald's tempo fits several swoops in the run: T27).
    if (climbAt < 0 && s.cyc.stage === 'active' && s.skim > 0 && a.vy === 0) skimTiles += Math.abs(a.vx) / 120;
    if (climbAt >= 0 && s.cyc.stage === 'recover') climbTicks++;
  });
  return { r, a, tellAt, fireAt, climbAt, fastest, skimTiles, climbTicks };
}

describe('war hawk', () => {
  it('soars over its post while Nil is away, then circles high over him once it sees him', () => {
    const r = rig(1, { x: 45, y: 17 });
    const a = r.spawn('war-hawk', 10, 9, { variant: 'hawk' });
    r.step(600);
    expect(st(a).mem.aware).toBe(false);
    expect(Math.abs(a.x - 10)).toBeLessThan(2.6);
    r.nil.x = 14;
    // Up to its first tell it circles high over Nil: about `circle.up` above his feet (the loop's rise either way).
    let high = 99;
    let told = false;
    r.step(400, () => {
      told ||= st(a).cyc.stage === 'windup';
      if (st(a).mem.aware && !told) high = Math.min(high, 17 - a.y);
    });
    expect(told).toBe(true);
    expect(high).toBeGreaterThan(WAR_HAWK.circle.up - 1.6);
    expect(a.gravity).toBe(0);
  });

  it('swoops after a ≥ 54-tick tell with a glint, the screech and its shadow on the ground', () => {
    for (const variant of ['hawk', 'falcon'] as const) {
      const { r, a, tellAt, fireAt } = swoop(variant, true);
      expect(tellAt).toBeGreaterThan(0);
      expect(fireAt - tellAt).toBeGreaterThanOrEqual(54);
      expect(fireAt - tellAt).toBe(WAR_HAWK.variants[variant].tell);
      const glint = r.of('glint').find((g) => g.actor === a.uid)!;
      expect(glint).toBeDefined();
      expect(r.of('cue').some((c) => c.id === 'enemy.war-hawk.tell' && c.tick === glint.tick)).toBe(true);
      // The shadow: dust on the floor (row 17) under it during the tell.
      const dust = r.of('vfx').filter((v) => v.id === 'nil.dust' && v.tick >= tellAt - 1 && v.tick < fireAt);
      expect(dust.length).toBeGreaterThanOrEqual(5);
      expect(dust.every((d) => d.y === 17)).toBe(true);
    }
    expect(WAR_HAWK.variants.falcon.tell).toBeLessThan(WAR_HAWK.variants.hawk.tell);
  });

  it('stoops at its speed (the falcon faster), hits Nil, then climbs for the punish window', () => {
    const hawk = swoop('hawk');
    const falcon = swoop('falcon');
    expect(hawk.fastest).toBeCloseTo(14, 4);
    expect(falcon.fastest).toBeCloseTo(17, 4);
    expect(falcon.fastest).toBeGreaterThan(hawk.fastest);
    expect(hawk.r.nilHits.length).toBeGreaterThanOrEqual(1);
    expect(hawk.r.nilHits[0]!.hearts).toBe(1);
    expect(hawk.climbTicks).toBeGreaterThanOrEqual(WAR_HAWK.variants.hawk.climb);
    expect(falcon.climbTicks).toBeGreaterThanOrEqual(WAR_HAWK.variants.falcon.climb);
  });

  it('the falcon skims ≈ 3 tiles low after its stoop; the hawk never skims', () => {
    const falcon = swoop('falcon', true);
    const hawk = swoop('hawk', true);
    expect(falcon.skimTiles).toBeGreaterThan(2.5);
    expect(falcon.skimTiles).toBeLessThan(3.4);
    expect(hawk.skimTiles).toBe(0);
  });

  it('a hit during the tell spooks it off: no stoop follows', () => {
    const r = rig(1, { x: 20, y: 17 });
    const a = r.spawn('war-hawk', 16, 11, { variant: 'hawk' });
    r.step(900, () => {
      if (st(a).cyc.stage === 'windup' && st(a).cyc.t === 10) r.hit(a, { damage: 1 });
    });
    expect(r.of('cue').filter((c) => c.id === 'enemy.war-hawk.attack').length).toBeLessThan(r.of('glint').filter((g) => g.actor === a.uid).length);
  });

  it('is deterministic: same seed, same state', () => {
    const go = (): number => {
      const r = rig(5, { x: 20, y: 17 });
      r.spawn('war-hawk', 10, 10);
      r.spawn('war-hawk', 30, 9);
      r.step(1500, (t) => (r.nil.x = 20 + Math.sin(t / 60) * 8));
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});
