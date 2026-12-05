import { describe, expect, it } from 'vitest';
import { BAZAAR_ICONS, EMBLEMS16, KEY, WARE_ART, boonCardRows, medallionRows } from '../../src/content/bazaar/icons.ts';
import { BOONS } from '../../src/sim/boons.ts';

const WARES = ['heart-tonic', 'heart-vessel', 'strength-draught', 'invincibility-potion', 'death-defiance'];

describe('BAZAAR icons (P3-BZ-T02, BIBLE §8.1, §9.2)', () => {
  it('has a 24×32 card and a 16×16 emblem for each of the 13 boons', () => {
    expect(BOONS).toHaveLength(13);
    for (const b of BOONS) {
      expect(BAZAAR_ICONS[`card-${b.id}`]).toMatchObject({ w: 24, h: 32 });
      expect(BAZAAR_ICONS[`emblem-${b.id}`]).toMatchObject({ w: 16, h: 16 });
    }
  });

  it('has a 24×24 medallion and 14×14 art for each of the 5 wares', () => {
    for (const w of WARES) {
      expect(BAZAAR_ICONS[`medal-${w}`]).toMatchObject({ w: 24, h: 24 });
      expect(BAZAAR_ICONS[`ware-${w}`]).toMatchObject({ w: 14, h: 14 });
    }
    expect(Object.keys(WARE_ART).sort()).toEqual([...WARES].sort());
  });

  it('uses only UI key letters, and every emblem is its own picture', () => {
    const rows = [...Object.values(EMBLEMS16), ...Object.values(WARE_ART)].flat();
    for (const row of rows) for (const ch of row) expect(ch === '.' || ch in KEY, `letter ${ch}`).toBe(true);
    const seen = new Set(Object.values(EMBLEMS16).map((e) => e.join('')));
    expect(seen.size).toBe(13);
  });

  it('prints the CSV rank in the card corner (10 is two digits wide)', () => {
    const blank = boonCardRows(Array(16).fill('.'.repeat(16)), 'A');
    const ten = boonCardRows(Array(16).fill('.'.repeat(16)), '10');
    expect(blank[4]!.slice(4, 7)).toBe('qYq');
    expect(ten[4]!.slice(4, 9)).toBe('YqYYY');
    expect(medallionRows(WARE_ART['heart-tonic']!)).toHaveLength(24);
  });
});
