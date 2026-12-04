import { describe, expect, it } from 'vitest';
import { cardTiles, interiorTiles, levelTiles } from '../../src/sim/level/size.ts';
import { MemorySaveStore, newProfile } from '../../src/sim/save.ts';
import { integerScale } from '../../src/core/scaler.ts';

describe('card sizes (DESIGN_BIBLE §5)', () => {
  it('matches the master plan table: 2 smallest, 11 the full card', () => {
    const table: Record<number, [number, number]> = {
      2: [15, 21], 3: [19, 26], 4: [23, 32], 5: [27, 37], 6: [31, 43],
      7: [34, 48], 8: [38, 54], 9: [42, 59], 10: [46, 65], 11: [50, 70],
    };
    for (const [r, [w, h]] of Object.entries(table)) expect(cardTiles(Number(r))).toEqual({ w, h });
  });

  it('turns courts landscape and subtracts the 2-tile frame', () => {
    expect(levelTiles('face', null)).toEqual({ w: 70, h: 50, orientation: 'landscape' });
    expect(interiorTiles(cardTiles(2))).toEqual({ w: 11, h: 17 });
  });
});

describe('SaveStore (memory default)', () => {
  it('starts empty and round-trips a copy', async () => {
    const store = new MemorySaveStore();
    expect(await store.load()).toBeNull();
    const p = newProfile();
    await store.save(p);
    p.runs = 99;
    expect((await store.load())?.runs).toBe(0);
  });
});

describe('integer scaler (hard rule 3)', () => {
  it('scales by whole numbers at common resolutions', () => {
    expect(integerScale(1280, 720)).toBe(2);
    expect(integerScale(1920, 1080)).toBe(3);
    expect(integerScale(2560, 1440)).toBe(4);
    expect(integerScale(3840, 2160)).toBe(6);
    expect(integerScale(1366, 768)).toBe(2);
  });
});
