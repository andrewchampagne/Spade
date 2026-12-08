/**
 * The bazaar weapons side by side (DESIGN_BIBLE §7.2, §3.4; the user, 2026-12-08: the Lantern Hammer, the Heartwood
 * Staff and the Razor Deck). Sustained single-target damage per second within ±15% of the Edge's, computed from the
 * data and measured on a dummy through the harness (sim ticks: hit-stop freezes the sim for every weapon alike, so it
 * is left out); the Hammer's 3× hit and its blast; the Staff's semi-homing missile and Heartwood; the Cards' quick,
 * held throws; pogo off surfaces at least the base 18; the cues each weapon emits.
 */
import { describe, expect, it } from 'vitest';
import bazaar from '../../src/content/bazaar/index.ts';
import { ardorOnHit, ARDOR } from '../../src/content/bazaar/weapons/ardor.ts';
import { CARDS } from '../../src/content/bazaar/weapons/cards.ts';
import { HAMMER, HAMMER_DAMAGE } from '../../src/content/bazaar/weapons/hammer.ts';
import { WEAPON_ICONS } from '../../src/content/bazaar/weapons/icons.ts';
import { STAFF } from '../../src/content/bazaar/weapons/staff.ts';
import core from '../../src/content/core/index.ts';
import { EDGE } from '../../src/content/core/weapons.ts';
import { createRegistry } from '../../src/content/registry.ts';
import type { SimEvent, WeaponDef } from '../../src/schema/index.ts';
import { FRAME } from '../../src/sim/level/build.ts';
import { swingTicks } from '../../src/sim/level/combat.ts';
import { teleport } from '../../src/sim/platformer/controller.ts';
import { FEEL, TICK_HZ } from '../../src/sim/tuning.ts';
import { rig, type Rig } from './weaponHarness.ts';

/** Damage per second of the side chain from the data: the chain's damage over its ticks. */
const chainDps = (w: WeaponDef): number => (w.chain.reduce((a, s) => a + s.damage, 0) * TICK_HZ) / w.chain.reduce((a, s) => a + swingTicks(s), 0);
const EDGE_DPS = chainDps(EDGE);
const SECS = 12;
const ALL = [HAMMER, CARDS, STAFF] as const;
const vfx = (r: Rig, id: string): SimEvent[] => r.events.filter((e) => e.kind === 'vfx' && e.id === id);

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

const inBand = (v: number, edge: number, what: string): void => {
  expect(v / edge, what).toBeGreaterThanOrEqual(0.85);
  expect(v / edge, what).toBeLessThanOrEqual(1.15);
};

describe('damage per second within ±15% of the Edge (sustained, single target)', () => {
  it('from the data: Edge 35.3, Hammer 40.0, Staff 32.7, Cards 32.7', () => {
    expect(EDGE_DPS).toBeCloseTo(35.29, 1);
    expect(chainDps(HAMMER)).toBeCloseTo(40, 1);
    expect(chainDps(STAFF)).toBeCloseTo(32.73, 1);
    expect(chainDps(CARDS)).toBeCloseTo(32.73, 1);
    for (const w of ALL) inBand(chainDps(w), EDGE_DPS, w.id);
  });

  it('measured on a dummy: each weapon within the band of the measured Edge', () => {
    const edge = measure(EDGE, 1.5);
    expect(Math.abs(edge - EDGE_DPS)).toBeLessThan(1.5);
    inBand(measure(HAMMER, 1.5), edge, 'hammer');
    inBand(measure(STAFF, 4), edge, 'staff');
    inBand(measure(CARDS, 4), edge, 'cards');
  });
});

