/**
 * The Kings' shared clip poses (BOSSES stream): the Ground Slam, the Overhead Cleave, the Royal Decree, walking, the
 * roar and the death, as keyed poses for the rig (`rig.ts`). Each clip's frames ÷ fps fit its stage in the brain
 * (ticks at 120/s: idle 60, slam windup 84 / active 36 / recover 180, cleave 78 / 26 / 78, decree 96 / … / 120).
 * A Kind tunes the weapon (its length and head), so one set of poses serves a mace, a scythe-sword and a greatsword.
 */
import { BASE, clip, ease, rad, type KPose } from './rig.ts';

export interface Kind {
  /** Grip → tip of the weapon (px) and the planted idle's butt (px behind the grip). */
  readonly tipK: number;
  readonly buttK: number;
  /** The cleave's arc: start angle (back-high), end angle (low forward). */
  readonly cleaveFrom: number;
  readonly cleaveTo: number;
  /** The slam's plant angle (degrees, negative = pointing down-forward) and tip target (frame px). */
  readonly slamWa: number;
  readonly slamTip: readonly [number, number];
  /** Where the weapon's tip rests when raised overhead (frame px; default 40, 10). */
  readonly raise?: readonly [number, number];
}

/** The grip that puts the weapon's tip at (tx, ty) with the weapon at `wa` degrees. */
export function gripFor(k: Kind, tx: number, ty: number, wa: number): Pick<KPose, 'gx' | 'gy' | 'wa'> {
  const a = rad(wa);
  return { gx: tx - Math.cos(a) * k.tipK, gy: ty + Math.sin(a) * k.tipK, wa };
}

export type ClipSet = Record<string, KPose[]>;

const idleGrip = (k: Kind): Pick<KPose, 'gx' | 'gy' | 'wa' | 'g2'> => ({ gx: 108, gy: Math.round(126 - k.buttK), wa: 88, g2: 14 });

