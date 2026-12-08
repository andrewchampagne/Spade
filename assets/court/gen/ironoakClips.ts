/**
 * The Iron Oak King's own clips (BOSSES stream): the greatsword's proportions, and the charge: a lane glow's crouch,
 * antlers lowered and the sword dragged back, then the headlong run.
 */
import { BASE, clip, ease, type KPose } from './rig.ts';
import type { ClipSet, Kind } from './clips.ts';

/** Greatsword: the tip 76 px up from the grip, the butt 30 behind; chops from back-high to low forward. */
export const IRONOAK_KIND: Kind = { tipK: 76, buttK: 30, cleaveFrom: 160, cleaveTo: -42, slamWa: -62, slamTip: [140, 125], raise: [40, 14] };

export function ironoakExtras(dmg: 0 | 1): ClipSet {
  const base: KPose = { ...BASE, gx: 108, gy: 96, wa: 88, g2: 14, dmg, glow: dmg ? 1.25 : 1 };
  return {
    // The charge (windup 96, 12 @ 15; active loop, 4 @ 16): sinking low, antlers dipped, the sword dragged back along the floor.
    chargeWindup: clip(base, [
      { at: 0, pose: {} },
      { at: 30, pose: { crouch: 6, lean: 2, gx: 96, gy: 92, wa: 150, g2: 10, glow: 1.3 }, ease: ease.inOut },
      { at: 64, pose: { crouch: 10, lean: 7, head: [5, 5], gx: 88, gy: 100, wa: 198, g2: 8, glow: 1.7, cloak: 4 }, ease: ease.inOut },
      { at: 88, pose: { crouch: 12, lean: 9, head: [6, 6], gx: 86, gy: 102, wa: 204, glow: 2, cloak: 6, glint: 'crown' }, ease: ease.out },
      { at: 96, pose: { lean: 9.4 } },
    ], 12),
    charge: clip({ ...base, crouch: 8, lean: 14, head: [6, 5], gx: 86, gy: 100, wa: 200, g2: 8, glow: 2, cloak: 9 }, [
      { at: 0, pose: { stride: 0.9, by: 0 } },
      { at: 1, pose: { stride: 0, by: -3 } },
      { at: 2, pose: { stride: -0.9, by: 0 } },
      { at: 3, pose: { stride: 0, by: -3 } },
    ], 4, false, 4),
  };
}
