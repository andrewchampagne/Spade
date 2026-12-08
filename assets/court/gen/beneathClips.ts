/**
 * The King Beneath's own clips (BOSSES stream): the scepter-maul's proportions and the Heartlight beam's tell and hold.
 */
import { BASE, clip, ease, type KPose } from './rig.ts';
import type { ClipSet, Kind } from './clips.ts';

/** Maul: the tip 70 px up the shaft from the grip, the butt 44 behind it; the cleave from back-high to low forward. */
export const BENEATH_KIND: Kind = { tipK: 74, buttK: 30, cleaveFrom: 160, cleaveTo: -42, slamWa: -62, slamTip: [140, 125] };

export function beneathExtras(dmg: 0 | 1): ClipSet {
  const base: KPose = { ...BASE, gx: 108, gy: 90, wa: 88, g2: 0, dmg, glow: dmg ? 1.2 : 1 };
  return {
    // Heartlight (90 ticks, 10 @ 13): the maul drops to his side, the ribcage opens and the lantern-heart gathers.
    beamWindup: clip(base, [
      { at: 0, pose: {} },
      { at: 20, pose: { lean: -3, crouch: 4, gx: 98, gy: 88, wa: 78, glow: 1.2 }, ease: ease.inOut },
      { at: 60, pose: { lean: -8, crouch: 2, head: [-3, -4], open: 0.4, glow: 1.8, gx: 96, gy: 92, wa: 62 }, ease: ease.inOut },
      { at: 80, pose: { lean: -9, crouch: 1, glow: 2, head: [-3, -5], open: 0.7, glint: 'heart' }, ease: ease.out },
      { at: 90, pose: { lean: -9.5 } },
    ], 10),
    beam: clip({ ...base, lean: -9.5, crouch: 1, head: [-3, -5], open: 0.7, gx: 96, gy: 92, wa: 62, glow: 2 }, [
      { at: 0, pose: {} },
      { at: 2, pose: { glow: 1.75, lean: -10.4, by: -1 } },
    ], 4, false, 4),
  };
}