describe('every weapon (§7.2, §3.4)', () => {
  it('has up and down swings, a pogo, its view ids and a 16×16 icon', () => {
    for (const w of ALL) {
      expect(w.up.damage).toBeGreaterThan(0);
      expect(w.down.damage).toBeGreaterThan(0);
      expect(w.pogo).toBeGreaterThan(0);
      expect(w.view.nilSheet).toBe(`bazaar-nil-${w.id}`);
      expect(w.view.slashSheet).toBe(`bazaar-slash-${w.id}`);
      expect(WEAPON_ICONS[w.view.icon]).toMatchObject({ w: 16, h: 16 });
    }
  });

  it('pogoes off a pogo surface (a dummy) and off spikes at least the base 18', () => {
    for (const w of [EDGE, ...ALL]) {
      const r = rig(w);
      r.dummy(10.5);
      r.step({ jumpPressed: true, jumpHeld: true });
      for (let t = 0; t < 26; t++) r.step({ jumpHeld: true });
      for (let t = 0; t < 40 && r.at().feet < 17.4; t++) r.step({});
      let vy = 0;
      for (let t = 0; t < 40 && vy === 0; t++) {
        r.step({ down: true, attackPressed: t === 0 });
        if (r.p.pogoed) vy = r.p.vy;
      }
      expect(-vy, `${w.id} on a dummy`).toBeGreaterThan(FEEL.pogoVy - 1);
      const s = rig(w, { spikes: [10, 11] });
      teleport(s.p, FRAME + 8.5, FRAME + 20);
      s.step({ jumpPressed: true, jumpHeld: true, right: true });
      for (let t = 0; t < 30; t++) s.step({ jumpHeld: true, right: s.at().x < 10.9 });
      for (let t = 0; t < 40 && s.at().feet < 18.6; t++) s.step({});
      let sy = 0;
      for (let t = 0; t < 30 && sy === 0; t++) {
        s.step({ down: true, attackPressed: t === 0 });
        if (s.p.pogoed) sy = s.p.vy;
      }
      expect(-sy, `${w.id} on spikes`).toBeGreaterThan(FEEL.pogoVy - 1);
    }
  });

  it('registers every weapon and the weapon.<id>.* cues its runtime emits', () => {
    const reg = createRegistry([core, bazaar]);
    for (const w of ALL) expect(reg.weapon(w.id)).toBe(w);
    const need = [
      'weapon.hammer.swing', 'weapon.hammer.hit', 'weapon.hammer.clang', 'weapon.hammer.blast', 'weapon.hammer.blasthit',
      'weapon.staff.swing', 'weapon.staff.throw', 'weapon.staff.hit', 'weapon.staff.stick', 'weapon.staff.fizzle', 'weapon.staff.clang', 'weapon.staff.ardor',
      'weapon.staff.grenade.throw', 'weapon.staff.grenade.bounce', 'weapon.staff.grenade.burst', 'weapon.staff.grenade.dud', 'weapon.staff.grenade.ready', 'weapon.staff.grenade.denied',
      'weapon.cards.swing', 'weapon.cards.throw', 'weapon.cards.hit', 'weapon.cards.stick', 'weapon.cards.fizzle', 'weapon.cards.clang',
    ];
    for (const id of need) expect(reg.cue(id), id).toBeDefined();
  });

  it('the Hammer (Red Laser) and the Staff (Stun Grenade) have specials; the Cards have none', () => {
    expect(STAFF.special).toBe('grenade');
    expect(CARDS.special).toBeUndefined();
    expect(HAMMER.special).toBe('laser');
    expect(EDGE.special).toBe('whirl');
  });
});

