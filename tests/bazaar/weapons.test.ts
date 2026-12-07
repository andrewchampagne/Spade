/**
 * P3-BZ-T07: the four weapons side by side (DESIGN_BIBLE §7.2, §3.4). Sustained single-target DPS within ±15% of the
 * Edge's, computed from the data and measured on a dummy through the harness (sim ticks: hit-stop freezes the sim
 * for every weapon alike, so it is left out); pogo off surfaces at least the base 18; the cues each weapon emits.
 */
import { describe, expect, it } from 'vitest';
import bazaar from '../../src/content/bazaar/index.ts';
import core from '../../src/content/core/index.ts';
import { EDGE } from '../../src/content/core/weapons.ts';
import { DARTS, DARTS_EXT } from '../../src/content/bazaar/weapons/darts.ts';
import { MAUL, MAUL_EXT, MAUL_SLAM } from '../../src/content/bazaar/weapons/maul.ts';
import { RAPIER } from '../../src/content/bazaar/weapons/rapier.ts';
import { WEAPON_ICONS } from '../../src/content/bazaar/weapons/icons.ts';
import { createRegistry } from '../../src/content/registry.ts';
import type { WeaponDef } from '../../src/schema/index.ts';
import { FRAME } from '../../src/sim/level/build.ts';
import { swingTicks } from '../../src/sim/level/combat.ts';
import { teleport } from '../../src/sim/platformer/controller.ts';
import { FEEL, TICK_HZ } from '../../src/sim/tuning.ts';
import { rig, type Rig } from './weaponHarness.ts';

/** Damage per second of the side chain from the data: the chain's damage over its ticks. */
const chainDps = (w: WeaponDef, perSwing = (i: number): number => w.chain[i]!.damage): number =>
  (w.chain.reduce((a, _, i) => a + perSwing(i), 0) * TICK_HZ) / w.chain.reduce((a, s) => a + swingTicks(s), 0);

const EDGE_DPS = chainDps(EDGE);
const darts = DARTS_EXT.darts!;
const SECS = 12;

/** Mashes the side attack for SECS seconds at a dummy `dx` tiles ahead, Nil set back at each swing's start. */
function measure(w: WeaponDef, dx: number): number {
  const r: Rig = rig(w);
  const d = r.dummy(10.5 + dx);
  let last = 0;
  for (let t = 0; t < SECS * TICK_HZ; t++) {
    r.step({ attackPressed: t % 3 === 0 });
    const sw = r.w.state.swing;
    if (sw && sw.id !== last) {
      last = sw.id;
      teleport(r.p, FRAME + 10.5, FRAME + 20);
      r.p.facing = 1;
    }
  }
  return d.total / SECS;
}

/** The Maul's hold-and-slam loop: hold 0.5 s, release, wait out the slam, again. */
function measureSlam(): number {
  const r = rig(MAUL);
  const d = r.dummy(11.8);
  let t = 0;
  while (t < SECS * TICK_HZ) {
    for (let i = 0; i < MAUL_EXT.charge!.ticks; i++, t++) r.step({ attackPressed: i === 0, attackHeld: true });
    r.step({});
    t++;
    while (r.w.state.ext.slam >= 0) {
      r.step({});
      t++;
    }
  }
  return (d.total * TICK_HZ) / t;
}

const inBand = (v: number, edge: number, what: string): void => {
  expect(v / edge, what).toBeGreaterThanOrEqual(0.85);
  expect(v / edge, what).toBeLessThanOrEqual(1.15);
};

