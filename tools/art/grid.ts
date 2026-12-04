/**
 * Shared by `art:build` and `art:sheet` (ARCHITECTURE §8): find every sprite grid (`assets/<pack>/grids/*.grid.ts`),
 * check it, and decode its frames to RGBA. Grids are palette-indexed text: index 0 transparent, base-36 digits.
 */
import { existsSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { GridSheet } from '../../src/schema/art.ts';

export interface GridEntry {
  readonly pack: string;
  /** Path of the `.grid.ts` file. */
  readonly file: string;
  readonly sheet: GridSheet;
}

export const ASSETS = 'assets';

/** Every pack folder under `assets/` except the raw imports in `assets/source/`. */
export function packs(): string[] {
  return readdirSync(ASSETS, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== 'source')
    .map((d) => d.name)
    .sort();
}

export async function loadGrids(): Promise<GridEntry[]> {
  const out: GridEntry[] = [];
  for (const pack of packs()) {
    const dir = join(ASSETS, pack, 'grids');
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.grid.ts')).sort()) {
      const file = join(dir, f);
      const mod = (await import(pathToFileURL(file).href)) as { default?: GridSheet };
      if (!mod.default) throw new Error(`${file}: no default export (a GridSheet)`);
      out.push({ pack, file, sheet: mod.default });
    }
  }
  return out;
}

/** Problems with a grid: frame sizes, digits outside the palette, colour budget. Empty = fine. */
export function checkGrid(e: GridEntry, maxColours = 16): string[] {
  const { sheet: g, file } = e;
  const errs: string[] = [];
  if (`${g.id}.grid.ts` !== basename(file)) errs.push(`id '${g.id}' must match the file name (${basename(file)})`);
  if (g.palette.length > 36) errs.push(`palette has ${g.palette.length} entries (max 36)`);
  const used = new Set<number>();
  for (const [clip, frames] of Object.entries(g.clips)) {
    if (!/^[a-z][a-zA-Z0-9]*$/.test(clip)) errs.push(`clip '${clip}': names are camelCase letters and digits`);
    if (frames.length === 0) errs.push(`clip '${clip}' has no frames`);
    frames.forEach((rows, fi) => {
      if (rows.length !== g.frameH) errs.push(`${clip}/${fi}: ${rows.length} rows (needs ${g.frameH})`);
      rows.forEach((row, y) => {
        if (row.length !== g.frameW) errs.push(`${clip}/${fi} row ${y}: ${row.length} columns (needs ${g.frameW})`);
        for (const ch of row) {
          const i = parseInt(ch, 36);
          if (Number.isNaN(i) || i >= g.palette.length) errs.push(`${clip}/${fi} row ${y}: '${ch}' is not a palette index`);
          else if (i > 0) used.add(i);
        }
      });
    });
  }
  const colours = new Set([...used].map((i) => g.palette[i]!.toLowerCase()));
  if (colours.size > maxColours) errs.push(`${colours.size} colours (budget ${maxColours}, DESIGN_BIBLE §1.3)`);
  return errs;
}

export type RGBA = readonly [number, number, number, number];

export function hexRgba(hex: string): RGBA {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}

/** One frame as RGBA pixels (frameW × frameH × 4), transparent where the index is 0. */
export function decodeFrame(g: GridSheet, rows: readonly string[]): Uint8Array {
  const px = new Uint8Array(g.frameW * g.frameH * 4);
  const pal = g.palette.map((c, i) => (i === 0 ? ([0, 0, 0, 0] as RGBA) : hexRgba(c)));
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = pal[parseInt(row[x]!, 36)] ?? [0, 0, 0, 0];
      px.set(c, (y * g.frameW + x) * 4);
    }
  });
  return px;
}
