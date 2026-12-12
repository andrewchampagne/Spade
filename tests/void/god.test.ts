/**
 * The God of Spades and his Hellfire (VOID stream; DESIGN_BIBLE §15.2; the user, 2026-12-08: "hell fire 5 of them each
 * separated by a .7 second window, and itll be randomly near the player", each shown first as an outline). The room is
 * the real GOD card: its grid inside the solid 2-tile frame (the slab, the chute and its gold gates).
 */
import { describe, expect, it } from 'vitest';
import core from '../../src/content/core/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import voidPack from '../../src/content/void/index.ts';
import { dealAttack, GOD, GOD_ATTACKS, GOD_DEF, GOD_DECK, platform, type GodState } from '../../src/content/void/god.ts';
import { HELLFIRE, PYRE, volleyEnd, type VolleyState } from '../../src/content/void/hazards.ts';
import { VOID_LEVELS } from '../../src/content/void/levels.ts';
import { ARENA_X0, ARENA_X1, CEILING, FRAME, full, SLAB_TOP, TABLE } from '../../src/content/void/spec.ts';
import { parseCard } from '../../src/sim/cards.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { windupOf, type BossRun } from '../../src/sim/level/boss.ts';
import { buildLevel } from '../../src/sim/level/build.ts';
import { validateLevel } from '../../src/sim/level/validate.ts';
import { BOSS } from '../../src/sim/tuning.ts';
import { actorRig, type ActorRig } from '../helpers/actor.ts';

const GOD_LEVEL = VOID_LEVELS.find((l) => l.id === 'GOD')!;
/** The GOD card's whole map: its grid inside a solid frame `FRAME` tiles thick. */
const GRID = (() => {
  const wall = '#'.repeat(GOD_LEVEL.grid[0]!.length + 2 * FRAME);
  const side = '#'.repeat(FRAME);
  return [...Array<string>(FRAME).fill(wall), ...GOD_LEVEL.grid.map((r) => side + r + side), ...Array<string>(FRAME).fill(wall)];
})();
const machine = (a: ActorRecord): BossRun => (a as unknown as { boss: BossRun }).boss;
const st = (a: ActorRecord): GodState => a.state as GodState;
const gateShut = (r: ActorRig): boolean => r.map.solid(full(TABLE.chute.x0), full(TABLE.chute.gateRow));

function rig(opts: { seed?: number; nil?: { x: number; y: number }; iframes?: number; invulnerable?: boolean; tier?: 0 | 1 | 2 } = {}) {
  const r = actorRig({
    grid: GRID, packs: [voidPack], seed: opts.seed ?? 7, nil: opts.nil ?? { x: full(20) + 0.5, y: SLAB_TOP },
    ...(opts.iframes !== undefined ? { iframes: opts.iframes } : {}), ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
  });
  r.nil.invulnerable = opts.invulnerable ?? false;
  return r;
}
/** The God where the level places him, and the stage manager in the sealed abyss. */
function withGod(r: ActorRig): ActorRecord {
  r.spawn('god-stage', full(TABLE.stage.x) + 0.5, full(TABLE.stage.y) + 1);
  return r.spawn('god', full(TABLE.god.x) + 0.5, full(TABLE.god.upY));
}
function until(r: ActorRig, pred: () => boolean, max = 12000): number {
  let n = 0;
  while (!pred() && n < max) {
    r.step();
    n++;
  }
  if (n >= max) throw new Error('[god.test] condition never held');
  return n;
}
const inAttack = (god: ActorRecord, id: string, stage: string, t = 0) => (): boolean => {
  const m = machine(god);
  return m.attack?.id === id && m.stage === stage && m.t >= t;
};
/** Knocks him past `frac` of his HP with one hit and waits out the roar. */
function toPhase(r: ActorRig, god: ActorRecord, frac: number): void {
  if (machine(god).stage === 'intro') r.step(BOSS.introTicks + 2);
  god.hp = Math.floor(god.maxHp * frac) + 5;
  r.hit(god, { damage: 10 });
  r.step(BOSS.roarTicks + 4);
}

