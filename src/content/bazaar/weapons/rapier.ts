/**
 * ♥ The Ardent Rapier (DESIGN_BIBLE §7.2; P3-BZ-T06): fast thrusts. Four hits of 7 on a 24-tick cycle (thrust
 * 2.9 × 0.8 tiles: ×1.6 the bible's 1.8 × 0.5, as the Edge's boxes grew), alternating high and low; hit 4 lunges
 * 2.5 tiles over 0.12 s for 14, through enemies (i-frames while it lunges), on a 36-tick cycle (24 → 36 for the
 * DPS band, T07). **Ardor:** every 40 hits heal 1 heart, at most 2 per level; the count carries over (`ardor.ts`).
 * Pogo the base 18. Pure data.
 */
import type { SwingDef, WeaponDef } from '../../../schema/index.ts';
import { secs } from '../../../sim/tuning.ts';
import { ardorOnHit } from './ardor.ts';
import { bazaarHooks, type BazaarExt } from './runtime.ts';

/** 7, startup 2, active 5, recovery 17: a 24-tick cycle; a light beat (4 ticks). */
const THRUST: Omit<SwingDef, 'box'> = { damage: 7, startup: 2, active: 5, recovery: 17, knockback: 5, hitstop: 4 };

/** Hit 4: 2.5 tiles (40 px) over 14 ticks (0.12 s), 14 damage; startup 4, recovery 18. */
export const RAPIER_LUNGE: SwingDef = { damage: 14, startup: 4, active: 14, recovery: 18, box: { x: -4, y: -20, w: 50, h: 15 }, knockback: 9, hitstop: 8, lunge: 40 };

export const RAPIER_EXT: BazaarExt = { lungeIframes: 5 };

export const RAPIER: WeaponDef = {
  id: 'rapier',
  name: 'Ardent Rapier',
  suit: 'H',
  chain: [
    // At the hip, where Nil holds the blade: −20…−6 px, then −14…0 (crawlers), then high again.
    { ...THRUST, box: { x: 0, y: -20, w: 46, h: 14 } },
    { ...THRUST, box: { x: 0, y: -14, w: 46, h: 14 } },
    { ...THRUST, box: { x: 0, y: -20, w: 46, h: 14 } },
    RAPIER_LUNGE,
  ],
  chainWindow: secs(0.3),
  // Up: a narrow overhead thrust (1 × 2.75 tiles); down (air): a plunging thrust (1.5 × 2.5 tiles).
  up: { ...THRUST, box: { x: -8, y: -62, w: 16, h: 44 } },
  down: { ...THRUST, box: { x: -12, y: -4, w: 24, h: 40 }, knockback: 0 },
  pogo: 18,
  hooks: bazaarHooks(RAPIER_EXT, ardorOnHit),
  view: { nilSheet: 'bazaar-nil-rapier', slashSheet: 'bazaar-slash-rapier', icon: 'weapon-rapier' },
};
