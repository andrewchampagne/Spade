import { describe, expect, it } from 'vitest';
import { MAUL, MAUL_EXT, MAUL_SLAM } from '../../src/content/bazaar/weapons/maul.ts';
import { swingTicks } from '../../src/sim/level/combat.ts';
import { FEEL } from '../../src/sim/tuning.ts';
import { rig } from './weaponHarness.ts';

describe('the Lantern Maul (DESIGN_BIBLE §7.2)', () => {
  it('swings 2 hits of 26 on an 80-tick cycle, staggering and breaking shields', () => {
    expect(MAUL.chain).toHaveLength(2);
    for (const sw of MAUL.chain) {
      expect(swingTicks(sw)).toBe(80);
      expect(sw).toMatchObject({ damage: 26, stagger: true, breaksShield: true, hitstop: 18 });
    }
    const r = rig(MAUL);
    const d = r.dummy(12);
    for (let t = 0; t < 160; t++) r.step({ attackPressed: true });
    expect(d.hits).toBe(2);
    expect(d.total).toBe(52);
    expect(r.cues('weapon.maul.swing')).toEqual(['weapon.maul.swing.1', 'weapon.maul.swing.2']);
  });

  it('breaks a frontal shield the Edge would clang off, and staggers', () => {
    const r = rig(MAUL);
    const t = r.target({ x0: 11, x1: 12, y0: 18.5, y1: 20 }, { shield: true });
    for (let i = 0; i < 30; i++) r.step({ attackPressed: i === 0 });
    expect(t.hits).toHaveLength(1);
    expect(t.hits[0]).toMatchObject({ breaksShield: true, stagger: true, damage: 26 });
    expect(t.hp).toBe(1e6 - 26);
  });

  it('held 0.5 s: charged, and the release slams for 40 with a shockwave 3 tiles each way at 18 tiles/s for 18', () => {
    const r = rig(MAUL);
    const near = r.dummy(12); // under the slam
    const far = r.target({ x0: 12.9, x1: 13.4, y0: 19, y1: 20 }); // 2.4–2.9 tiles out: only the wave reaches it
    const behind = r.target({ x0: 7.6, x1: 8.1, y0: 19, y1: 20 }); // behind Nil: the left wave
    const beyond = r.target({ x0: 14.8, x1: 15.3, y0: 19, y1: 20 }); // past the 3-tile run (its head stops 3.6 tiles out): nothing
    let charged = -1;
    for (let t = 0; t < MAUL_EXT.charge!.ticks; t++) {
      r.step({ attackPressed: t === 0, attackHeld: true });
      if (r.w.state.ext.charged && charged < 0) charged = t + 1;
    }
    expect(charged).toBe(60);
    expect(near.hits).toBe(0); // the held swing never landed
    r.step({}); // release
    expect(r.w.state.ext.slam).toBeGreaterThanOrEqual(0);
    for (let t = 0; t < 60; t++) r.step({});
    expect(near.total).toBe(40);
    expect(far.hits.map((h) => h.damage)).toEqual([18]);
    expect(behind.hits.map((h) => h.damage)).toEqual([18]);
    expect(beyond.hits).toHaveLength(0);
    expect(r.cues('weapon.maul.')).toEqual(expect.arrayContaining(['weapon.maul.charge', 'weapon.maul.charged', 'weapon.maul.slam', 'weapon.maul.shockwave']));
    // The wave covers 3 tiles at 18 tiles/s: gone after about 20 ticks.
    expect(r.w.state.ext.waves.every((w) => !w.alive)).toBe(true);
  });

  it('released early, the swing plays from its start (no slam)', () => {
    const r = rig(MAUL);
    const d = r.dummy(12);
    for (let t = 0; t < 30; t++) r.step({ attackPressed: t === 0, attackHeld: true });
    expect(r.w.state.ext.charge).toBeGreaterThan(0);
    for (let t = 0; t < 40; t++) r.step({});
    expect(d.total).toBe(26);
    expect(r.w.state.ext.slam).toBe(-1);
  });

  it('charged in the air, it plunges at 30 tiles/s into the slam and the shockwave', () => {
    const r = rig(MAUL);
    const d = r.dummy(12.5);
    for (let t = 0; t < 70; t++) r.step({ attackPressed: t === 0, attackHeld: true });
    expect(r.w.state.ext.charged).toBe(true);
    r.step({ jumpPressed: true, jumpHeld: true, attackHeld: true });
    for (let t = 0; t < 20; t++) r.step({ jumpHeld: true, attackHeld: true });
    const top = r.at().feet;
    expect(top).toBeLessThan(18);
    r.step({}); // release in the air
    expect(r.w.state.ext.plunging).toBe(true);
    const y0 = r.at().feet;
    r.step({});
    expect((r.at().feet - y0) * 120).toBeCloseTo(30, 0);
    for (let t = 0; t < 60 && r.w.state.ext.plunging; t++) r.step({});
    expect(r.at().feet).toBeCloseTo(20, 1);
    for (let t = 0; t < 30; t++) r.step({});
    expect(d.total).toBe(MAUL_SLAM.damage);
    expect(r.cues('weapon.maul.')).toEqual(expect.arrayContaining(['weapon.maul.plunge', 'weapon.maul.slam', 'weapon.maul.shockwave']));
  });

  it('pogoes at 16 off enemies and at least the base 18 off pogo surfaces', () => {
    for (const [surface, v] of [[false, 16], [true, FEEL.pogoVy]] as const) {
      const r = rig(MAUL);
      if (surface) r.dummy(10.5);
      else r.target({ x0: 10, x1: 11, y0: 18.6, y1: 20 });
      r.step({ jumpPressed: true, jumpHeld: true });
      for (let t = 0; t < 26; t++) r.step({ jumpHeld: true });
      let vy = 0;
      for (let t = 0; t < 30 && r.at().feet < 17.4; t++) r.step({});
      for (let t = 0; t < 40 && vy === 0; t++) {
        r.step({ down: true, attackPressed: t === 0 });
        if (r.p.pogoed) vy = r.p.vy;
      }
      expect(vy).toBeLessThan(0);
      // The controller has applied a tick of gravity since the bounce.
      expect(-vy).toBeGreaterThan(v - 1);
      expect(-vy).toBeLessThan(v + 0.01);
    }
  });
});
