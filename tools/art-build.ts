/**
 * `npm run art:build` (ARCHITECTURE §8): every sprite grid `assets/<pack>/grids/<sheet>.grid.ts` →
 * `assets/<pack>/atlas/<sheet>.png` + a Phaser atlas JSON (JSON hash; frame names `<clip>/<i>`). One row per clip,
 * frames left to right, a 1 px transparent gutter. Deterministic: the same grids give the same bytes.
 *
 * Biome kits (`assets/<pack>/kit.ts`, a `BiomeArtSpec`: the 47-blob tileset and parallax backdrops) slot in through
 * `KIT_PAINTERS` below (P2-T09 adds the painters); until then a kit is reported and skipped.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { BiomeArtSpec } from '../src/schema/art.ts';
import { ASSETS, checkGrid, decodeFrame, loadGrids, packs, type GridEntry } from './art/grid.ts';
import { Image } from './art/image.ts';

const GUTTER = 1;

interface AtlasFrame {
  frame: { x: number; y: number; w: number; h: number };
  rotated: false;
  trimmed: false;
  spriteSourceSize: { x: 0; y: 0; w: number; h: number };
  sourceSize: { w: number; h: number };
}

/** Packs one grid into an image and its Phaser JSON-hash frame table. */
function packGrid(e: GridEntry): { image: Image; json: object } {
  const g = e.sheet;
  const clips = Object.entries(g.clips);
  const cols = Math.max(...clips.map(([, f]) => f.length));
  const image = new Image(cols * (g.frameW + GUTTER) - GUTTER, clips.length * (g.frameH + GUTTER) - GUTTER);
  const frames: Record<string, AtlasFrame> = {};
  clips.forEach(([clip, list], row) => {
    list.forEach((rows, i) => {
      const x = i * (g.frameW + GUTTER);
      const y = row * (g.frameH + GUTTER);
      image.blit(decodeFrame(g, rows), g.frameW, g.frameH, x, y);
      frames[`${clip}/${i}`] = {
        frame: { x, y, w: g.frameW, h: g.frameH }, rotated: false, trimmed: false,
        spriteSourceSize: { x: 0, y: 0, w: g.frameW, h: g.frameH }, sourceSize: { w: g.frameW, h: g.frameH },
      };
    });
  });
  const json = { frames, meta: { app: 'spade art:build', image: `${g.id}.png`, format: 'RGBA8888', size: { w: image.w, h: image.h }, scale: '1' } };
  return { image, json };
}

/** Biome-kit painters (P2-T09): each paints part of a `BiomeArtSpec` into `assets/<pack>/atlas/`. */
type KitPainter = (pack: string, spec: BiomeArtSpec, outDir: string) => string[];
const KIT_PAINTERS: readonly KitPainter[] = [];

async function main(): Promise<void> {
  const grids = await loadGrids();
  let failed = false;
  for (const e of grids) {
    const errs = checkGrid(e);
    if (errs.length) {
      failed = true;
      console.error(`art:build: ${e.file}\n  ${errs.join('\n  ')}`);
      continue;
    }
    const out = join(ASSETS, e.pack, 'atlas');
    mkdirSync(out, { recursive: true });
    const { image, json } = packGrid(e);
    image.save(join(out, `${e.sheet.id}.png`));
    writeFileSync(join(out, `${e.sheet.id}.json`), `${JSON.stringify(json, null, 1)}\n`);
    const n = Object.values(e.sheet.clips).reduce((a, f) => a + f.length, 0);
    console.log(`art:build: ${join(out, e.sheet.id)}.png (${n} frames, ${image.w}×${image.h})`);
  }
  for (const pack of packs()) {
    const kit = join(ASSETS, pack, 'kit.ts');
    if (!existsSync(kit)) continue;
    const spec = ((await import(pathToFileURL(kit).href)) as { default: BiomeArtSpec }).default;
    if (!KIT_PAINTERS.length) console.log(`art:build: ${kit}: tileset and backdrop painters arrive in P2-T09; skipped`);
    for (const paint of KIT_PAINTERS) for (const f of paint(pack, spec, join(ASSETS, pack, 'atlas'))) console.log(`art:build: ${f}`);
  }
  if (!grids.length) console.log('art:build: no grids found (assets/<pack>/grids/*.grid.ts)');
  if (failed) process.exit(1);
}

await main();
