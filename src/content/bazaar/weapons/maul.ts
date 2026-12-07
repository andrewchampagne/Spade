/**
 * ♣ The Lantern Maul (DESIGN_BIBLE §7.2; P3-BZ-T04): slow and heavy. Two swings of 26 (an overhead smash, then a
 * rising upswing) on an 80-tick cycle (12 startup: the heft), each staggering non-bosses and breaking shields from
 * the front, 18 ticks of hit-stop (§3.3 "Maul stagger 18"). Hold the attack 0.5 s: a 40-damage slam and a ground
 * shockwave 3 tiles each way at 18 tiles/s for 18; charged in the air it plunges at 30 tiles/s into the slam. Pogo 16.
 * Boxes are ×1.6 the bible's 1.4×1.4 tiles, as the Edge's grew (P2-T16, the user: "bigger" swings). Numbers tuned to
 * the Edge's DPS (T07, PROGRESS Decisions). Pure data.
 */
import type { SwingDef, WeaponDef } from '../../../schema/index.ts';
import { secs } from '../../../sim/tuning.ts';
import { bazaarHooks, type BazaarExt } from './runtime.ts';

/** §7.2: 26 a hit; cycle 66 → 80 ticks (DPS band, T07): startup 12, active 8, recovery 60. */
const SWING: Omit<SwingDef, 'box'> = { damage: 26, startup: 12, active: 8, recovery: 60, knockback: 9, hitstop: 18, stagger: true, breaksShield: true };

/** The charged slam: 40, a short drop of the head (6), live 6, a long heavy recovery (54): 66 ticks after the hold. */
export const MAUL_SLAM: SwingDef = { damage: 40, startup: 6, active: 6, recovery: 54, box: { x: -6, y: -30, w: 40, h: 34 }, knockback: 12, hitstop: 18, stagger: true, breaksShield: true };

export const MAUL_EXT: BazaarExt = {
  charge: {
    ticks: secs(0.5),
    slam: MAUL_SLAM,
    plunge: { speed: 30, box: { x: -16, y: -8, w: 32, h: 24 }, maxTicks: secs(1.5) },
    // 3 tiles each way at 18 tiles/s (≈ 20 ticks); the wave's box is a tile wide, a tile and a quarter tall.
    wave: { reach: 3, speed: 18, swing: { damage: 18, startup: 0, active: 1, recovery: 0, box: { x: -8, y: -20, w: 16, h: 20 }, knockback: 8, hitstop: 6, stagger: true } },
  },
};

export const MAUL: WeaponDef = {
  id: 'maul',
  name: 'Lantern Maul',
  suit: 'C',
  chain: [
    // Overhead smash: from behind the shoulder down in front (2.4 × 2.25 tiles).
    { ...SWING, box: { x: -2, y: -34, w: 38, h: 36 } },
    // Rising upswing: the same reach, a touch lower, harder knockback.
    { ...SWING, box: { x: -2, y: -30, w: 38, h: 32 }, knockback: 12 },
  ],
  chainWindow: secs(0.45),
  up: { ...SWING, box: { x: -18, y: -62, w: 36, h: 40 } },
  // Down (air): a quick hammer-drop under the feet (startup 4, it has to pogo).
  down: { ...SWING, startup: 4, active: 10, recovery: 52, box: { x: -18, y: -4, w: 36, h: 34 }, knockback: 0 },
  pogo: 16,
  charge: { ticks: secs(0.5), swing: MAUL_SLAM },
  hooks: bazaarHooks(MAUL_EXT),
  view: { nilSheet: 'bazaar-nil-maul', slashSheet: 'bazaar-slash-maul', icon: 'weapon-maul' },
};