describe('the God of Spades: the rules (BIBLE §14, §15.2)', () => {
  it('has 2700 HP, phases at 66% and 33%, and every windup at least 54 ticks (the Deal 0.8 s)', () => {
    expect(GOD_DEF.hp).toBe(BOSS.hp['god']);
    expect(GOD_DEF.hp).toBe(2700);
    expect(GOD_DEF.phases.map((p) => p.at)).toEqual([1, 0.66, 0.33]);
    for (const a of Object.values(GOD_ATTACKS)) expect(windupOf(a), a.id).toBeGreaterThanOrEqual(BOSS.minWindup);
    for (const id of ['clubs', 'spades', 'diamonds', 'hearts', 'lunge', 'fan', 'slam']) expect(GOD_ATTACKS[id]!.windup).toBe(GOD.dealTell);
    expect(GOD.dealTell).toBe(96);
    expect(GOD_DEF.contactDamage).toBe(0);
    // Void HP is fixed: no tier multiplier.
    for (const tier of [0, 1, 2] as const) expect(withGod(rig({ tier })).maxHp).toBe(2700);
  });

  it('glints on the first tick of every windup', () => {
    const r = rig({ invulnerable: true });
    const god = withGod(r);
    const starts: number[] = [];
    let last = '';
    r.step(6000, (t) => {
      const m = machine(god);
      if (m.stage === 'windup' && last !== 'windup') starts.push(t);
      last = m.stage;
    });
    expect(starts.length).toBeGreaterThan(6);
    const glints = new Set(r.of('glint').filter((e) => e.actor === god.uid).map((e) => e.tick));
    for (const t of starts) expect(glints.has(t) || glints.has(t - 1), `windup at ${t}`).toBe(true);
  });

  it('deals from a seeded shuffle of the 39-card deck; each card names its attack', () => {
    expect(GOD_DECK.length).toBe(39);
    expect(dealAttack({ suit: 'S', rank: 11 })).toBe('lunge');
    expect(dealAttack({ suit: 'S', rank: 12 })).toBe('fan');
    expect(dealAttack({ suit: 'S', rank: 13 })).toBe('slam');
    expect(dealAttack({ suit: 'C', rank: 4 })).toBe('clubs');
    expect(dealAttack({ suit: 'S', rank: 9 })).toBe('spades');
    expect(dealAttack({ suit: 'D', rank: 2 })).toBe('diamonds');
    expect(dealAttack({ suit: 'H', rank: 10 })).toBe('hearts');
    const draws = (seed: number): string[] => {
      const r = rig({ seed, invulnerable: true });
      const god = withGod(r);
      const out: string[] = [];
      let last = '';
      r.step(5000, () => {
        const m = machine(god);
        const d = st(god).drawn;
        if (m.stage === 'windup' && last !== 'windup' && d) out.push(`${d.rank}${d.suit}`);
        last = m.stage;
      });
      return out;
    };
    const a = draws(7);
    expect(a.length).toBeGreaterThan(3);
    expect(draws(7)).toEqual(a);
    expect(draws(8)).not.toEqual(a);
  });

  it('phase 1 casts Hellfire every third beat, phase 2 every other', () => {
    const r = rig({ invulnerable: true });
    const god = withGod(r);
    const beats: string[] = [];
    let last = '';
    const record = (): void => {
      const m = machine(god);
      if (m.stage === 'windup' && last !== 'windup') beats.push(m.attack!.id);
      last = m.stage;
    };
    r.step(7000, record);
    expect(beats.slice(0, 6).map((b) => b === 'hellfire')).toEqual([false, false, true, false, false, true]);
    toPhase(r, god, 0.66);
    expect(st(god).phase).toBe(2);
    beats.length = 0;
    r.step(6000, record);
    const fire = beats.slice(0, 6).map((b) => b === 'hellfire');
    expect(fire.filter(Boolean).length).toBe(3);
    for (let i = 1; i < fire.length; i++) expect(fire[i]).not.toBe(fire[i - 1]);
  });

  it('is deterministic for a seed', () => {
    const run = (seed: number): number => {
      const r = rig({ seed, iframes: 0 });
      withGod(r);
      r.step(4000, (t) => void (r.nil.x = full(33) + Math.sin(t / 150) * 20));
      return r.hash();
    };
    expect(run(11)).toBe(run(11));
    expect(run(11)).not.toBe(run(12));
  });
});

