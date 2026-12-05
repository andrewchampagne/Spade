/**
 * ♦ The Glasswing Darts (DESIGN_BIBLE §7.2; P3-BZ-T05): quick and precise. A swing throws a fan of 3 glass darts at
 * −8°, 0°, +8° (28 tiles/s, range 9) on a 38-tick cycle; an enemy within 1.2 tiles in front gets the flick (a
 * 1.6-tile box: ×1.6 the bible's 1.0, as the Edge's boxes grew) instead. Up throws the fan overhead; down (air)
 * throws it under the feet, and a dart striking something pogo-able within 3 tiles below bounces Nil at 12 tiles/s
 * (at least the base 18 off pogo surfaces, §3.4); the down poke itself pogoes at 12. Dart 6 → 4 and flick 9 → 11
 * for the DPS band (T07). The plain `createWeapon` path (until Request #7) plays the flick box only. Pure data.
 */
import type { SwingDef, WeaponDef } from '../../../schema/index.ts';
import { secs } from '../../../sim/tuning.ts';
import { bazaarHooks, type BazaarExt } from './runtime.ts';

/** The flick: 11, startup 3 (the darts leave the hand then), active 6, recovery 29: a 38-tick cycle. */
const FLICK: Omit<SwingDef, 'box'> = { damage: 11, startup: 3, active: 6, recovery: 29, knockback: 6, hitstop: 4 };
/** One dart: 4 (×3 = 12 a throw), light knockback, a short beat. */
export const DART: SwingDef = { damage: 4, startup: 0, active: 1, recovery: 0, box: { x: -3, y: -2, w: 6, h: 4 }, knockback: 3, hitstop: 3 };

export const DARTS_EXT: BazaarExt = {
  darts: { count: 3, spreadDeg: 8, speed: 28, range: 9, dart: DART, flickReach: 1.2, bounceBelow: 3, bounceVy: 12 },
};

export const DARTS: WeaponDef = {
  id: 'darts',
  name: 'Glasswing Darts',
  suit: 'D',
  chain: [
    {
      ...FLICK, box: { x: 0, y: -24, w: 26, h: 22 },
      projectiles: { count: 3, spreadDeg: 8, speed: 28, spec: { sprite: 'bazaar-dart', damage: DART.damage, radius: 3, life: secs(9 / 28) } },
    },
  ],
  chainWindow: secs(0.35),
  // Up: the fan overhead (no melee box unless something hugs Nil's head: the flick, 1.6 × 1.4 tiles).
  up: { ...FLICK, box: { x: -13, y: -46, w: 26, h: 22 } },
  // Down (air): a 1.5-tile poke under the feet that pogoes, plus the fan.
  down: { ...FLICK, box: { x: -12, y: -2, w: 24, h: 24 }, knockback: 0 },
  pogo: 12,
  hooks: bazaarHooks(DARTS_EXT),
  view: { nilSheet: 'bazaar-nil-darts', slashSheet: 'bazaar-slash-darts', icon: 'weapon-darts' },
};
