/**
 * The bazaar weapons side by side (DESIGN_BIBLE §7.2, §3.4; the user, 2026-12-08: the Lantern Hammer, the Heartwood
 * Staff and the Razor Deck; 2026-12-11, the Diamondback Shotgun). Sustained single-target damage per second within
 * ±15% of the Edge's, computed from the data and measured on a dummy through the harness (sim ticks: hit-stop freezes
 * the sim for every weapon alike, so it is left out); the Hammer's 3× hit and its blast; the Staff's semi-homing
 * missile and Heartwood; the Cards' quick, held throws at full speed from the first; the Shotgun's fan of pellets and
 * its kick; pogo off surfaces at least the base 18; the cues each weapon emits.
 */
import { describe, expect, it } from 'vitest';
import bazaar from '../../src/content/bazaar/index.ts';
import { ardorOnHit, ARDOR } from '../../src/content/bazaar/weapons/ardor.ts';
import { CARDS } from '../../src/content/bazaar/weapons/cards.ts';
import { HAMMER, HAMMER_DAMAGE } from '../../src/content/bazaar/weapons/hammer.ts';
import { PELLET, SHOTGUN } from '../../src/content/bazaar/weapons/shotgun.ts';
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
const ALL = [HAMMER, SHOTGUN, CARDS, STAFF] as const;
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
  it('from the data: Edge 35.3, Hammer 40.0, Staff 32.7, Cards 36.0, Shotgun 37.9 (every pellet landing)', () => {
    expect(EDGE_DPS).toBeCloseTo(35.29, 1);
    expect(chainDps(HAMMER)).toBeCloseTo(40, 1);
    expect(chainDps(STAFF)).toBeCloseTo(32.73, 1);
    expect(chainDps(CARDS)).toBeCloseTo(36, 1);
    expect(chainDps(SHOTGUN)).toBeCloseTo(37.89, 1);
    expect(SHOTGUN.chain[0]!.damage).toBe(PELLET.count * PELLET.damage);
    for (const w of ALL) inBand(chainDps(w), EDGE_DPS, w.id);
  });

  it('measured on a dummy: each weapon within the band of the measured Edge', () => {
    const edge = measure(EDGE, 1.5);
    expect(Math.abs(edge - EDGE_DPS)).toBeLessThan(1.5);
    inBand(measure(HAMMER, 1.5), edge, 'hammer');
    inBand(measure(STAFF, 4), edge, 'staff');
    inBand(measure(CARDS, 4), edge, 'cards');
    inBand(measure(SHOTGUN, 2.5), edge, 'shotgun');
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
      'weapon.staff.swing', 'weapon.staff.throw', 'weapon.staff.hit', 'weapon.staff.stick', 'weapon.staff.fizzle', 'weapon.staff.clang', 'weapon.staff.ardor', 'weapon.staff.blast',
      'weapon.staff.grenade.throw', 'weapon.staff.grenade.bounce', 'weapon.staff.grenade.burst', 'weapon.staff.grenade.dud', 'weapon.staff.grenade.ready', 'weapon.staff.grenade.denied',
      'weapon.cards.swing', 'weapon.cards.throw', 'weapon.cards.hit', 'weapon.cards.stick', 'weapon.cards.fizzle', 'weapon.cards.clang',
      'weapon.shotgun.swing', 'weapon.shotgun.throw', 'weapon.shotgun.hit', 'weapon.shotgun.stick', 'weapon.shotgun.fizzle', 'weapon.shotgun.clang',
      'weapon.shotgun.cannon.charge', 'weapon.shotgun.cannon.fire', 'weapon.shotgun.cannon.hit', 'weapon.shotgun.cannon.blasthit',
      'weapon.shotgun.cannon.burst', 'weapon.shotgun.cannon.ready', 'weapon.shotgun.cannon.denied',
    ];
    for (const id of need) expect(reg.cue(id), id).toBeDefined();
  });

  it('the Hammer (Red Laser), the Staff (Stun Grenade), the Shotgun (Cannonball) and the Cards (Trump Card) have specials', () => {
    expect(STAFF.special).toBe('grenade');
    expect(CARDS.special).toBe('trump');
    expect(HAMMER.special).toBe('laser');
    expect(SHOTGUN.special).toBe('cannon');
    expect(EDGE.special).toBe('whirl');
  });

  it('the suits: ♠ Edge, ♣ Hammer, ♦ Shotgun, ♥ Staff; the Razor Deck is the Joker\'s', () => {
    expect([EDGE.suit, HAMMER.suit, SHOTGUN.suit, STAFF.suit, CARDS.suit]).toEqual(['S', 'C', 'D', 'H', 'joker']);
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
    const near = r.target({ x0: 14.4, x1: 14.8, y0: 18, y1: 20 }); // outside the box, inside the 2-tile blast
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
    expect(vfx(r, 'hammer.blast')[0]).toMatchObject({ dir: 2 });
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

describe('the Heartwood Staff: a straight lance of light that bursts where it ends', () => {
  it('looses one lance when its startup ends, at full speed, with no melee box', () => {
    const sw = STAFF.chain[0]!;
    expect(sw.box.w).toBe(0);
    expect(sw.shot).toMatchObject({ kind: 'bolt', count: 1, damage: 18, speed: 34 });
    expect(sw.shot!.homing).toBeUndefined();
    // The user, 2026-12-08: 3x slower (a 66-tick cycle, was 22) and 3x the damage (18, was 6).
    expect(swingTicks(sw)).toBe(66);
    const r = rig(STAFF);
    r.step({ attackPressed: true });
    expect(r.w.state.shots).toHaveLength(0);
    for (let i = 0; i < sw.startup; i++) r.step({});
    expect(r.w.state.shots).toHaveLength(1);
    expect(vfx(r, 'staff.shot')).toHaveLength(1);
    expect(r.cues('weapon.staff.throw')).toHaveLength(1);
    // The user, 2026-12-09: faster, and it does not curve: full speed from the first tick, the heading never changes.
    const m = r.w.state.shots[0]!;
    const a0 = m.a;
    for (let i = 0; i < 20; i++) r.step({});
    const m2 = r.w.state.shots[0]!;
    expect(Math.hypot(m2.vx, m2.vy)).toBeCloseTo(34, 3);
    expect(m2.a).toBe(a0);
  });

  it('hits the first enemy on its line for 18, and its blast hits a neighbour for 6 (not the struck one again)', () => {
    const r = rig(STAFF);
    const t = r.target({ x0: 16, x1: 17, y0: 17, y1: 20 });
    const side = r.target({ x0: 17.2, x1: 17.8, y0: 17, y1: 20 }); // just behind it, inside the 1.25-tile blast
    const far = r.target({ x0: 21, x1: 22, y0: 17, y1: 20 });
    r.step({ attackPressed: true });
    for (let i = 0; i < 120 && t.hits.length === 0; i++) r.step({});
    expect(t.hits).toHaveLength(1);
    expect(t.hits[0]).toMatchObject({ damage: 18, source: 'projectile' });
    expect(side.hits).toHaveLength(1);
    expect(side.hits[0]).toMatchObject({ damage: 6, source: 'ability' });
    expect(far.hits).toHaveLength(0);
    expect(r.w.state.shots).toHaveLength(0);
    expect(vfx(r, 'staff.hit')).toHaveLength(1);
    expect(vfx(r, 'staff.blast')).toHaveLength(1);
    expect(vfx(r, 'staff.blast')[0]).toMatchObject({ dir: 1.25 });
    expect(r.cues('weapon.staff.blast').filter((id) => id === 'weapon.staff.blast')).toHaveLength(1);
    expect(r.w.state.hitsLanded).toBe(2);
  });

  it('flies straight past an enemy off its line, and bursts in a wall', () => {
    const r = rig(STAFF, { wallAt: 16 });
    const high = r.target({ x0: 14, x1: 15, y0: 15.2, y1: 16 });
    r.step({ attackPressed: true });
    for (let i = 0; i < 220; i++) r.step({});
    expect(high.hits).toHaveLength(0);
    expect(vfx(r, 'staff.stick').length + vfx(r, 'staff.fizzle').length).toBeGreaterThan(0);
    expect(vfx(r, 'staff.blast')).toHaveLength(1);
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

  it('leaves straight at the cursor (and Nil turns to face it)', () => {
    expect(STAFF.chain[0]!.shot!.aimCursor).toBe(true);
    const r = rig(STAFF);
    // The cursor, in full-grid tiles: 8 ahead and 5 up from the floor.
    const aim = { aimX: FRAME + 18.5, aimY: FRAME + 15 };
    r.step({ attackPressed: true, ...aim });
    let near = 99;
    for (let i = 0; i < 60; i++) {
      r.step({ ...aim });
      for (const m of r.w.state.shots) near = Math.min(near, Math.hypot(m.x - aim.aimX, m.y - aim.aimY));
    }
    expect(near).toBeLessThan(0.5);
    // A cursor behind him: he faces it, and the lance goes there.
    const b = rig(STAFF);
    b.step({ attackPressed: true, aimX: FRAME + 4, aimY: FRAME + 16 });
    expect(b.p.facing).toBe(-1);
    let nb = 99;
    for (let i = 0; i < 60; i++) {
      b.step({ aimX: FRAME + 4, aimY: FRAME + 16 });
      for (const m of b.w.state.shots) nb = Math.min(nb, Math.hypot(m.x - (FRAME + 4), m.y - (FRAME + 16)));
    }
    expect(nb).toBeLessThan(0.5);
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
  it('flicks one card when its startup ends; 3 damage, 26 tiles/s, a 10-tick cycle at full spin', () => {
    const sw = CARDS.chain[0]!;
    expect(swingTicks(sw)).toBe(10);
    expect(sw.shot).toMatchObject({ kind: 'card', count: 1, damage: 3, speed: 26 });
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

  it('starts at full speed (the user, 2026-12-11): held, every throw is the 10-tick cycle from the first card', () => {
    expect(CARDS.autoFire).toBe(true);
    const r = rig(CARDS);
    const stamps: number[] = [];
    let last = 0;
    for (let i = 0; i < TICK_HZ * 2; i++) {
      r.step({ attackPressed: i === 0, attackHeld: true });
      const sw = r.w.state.swing;
      if (sw && sw.id !== last) {
        last = sw.id;
        stamps.push(i);
        expect(sw.total).toBe(10);
      }
    }
    const gaps = stamps.slice(1).map((v, i) => v - stamps[i]!);
    expect(gaps.length).toBeGreaterThan(20);
    expect(gaps.every((g) => g === 10)).toBe(true);
    // Let go and press again: still the full-speed cycle.
    for (let i = 0; i < 80; i++) r.step({});
    r.step({ attackPressed: true, attackHeld: true });
    expect(r.w.state.swing!.total).toBe(10);
  });

  it('the stream scatters a few degrees and the cards curve, either way, the same every run', () => {
    const run = (): { a: number; turn: number }[] => {
      const r = rig(CARDS);
      const out: { a: number; turn: number }[] = [];
      for (let i = 0; i < 200; i++) {
        r.step({ attackPressed: i === 0, attackHeld: true });
        for (const sh of r.w.state.shots) if (sh.t === 1 && !out.some((o) => o.turn === sh.turn)) out.push({ a: sh.a, turn: sh.turn });
      }
      return out;
    };
    const a = run();
    expect(a.length).toBeGreaterThan(8);
    expect(Math.max(...a.map((o) => o.a)) - Math.min(...a.map((o) => o.a))).toBeGreaterThan(0.03);
    expect(Math.max(...a.map((o) => o.a))).toBeLessThan(0.1);
    expect(a.some((o) => o.turn > 0.3) && a.some((o) => o.turn < -0.3)).toBe(true);
    expect(Math.max(...a.map((o) => Math.abs(o.turn)))).toBeLessThanOrEqual(1.3);
    expect(run()).toEqual(a);
  });

  it('aims at the cursor: the card leaves toward it, up or down the screen, and Nil faces it', () => {
    expect(CARDS.chain[0]!.shot!.aimCursor).toBe(true);
    for (const [dx, dy] of [[8, -6], [-8, -3]] as const) {
      const r = rig(CARDS);
      const x = FRAME + 10.5 + dx;
      const y = FRAME + 20 + dy;
      r.step({ attackPressed: true, aimX: x, aimY: y });
      for (let i = 0; i < CARDS.chain[0]!.startup + 1; i++) r.step({ aimX: x, aimY: y });
      const c = r.w.state.shots[0]!;
      expect(Math.sign(c.vx)).toBe(Math.sign(dx));
      expect(Math.sign(c.vy)).toBe(Math.sign(dy));
      expect(r.p.facing).toBe(dx > 0 ? 1 : -1);
    }
  });

  it('a card sticks in stone, and one that curves into the floor sticks there; the range is about 11 tiles', () => {
    const near = rig(CARDS, { wallAt: 14 });
    near.step({ attackPressed: true });
    for (let i = 0; i < 40; i++) near.step({});
    expect(vfx(near, 'cards.stick')).toHaveLength(1);
    const far = rig(CARDS, { wallAt: 38 });
    far.step({ attackPressed: true });
    for (let i = 0; i < 90; i++) far.step({});
    expect(vfx(far, 'cards.fizzle').length + vfx(far, 'cards.stick').length).toBe(1);
    expect(CARDS.chain[0]!.shot!.speed * (CARDS.chain[0]!.shot!.life / TICK_HZ)).toBeGreaterThan(10);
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
