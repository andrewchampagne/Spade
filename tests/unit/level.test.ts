import { describe, expect, it } from 'vitest';
import core from '../../src/content/core/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { Rng } from '../../src/core/rng.ts';
import type { CardId, LevelDef } from '../../src/schema/index.ts';
import { allSuitedCards, parseCard } from '../../src/sim/cards.ts';
import { BLOB_MASKS, blobIndex } from '../../src/sim/level/blob.ts';
import { buildLevel, FRAME, type BuiltLevel } from '../../src/sim/level/build.ts';
import { SEAL_SPREAD, sealSpreadErrors } from '../../src/sim/level/pips.ts';
import { defaultSpawnRng, MOB, spawnRng } from '../../src/sim/level/roll.ts';
import { airCells, bucketFor, layoutFor, SIZE_BUCKETS } from '../../src/sim/level/size.ts';
import { rollThreat, themeErrors, validateLevel } from '../../src/sim/level/validate.ts';
import { T } from '../../src/sim/platformer/tilemap.ts';

const reg = createRegistry([core]);
const ALL: CardId[] = [...allSuitedCards(), 'JK1', 'JK2', 'RULES', 'V-BISHOP', 'V-CULTIST', 'V-HORROR', 'GOD'];

/**
 * A hand-written free 2♣ (24×14 grid) the tests break in different ways: 'S' over a shelf (seal 1 on it), a drop to
 * the floor, seal 2 to the west, the 'E' index gate to the east (its doorway x 19–21, rows 9–12, over the floor).
 */
function twoC(): string[] {
  const rows = new Array<string>(14).fill('........................');
  rows[1] = '.S......................';
  rows[3] = '..........P.............';
  rows[4] = '#############...........';
  rows[5] = '#############...........';
  rows[12] = '.....P..............E...';
  rows[13] = '########################';
  return rows;
}
const def = (grid: string[], extra: Partial<LevelDef> = {}): LevelDef => ({ id: '2C', name: 'Fixture', grid, legend: { m: 'lantern-monk', z: 'zorp' }, ...extra });
const check = (d: LevelDef, card = '2C') => validateLevel(buildLevel(d, parseCard(card)), reg);
const set = (rows: string[], x: number, y: number, ch: string): void => {
  rows[y] = rows[y]!.slice(0, x) + ch + rows[y]!.slice(x + 1);
};
/** A Joker-sized (card layout, 50×34 interior) open box. */
const jokerBox = (): string[] => new Array<string>(34).fill('.'.repeat(50));
/** What a build rolled: each entity (id, cell, role, facing) and each arena's waves. */
const rollSig = (b: BuiltLevel): string =>
  JSON.stringify([b.entities.map((e) => [e.id, e.x, e.y, e.props['role'] ?? '', e.props['facing'] ?? '']), b.arenas.map((a) => a.waves)]);

