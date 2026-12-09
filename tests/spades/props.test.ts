/**
 * ♠ props (P3-SP-T22b; BIOME_KIT §3): the `firmament-*` scenery is registered in the pack, at least six types; each
 * prop's sheet is `spades-prop-<id>`, passes the grid check (≤ 16 colours, `SPADES` + the universal glint only), has
 * frames of the prop's size with an `idle` clip (and `idleGlow` exactly when it glows), stands on its bottom row, and
 * is built into the atlas. The Ace sanctum skin (BIOME_KIT §7): `sanctum-S` is registered (the pearl masonry, three
 * calm built planes and no foreground, darkness ≤ 0.07) and `fountain-basin-S` is a 48×32 actor prop with `idle` 4 and
 * `drained` (+ their glows) for BAZAAR's sanctum.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import basin from '../../assets/spades/grids/spades-prop-fountain-basin-S.grid.ts';
import belfry from '../../assets/spades/grids/spades-prop-firmament-belfry.grid.ts';
import bier from '../../assets/spades/grids/spades-prop-firmament-bier.grid.ts';
import brokenColumn from '../../assets/spades/grids/spades-prop-firmament-broken-column.grid.ts';
import brokenStatue from '../../assets/spades/grids/spades-prop-firmament-broken-statue.grid.ts';
import fallenBell from '../../assets/spades/grids/spades-prop-firmament-fallen-bell.grid.ts';
import gravestones from '../../assets/spades/grids/spades-prop-firmament-gravestones.grid.ts';
import mourningCandles from '../../assets/spades/grids/spades-prop-firmament-mourning-candles.grid.ts';
import pearlColumn from '../../assets/spades/grids/spades-prop-firmament-pearl-column.grid.ts';
import reliquary from '../../assets/spades/grids/spades-prop-firmament-reliquary.grid.ts';
import weepingAngel from '../../assets/spades/grids/spades-prop-firmament-weeping-angel.grid.ts';
import { SPADES, UNIVERSAL } from '../../src/content/palettes.ts';
import { SPADES_BIOME, SPADES_SANCTUM_BIOME } from '../../src/content/spades/biome.ts';
import spades from '../../src/content/spades/index.ts';
import { SPADES_PROPS } from '../../src/content/spades/props.ts';
import type { GridSheet } from '../../src/schema/art.ts';
import { checkGrid } from '../../tools/art/grid.ts';

const SHEETS: ReadonlyMap<string, GridSheet> = new Map(
  [belfry, bier, brokenColumn, brokenStatue, fallenBell, gravestones, mourningCandles, pearlColumn, reliquary, weepingAngel].map((s) => [s.id, s]),
);
const ALLOWED = new Set([...Object.values(SPADES.ramps).flat(), UNIVERSAL.ramps['glint']![0]!].map((c) => c.toLowerCase()));
const atlas = (key: string): Record<string, unknown> =>
  (JSON.parse(readFileSync(`assets/spades/atlas/${key}.json`, 'utf8')) as { frames: Record<string, unknown> }).frames;
const FIRMAMENT = SPADES_PROPS.filter((d) => d.id.startsWith('firmament-'));

describe('♠ props', () => {
  it('the pack registers the firmament props: ≥ 6 types, unique ids, none named after a framework entity', () => {
    expect(spades.props).toBe(SPADES_PROPS);
    expect(FIRMAMENT.length).toBeGreaterThanOrEqual(6);
    expect(new Set(SPADES_PROPS.map((d) => d.id)).size).toBe(SPADES_PROPS.length);
    for (const d of FIRMAMENT) {
      expect(d.sheet, d.id).toBe(`spades-prop-${d.id}`);
      expect(d.id).not.toMatch(/gallows|gibbet|rope|noose/);
      expect(['nest', 'bell', 'lantern', 'seal', 'exit']).not.toContain(d.id);
    }
  });

  it('each sheet: the grid check, SPADES colours only, frames of the prop size, idle (+ idleGlow when it glows)', () => {
    for (const d of FIRMAMENT) {
      const s = SHEETS.get(d.sheet)!;
      expect(s, d.sheet).toBeDefined();
      expect(checkGrid({ pack: 'spades', file: `assets/spades/grids/${s.id}.grid.ts`, sheet: s }), d.id).toEqual([]);
      expect([s.frameW, s.frameH], d.id).toEqual([d.w, d.h]);
      const idle = s.clips['idle']!;
      expect(idle.length, d.id).toBeGreaterThanOrEqual(1);
      expect(idle.length, d.id).toBeLessThanOrEqual(4);
      expect(s.clips['idleGlow'] !== undefined, `${d.id} glows`).toBe(d.glow !== undefined);
      // Only the colours the frames use count: SPADES ramps plus the glint.
      const used = new Set<string>();
      for (const rows of Object.values(s.clips).flat()) for (const row of rows) for (const ch of row) if (ch !== '0') used.add(s.palette[parseInt(ch, 36)]!.toLowerCase());
      for (const c of used) expect(ALLOWED.has(c), `${d.id}: ${c}`).toBe(true);
      // Standing art sits on the cell's floor: something on every frame's bottom row.
      idle.forEach((rows, f) => expect(/[^0]/.test(rows[d.h - 1]!), `${d.id} idle/${f} bottom row`).toBe(true));
    }
  });

  it('the animated props move (the bell swings, the flames flicker, the ♠ breathes); each is built into the atlas', () => {
    for (const id of ['firmament-belfry', 'firmament-bier', 'firmament-mourning-candles', 'firmament-reliquary']) {
      const idle = SHEETS.get(`spades-prop-${id}`)!.clips['idle']!;
      expect(idle.length, id).toBeGreaterThan(1);
      expect(new Set(idle.map((f) => f.join(''))).size, id).toBe(idle.length > 2 ? idle.length - 1 : idle.length);
    }
    for (const d of FIRMAMENT) {
      expect(existsSync(`assets/spades/atlas/${d.sheet}.json`), d.sheet).toBe(true);
      expect(atlas(d.sheet)['idle/0'], d.sheet).toBeDefined();
      if (d.glow) expect(atlas(d.sheet)['idleGlow/0'], d.sheet).toBeDefined();
    }
  });
});

describe('♠ Ace sanctum skin', () => {
  it('sanctum-S: registered, the pearl masonry, three calm built planes and no foreground, darkness ≤ 0.07', () => {
    const b = SPADES_SANCTUM_BIOME;
    expect(spades.biomes).toContain(b);
    expect(b.id).toBe('sanctum-S');
    expect(b.tileset).toBe('spades-tiles');
    expect(existsSync('assets/spades/atlas/spades-tiles.json')).toBe(true);
    expect(b.backdrops.map((d) => d.id)).toEqual(['spades-sanctum-far', 'spades-sanctum-mid', 'spades-sanctum-near']);
    for (const d of b.backdrops) {
      expect(d.scroll, d.id).toBeLessThan(1);
      expect(atlas(d.id)['layer'], d.id).toBeDefined();
    }
    expect(b.light.darkness).toBeLessThanOrEqual(0.07);
    expect(b.light.darkness).toBeLessThanOrEqual(SPADES_BIOME.light.darkness / 2);
    expect(b.fog).toBe(SPADES.fog);
    for (const c of [b.light.ambient ?? '', ...(b.light.colors ?? [])]) expect(ALLOWED.has(c.toLowerCase()), c).toBe(true);
    for (const key of new Set(Object.values(b.skins ?? {}))) expect(existsSync(`assets/spades/atlas/${key}.json`), key).toBe(true);
  });

  it('fountain-basin-S: a 48×32 actor prop, idle 4 and drained 1 with their glows, standing on its bottom row', () => {
    const d = SPADES_PROPS.find((p) => p.id === 'fountain-basin-S')!;
    expect(d).toMatchObject({ sheet: 'spades-prop-fountain-basin-S', w: 48, h: 32, layer: 'actor' });
    expect(d.glow).toBeDefined();
    expect(basin.id).toBe(d.sheet);
    expect([basin.frameW, basin.frameH]).toEqual([48, 32]);
    expect(checkGrid({ pack: 'spades', file: `assets/spades/grids/${basin.id}.grid.ts`, sheet: basin })).toEqual([]);
    expect(basin.clips['idle']).toHaveLength(4);
    expect(basin.clips['idleGlow']).toHaveLength(4);
    expect(basin.clips['drained']).toHaveLength(1);
    expect(basin.clips['drainedGlow']).toHaveLength(1);
    // The pool shimmers while full, and goes still (and dark: nothing lit) once drained.
    expect(new Set(basin.clips['idle']!.map((f) => f.join(''))).size).toBe(4);
    expect(basin.clips['drainedGlow']![0]!.every((row) => /^0+$/.test(row))).toBe(true);
    for (const rows of [...basin.clips['idle']!, ...basin.clips['drained']!]) expect(/[^0]/.test(rows[31]!)).toBe(true);
    for (const f of ['idle/0', 'idle/3', 'idleGlow/0', 'drained/0', 'drainedGlow/0']) expect(atlas(basin.id)[f], f).toBeDefined();
  });
});