describe('DPS within ±15% of the Edge (sustained, single target; P3-BZ-T07)', () => {
  it('from the data: Edge 35.3, Maul 39.0, Darts 37.9 (three darts) and 34.7 (the flick), Rapier 38.9, slam loop 38.1', () => {
    expect(EDGE_DPS).toBeCloseTo(35.29, 1);
    const table: Record<string, number> = {
      maul: chainDps(MAUL),
      dartsThrow: chainDps(DARTS, () => darts.count * darts.dart.damage),
      dartsFlick: chainDps(DARTS),
      rapier: chainDps(RAPIER),
      maulSlamLoop: (MAUL_SLAM.damage * TICK_HZ) / (MAUL_EXT.charge!.ticks + swingTicks(MAUL_SLAM)),
    };
    expect(table['maul']).toBeCloseTo(39.0, 1);
    expect(table['dartsThrow']).toBeCloseTo(37.89, 1);
    expect(table['dartsFlick']).toBeCloseTo(34.74, 1);
    expect(table['rapier']).toBeCloseTo(38.89, 1);
    expect(table['maulSlamLoop']).toBeCloseTo(38.1, 1);
    for (const [k, v] of Object.entries(table)) inBand(v, EDGE_DPS, k);
  });

  it('measured on a dummy: each weapon within the band of the measured Edge', () => {
    const edge = measure(EDGE, 1.5);
    expect(Math.abs(edge - EDGE_DPS)).toBeLessThan(1.5);
    inBand(measure(MAUL, 1.5), edge, 'maul');
    inBand(measure(DARTS, 4), edge, 'darts (throw)');
    inBand(measure(DARTS, 1.1), edge, 'darts (flick)');
    inBand(measure(RAPIER, 1.5), edge, 'rapier');
    inBand(measureSlam(), edge, 'maul slam loop');
  });
});

describe('every weapon (§7.2, §3.4)', () => {
  it('has up and down swings, a pogo, its view ids and a 16×16 icon', () => {
    for (const w of [MAUL, DARTS, RAPIER]) {
      expect(w.up.damage).toBeGreaterThan(0);
      expect(w.down.damage).toBeGreaterThan(0);
      expect(w.pogo).toBeGreaterThan(0);
      expect(w.view.nilSheet).toBe(`bazaar-nil-${w.id}`);
      expect(WEAPON_ICONS[w.view.icon]).toMatchObject({ w: 16, h: 16 });
    }
  });

  it('pogoes off a pogo surface (a dummy) at least the base 18', () => {
    for (const w of [EDGE, MAUL, DARTS, RAPIER]) {
      const r = rig(w);
      r.dummy(10.5);
      r.step({ jumpPressed: true, jumpHeld: true });
      for (let t = 0; t < 26; t++) r.step({ jumpHeld: true });
      for (let t = 0; t < 40 && r.at().feet < 17.4; t++) r.step({});
      let vy = 0;
      for (let t = 0; t < 40 && vy === 0; t++) {
        r.step({ down: true, attackPressed: t === 0 });
        if (r.p.pogoed || r.w.state.ext.bounce === 0) vy = r.p.vy;
      }
      expect(-vy, w.id).toBeGreaterThan(FEEL.pogoVy - 1);
    }
  });

  it('pogoes off spikes at least the base 18', () => {
    for (const w of [EDGE, MAUL, DARTS, RAPIER]) {
      const r = rig(w, { spikes: [10, 11] });
      // Hop up from the floor left of the spikes and come down over them.
      teleport(r.p, FRAME + 8.5, FRAME + 20);
      r.step({ jumpPressed: true, jumpHeld: true, right: true });
      for (let t = 0; t < 30; t++) r.step({ jumpHeld: true, right: r.at().x < 10.9 });
      for (let t = 0; t < 40 && r.at().feet < 18.6; t++) r.step({});
      let vy = 0;
      for (let t = 0; t < 30 && vy === 0; t++) {
        r.step({ down: true, attackPressed: t === 0 });
        if (r.p.pogoed || r.w.state.ext.bounce === 0) vy = r.p.vy;
      }
      expect(-vy, w.id).toBeGreaterThan(FEEL.pogoVy - 1);
    }
  });

  it('registers every weapon and the weapon.<id>.* cues its runtime emits', () => {
    const reg = createRegistry([core, bazaar]);
    for (const w of [MAUL, DARTS, RAPIER]) expect(reg.weapon(w.id)).toBe(w);
    const need = [
      'weapon.maul.swing', 'weapon.maul.hit', 'weapon.maul.clang', 'weapon.maul.charge', 'weapon.maul.charged', 'weapon.maul.plunge', 'weapon.maul.slam', 'weapon.maul.shockwave',
      'weapon.darts.throw', 'weapon.darts.flick', 'weapon.darts.hit', 'weapon.darts.stick', 'weapon.darts.bounce', 'weapon.darts.clang',
      'weapon.rapier.swing', 'weapon.rapier.swing.4', 'weapon.rapier.hit', 'weapon.rapier.clang', 'weapon.rapier.ardor',
    ];
    for (const id of need) expect(reg.cue(id), id).toBeDefined();
  });
});