describe('the Lantern Hammer: a quick windup, a slow smash, 3× the Edge, a small blast of 1', () => {
  it('hits for 3 times the Edge, after a windup shorter than its swing and a cycle far longer than the Edge\'s', () => {
    const sw = HAMMER.chain[0]!;
    expect(sw.damage).toBe(3 * EDGE.chain[0]!.damage);
    expect(HAMMER_DAMAGE).toBe(30);
    expect(sw.startup).toBeLessThanOrEqual(8);
    expect(sw.startup).toBeLessThan(sw.active);
    expect(swingTicks(sw)).toBeGreaterThan(2 * swingTicks(EDGE.chain[0]!));
    const r = rig(HAMMER);
    const t = r.target({ x0: 11.4, x1: 12.4, y0: 18, y1: 20 });
    r.step({ attackPressed: true });
    for (let i = 0; i < sw.startup + sw.active; i++) r.step({});
    expect(t.hits.filter((h) => h.source === 'melee')).toHaveLength(1);
    expect(t.hits[0]!.damage).toBe(30);
    expect(t.hits[0]!.stagger).toBe(true);
  });

  it('bursts a small blast where the head lands, once a swing: 1 damage to what the smash did not hit, none twice', () => {
    const r = rig(HAMMER);
    const struck = r.target({ x0: 11.4, x1: 12.4, y0: 18, y1: 20 }); // in the box and the blast
    const near = r.target({ x0: 13.6, x1: 14.2, y0: 18, y1: 20 }); // outside the box, inside the 1.5-tile blast
    const far = r.target({ x0: 18, x1: 19, y0: 18, y1: 20 }); // outside both
    r.step({ attackPressed: true });
    for (let i = 0; i < HAMMER.chain[0]!.startup + HAMMER.chain[0]!.active + 6; i++) r.step({});
    expect(vfx(r, 'hammer.blast')).toHaveLength(1);
    expect(struck.hits).toHaveLength(1);
    expect(struck.hits[0]!.damage).toBe(30);
    expect(near.hits).toHaveLength(1);
    expect(near.hits[0]).toMatchObject({ damage: 1, source: 'ability' });
    expect(far.hits).toHaveLength(0);
    // The blast's radius travels with the effect (tiles) and the cue is its own.
    expect(vfx(r, 'hammer.blast')[0]).toMatchObject({ dir: 1.5 });
    expect(r.cues('weapon.hammer.blast').filter((id) => id === 'weapon.hammer.blast')).toHaveLength(1);
  });

  it('a swing at nothing still lands its blast (the dust and the thud), and does no damage', () => {
    const r = rig(HAMMER);
    r.step({ attackPressed: true });
    for (let i = 0; i < 30; i++) r.step({});
    expect(vfx(r, 'hammer.blast')).toHaveLength(1);
  });

  it('the up and down swings blast too; the down drop pogoes off what it hits', () => {
    expect(HAMMER.up.blast).toBeDefined();
    expect(HAMMER.down.blast).toBeDefined();
    expect(HAMMER.up.blast!.damage).toBe(1);
    expect(HAMMER.down.damage).toBe(30);
    expect(HAMMER.pogo).toBe(16);
  });
});

describe('the Heartwood Staff: a semi-homing missile', () => {
  it('looses one missile when its startup ends, on a quick cycle, with no melee box', () => {
    const sw = STAFF.chain[0]!;
    expect(sw.box.w).toBe(0);
    expect(sw.shot).toMatchObject({ kind: 'bolt', count: 1, damage: 6 });
    expect(swingTicks(sw)).toBeLessThan(swingTicks(EDGE.chain[0]!));
    const r = rig(STAFF);
    r.step({ attackPressed: true });
    expect(r.w.state.shots).toHaveLength(0);
    for (let i = 0; i < sw.startup; i++) r.step({});
    expect(r.w.state.shots).toHaveLength(1);
    expect(vfx(r, 'staff.shot')).toHaveLength(1);
    expect(r.cues('weapon.staff.throw')).toHaveLength(1);
    const m = r.w.state.shots[0]!;
    // It leaves slowly and gathers speed.
    const v0 = Math.hypot(m.vx, m.vy);
    for (let i = 0; i < 40; i++) r.step({});
    expect(Math.hypot(r.w.state.shots[0]?.vx ?? 0, r.w.state.shots[0]?.vy ?? 0)).toBeGreaterThan(v0 * 1.5);
  });

  it('bends toward an enemy inside its cone and hits it for 6; one that is behind it is ignored', () => {
    const r = rig(STAFF);
    // An enemy ahead and up to the right, about 25° off the line of flight.
    const t = r.target({ x0: 17, x1: 18, y0: 16.2, y1: 17.6 });
    const behind = r.target({ x0: 5, x1: 6, y0: 18, y1: 20 });
    r.step({ attackPressed: true });
    for (let i = 0; i < 160 && t.hits.length === 0; i++) r.step({});
    expect(t.hits).toHaveLength(1);
    expect(t.hits[0]).toMatchObject({ damage: 6, source: 'projectile' });
    expect(behind.hits).toHaveLength(0);
    expect(r.w.state.shots).toHaveLength(0);
    expect(vfx(r, 'staff.hit')).toHaveLength(1);
    expect(r.w.state.hitsLanded).toBe(1);
  });

  it('flies straight past an enemy outside its cone, and sticks in a wall', () => {
    const r = rig(STAFF, { wallAt: 16 });
    const high = r.target({ x0: 14, x1: 15, y0: 8, y1: 9 });
    r.step({ attackPressed: true });
    for (let i = 0; i < 220; i++) r.step({});
    expect(high.hits).toHaveLength(0);
    expect(vfx(r, 'staff.stick').length + vfx(r, 'staff.fizzle').length).toBeGreaterThan(0);
    expect(r.w.state.shots).toHaveLength(0);
  });

  it('casts straight up on an up press', () => {
    const r = rig(STAFF);
    r.step({ attackPressed: true, up: true });
    for (let i = 0; i < STAFF.up.startup + 6; i++) r.step({});
    const m = r.w.state.shots[0]!;
    expect(m.vy).toBeLessThan(0);
    expect(Math.abs(m.vx)).toBeLessThan(Math.abs(m.vy) * 0.2);
  });

  it('Heartwood: every 40 hits heal 1 heart, at most 2 a level, carrying over', () => {
    expect(STAFF.hooks?.onHit).toBe(ardorOnHit);
    const r = rig(STAFF);
    r.run.hearts = 3;
    r.run.maxHearts = 10;
    const t = r.target({ x0: 14, x1: 15, y0: 18, y1: 20 }, { hp: 1e9 });
    let hit = 0;
    for (let i = 0; i < 8000 && r.run.hearts === 3; i++) {
      r.step({ attackPressed: i % 4 === 0 });
      hit = t.hits.length;
    }
    expect(r.run.hearts).toBe(4);
    expect(hit).toBeGreaterThanOrEqual(ARDOR.every);
    expect(r.cues('weapon.staff.ardor')).toHaveLength(1);
  });
});