describe('the stalk (the user, 2026-12-12: "more fluid and quick, like fighting a queen assassin but a little slower")', () => {
  /** Runs the fight `ticks` with Nil pacing the slab, recording where he is and what he plays. */
  function watch(seed: number, ticks: number) {
    const r = rig({ seed, invulnerable: true });
    const god = withGod(r);
    const xs: number[] = [];
    const anims = new Set<string>();
    const windups: number[][] = [];
    let cur: number[] | null = null;
    r.step(ticks, (t) => {
      r.nil.x = full(33) + Math.sin(t / 180) * 22;
      xs.push(god.x);
      anims.add(god.anim);
      const m = machine(god);
      if (m.stage === 'windup' && m.attack?.id !== 'reveal') (cur ??= []).push(god.x);
      else if (cur) {
        windups.push(cur);
        cur = null;
      }
    });
    return { r, god, xs, anims, windups };
  }

  it('moves perch to perch between beats, swooping and blinking, inside the walls', () => {
    const { r, xs, anims } = watch(5, 4000);
    const K = GOD.stalk;
    for (const x of xs) {
      expect(x).toBeGreaterThanOrEqual(ARENA_X0 + K.margin - 0.05);
      expect(x).toBeLessThanOrEqual(ARENA_X1 - K.margin + 0.05);
    }
    // He covers ground: far more than the old lean-after-Nil drift.
    const travel = xs.slice(1).reduce((a, x, i) => a + Math.abs(x - xs[i]!), 0);
    expect(travel).toBeGreaterThan(60);
    expect(anims.has('swoop')).toBe(true);
    expect(anims.has('blinkOut') && anims.has('blinkIn')).toBe(true);
    expect(r.events.filter((e) => e.kind === 'vfx' && e.id === 'void.god.blink').length).toBeGreaterThanOrEqual(2);
  });

  it('swoops no faster than his cap, a little slower than a Queen', () => {
    const { xs } = watch(9, 3000);
    // A blink is a jump; every other tick's step stays under the swoop's peak (with the arc and rounding).
    const steps = xs.slice(1).map((x, i) => Math.abs(x - xs[i]!) * 120).filter((v) => v < 200);
    expect(Math.max(...steps)).toBeLessThanOrEqual(GOD.stalk.speed * 1.15);
    expect(GOD.stalk.speed).toBeLessThan(32);
  });

  it('holds still through every windup (a fair point to read the tell from)', () => {
    const { windups } = watch(3, 4000);
    expect(windups.length).toBeGreaterThan(3);
    for (const w of windups) expect(Math.max(...w) - Math.min(...w)).toBeLessThan(0.35);
  });
});