/** The common clips for one look (`dmg` 0 = phase 1, 1 = the damaged phase-2 look). Death and the roar are listed too. */
export function commonClips(k: Kind, dmg: 0 | 1): ClipSet {
  const base: KPose = { ...BASE, ...idleGrip(k), dmg, glow: dmg ? 1.2 : 1 };
  const slamEnd = gripFor(k, k.slamTip[0], k.slamTip[1], k.slamWa);
  const tipUp = (wa: number, tx: number, ty: number): Pick<KPose, 'gx' | 'gy' | 'wa'> => gripFor(k, tx, ty, wa);
  const R = k.raise ?? [40, 10];
  const c: ClipSet = {};

  c['idle'] = clip(base, [
    { at: 0, pose: {} },
    { at: 4, pose: { by: -1, lean: 0.8, glow: dmg ? 1.35 : 1.12, cloak: 1 }, ease: ease.inOut },
  ], 8, false, 8);

  c['move'] = clip({ ...base, lean: 1.6, gx: 106, gy: Math.round(124 - k.buttK) }, [
    { at: 0, pose: { stride: 0.95, by: 0, cloak: 2 } },
    { at: 2, pose: { stride: 0, by: -2 } },
    { at: 4, pose: { stride: -0.95, by: 0, cloak: 3 } },
    { at: 6, pose: { stride: 0, by: -2 } },
  ], 8, false, 8);

  c['slamWindup'] = clip(base, [
    { at: 0, pose: {} },
    { at: 18, pose: { crouch: 5, lean: -1, gy: base.gy - 6, wa: 82, glow: 1.2 }, ease: ease.inOut },
    { at: 46, pose: { crouch: 2, lean: -4, ...tipUp(108, R[0] + 22, R[1] - 4), g2: 16, wglow: 1.5, cloak: 3 }, ease: ease.inOut },
    { at: 72, pose: { crouch: -2, lean: -7, ...tipUp(128, R[0], R[1]), g2: 16, wglow: 2, glow: 1.6, cloak: 5 }, ease: ease.out },
    { at: 76, pose: { glint: 'weapon' } },
    { at: 84, pose: { lean: -7.4 } },
  ], 12);

  const raised = { crouch: -2, lean: -7, ...tipUp(128, R[0], R[1]), g2: 16, wglow: 2, glow: 1.6, cloak: 5 } satisfies Partial<KPose>;
  c['slam'] = clip({ ...base, ...raised }, [
    { at: 0, pose: {} },
    { at: 8, pose: { crouch: 7, lean: 7, ...slamEnd, g2: -16, wglow: 2, cloak: -4, glow: 1.8 }, ease: ease.in },
    { at: 15, pose: { crouch: 8, lean: 7.6, wglow: 1.4, cloak: -2 }, ease: ease.out },
    { at: 36, pose: { crouch: 8, lean: 8, wglow: 1.1 } },
  ], 6);

  c['recover'] = clip({ ...base, crouch: 8, lean: 8, ...slamEnd, g2: -16, wglow: 1, glow: 0.8 }, [
    { at: 0, pose: {} },
    { at: 2, pose: { by: -1.2, lean: 9, crouch: 6.5, wa: k.slamWa + 5, cloak: 2 } },
    { at: 4, pose: { by: 0, lean: 8, crouch: 8, wa: k.slamWa, head: [1, 2] } },
    { at: 6, pose: { by: 0.8, lean: 7, crouch: 9, head: [2, 3] } },
  ], 8, false, 8);

  c['rest'] = clip({ ...base, crouch: 4, lean: 3, head: [2, 3], gx: 98, gy: 92, wa: 38, g2: 12, glow: 0.85, wglow: 0.9 }, [
    { at: 0, pose: {} },
    { at: 4, pose: { by: 1, crouch: 5, lean: 3.6, glow: 0.7 } },
  ], 8, false, 8);

  c['cleaveWindup'] = clip(base, [
    { at: 0, pose: {} },
    { at: 20, pose: { crouch: 3, lean: -2, gx: 96, gy: 70, wa: 100 }, ease: ease.inOut },
    { at: 48, pose: { crouch: 0, lean: -5, gx: 88, gy: 48, wa: 135, g2: 16, wglow: 1.5, cloak: 3 }, ease: ease.inOut },
    { at: 68, pose: { crouch: -1, lean: -8, gx: 84, gy: 42, wa: k.cleaveFrom, g2: 16, wglow: 2, cloak: 5, glint: 'weapon' }, ease: ease.out },
    { at: 78, pose: { lean: -8.4 } },
  ], 12);

  c['cleave'] = clip({ ...base, crouch: -1, lean: -8, gx: 84, gy: 42, wa: k.cleaveFrom, g2: 16, wglow: 2, cloak: 5 }, [
    { at: 0, pose: {} },
    { at: 5, pose: { gx: 86, gy: 36, wa: (k.cleaveFrom + 90) / 2 + 10, lean: -5, cloak: 2 }, ease: ease.out },
    { at: 10, pose: { gx: 94, gy: 54, wa: (k.cleaveTo + 90) / 2, lean: 3, crouch: 1, cloak: -4, wglow: 2 }, ease: ease.in },
    { at: 15, pose: { gx: 100, gy: 62, wa: k.cleaveTo + 40, lean: 6, crouch: 3, cloak: -6 }, ease: ease.in },
    { at: 26, pose: { gx: 100, gy: 68, wa: k.cleaveTo, lean: 8, crouch: 5, cloak: -2, wglow: 1.2 }, ease: ease.out },
  ], 8);

  c['decreeWindup'] = clip(base, [
    { at: 0, pose: {} },
    { at: 24, pose: { lean: -2, crouch: 1, gx: 98, gy: 62, wa: 90, g2: 14 }, ease: ease.inOut },
    { at: 56, pose: { lean: -4, crouch: -2, gx: 96, gy: 38, wa: 94, g2: 16, glow: 1.5, wglow: 1.6, cloak: 4, head: [-1, -3] }, ease: ease.inOut },
    { at: 82, pose: { lean: -5, crouch: -3, gx: 94, gy: 30, wa: 98, g2: 16, glow: 2, wglow: 2, cloak: 6, head: [-1.5, -4], glint: 'crown' }, ease: ease.out },
    { at: 96, pose: { lean: -5.4 } },
  ], 12);

  c['decree'] = clip({ ...base, lean: -5, crouch: -3, gx: 94, gy: 30, wa: 98, g2: 16, glow: 2, wglow: 2, cloak: 6, head: [-1.5, -4] }, [
    { at: 0, pose: {} },
    { at: 3, pose: { glow: 1.7, wglow: 1.7, cloak: 7, by: -1 } },
  ], 6, false, 6);

  c['roar'] = clip({ ...base, dmg: 0 }, [
    { at: 0, pose: { lean: -3, crouch: 2 } },
    { at: 14, pose: { crouch: 5, lean: -2, glow: 1.3, cloak: 3 }, ease: ease.inOut },
    { at: 27, pose: { crouch: -3, lean: -9, head: [-3, -4], open: 1, gx: 92, gy: 40, wa: 105, g2: 18, glow: 2, wglow: 2, cloak: 8 }, ease: ease.out },
    { at: 31, pose: { dmg: 1 } },
    { at: 60, pose: { lean: -7, head: [-2, -4], open: 0.8, cloak: 6 }, ease: ease.inOut },
    { at: 72, pose: { lean: -2, head: [0, 0], open: 0, crouch: 0, gx: 108, gy: Math.round(126 - k.buttK), wa: 88, g2: 14, glow: 1.4, wglow: 1.2, cloak: 1 }, ease: ease.inOut },
  ], 10);

  c['death'] = clip({ ...base, dmg: 1, lean: -4, crouch: 4, glow: 2, head: [-1, -2] }, [
    { at: 0, pose: {} },
    { at: 6, pose: { crouch: 12, lean: 6, drop: 0.12, gy: 88, wa: 22, glow: 1.6 }, ease: ease.in },
    { at: 10, pose: { crouch: 20, lean: 10, drop: 0.32, wa: -20, glow: 1.1, head: [3, 4] }, ease: ease.in },
    { at: 14, pose: { crouch: 26, lean: 12, drop: 0.62, glow: 0.5 }, ease: ease.in },
    { at: 20, pose: { crouch: 30, lean: 13, drop: 1, glow: 0 }, ease: ease.in },
  ], 6);
  return c;
}
