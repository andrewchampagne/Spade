/**
 * The Edge, Nil's starting weapon (DESIGN_BIBLE §7.2): a notched black blade. Three side hits (high, low, wide) of 10
 * on a 34-tick cycle (active ticks 0–6, 27 recovery), the chain resets after 0.35 s idle; hit 3 is wider and knocks
 * back ×1.5; up 1.5×1.9 tiles, down 1.75×1.75 tiles (air, pogo 18; wider than §7.2, see below). P2-T16.1: every box
 * ~18% bigger than §7.2's (the user: "make the sword swing slightly bigger"). Boxes are px from Nil's bottom-centre facing right
 * (Nil's hurtbox is 11×21, so his chest is about 12 px above the feet). This file owns these numbers. Pure data.
 */
import type { SwingDef, WeaponDef } from '../../schema/index.ts';
import { secs } from '../../sim/tuning.ts';

/** §7.2: 10 damage, instant (startup 0), active 7, recovery 27: a 34-tick cycle. §3.3: 6 ticks of hit-stop. */
const SIDE: Omit<SwingDef, 'box'> = { damage: 10, startup: 0, active: 7, recovery: 27, knockback: 7, hitstop: 6 };

export const EDGE: WeaponDef = {
  id: 'edge',
  name: 'The Edge',
  suit: 'S',
  chain: [
    // High: 1.9×1.2 tiles, from just behind the centre to 29 px in front, across the chest and head.
    { ...SIDE, box: { x: -2, y: -27, w: 31, h: 19 } },
    // Low: the same reach, across the chest and knees.
    { ...SIDE, box: { x: -2, y: -19, w: 31, h: 19 } },
    // Wide: 2.25×1.3 tiles, ×1.5 knockback.
    { ...SIDE, box: { x: -4, y: -24, w: 36, h: 21 }, knockback: 10.5 },
  ],
  chainWindow: secs(0.35),
  // Up: 1.5×1.9 tiles over the head (widened from §7.2's 1.0 to match the arc; it overlaps the hood).
  up: { ...SIDE, box: { x: -12, y: -49, w: 24, h: 31 } },
  // Down (air only): 1.75×1.75 tiles under the feet (widened from §7.2's 1.2×1.4: generous pogo, §1.2 rule 1).
  down: { ...SIDE, box: { x: -14, y: -4, w: 28, h: 28 }, knockback: 0 },
  pogo: 18,
  view: { nilSheet: 'nil', slashSheet: 'slash-edge', icon: 'weapon-edge' },
};

export const CORE_WEAPONS: readonly WeaponDef[] = [EDGE];