describe('Hellfire: five Chaos geysers near Nil (the user, 2026-12-08)', () => {
  it('marks five beams 0.7 s apart, each within 3.5 tiles of Nil, each erupting 0.9 s after its outline', () => {
    expect(HELLFIRE.count).toBe(5);
    expect(HELLFIRE.every).toBe(84);
    const r = rig({ invulnerable: true });
    const v = r.spawn('god-hellfire', full(33) + 0.5, 10);
    const nilXs = [12.5, 22.5, 30.5, 44.5, 60.5];
    for (const x of nilXs) {
      r.nil.x = x;
      r.step(HELLFIRE.every);
    }
    const s = v.state as VolleyState;
    expect(s.beams.length).toBe(5);
    s.beams.forEach((b, i) => {
      expect(b.t0).toBe(i * HELLFIRE.every);
      expect(Math.abs(b.x - nilXs[i]!)).toBeLessThanOrEqual(HELLFIRE.near + 1e-9);
      expect(b.x).toBeGreaterThanOrEqual(ARENA_X0 + HELLFIRE.halfWidth);
      expect(b.x).toBeLessThanOrEqual(ARENA_X1 - HELLFIRE.halfWidth);
      // The column runs from the gilt ceiling down to the slab under Nil.
      expect(b.top).toBe(CEILING);
      expect(b.base).toBe(SLAB_TOP);
    });
    const marks = r.events.filter((e) => e.kind === 'cue' && e.id === 'boss.god.hellfire.mark').map((e) => e.tick);
    expect(marks).toEqual([0, 1, 2, 3, 4].map((i) => i * HELLFIRE.every));
    r.step(volleyEnd());
    const erupts = r.events.filter((e) => e.kind === 'cue' && e.id === 'boss.god.hellfire.erupt').map((e) => e.tick);
    expect(erupts).toEqual(marks.map((t) => t + HELLFIRE.tele));
    expect(v.dead).toBe(true);
  });

  it('is harmless as an outline and burns once it erupts', () => {
    const r = rig({ iframes: 0 });
    const v = r.spawn('god-hellfire', full(33) + 0.5, 10);
    r.step(1);
    const b = (v.state as VolleyState).beams[0]!;
    r.nil.x = b.x;
    r.step(HELLFIRE.tele - 2);
    expect(r.nilHits.length).toBe(0);
    r.step(6);
    expect(r.nilHits.length).toBeGreaterThan(0);
    expect(r.nilHits[0]!.tick).toBeGreaterThanOrEqual(HELLFIRE.tele);
    expect(r.nilHits[0]!.hearts).toBe(HELLFIRE.damage);
  });

  it('erupts from the ceiling while the Flip holds', () => {
    const r = rig({ invulnerable: true, nil: { x: full(30) + 0.5, y: CEILING + 1.3 } });
    const v = r.spawn('god-hellfire-down', full(33) + 0.5, 10);
    r.step(1);
    expect((v.state as VolleyState).down).toBe(true);
    expect(r.events.find((e) => e.kind === 'cue' && e.id === 'boss.god.hellfire.mark')).toMatchObject({ y: CEILING });
  });
});

