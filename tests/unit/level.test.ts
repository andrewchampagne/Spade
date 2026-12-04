import { describe, expect, it } from 'vitest';
import core from '../../src/content/core/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import type { CardId, LevelDef } from '../../src/schema/index.ts';
import { allSuitedCards, parseCard } from '../../src/sim/cards.ts';
import { BLOB_MASKS, blobIndex } from '../../src/sim/level/blob.ts';
import { buildLevel, FRAME } from '../../src/sim/level/build.ts';
import { validateLevel } from '../../src/sim/level/validate.ts';
import { T } from '../../src/sim/platformer/tilemap.ts';

const reg = createRegistry([core]);
const ALL: CardId[] = [...allSuitedCards(), 'JK1', 'JK2', 'RULES', 'V-BISHOP', 'V-CULTIST', 'V-HORROR', 'GOD'];

/** A hand-written 2♣ (11×17 interior) the tests break in different ways. */
function twoC(): string[] {
  const rows = new Array<string>(17).fill('...........');
  rows[4] = '########...';
  rows[5] = '########...';
  rows[3] = '.....P.....';
  rows[14] = '.....P.....';
  return rows;
}
const def = (grid: string[], extra: Partial<LevelDef> = {}): LevelDef => ({ id: '2C', name: 'Fixture', grid, legend: { m: 'lantern-monk', z: 'zorp' }, ...extra });
const check = (d: LevelDef, card = '2C') => validateLevel(buildLevel(d, parseCard(card)), reg);

describe('builder (ARCHITECTURE §5.3)', () => {
  it('sizes every kind (frame included) per DESIGN_BIBLE §5.1', () => {
    const size = (id: string): [number, number] => {
      const b = buildLevel(reg.level(id as CardId), parseCard(id));
      return [b.w, b.h];
    };
    expect(size('2C')).toEqual([15, 21]);
    expect(size('10H')).toEqual([46, 65]);
    expect(size('QD')).toEqual([70, 50]);
    expect(size('AS')).toEqual([31, 43]);
    expect(size('JK2')).toEqual([54, 38]);
    expect(size('RULES')).toEqual([27, 37]);
    expect(size('GOD')).toEqual([70, 50]);
  });

  it('clears both nooks even when the grid fills them (and the validator complains)', () => {
    const grid = twoC();
    grid[0] = '###........';
    grid[16] = '........###';
    const b = buildLevel(def(grid), parseCard('2C'));
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 3; x++) {
        expect(b.map.get(FRAME + x, FRAME + y)).toBe(T.Empty);
        expect(b.map.get(FRAME + 8 + x, FRAME + 13 + y)).toBe(T.Empty);
      }
    expect(validateLevel(b, reg).errors.filter((e) => e.startsWith('nook'))).toHaveLength(6);
  });

  it('puts a legend entity on the air cell it was written in; P is always a seal', () => {
    const grid = twoC();
    grid[3] = '.....P..m..';
    const b = buildLevel(def(grid), parseCard('2C'));
    const monk = b.entities.find((e) => e.id === 'lantern-monk')!;
    expect([monk.x, monk.y]).toEqual([8 + FRAME, 3 + FRAME]);
    expect(b.map.get(monk.x, monk.y)).toBe(T.Empty);
    expect(b.backwall[monk.y * b.w + monk.x]).toBe(1);
    expect(b.seals.map((s) => s.kind)).toEqual(['seal', 'seal']);
  });

  it('spawns on the first floor below the drop-in nook; Nil appears up to 3 tiles above it', () => {
    const b = buildLevel(def(twoC()), parseCard('2C'));
    expect(b.spawn).toEqual({ x: FRAME + 1.5, y: FRAME + 4 });
    expect(b.dropIn.y).toBeCloseTo(FRAME + 1.35, 5);
  });

  it('has the 47 blob masks', () => {
    expect(BLOB_MASKS).toHaveLength(47);
    expect(blobIndex(0)).toBe(0);
    expect(blobIndex(255)).toBe(46);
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
    grid[14] = '..m..P.z...';
    const r = check(def(grid, { test: true }));
    expect(r.errors).toEqual([]);
    expect(r.warnings.join()).not.toMatch(/lantern-monk/); // core registers the Monk since P2-T07
    expect(r.warnings.join()).toMatch(/zorp.*inert/);
  });

  it('fails broken fixtures', () => {
    const rows = twoC();
    expect(check(def(rows.slice(1))).errors.join()).toMatch(/16 rows/);
    const one = twoC();
    one[14] = '...........';
    expect(check(def(one)).errors.join()).toMatch(/1 seals/);
    const far = twoC();
    far[14] = 'P..........';
    expect(check(def(far)).errors.join()).toMatch(/from its pip spot/);
    const walled = twoC();
    walled[13] = '....###....';
    walled[14] = '....#P#....';
    walled[15] = '....###....';
    expect(check(def(walled)).errors.join()).toMatch(/seal 2 .* unreachable/);
    // A pit beside the route: walk off the block's left edge and the 8-tile walls never let you out.
    const pit = [
      '...........', '...........', '...........', '.....P.....', '########...', '########...', '...........', '...........',
      '...........', '...#######.', '...#######.', '...#######.', '...#######.', '...#####...', '...#####...', '...#####...',
      '.P.#####...',
    ];
    expect(check(def(pit)).errors.join()).toMatch(/softlock/);
  });

  it('checks budget and roles for authored number cards', () => {
    const grid = twoC();
    grid[14] = '..m..P.....';
    const r = check(def(grid));
    expect(r.errors.join()).toMatch(/threat 2 outside 4/);
    expect(r.errors.join()).toMatch(/lantern-monk.*not allowed at rank 2/);
  });
});
