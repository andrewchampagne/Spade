/**
 * BAZAAR's icon review sheet (P3-BZ-T02): `npx tsx assets/bazaar/iconsheet.ts` → `artifacts/sheets/bazaar-icons.png`.
 * Row 1: the 13 boon cards at ×4; row 2: the 5 ware medallions at ×4 and the 16×16 emblems at ×2; a strip at ×1 on
 * the shop's dark and on a mid grey (the 1× read). Hard rule 4: open it.
 */
import { BOONS } from '../../src/sim/boons.ts';
import { BAZAAR_ICONS, PRISM_ICONS, type IconPix } from '../../src/content/bazaar/icons.ts';
import { hexRgba } from '../../tools/art/grid.ts';
import { Image } from '../../tools/art/image.ts';

const WARES = ['heart-tonic', 'heart-vessel', 'strength-draught', 'invincibility-potion', 'death-defiance'];
const img = new Image(13 * 104 + 16, 560);
img.rect(0, 0, img.w, img.h, hexRgba('#0b0a12'));
img.rect(0, 470, img.w, 90, hexRgba('#6e6a78'));
const ink = hexRgba('#f0d38a');

function draw(icon: IconPix, x: number, y: number, s: number): void {
  icon.px.forEach((c, i) => {
    if (c) img.rect(x + (i % icon.w) * s, y + Math.floor(i / icon.w) * s, s, s, hexRgba(c));
  });
}

img.text('bazaar icons: boon cards x4, medallions x4, emblems x2, all x1', 8, 6, ink);
BOONS.forEach((b, i) => {
  draw(BAZAAR_ICONS[`card-${b.id}`]!, 8 + i * 104, 20, 4);
  img.text(b.id, 8 + i * 104, 152, ink);
});
WARES.forEach((w, i) => draw(BAZAAR_ICONS[`medal-${w}`]!, 8 + i * 112, 170, 4));
BOONS.forEach((b, i) => draw(BAZAAR_ICONS[`emblem-${b.id}`]!, 600 + (i % 7) * 40, 170 + Math.floor(i / 7) * 44, 2));
// The 1× strip, on the dark and on grey.
for (const [y0] of [[420], [490]] as const) {
  BOONS.forEach((b, i) => draw(BAZAAR_ICONS[`card-${b.id}`]!, 8 + i * 28, y0, 1));
  WARES.forEach((w, i) => draw(BAZAAR_ICONS[`medal-${w}`]!, 380 + i * 28, y0, 1));
  BOONS.forEach((b, i) => draw(BAZAAR_ICONS[`emblem-${b.id}`]!, 530 + i * 20, y0 + 4, 1));
}
img.save('artifacts/sheets/bazaar-icons.png');
console.log('iconsheet: artifacts/sheets/bazaar-icons.png');

// T03 (T01c: drawn at display size): the Prism Reel's art at ×1 and ×2 (prism 96×176, sigils 32, shard), the
// Fortune masks (30×26) at ×1 and ×3, on a second sheet.
import { MASKS } from '../../src/content/bazaar/icons.ts';
const pr = new Image(640, 400);
pr.rect(0, 0, pr.w, pr.h, hexRgba('#0b0a12'));
const draw2 = (icon: IconPix, x: number, y: number, s: number): void =>
  icon.px.forEach((c, i) => {
    if (c) pr.rect(x + (i % icon.w) * s, y + Math.floor(i / icon.w) * s, s, s, hexRgba(c));
  });
draw2(PRISM_ICONS['prism']!, 8, 8, 2);
draw2(PRISM_ICONS['prism']!, 210, 8, 1);
['spade', 'club', 'diamond', 'heart'].forEach((s, i) => draw2(PRISM_ICONS[`sigil-${s}`]!, 320 + i * 72, 8, 2));
['spade', 'club', 'diamond', 'heart'].forEach((s, i) => draw2(PRISM_ICONS[`sigil-${s}`]!, 320 + i * 40, 90, 1));
draw2(PRISM_ICONS['shard']!, 500, 90, 3);
draw2(PRISM_ICONS['shard']!, 540, 90, 1);
draw2(MASKS.comedy, 320, 150, 3);
draw2(MASKS.tragedy, 420, 150, 3);
draw2(MASKS.comedy, 520, 150, 1);
draw2(MASKS.tragedy, 560, 150, 1);
pr.save('artifacts/sheets/bazaar-prism.png');
console.log('iconsheet: artifacts/sheets/bazaar-prism.png');