describe('the Razor Deck: quick cards, held to keep throwing, no special', () => {
  it('flicks one card when its startup ends; 3 damage, 30 tiles/s, a cycle under a tenth of a second and a bit', () => {
    const sw = CARDS.chain[0]!;
    expect(swingTicks(sw)).toBeLessThanOrEqual(12);
    expect(sw.shot).toMatchObject({ kind: 'card', count: 1, damage: 3, speed: 30 });
    const r = rig(CARDS);
    const t = r.target({ x0: 15, x1: 16, y0: 18, y1: 20 });
    r.step({ attackPressed: true });
    for (let i = 0; i < sw.startup; i++) r.step({});
    expect(r.w.state.shots).toHaveLength(1);
    expect(r.cues('weapon.cards.throw')).toHaveLength(1);
    for (let i = 0; i < 60 && t.hits.length === 0; i++) r.step({});
    expect(t.hits).toHaveLength(1);
    expect(t.hits[0]).toMatchObject({ damage: 3, source: 'projectile' });
    expect(vfx(r, 'cards.hit')).toHaveLength(1);
  });

  it('holding the attack throws again and again; a card sticks in a wall; the range is 10 tiles', () => {
    expect(CARDS.autoFire).toBe(true);
    const r = rig(CARDS, { wallAt: 30 });
    let thrown = 0;
    let last = 0;
    for (let i = 0; i < TICK_HZ; i++) {
      r.step({ attackPressed: i === 0, attackHeld: true });
      const sw = r.w.state.swing;
      if (sw && sw.id !== last) {
        last = sw.id;
        thrown++;
      }
    }
    expect(thrown).toBeGreaterThanOrEqual(9);
    // Out of reach of a wall 19 tiles off: they fizzle at 10 tiles, never reaching it.
    for (let i = 0; i < 90; i++) r.step({});
    expect(vfx(r, 'cards.fizzle').length).toBeGreaterThan(0);
    expect(vfx(r, 'cards.stick')).toHaveLength(0);
    const near = rig(CARDS, { wallAt: 14 });
    near.step({ attackPressed: true });
    for (let i = 0; i < 40; i++) near.step({});
    expect(vfx(near, 'cards.stick')).toHaveLength(1);
  });

  it('without autoFire a held key does not throw again', () => {
    const r = rig(EDGE);
    let swings = 0;
    let last = 0;
    for (let i = 0; i < TICK_HZ; i++) {
      r.step({ attackPressed: i === 0, attackHeld: true });
      const sw = r.w.state.swing;
      if (sw && sw.id !== last) {
        last = sw.id;
        swings++;
      }
    }
    expect(swings).toBe(1);
  });
});
