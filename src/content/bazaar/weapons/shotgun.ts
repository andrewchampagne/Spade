/**
 * ♦ The Diamondback Shotgun (the user, 2026-12-11: "replace the card weapon's slot with a shotgun that has a special
 * that fires a cannonball style shot that knocks people back"; "make the visuals of the new weapon super cool"). A
 * sawn-off double barrel with a rose-gold receiver and a crimson diamond inlaid in its stock, in the ♦ slot the Razor
 * Deck held (the Deck is the Joker's now).
 * - Side (and up): one blast of six hot pellets fanned 5° apart toward the cursor (no cursor: the way he faces), 4
 *   damage each, a short 6-tile reach, so it hits hardest point-blank; each blast kicks Nil back a step (`kick`). A
 *   76-tick cycle (fire, then the pump): 24 a blast, about 38 damage a second when every pellet lands (the Edge 35).
 * - Down (air): a point-blank blast under the feet (a box that pogoes, 16) and four pellets straight down.
 * - Special (L): the Cannonball (`sim/level/cannon.ts`, `CANNON` tuning): a hot iron ball that plows through every
 *   enemy on its way and knocks each one flying, then bursts on stone in a shockwave that shoves the rest away.
 * Pure data.
 */
import type { ShotDef, SwingDef, WeaponDef } from '../../../schema/index.ts';
import { secs } from '../../../sim/tuning.ts';

/** One blast: six hot pellets, a short reach, a hard shove; the gun kicks Nil back. Muzzles: the barrel's tip in the fire frames. */
export const PELLET: Omit<ShotDef, 'muzzle'> = {
  kind: 'pellet', count: 6, spreadDeg: 5, speed: 40, life: secs(0.16), radius: 0.3, damage: 4, knockback: 6, hitstop: 2,
  aimCursor: true, jitterDeg: 1.5, kick: 8,
};

/** startup 4 (the shoulder), active 2 (the blast), recovery 70 (the pump): 76 ticks. `damage` is the six pellets' sum. */
const BLAST: Omit<SwingDef, 'box'> = { damage: 24, startup: 4, active: 2, recovery: 70, knockback: 0, hitstop: 0 };
const NONE = { x: 0, y: 0, w: 0, h: 0 } as const;

export const SHOTGUN: WeaponDef = {
  id: 'shotgun',
  name: 'Diamondback Shotgun',
  suit: 'D',
  chain: [{ ...BLAST, box: NONE, shot: { ...PELLET, muzzle: { x: 22, y: -12 } } }],
  chainWindow: secs(0.3),
  up: { ...BLAST, box: NONE, shot: { ...PELLET, muzzle: { x: 10, y: -34 } } },
  // Down (air): the barrels under the feet, 1.5 × 1.9 tiles, that pogoes, and four pellets straight down.
  down: {
    ...BLAST, damage: 10, startup: 3, active: 5, recovery: 24, box: { x: -12, y: -2, w: 24, h: 30 },
    shot: { ...PELLET, count: 4, spreadDeg: 9, life: secs(0.1), kick: 0, muzzle: { x: -3, y: 0 } },
  },
  pogo: 16,
  // Special (L): the Cannonball (`sim/level/cannon.ts`).
  special: 'cannon',
  view: { nilSheet: 'bazaar-nil-shotgun', slashSheet: 'bazaar-slash-shotgun', icon: 'weapon-shotgun' },
};
