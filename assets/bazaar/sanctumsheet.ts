/**
 * BAZAAR's sanctum review sheet (P3-BZ-T09): `npx tsx assets/bazaar/sanctumsheet.ts` → `artifacts/sheets/bazaar-sanctum.png`.
 * A row per suit (♣ ♦ ♥ ♠) at ×2: the fountain composed (statues + basin, pouring), the basin's drain frames and
 * dry, the dry statues, the chest closed and open, the rose window; a 1× strip at the bottom. Hard rule 4: open it.
 */
import { basinFrames, chestFrame, roseWindow, statueFrames, rayTexture, BASIN_W, BASIN_H, STATUES_W, STATUES_H } from '../../src/content/bazaar/sanctum/art.ts';
import type { IconPix } from '../../src/content/bazaar/icons.ts';
import { hexRgba } from '../../tools/art/grid.ts';
import { Image } from '../../tools/art/image.ts';

const SUITS = ['C', 'D', 'H', 'S'] as const;
const img = new Image(1500, 4 * 120 + 130);
img.rect(0, 0, img.w, img.h, hexRgba('#0b0a12'));
const draw = (icon: IconPix, x: number, y: number, s: number): void =>
  icon.px.forEach((c, i) => {
    if (c) img.rect(x + (i % icon.w) * s, y + Math.floor(i / icon.w) * s, s, s, hexRgba(c));
  });
SUITS.forEach((suit, row) => {
  const y = 8 + row * 120;
  const b = basinFrames(suit);
  const st = statueFrames(suit);
  draw(st.idle[0]!, 8, y, 2);
  draw(b.idle[0]!, 8 + (STATUES_W - BASIN_W), y + (STATUES_H - BASIN_H) * 2, 2);
  b.drain.forEach((f, i) => draw(f, 280 + i * 104, y + 32, 2));
  draw(b.drained, 696, y + 32, 2);
  draw(st.dry, 808, y, 2);
  draw(chestFrame(suit, false), 1076, y + 48, 2);
  draw(chestFrame(suit, true), 1132, y + 48, 2);
  draw(roseWindow(suit), 1196, y - 4, 1);
  draw(rayTexture(suit), 1290, y - 4, 0.5 as unknown as number);
  img.text(suit, 1480, y, hexRgba('#f0d38a'));
});
// 1× strip: the composed fountain and the chest per suit.
SUITS.forEach((suit, i) => {
  const x = 8 + i * 180;
  const y = 4 * 120 + 40;
  draw(statueFrames(suit).idle[1]!, x, y, 1);
  draw(basinFrames(suit).idle[1]!, x + (STATUES_W - BASIN_W) / 2, y + STATUES_H - BASIN_H, 1);
  draw(chestFrame(suit, false), x + 136, y + 24, 1);
});
img.save('artifacts/sheets/bazaar-sanctum.png');
console.log('sanctumsheet: artifacts/sheets/bazaar-sanctum.png');
