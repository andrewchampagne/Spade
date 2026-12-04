/**
 * `npm run art:sheet -- <sheet> [--clips a,b] [--scale 4] [--bg #rrggbb]` (ARCHITECTURE §8.4): a review sheet in
 * `artifacts/sheets/<sheet>.png`. On top, every frame at 1× (the silhouette check) on mid-grey and on the dark
 * backwall; below, one row per clip at ×4 with frame labels, on mid-grey (left) and on the backwall (right).
 * The default backwall is ♣'s (`CLUBS.void`), the slice's biome. Open it and judge it (hard rule 4).
 */
import { CLUBS } from '../src/content/palettes.ts';
import { checkGrid, decodeFrame, hexRgba, loadGrids, type RGBA } from './art/grid.ts';
import { Image } from './art/image.ts';
import { atlasSheet } from './art/atlasSheet.ts';

const args = process.argv.slice(2);
const opt = (name: string): string | undefined => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const id = args.find((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
if (!id) {
  console.error('usage: npm run art:sheet -- <sheet> [--clips a,b] [--scale 4] [--bg #rrggbb]');
  process.exit(2);
}
const S = Number(opt('scale') ?? 4);
const GREY = hexRgba('#7f7f86');
const DARK = hexRgba(opt('bg') ?? CLUBS.ramps['void']![1]!);
const INK = hexRgba('#0d0a10');
const LABEL = hexRgba('#f0d38a');
const CELL_GREY = hexRgba('#74747b');
const CELL_DARK = hexRgba('#161a30');

const entry = (await loadGrids()).find((e) => e.sheet.id === id || e.file.replace(/\\/g, '/').endsWith(`/${id}.grid.ts`));
if (!entry) {
  // A generated kit atlas (tileset, mechanics, backdrop): review it from assets/<pack>/atlas/ instead.
  if (atlasSheet(id, S, DARK, opt('mech'))) process.exit(0);
  console.error(`art:sheet: no grid or atlas with id '${id}' under assets/<pack>/`);
  process.exit(1);
}
for (const err of checkGrid(entry)) console.warn(`art:sheet: ${err}`);
const g = entry.sheet;
const only = opt('clips')?.split(',');
const clips = Object.entries(g.clips).filter(([name]) => !only || only.includes(name));
const all = clips.flatMap(([, frames]) => frames.map((f) => decodeFrame(g, f)));
const maxFrames = Math.max(...clips.map(([, f]) => f.length));

const PAD = 8;
const LABEL_W = 72;
const cellW = g.frameW * S + PAD;
const cellH = g.frameH * S + 12;
const panelW = maxFrames * cellW + PAD;
const stripW = all.length * (g.frameW + 2) + PAD * 2;
const W = Math.max(LABEL_W + 2 * panelW + PAD, stripW);
const stripY = 16;
const rowsY = stripY + 2 * (g.frameH + 4) + 16;
const H = rowsY + clips.length * cellH + PAD;
const img = new Image(W, H);
img.rect(0, 0, W, H, INK);
img.text(`${g.id}  ${g.frameW}×${g.frameH}  ${all.length} frames  ×${S}`, PAD, 4, LABEL, 1);

// 1× silhouette strip: grey, then the backwall.
[GREY, DARK].forEach((bg, k) => {
  const y = stripY + k * (g.frameH + 4);
  img.rect(PAD - 2, y - 2, all.length * (g.frameW + 2) + 2, g.frameH + 4, bg);
  all.forEach((px, i) => img.blit(px, g.frameW, g.frameH, PAD + i * (g.frameW + 2), y, 1));
});

// ×S rows, grey panel then backwall panel.
clips.forEach(([name, frames], r) => {
  const y = rowsY + r * cellH;
  img.text(name, PAD, y + 4, LABEL, 2);
  img.text(`${frames.length}`, PAD, y + 18, LABEL, 1);
  [GREY, DARK].forEach((bg, k) => {
    const x0 = LABEL_W + k * (panelW + PAD);
    img.rect(x0, y, panelW, cellH - 2, bg);
    frames.forEach((rows, i) => {
      const x = x0 + PAD / 2 + i * cellW;
      const cell: RGBA = k === 0 ? CELL_GREY : CELL_DARK;
      img.rect(x, y + 2, g.frameW * S, g.frameH * S, cell);
      img.blit(decodeFrame(g, rows), g.frameW, g.frameH, x, y + 2, S);
      img.text(`${i}`, x + 2, y + 4 + g.frameH * S - 8, k === 0 ? INK : LABEL, 1);
    });
  });
});

const out = `artifacts/sheets/${g.id}${only ? `-${only.join('-')}` : ''}.png`;
img.save(out);
console.log(`art:sheet: ${out} (${W}×${H})`);