describe('the Flip, the Last Hand and the fall', () => {
  it('phase 2 warns 1.5 s before gravity turns, and throws spade blades', () => {
    const r = rig({ invulnerable: true });
    const god = withGod(r);
    toPhase(r, god, 0.66);
    until(r, () => st(god).warn > 0);
    const warnAt = r.tick;
    expect(r.events.some((e) => e.kind === 'cue' && e.id === 'boss.god.flip.warn' && e.tick >= warnAt - 1)).toBe(true);
    expect(st(god).inverted).toBe(false);
    until(r, () => st(god).inverted);
    expect(r.tick - warnAt).toBeGreaterThanOrEqual(GOD.flipWarn - 1);
    expect(r.events.some((e) => e.kind === 'vfx' && e.id === 'void.god.flip')).toBe(true);
    until(r, () => r.sys.projectiles.list.some((p) => p.spec.sprite === 'god-blade'), GOD.bladeEvery * 3);
  });

  it('phase 3 deals five one-way card platforms, kindles the slab and wards him until a card is revealed', () => {
    const r = rig({ iframes: 0 });
    const god = withGod(r);
    toPhase(r, god, 0.33);
    expect(st(god).phase).toBe(3);
    expect(st(god).dealt).toBe(true);
    for (let k = 0; k < 5; k++) {
      const c = platform(k);
      for (let x = c.x0; x < c.x1; x++) expect(r.map.oneWay(x, c.y), `card ${k} at ${x}`).toBe(true);
    }
    expect(r.sys.list.some((a) => a.defId === 'god-pyre' && !a.dead)).toBe(true);
    // Warded while no card is open: the hit does nothing.
    const hp = god.hp;
    if (!st(god).open) {
      r.hit(god, { damage: 25 });
      expect(god.hp).toBe(hp);
      expect(r.events.some((e) => e.kind === 'vfx' && e.id === 'void.god.ward')).toBe(true);
    }
    // Open while he reaches through the revealed card.
    until(r, () => st(god).open);
    r.hit(god, { damage: 25 });
    expect(god.hp).toBe(hp - 25);
    // The slab burns after its kindling: Nil on it is scorched and tossed up.
    r.nil.x = full(10) + 0.5;
    r.nil.y = SLAB_TOP;
    r.nil.onGround = true;
    r.step(PYRE.kindle + 4);
    expect(r.nilHits.some((h) => h.hearts === PYRE.damage)).toBe(true);
    expect(r.pushes.some((p) => p.vy === PYRE.hop && p.ticks === PYRE.hopTicks)).toBe(true);
  });

  it('the Ace of Spades sweeps the whole arena but its safe card', () => {
    const run = (onSafe: boolean): { hearts: number[]; safe: number } => {
      const r = rig({ iframes: 0 });
      const god = withGod(r);
      toPhase(r, god, 0.33);
      until(r, inAttack(god, 'ace', 'windup', 2));
      const safe = st(god).safe;
      const k = onSafe ? safe : (safe + 2) % 5;
      const c = platform(k);
      r.nil.x = (c.x0 + c.x1) / 2;
      r.nil.y = c.y;
      r.nil.onGround = true;
      until(r, inAttack(god, 'ace', 'active'));
      const from = r.nilHits.length;
      r.step(GOD_ATTACKS['ace']!.active + 2);
      return { hearts: r.nilHits.slice(from).map((h) => h.hearts), safe };
    };
    const safe = run(true);
    expect(safe.safe).toBeGreaterThanOrEqual(0);
    expect(safe.hearts).toEqual([]);
    const caught = run(false);
    expect(caught.hearts).toContain(GOD_ATTACKS['ace']!.damage);
    expect(GOD_ATTACKS['ace']!.damage).toBe(2);
  });

  it('keeps the exit chute shut until he falls, then opens it', () => {
    const r = rig({ invulnerable: true });
    const god = withGod(r);
    r.step(BOSS.introTicks + 2);
    expect(gateShut(r)).toBe(true);
    god.hp = 5;
    r.hit(god, { damage: 10 });
    expect(gateShut(r)).toBe(false);
    for (let x = TABLE.chute.x0; x <= TABLE.chute.x1; x++) expect(r.map.solid(full(x), full(TABLE.chute.gateRow))).toBe(false);
    expect(r.events.some((e) => e.kind === 'vfx' && e.id === 'void.god.fall')).toBe(true);
  });
});

describe('the Void levels (card layout)', () => {
  const reg = createRegistry([core, voidPack]);
  it.each(VOID_LEVELS.map((l) => [l.id, l] as const))('%s builds and validates', (id, def) => {
    const built = buildLevel(def, parseCard(id));
    const report = validateLevel(built, reg);
    expect(report.errors).toEqual([]);
    expect(report.ok).toBe(true);
  });

  it('the three chambers stand on one flat floor across the card (the user, 2026-12-08: "flat but with the textures")', () => {
    for (const id of ['V-BISHOP', 'V-CULTIST', 'V-HORROR']) {
      const g = VOID_LEVELS.find((l) => l.id === id)!.grid;
      const floorRows = g.filter((row) => /^[#!]+\.*$/.test(row)).length;
      expect(floorRows, id).toBe(2);
      expect(g.slice(0, -2).every((row) => !row.includes('#')), id).toBe(true);
    }
  });

});
