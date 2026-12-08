/**
 * ♠ kit skins (P3-SP-T22a; BIOME_KIT §2, §6): every `skins` key of biome `S` names a built atlas with the clips the
 * slot needs; the Collapsing Cloudbank tiles (a 160-px strip, its lip seamless under its body, sky below); the nest's
 * and bearer's frames sit at the framework's sizes and read apart; the mechanic skins are the painter's cells; every
 * sheet within 16 colours.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import bearer from '../../assets/spades/grids/spades-bearer.grid.ts';
import nest from '../../assets/spades/grids/spades-nest.grid.ts';
import skins from '../../assets/spades/grids/spades-skins.grid.ts';
import threat from '../../assets/spades/grids/spades-threat.grid.ts';
import { SPADES_BIOME } from '../../src/content/spades/biome.ts';
import type { GridSheet } from '../../src/schema/art.ts';
import { checkGrid } from '../../tools/art/grid.ts';

const SHEETS: readonly GridSheet[] = [threat, nest, bearer, skins];
const atlas = (key: string): Record<string, unknown> =>
  (JSON.parse(readFileSync(`assets/spades/atlas/${key}.json`, 'utf8')) as { frames: Record<string, unknown> }).frames;
const transparent = (row: string): boolean => /^0+$/.test(row);
const opaque = (row: string): boolean => !row.includes('0');

describe('♠ kit skins', () => {
  it('every skins key names a built atlas; the new slots are wired to their sheets', () => {
    const s = SPADES_BIOME.skins!;
    for (const key of new Set(Object.values(s))) expect(existsSync(`assets/spades/atlas/${key}.json`), key).toBe(true);
    expect(s).toMatchObject({
      threat: 'spades-threat', nest: 'spades-nest', bearer: 'spades-bearer',
      oneway: 'spades-skins', spikes: 'spades-skins', crumble: 'spades-skins', liquid: 'spades-skins', updraft: 'spades-skins',
    });
    expect(s.vine).toBeUndefined();
    expect(s.rope).toBeUndefined();
    // The atlas holds each slot's clip (the skins sheet: one clip per slot).
    for (const slot of ['oneway', 'spikes', 'crumble', 'liquid', 'updraft']) expect(atlas('spades-skins')[`${slot}/0`], slot).toBeDefined();
    for (const f of ['lip/0', 'lip/7', 'body/0', 'body/7']) expect(atlas('spades-threat')[f], f).toBeDefined();
    for (const f of ['idle/0', 'wobble/1', 'hatch/1', 'broken/0', 'idleGlow/0']) expect(atlas('spades-nest')[f], f).toBeDefined();
    for (const f of ['carry/3', 'cower/1', 'carryGlow/0']) expect(atlas('spades-bearer')[f], f).toBeDefined();
  });

  it('each sheet passes the grid check (sizes, palette, ≤ 16 colours)', () => {
    for (const sheet of SHEETS) expect(checkGrid({ pack: 'spades', file: `assets/spades/grids/${sheet.id}.grid.ts`, sheet })).toEqual([]);
  });

  it('the cloudbank: a 160-px strip; the body tiles both ways; the lip continues the body and leaves sky below', () => {
    expect([threat.frameW, threat.frameH]).toEqual([160, 32]);
    expect(640 % threat.frameW).toBe(0);
    const lips = threat.clips['lip']!;
    const bodies = threat.clips['body']!;
    expect(lips).toHaveLength(bodies.length);
    bodies.forEach((rows, f) => {
      expect(rows.every(opaque), `body/${f} is solid`).toBe(true);
      // Under the body tile: the lip's top rows are the body's own rows of the same frame.
      for (let y = 0; y < 3; y++) expect(lips[f]![y], `lip/${f} row ${y}`).toBe(rows[y]);
      expect(transparent(lips[f]![31]!), `lip/${f} bottom row is sky`).toBe(true);
    });
    // The lip animates (the lobes boil, the hands reach) and the body drifts.
    expect(new Set(lips.map((f) => f.join(''))).size).toBe(lips.length);
    expect(new Set(bodies.map((f) => f.join(''))).size).toBe(bodies.length);
  });

  it('the nest pod: 16×16 on its plinth; idle, wobble, hatch and broken read apart', () => {
    expect([nest.frameW, nest.frameH]).toEqual([16, 16]);
    const all = ['idle', 'wobble', 'hatch', 'broken'].flatMap((c) => nest.clips[c]!);
    expect(all).toHaveLength(3 + 2 + 2 + 1);
    expect(new Set(all.map((f) => f.join(''))).size).toBe(all.length);
    for (const f of all) expect(transparent(f[15]!)).toBe(false);
  });

  it('the bearer reliquary: 12×16, carry 4 and cower 2, with glow overlays', () => {
    expect([bearer.frameW, bearer.frameH]).toEqual([12, 16]);
    expect(bearer.clips['carry']).toHaveLength(4);
    expect(bearer.clips['cower']).toHaveLength(2);
    expect(bearer.clips['carryGlow']).toHaveLength(4);
    expect(bearer.clips['cowerGlow']).toHaveLength(2);
  });

  it('the mechanic skins: the slots ♠ uses, the one-way variants join, the updraft loops by rolling', () => {
    expect([skins.frameW, skins.frameH]).toEqual([16, 16]);
    expect(Object.keys(skins.clips).sort()).toEqual(['crumble', 'liquid', 'liquidGlow', 'oneway', 'spikes', 'updraft']);
    expect(skins.clips['spikes']).toHaveLength(4);
    const [a, b] = skins.clips['oneway']!;
    expect(a![0]).toBe(b![0]); // the same lit top edge, so variants tile side by side
    const up = skins.clips['updraft']!;
    expect(up).toHaveLength(4);
    up.forEach((f, i) => expect(f).toEqual([...up[0]!.slice(i * 4), ...up[0]!.slice(0, i * 4)]));
  });
});