describe('builder (ARCHITECTURE §5.3)', () => {
  it('sizes card layouts by kind (frame included) and free layouts by their grid (bound included)', () => {
    const size = (id: string): [number, number] => {
      const b = buildLevel(reg.level(id as CardId), parseCard(id));
      return [b.w, b.h];
    };
    expect(size('JK2')).toEqual([54, 38]);
    expect(size('RULES')).toEqual([27, 37]);
    expect(size('GOD')).toEqual([70, 50]);
    expect(size('V-BISHOP')).toEqual([70, 50]);
    // Free: the grid plus the 2-tile bound.
    expect(size('4C')).toEqual([48 + 4, 28 + 4]);
    const b = buildLevel(def(twoC()), parseCard('2C'));
    expect([b.layout, b.iw, b.ih, b.w, b.h]).toEqual(['free', 24, 14, 28, 18]);
    expect(layoutFor('number')).toBe('free');
    expect(layoutFor('face')).toBe('free');
    expect(layoutFor('ace')).toBe('free');
    for (const k of ['joker', 'void', 'god', 'rules'] as const) expect(layoutFor(k)).toBe('card');
  });

  it('card layout is unchanged: the gilt frame, both nooks cleared even when the grid fills them (and the validator complains)', () => {
    const grid = jokerBox();
    grid[0] = '###' + '.'.repeat(47);
    grid[33] = '.'.repeat(47) + '###';
    const b = buildLevel({ id: 'JK1', name: 'Card fixture', grid, legend: {}, test: true }, parseCard('JK1'));
    expect(b.layout).toBe('card');
    expect([b.w, b.h]).toEqual([54, 38]);
    expect(b.start).toEqual({ x: FRAME, y: FRAME, w: 3, h: 4 });
    expect(b.exit).toEqual({ x: FRAME + 47, y: FRAME + 30, w: 3, h: 4 });
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 3; x++) {
        expect(b.map.get(FRAME + x, FRAME + y)).toBe(T.Empty);
        expect(b.map.get(FRAME + 47 + x, FRAME + 30 + y)).toBe(T.Empty);
      }
    for (const [x, y] of [[0, 0], [1, 20], [53, 37], [30, 36]] as const) expect(b.map.get(x, y)).toBe(T.Frame);
    expect(b.spawn).toEqual({ x: FRAME + 1.5, y: FRAME + 34 });
    expect(validateLevel(b, reg).errors.filter((e) => e.startsWith('nook'))).toHaveLength(6);
  });

  it("rejects 'S' and 'E' in a card layout", () => {
    const grid = jokerBox();
    set(grid, 10, 5, 'S');
    set(grid, 20, 33, 'E');
    const errs = buildLevel({ id: 'JK1', name: 'Card fixture', grid, legend: {}, test: true }, parseCard('JK1')).errors.join();
    expect(errs).toMatch(/'S' at \(10,5\) is for free layouts/);
    expect(errs).toMatch(/'E' at \(20,33\) is for free layouts/);
  });

  it("free: 'S' is the start, 'E' the bottom-centre of the 3×4 index gate; nothing is carved", () => {
    const b = buildLevel(def(twoC()), parseCard('2C'));
    expect(b.errors).toEqual([]);
    expect(b.spawn).toEqual({ x: FRAME + 1.5, y: FRAME + 4 });
    expect(b.dropIn.y).toBeCloseTo(FRAME + 1.35, 5); // 3 above the floor, clamped under the bound
    expect(b.start).toEqual({ x: FRAME, y: FRAME - 1, w: 3, h: 4 });
    expect(b.exit).toEqual({ x: FRAME + 19, y: FRAME + 9, w: 3, h: 4 });
    expect(b.map.get(FRAME, FRAME + 4)).toBe(T.Solid); // under the start: not carved
    expect(b.map.get(FRAME + 1, FRAME + 1)).toBe(T.Empty);
    expect(b.backwall[(FRAME + 1) * b.w + FRAME + 1]).toBe(1);
    for (const [x, y] of [[0, 0], [1, 9], [27, 17], [FRAME + 24, 5]] as const) expect(b.map.get(x, y)).toBe(T.Frame);
  });

  it("free: 'S'/'E' errors (count, a blocked doorway, no floor under it, a ragged grid)", () => {
    const errs = (grid: string[]): string => buildLevel(def(grid), parseCard('2C')).errors.join(' | ');
    const noS = twoC();
    set(noS, 1, 1, '.');
    expect(errs(noS)).toMatch(/exactly one 'S'.*found 0/);
    const twoE = twoC();
    set(twoE, 8, 12, 'E');
    expect(errs(twoE)).toMatch(/exactly one 'E'.*found 2/);
    const blocked = twoC();
    set(blocked, 20, 10, '#');
    expect(errs(blocked)).toMatch(/doorway over 'E' at \(20,12\) needs its 3×4 cells clear \(1 blocked\)/);
    const floating = twoC();
    set(floating, 20, 12, '.');
    set(floating, 20, 10, 'E');
    expect(errs(floating)).toMatch(/needs floor under all 3 cells \(3 open\)/);
    const ragged = twoC();
    ragged[6] = '.....';
    expect(errs(ragged)).toMatch(/row 6 has 5 columns; row 0 has 24/);
  });

  it('puts a legend entity on the air cell it was written in; P is always a seal', () => {
    const grid = twoC();
    set(grid, 14, 3, 'm');
    const b = buildLevel(def(grid), parseCard('2C'));
    const monk = b.entities.find((e) => e.id === 'lantern-monk')!;
    expect([monk.x, monk.y]).toEqual([14 + FRAME, 3 + FRAME]);
    expect(b.map.get(monk.x, monk.y)).toBe(T.Empty);
    expect(b.backwall[monk.y * b.w + monk.x]).toBe(1);
    expect(b.seals.map((s) => s.kind)).toEqual(['seal', 'seal']);
  });

  it("gives a glyph standing in open air (more ':' than '.' round it) no backwall (DIAMONDS Request #12)", () => {
    const rows = twoC().map((r) => r.replace(/\./g, ':'));
    set(rows, 8, 6, '|'); // a vine hanging in the sky
    set(rows, 8, 7, '|');
    set(rows, 3, 9, '.'); // an indoor pocket: its lantern keeps the wall behind it
    set(rows, 3, 8, '.');
    set(rows, 2, 9, '.');
    set(rows, 3, 10, 'm');
    set(rows, 3, 11, '.');
    set(rows, 2, 10, '.');
    set(rows, 4, 10, '.');
    const b = buildLevel(def(rows), parseCard('2C'));
    const bw = (x: number, y: number): number => b.backwall[(y + FRAME) * b.w + x + FRAME]!;
    expect(bw(1, 1)).toBe(0); // 'S'
    expect(bw(8, 6)).toBe(0); // the vine
    expect(bw(8, 7)).toBe(0);
    expect(bw(20, 12)).toBe(0); // 'E'
    expect(bw(3, 10)).toBe(1); // the lantern-monk indoors
    expect(bw(3, 9)).toBe(1); // '.' keeps its wall
    expect(bw(6, 6)).toBe(0); // ':' never had one
  });

  it('has the 47 blob masks', () => {
    expect(BLOB_MASKS).toHaveLength(47);
    expect(blobIndex(0)).toBe(0);
    expect(blobIndex(255)).toBe(46);
  });
});

