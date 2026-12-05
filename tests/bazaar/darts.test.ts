import { describe, expect, it } from 'vitest';
import { DARTS, DARTS_EXT } from '../../src/content/bazaar/weapons/darts.ts';
import { swingTicks } from '../../src/sim/level/combat.ts';
import { FEEL } from '../../src/sim/tuning.ts';
import { rig, type Rig } from './weaponHarness.ts';

const d = DARTS_EXT.darts!;

/** Jumps and steps until the feet are above `feet` on the way up (the apex is about 4.2 tiles up). */
function rise(r: Rig, feet: number): void {
  r.step({ jumpPressed: true, jumpHeld: true });
  for (let t = 0; t < 60 && r.at().feet > feet; t++) r.step({ jumpHeld: true });
}

describe('the Glasswing Darts (DESIGN_BIBLE §7.2)', () => {
  it('throws a fan of 3 at −8°, 0°, +8° (28 tiles/s) on a 38-tick cycle, 4 a dart', () => {
    expect(swingTicks(DARTS.chain[0]!)).toBe(38);
    expect(d).toMatchObject({ count: 3, spreadDeg: 8, speed: 28, range: 9, flickReach: 1.2, bounceBelow: 3, bounceVy: 12 });
    const r = rig(DARTS);
    r.step({ attackPressed: true });
    for (let t = 0; t < DARTS.chain[0]!.startup; t++) r.step();
    const darts = r.w.state.ext.darts;
    expect(darts).toHaveLength(3);
    const angles = darts.map((x) => Math.round((Math.atan2(x.vy, x.vx) * 180) / Math.PI)).sort((a, b) => a - b);
    expect(angles).toEqual([-8, 0, 8]);
    for (const x of darts) expect(Math.hypot(x.vx, x.vy)).toBeCloseTo(28, 5);
    expect(r.cues('weapon.darts.')).toContain('weapon.darts.throw');
  });

  it('all three darts strike a target 5 tiles out for 12; a target past 9 tiles is out of range', () => {
    const r = rig(DARTS);
    const near = r.target({ x0: 15.3, x1: 16.2, y0: 18.4, y1: 20 });
    const far = r.target({ x0: 20.2, x1: 21, y0: 18, y1: 20 });
    r.step({ attackPressed: true });
    for (let t = 0; t < 60; t++) r.step();
    expect(near.hits.map((h) => h.damage)).toEqual([4, 4, 4]);
    expect(near.hits.every((h) => h.source === 'projectile')).toBe(true);
    expect(far.hits).toHaveLength(0);
  });

  it('a dart stops in a wall', () => {
    const r = rig(DARTS, { wallAt: 14 });
    const behind = r.target({ x0: 16, x1: 17, y0: 18, y1: 20 });
    r.step({ attackPressed: true });
    for (let t = 0; t < 40; t++) r.step();
    expect(behind.hits).toHaveLength(0);
    expect(r.cues('weapon.darts.stick').length).toBeGreaterThan(0);
  });

  it('a target within 1.2 tiles in front gets the flick (11), not darts', () => {
    const r = rig(DARTS);
    const t = r.target({ x0: 11.4, x1: 12.2, y0: 18.6, y1: 20 });
    r.step({ attackPressed: true });
    for (let i = 0; i < 20; i++) r.step();
    expect(r.w.state.ext.darts).toHaveLength(0);
    expect(t.hits.map((h) => h.damage)).toEqual([11]);
    expect(r.cues('weapon.darts.')).toContain('weapon.darts.flick');
  });

  it('a down dart striking an enemy within 3 tiles below bounces Nil at 12 tiles/s (once a throw)', () => {
    const r = rig(DARTS);
    rise(r, 16.2);
    const feet = r.at().feet;
    const t = r.target({ x0: 10, x1: 11, y0: feet + 1.9, y1: feet + 2.5 });
    r.step({ down: true, attackPressed: true });
    let vy = 0;
    for (let i = 0; i < 20 && vy === 0; i++) {
      r.step();
      if (r.w.state.ext.bounce === 0) vy = r.p.vy;
    }
    expect(t.hits.length).toBeGreaterThan(0);
    expect(vy).toBe(-d.bounceVy);
    expect(r.cues('weapon.darts.bounce')).toHaveLength(1);
  });

  it('off pogo surfaces (a dummy, spikes) the bounce is at least the base 18', () => {
    for (const kind of ['dummy', 'spikes'] as const) {
      const r = rig(DARTS, kind === 'spikes' ? { spikes: [10] } : {});
      // Stand clear of the spikes, then jump over them.
      if (kind === 'spikes') for (let i = 0; i < 6; i++) r.step({ right: true });
      if (kind === 'dummy') r.dummy(10.5);
      rise(r, kind === 'dummy' ? 15.2 : 17.4);
      if (kind === 'spikes') for (let i = 0; i < 40 && r.at().x > 10.6; i++) r.step({ left: true, jumpHeld: true });
      r.step({ down: true, attackPressed: true });
      let vy = 0;
      for (let i = 0; i < 20 && vy === 0; i++) {
        r.step();
        if (r.w.state.ext.bounce === 0) vy = r.p.vy;
      }
      expect(vy, kind).toBeLessThanOrEqual(-FEEL.pogoVy);
    }
  });

  it('no bounce from a strike more than 3 tiles below Nil when it lands (thrown while rising over a pit)', () => {
    const r = rig(DARTS, { pit: [12, 16] });
    for (let t = 0; t < 40 && r.at().x < 11.8; t++) r.step({ right: true });
    r.step({ jumpPressed: true, jumpHeld: true, right: true });
    for (let t = 0; t < 6; t++) r.step({ jumpHeld: true, right: true });
    const { x, feet } = r.at();
    expect(x).toBeGreaterThan(12.3);
    const t = r.target({ x0: x - 0.6, x1: x + 0.6, y0: feet + 3.6, y1: feet + 3.9 });
    r.step({ down: true, attackPressed: true });
    for (let i = 0; i < 40; i++) r.step();
    expect(t.hits.length).toBeGreaterThan(0);
    expect(r.cues('weapon.darts.bounce')).toHaveLength(0);
  });
});
