/**
 * The King of the Pale Throne's own clips (BOSSES stream): the scythe-sword's proportions and the scythe throw.
 */
import { BASE, clip, ease, type KPose } from './rig.ts';
import type { ClipSet, Kind } from './clips.ts';

/** Scythe-sword: the shaft's head 80 px up from the grip, 36 behind; the sweep from back-high to low forward. */
export const PALE_KIND: Kind = { tipK: 80, buttK: 36, cleaveFrom: 165, cleaveTo: -35, slamWa: -52, slamTip: [146, 125], raise: [44, 24] };

export function paleExtras(dmg: 0 | 1): ClipSet {
  const base: KPose = { ...BASE, gx: 108, gy: 90, wa: 88, g2: 14, dmg, glow: dmg ? 1.2 : 1 };
  return {
    // The throw (66 ticks, 10 @ 18; active 20, 5 @ 30): the scythe drawn back across the body, then flung out along the floor.
    throwWindup: clip(base, [
      { at: 0, pose: {} },
      { at: 22, pose: { lean: -2, crouch: 2, gx: 96, gy: 78, wa: 120, g2: 14 }, ease: ease.inOut },
      { at: 46, pose: { lean: -6, crouch: 3, gx: 84, gy: 62, wa: 158, g2: 12, wglow: 1.6 }, ease: ease.inOut },
      { at: 60, pose: { lean: -8, crouch: 4, gx: 82, gy: 60, wa: 168, g2: 12, wglow: 2, glint: 'weapon', cloak: 4 }, ease: ease.out },
      { at: 66, pose: { lean: -8.4 } },
    ], 10),
    throw: clip({ ...base, lean: -8, crouch: 4, gx: 82, gy: 60, wa: 168, g2: 12, wglow: 2, cloak: 4 }, [
      { at: 0, pose: {} },
      { at: 6, pose: { lean: 6, crouch: 3, gx: 112, gy: 86, wa: 30, cloak: -5, wglow: 1.6 }, ease: ease.in },
      { at: 20, pose: { lean: 7, gx: 114, gy: 90, wa: 24, wglow: 1.1 }, ease: ease.out },
    ], 5),
  };
}
