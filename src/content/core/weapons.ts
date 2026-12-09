/**
 * The Edge, Nil's starting weapon (DESIGN_BIBLE §7.2): a notched black blade. Three side hits (high, low, wide) of 10
 * on a 34-tick cycle (active ticks 0–6, 27 recovery), the chain resets after 0.35 s idle; hit 3 is wider and knocks
 * back ×1.5; up 2×2.6 tiles, down 2.3×2.3 tiles (air, pogo 18; wider than §7.2, see below). P2-T16.1: every box
 * ~18% bigger than §7.2's (the user: "make the sword swing slightly bigger"); P2-T16.2: then 33% bigger again (the
 * user: "the character's sword swings at 33 percent bigger"), heights grown about each box's centre. Boxes are px
 * from Nil's bottom-centre facing right (2026-12-08, the user: the swing covers more radius, +10° of sweep, and every
 * box 10% bigger again, see `slashView.ts` for the arcs) (Nil's hurtbox is 11×21, so his chest is about 12 px above the feet). Any
 * swing's active box also cuts light hostile shots (P2-T16.2, `Projectiles.cut`). 2026-12-09 (the user: "make it so that
 * the edge is permanently 60 percent big and a little thicker"): every box below is grown by `EDGE_SIZE` about Nil's
 * hand, as a Size Charm grows it (`scaleBox`), and `slashView.ts` draws its arcs at the same size, a little thicker. Size
 * Charms still stack on top. This file owns these numbers. Pure data.
 */
import type { PxBox, SwingDef, WeaponDef } from '../../schema/index.ts';
import { secs } from '../../sim/tuning.ts';

/** The Edge's permanent size (the user, 2026-12-09: "60 percent big"); the slash arcs read it too. */
export const EDGE_SIZE = 1.6;
/** Height (px above the feet) the Edge grows about: Nil's hand (as `WEAPON_PIVOT_Y` in `combat.ts`). */
const PIVOT_Y = -12;
/** A box (the base sizes below) grown by `EDGE_SIZE` about Nil's hand, in whole px. */
const grow = (b: PxBox): PxBox => ({
  x: Math.round(b.x * EDGE_SIZE),
  y: Math.round(PIVOT_Y + (b.y - PIVOT_Y) * EDGE_SIZE),
  w: Math.round(b.w * EDGE_SIZE),
  h: Math.round(b.h * EDGE_SIZE),
});

/** §7.2: 10 damage, instant (startup 0), active 7, recovery 27: a 34-tick cycle. §3.3: 6 ticks of hit-stop. */
const SIDE: Omit<SwingDef, 'box'> = { damage: 10, startup: 0, active: 7, recovery: 27, knockback: 7, hitstop: 6 };

export const EDGE: WeaponDef = {
  id: 'edge',
  name: 'The Edge',
  suit: 'S',
  chain: [
    // (Sizes before EDGE_SIZE.) High: 2.6×1.6 tiles, from just behind the centre to 38 px in front, across the chest and head.
    { ...SIDE, box: grow({ x: -3, y: -31, w: 45, h: 28 }) },
    // Low: the same reach, across the chest and knees (4 px under the feet: crawlers).
    { ...SIDE, box: grow({ x: -3, y: -23, w: 45, h: 28 }) },
    // Wide: 3×1.75 tiles, ×1.5 knockback.
    { ...SIDE, box: grow({ x: -5, y: -29, w: 53, h: 31 }), knockback: 10.5 },
  ],
  chainWindow: secs(0.35),
  // Up: 2×2.6 tiles over the head (widened from §7.2's 1.0 to match the arc; it overlaps the hood).
  up: { ...SIDE, box: grow({ x: -18, y: -61, w: 35, h: 45 }) },
  // Down (air only): 2.3×2.3 tiles under the feet (widened from §7.2's 1.2×1.4: generous pogo, §1.2 rule 1).
  down: { ...SIDE, box: grow({ x: -20, y: -6, w: 41, h: 41 }), knockback: 0 },
  pogo: 18,
  // The special (L): a whirling blade thrown ahead that bursts on impact and swoops home (`sim/level/whirl.ts`).
  special: 'whirl',
  view: { nilSheet: 'nil', slashSheet: 'slash-edge', icon: 'weapon-edge' },
};

export const CORE_WEAPONS: readonly WeaponDef[] = [EDGE];
