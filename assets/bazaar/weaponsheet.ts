/**
 * Review sheet for the weapons' 16×16 icons (P3-BZ-T04–T06): `npx tsx assets/bazaar/weaponsheet.ts` →
 * `artifacts/sheets/bazaar-weapon-icons.png` (×4 and ×1, on dark and on grey).
 */
import { mkdirSync } from 'node:fs';
import { WEAPON_ICONS } from '../../src/content/bazaar/weapons/icons.ts';
import { hexRgba } from '../../tools/art/grid.ts';
import { Image } from '../../tools/art/image.ts';

const ids = Object.keys(WEAPON_ICONS);
const img = new Image(ids.length * 80 + 16, 150);
img.rect(0, 0, img.w, img.h, hexRgba('#0b0a12'));
img.rect(0, 110, img.w, 40, hexRgba('#6e6a78'));
ids.forEach((id, i) => {
  const icon = WEAPON_ICONS[id]!;
  for (const [x0, y0, s] of [[8 + i * 80, 20, 4], [8 + i * 24, 86, 1], [8 + i * 24, 122, 1]] as const)
    icon.px.forEach((c, k) => {
      if (c) img.rect(x0 + (k % icon.w) * s, y0 + Math.floor(k / icon.w) * s, s, s, hexRgba(c));
    });
  img.text(id.replace('weapon-', ''), 8 + i * 80, 6, hexRgba('#f0d38a'));
});
mkdirSync('artifacts/sheets', { recursive: true });
img.save('artifacts/sheets/bazaar-weapon-icons.png');
console.log('artifacts/sheets/bazaar-weapon-icons.png');