describe('size buckets (DESIGN_BIBLE §5)', () => {
  it('maps ranks and kinds to buckets; card layouts have none', () => {
    const id = (c: string): string | undefined => bucketFor(parseCard(c))?.id;
    expect([id('2C'), id('4S'), id('5D'), id('7H'), id('8C'), id('10S'), id('QD'), id('AH')]).toEqual(['small', 'small', 'medium', 'medium', 'large', 'large', 'court', 'sanctum']);
    expect(bucketFor(parseCard('JK1'))).toBeNull();
    expect(bucketFor(parseCard('GOD'))).toBeNull();
    expect(SIZE_BUCKETS.large).toMatchObject({ maxW: 96, maxH: 60, minAir: 1100, maxAir: 1700 });
    expect(airCells(['#.%', '.=#'])).toBe(3);
  });

  it('checks the grid against its bucket (not for test levels)', () => {
    const dense = twoC();
    for (const y of [6, 7, 8]) dense[y] = '#'.repeat(24);
    expect(airCells(dense)).toBe(214);
    expect(check(def(dense, { shape: 'hollow' })).errors.join()).toMatch(/214 air cells outside the small bucket's 250–650/);
    const tiny = twoC().slice(0, 4).concat(['.....P..............E...', '########################']);
    expect(check(def(tiny.map((r) => r.slice(0, 22)), { shape: 'hollow' })).errors.join()).toMatch(/grid 22×6 is under the 20×12 minimum/);
    const wide = twoC().map((r) => r + '.'.repeat(30));
    expect(check(def(wide, { shape: 'hollow' })).errors.join()).toMatch(/grid 54×14 is over the small bucket's 48×36/);
    expect(check(def(twoC(), { test: true })).errors.join()).not.toMatch(/bucket|minimum/);
  });

  it('a non-test number level sets its shape', () => {
    expect(check(def(twoC())).errors.join()).toMatch(/sets its shape/);
    expect(check(def(twoC(), { shape: 'gallery' })).errors.join()).not.toMatch(/sets its shape/);
  });
});

describe('seal spread (DESIGN_BIBLE §5)', () => {
  it('every pair ≥ 5 apart and none within 6 of the start', () => {
    expect(sealSpreadErrors([[0, 0], [5, 0], [0, 5]], null)).toEqual([]);
    expect(sealSpreadErrors([[0, 0], [3, 3]], null)[0]).toMatch(/seals 1 \(0,0\) and 2 \(3,3\) are 4\.2 tiles apart/);
    expect(sealSpreadErrors([[6, 0]], [0, 0])).toEqual([]);
    expect(sealSpreadErrors([[5, 3]], [0, 0])[0]).toMatch(/within 6 tiles of the start/);
    expect(SEAL_SPREAD).toEqual({ apart: 5, fromStart: 6 });
  });

  it('the validator applies it to free levels', () => {
    const close = twoC();
    set(close, 5, 12, '.');
    set(close, 7, 3, 'P');
    expect(check(def(close, { test: true })).errors.join()).toMatch(/seals 1 \(7,3\) and 2 \(10,3\) are 3\.0 tiles apart/);
    const nearStart = twoC();
    set(nearStart, 10, 3, '.');
    set(nearStart, 4, 3, 'P');
    expect(check(def(nearStart, { test: true })).errors.join()).toMatch(/seal 1 at \(4,3\) is within 6 tiles of the start/);
  });
});

describe('validator (ARCHITECTURE §5.4)', () => {
  it('passes every graybox (all 54, RULES, the Void hand)', () => {
    for (const id of ALL) {
      const r = validateLevel(buildLevel(reg.level(id), parseCard(id)), reg);
      expect(r.errors, id).toEqual([]);
    }
  });

  it('passes the hand-written fixture, warning about fallback ids', () => {
    const grid = twoC();
    grid[12] = '..m..P..z...........E...';
    const r = check(def(grid, { test: true }));
    expect(r.errors).toEqual([]);
    expect(r.warnings.join()).not.toMatch(/lantern-monk/); // core registers the Monk since P2-T07
    expect(r.warnings.join()).toMatch(/zorp.*inert/);
  });

  it('fails broken fixtures', () => {
    const t = { test: true };
    const one = twoC();
    set(one, 5, 12, '.');
    expect(check(def(one, t)).errors.join()).toMatch(/1 seals/);
    const walled = twoC();
    walled[11] = '....###.................';
    walled[12] = '....#P#.............E...';
    expect(check(def(walled, t)).errors.join()).toMatch(/seal 2 .* unreachable/);
    // A pit beside the route: drop off the shelf into the 9-deep well left of the exit and never get out.
    const pit = twoC();
    for (let y = 4; y < 13; y++) pit[y] = pit[y]!.slice(0, 13) + '###.###' + pit[y]!.slice(20);
    pit[12] = '.....P.......###.###E...';
    expect(check(def(pit, t)).errors.join()).toMatch(/softlock|unreachable/);
  });

  it('checks roles for authored number cards: fixed ids and every role a mob slot may roll', () => {
    const grid = twoC();
    grid[12] = '..m..P..r...........E...';
    const r = check(def(grid, { shape: 'hollow', legend: { m: 'lantern-monk', r: { id: MOB, props: { role: 'crawler|ranged' } } } }));
    expect(r.errors.join()).toMatch(/lantern-monk.*not allowed at rank 2/);
    expect(r.errors.join()).toMatch(/mob at \(8,12\): 'ranged' is not allowed at rank 2/);
    const typo = check(def(grid, { test: true, legend: { m: 'lantern-monk', r: { id: MOB, props: { role: 'crawlr' } } } }));
    expect(typo.errors.join()).toMatch(/'crawlr' is not a role/);
  });

  it('wants at least half the enemies from mob slots (hazards and bosses aside)', () => {
    const grid = twoC();
    grid[12] = '..a..P..b...c.......E...';
    const legend = (n: number): LevelDef['legend'] => ({
      a: 'glowmite', b: n >= 1 ? { id: MOB, props: { role: 'crawler' } } : 'glowmite', c: n >= 2 ? { id: MOB, props: { role: 'crawler' } } : 'stalactite',
    });
    expect(check(def(grid, { shape: 'hollow', legend: legend(0) })).errors.join()).toMatch(/0 of 2 enemies are mob slots/);
    expect(check(def(grid, { shape: 'hollow', legend: legend(1) })).errors.join()).not.toMatch(/mob slots/);
    expect(check(def(grid, { shape: 'hollow', legend: legend(2) })).errors.join()).not.toMatch(/mob slots/);
  });

  it('checks the threat budget over the rolls of seeds 1–32: the mean ±15%, every roll ±35%', () => {
    const grid = twoC();
    const card = parseCard('2C');
    const crawl = { id: MOB, props: { role: 'crawler' } };
    grid[12] = '..a..P..a...a.......E...';
    const three = rollThreat(def(grid, { legend: { a: crawl } }), card, reg);
    expect(three).toMatchObject({ budget: 4, mean: 3, min: 3, max: 3 });
    expect(three.errors.join()).toMatch(/mean threat 3\.00 .* outside 4 ±15%/);
    grid[12] = '..a..P..a...a...a...E...';
    expect(rollThreat(def(grid, { legend: { a: crawl } }), card, reg).errors).toEqual([]);
    // One crawler fixed plus six 50% slots: the mean holds near 4 but some rolls fall outside ±35%.
    grid[12] = '..a..P..o.o.o.o.o.o.E...';
    const swingy = rollThreat(def(grid, { legend: { a: crawl, o: { id: MOB, props: { role: 'crawler', chance: 0.5 } } } }), card, reg);
    expect(swingy.min).toBeLessThan(2.6);
    expect(swingy.errors.join()).toMatch(/outside 4 ±35%/);
  });

  it('checks theme variety per suit: no shape on consecutive ranks; at least 6 shapes over nine', () => {
    expect(themeErrors('C', [{ rank: 2, shape: 'shaft' }, { rank: 3, shape: 'shaft' }])).toEqual(["C: ranks 2 and 3 share the shape 'shaft'"]);
    expect(themeErrors('C', [{ rank: 2, shape: 'shaft' }, { rank: 4, shape: 'shaft' }])).toEqual([]);
    const nine = (shapes: string[]) => shapes.map((shape, i) => ({ rank: i + 2, shape: shape as never }));
    expect(themeErrors('S', nine(['hollow', 'shaft', 'hollow', 'shaft', 'hollow', 'gallery', 'tower', 'gallery', 'tower']))).toEqual(['S: the nine number levels use 4 shapes (at least 6)']);
    expect(themeErrors('S', nine(['hollow', 'shaft', 'gallery', 'tower', 'warren', 'loop', 'hollow', 'shaft', 'gallery']))).toEqual([]);
  });
});

describe('rolled spawns (P2-T16.3, DESIGN_BIBLE §13.1)', () => {
  const card = parseCard('4C');
  const four = reg.level('4C');

  it('rolls mob slots into the suit roster: role, rolled, facing; set props pass through', () => {
    const grid = twoC();
    grid[12] = '..a..P..b...........E...';
    const legend = { a: { id: MOB, props: { role: 'crawler' } }, b: { id: MOB, props: { role: 'crawler', facing: -1, patrol: 3 } } };
    const b = buildLevel(def(grid, { legend }), parseCard('2C'));
    const [a, bb] = b.entities.filter((e) => e.props['rolled'] === true);
    expect(a).toMatchObject({ id: 'glowmite', props: { role: 'crawler', rolled: true } });
    expect([1, -1]).toContain(a!.props['facing']);
    expect(bb).toMatchObject({ id: 'glowmite', props: { role: 'crawler', rolled: true, facing: -1, patrol: 3 } });
    expect(bb!.props['chance']).toBeUndefined();
    // No suit (a Joker): the role placeholder stands.
    const jk = jokerBox();
    set(jk, 10, 33, 'a');
    const j = buildLevel({ id: 'JK1', name: 'x', grid: jk, legend, test: true }, parseCard('JK1'));
    expect(j.entities[0]).toMatchObject({ id: MOB, props: { role: 'crawler', rolled: true } });
    expect(reg.entityInfo(j.entities[0]!.id, j.entities[0]!.props)).toMatchObject({ kind: 'enemy', role: 'crawler', fallback: true });
  });

  it('is deterministic: the same seed (or none) gives the same level; different seeds differ', () => {
    expect(rollSig(buildLevel(four, card, { rng: spawnRng(7, '4C') }))).toBe(rollSig(buildLevel(four, card, { rng: spawnRng(7, '4C') })));
    expect(rollSig(buildLevel(four, card))).toBe(rollSig(buildLevel(four, card, { rng: defaultSpawnRng('4C') })));
    const sigs = new Set(Array.from({ length: 32 }, (_, i) => rollSig(buildLevel(four, card, { rng: spawnRng(i + 1, '4C') }))));
    expect(sigs.size).toBeGreaterThan(4);
    // A different card id is a different stream.
    expect(spawnRng(7, '4C').next()).not.toBe(spawnRng(7, '5C').next());
  });

  it('skips by chance: 0 never, 1 always, 0.5 sometimes (and a skipped wave spawn leaves the wave)', () => {
    const grid = twoC();
    grid[12] = '..n..P..y...h.......E...';
    const legend = {
      n: { id: MOB, props: { role: 'crawler', chance: 0 } },
      y: { id: MOB, props: { role: 'crawler', chance: 1 } },
      h: { id: MOB, props: { role: 'crawler', chance: 0.5 } },
    };
    const cells = new Set<string>();
    let halves = 0;
    for (let seed = 1; seed <= 32; seed++) {
      const b = buildLevel(def(grid, { legend }), parseCard('2C'), { rng: spawnRng(seed, '2C') });
      for (const e of b.entities) if (e.props['rolled']) cells.add(`${e.x - FRAME}`);
      if (b.entities.some((e) => e.x - FRAME === 12)) halves++;
      expect(b.entities.some((e) => e.x - FRAME === 8)).toBe(true);
      expect(b.entities.some((e) => e.x - FRAME === 2)).toBe(false);
    }
    expect(halves).toBeGreaterThan(4);
    expect(halves).toBeLessThan(28);
    // Waves: a 'mob' spawn rolls its enemy; a wave whose every spawn misses is dropped.
    const withArena = def(twoC(), {
      arenas: [{
        id: 'a', rect: { x: 0, y: 6, w: 24, h: 7 }, trigger: 'enter',
        waves: [[{ enemy: MOB, role: 'crawler|flitter', x: 10, y: 12 }], [{ enemy: MOB, role: 'crawler', x: 12, y: 12, chance: 0 }], [{ enemy: 'lantern-monk', x: 14, y: 12 }]],
      }],
    });
    const b = buildLevel(withArena, parseCard('2C'));
    expect(b.arenas[0]!.waves).toHaveLength(2);
    expect(['glowmite', 'sporeling', 'tallow-pilgrim', 'wisp']).toContain(b.arenas[0]!.waves[0]![0]!.enemy);
    expect(b.arenas[0]!.waves[1]![0]!.enemy).toBe('lantern-monk');
    expect(b.entities.filter((e) => e.from === 'wave').map((e) => e.wave)).toEqual([0, 1]);
  });

  it('a bearer slot must have chance 1 (the seal count is fixed)', () => {
    const grid = twoC();
    grid[12] = '..b..P..............E...';
    const b = buildLevel(def(grid, { legend: { b: { id: MOB, props: { role: 'crawler', bearer: true, chance: 0.5 } } } }), parseCard('2C'), { rng: new Rng(3) });
    expect(b.errors.join()).toMatch(/a bearer must have chance 1/);
    expect(b.seals.filter((s) => s.kind === 'bearer')).toHaveLength(1); // still placed
  });

  it('4♣ keeps its identity: 4 seals, two glowbloom bridges, a seal-locked 2-wave arena, an urn, mostly mob slots', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const b = buildLevel(four, card, { rng: spawnRng(seed, '4C') });
      expect(b.layout).toBe('free');
      expect(b.seals).toHaveLength(4);
      expect(b.bridgeGroups).toHaveLength(2);
      expect(b.arenas).toHaveLength(1);
      expect(b.arenas[0]!.trigger).toBe('seal');
      expect(b.arenas[0]!.waves).toHaveLength(2);
      expect(b.entities.some((e) => e.id === 'urn')).toBe(true);
      expect(b.entities.some((e) => e.id === 'lantern-monk' && e.from === 'legend')).toBe(true);
    }
    expect(four.shape).toBeDefined();
    expect(validateLevel(buildLevel(four, card), reg).errors).toEqual([]);
    expect(rollThreat(four, card, reg).errors).toEqual([]);
  });
});
