/** ♣ Ace sanctum skin (BIOME_KIT §7, P3-CL-T20): `sanctum-C` and `fountain-basin-C` registered by id, calmer and warmer than the Hollows, the basin's sheet built at 48×32 with a ≤ 16-colour shimmer loop. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import clubs from '../../src/content/clubs/index.ts';
import { CLUBS_BIOME } from '../../src/content/clubs/biome.ts';
import basin from '../../assets/clubs/grids/clubs-prop-fountain-basin-C.grid.ts';
import kit from '../../assets/clubs/kit.ts';

const sanctum = clubs.biomes!.find((b) => b.id === 'sanctum-C')!;

describe('♣ Ace sanctum skin', () => {
  it('registers sanctum-C: the ♣ tileset, its own calmer backdrops, at most half the darkness', () => {
    expect(sanctum).toBeDefined();
    expect(sanctum.tileset).toBe(CLUBS_BIOME.tileset);
    expect(sanctum.light.darkness).toBeLessThanOrEqual(CLUBS_BIOME.light.darkness / 2);
    expect(sanctum.backdrops.length).toBeLessThan(CLUBS_BIOME.backdrops.length);
    const built = new Set(kit.backdrops.map((b) => b.id));
    for (const b of sanctum.backdrops) {
      expect(b.id.startsWith('clubs-sanctum-')).toBe(true);
      expect(built.has(b.id)).toBe(true);
    }
    expect(sanctum.skins?.threat).toBeUndefined();
  });

  it('registers fountain-basin-C at 48×32 with its sheet', () => {
    const prop = clubs.props!.find((p) => p.id === 'fountain-basin-C')!;
    expect(prop).toMatchObject({ sheet: 'clubs-prop-fountain-basin-C', w: 48, h: 32 });
    expect(basin.id).toBe(prop.sheet);
    expect([basin.frameW, basin.frameH]).toEqual([48, 32]);
    const atlas = JSON.parse(readFileSync('assets/clubs/atlas/clubs-prop-fountain-basin-C.json', 'utf8')) as { frames: Record<string, unknown> };
    for (const f of ['idle/0', 'idle/3', 'idleGlow/0', 'drained/0', 'drainedGlow/0']) expect(atlas.frames[f]).toBeDefined();
  });

  it('keeps the basin within 16 colours (outline included) and animates the pool', () => {
    const used = new Set<string>();
    for (const frames of Object.values(basin.clips)) for (const rows of frames) for (const row of rows) for (const ch of row) if (ch !== '0') used.add(ch);
    expect(used.size).toBeLessThanOrEqual(16);
    const idle = basin.clips['idle']!;
    expect(idle).toHaveLength(4);
    expect(new Set(idle.map((f) => f.join(''))).size).toBe(4);
    // Feet on the bottom row.
    expect(idle[0]![31]!.replace(/0/g, '').length).toBeGreaterThan(0);
  });
});
