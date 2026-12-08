/**
 * The Iron Oak King's skin (K♦, BIBLE §14.6; BOSSES stream): a hulking iron-plated knight-king with oak roots grown
 * through his armour, a black-iron antler crown, a crimson cloak and a greatsword (a wide steel blade, a bark-wrapped
 * grip, a gold crossguard). Phase 2 (`dmg`): the roots burst out of the breastplate glowing like embers, an antler
 * snapped, the far pauldron gone to a root-clump. 15 colours: `DIAMONDS` shadow, steel, bark, foliage (crimson), gold, torch.
 */
import { DIAMONDS, UNIVERSAL } from '../../../src/content/palettes.ts';
import { sdf, type Canvas, type Sdf } from './rig.ts';
import { limb, rect, shade, type Joints, type KingSkin, type KPose } from './rig.ts';

const r = DIAMONDS.ramps;
export const IRONOAK_PALETTE = [
  '#000000', r['shadow']![0]!, r['shadow']![1]!, r['steel']![0]!, r['steel']![1]!, r['steel']![2]!, r['steel']![3]!, r['bark']![1]!, r['bark']![2]!,
  r['bark']![3]!, r['foliage']![1]!, r['foliage']![2]!, r['foliage']![3]!, r['heraldGold']![1]!, r['torch']![0]!, UNIVERSAL.ramps['glint']![0]!,
] as const;
const O = 1;
const V1 = 2;
const S0 = 3;
const S1 = 4;
const S2 = 5;
const S3 = 6;
const B1 = 7;
const B2 = 8;
const B3 = 9;
const R1 = 10;
const R2 = 11;
const R3 = 12;
const Y1 = 13;
const T = 14;
const G = 15;

type P2D = readonly [number, number];
const armor = shade([S0, S1, S2, S3], S3);
const cape = shade([V1, R1, R2, R3], R3);
const bark = shade([B1, B2, B3], B3);
const hem = 126;

const spike = (b0: P2D, b1: P2D, tip: P2D): Sdf => sdf.poly([b0, b1, tip]);

/** One antler: a main beam up and out from the helm with three tines; `s` = +1 near side, −1 far; `broken` shortens it. */
function antler(cv: Canvas, hx: number, hy: number, s: 1 | -1, broken: boolean): void {
  const k = broken ? 0.55 : 1;
  const bx = hx + s * 5;
  const by = hy - 9;
  const m1: P2D = [bx + s * 7 * k, by - 12 * k];
  const m2: P2D = [bx + s * 11 * k, by - 25 * k];
  const shd = shade([S0, S1, S2], S2);
  cv.part(sdf.smooth(1, limb([bx, by], m1, 2.8, 2.3), limb(m1, m2, 2.3, 1.2)), shd, { depth: 2, contour: V1 });
  for (const [a, b, len] of [[0.3, 8, 11], [0.62, 4, 12], [0.9, 0, 9]] as const) {
    const px = bx + (m2[0] - bx) * a;
    const py = by + (m2[1] - by) * a;
    cv.part(limb([px, py], [px - s * b * 0.5 + s * 3, py - len * k], 1.9, 0.8), shd, { depth: 1.5, contour: V1 });
  }
}

export const IRONOAK: KingSkin = {
  palette: IRONOAK_PALETTE,
  O, rim: S3, glint: G,
  armor: [S0, S1, S2, S3],
  cloth: [V1, R1, R2],
  dims: { chestRx: 23, chestRy: 22, waist: 16, pauldron: [14, 10], legW: 7.4, headR: 10, headDx: 3, headDy: 3, shoulderDx: 22 },

  paintBack(cv: Canvas, J: Joints, p: KPose): void {
    const [cx, cy] = J.chest;
    const dmg = p.dmg === 1;
    // The crimson cloak: a heavy cape off the shoulders, its hem cut in long swallow-tails, gold at the collar.
    const pts: P2D[] = [[cx - 16, cy - 20], [cx + 10, cy - 17], [cx + 12, hem - 10]];
    const m = 8;
    for (let i = 0; i <= m; i++) {
      const t = i / m;
      const x = cx + 10 - t * (52 + p.cloak);
      const tooth = (i % 2 === 0 ? 0 : 10) + (dmg && i % 3 === 0 ? 6 : 0);
      pts.push([x + Math.sin(p.flutter + t * 4) * 1.5, hem - 1 - tooth - t * 2]);
    }
    pts.push([cx - 38 - p.cloak, cy + 6]);
    cv.part(sdf.poly(pts), cape, { depth: 6, contour: V1 });
    cv.part(sdf.ellipse(cx - 2, cy - 17, 14, 4.5), (l) => (l.light > 0.55 ? Y1 : B2), { depth: 2, onPaint: true });
  },

  paintTorso(cv: Canvas, J: Joints, p: KPose): void {
    const [cx, cy] = J.chest;
    const dmg = p.dmg === 1;
    // Riveted plate bands and a heraldic belt; oak roots grown over the breastplate in curling strands.
    cv.part(sdf.box(J.hipX + 1, J.hipY - 11, 16, 3, 0, 1), bark, { depth: 1.6, contour: V1 });
    cv.part(sdf.circle(J.hipX + 5, J.hipY - 11, 3.4), (l) => (l.light > 0.5 ? Y1 : B2), { depth: 1.6, contour: V1 });
    cv.line(cx - 14, cy - 16, cx - 4, cy - 4, B2);
    cv.line(cx - 4, cy - 4, cx - 14, cy + 8, B3);
    cv.line(cx + 4, cy - 18, cx + 8, cy - 2, B3);
    cv.line(cx + 8, cy - 2, cx + 18, cy + 4, B2);
    cv.line(cx - 6, cy + 14, cx + 6, cy + 4, B2);
    cv.part(sdf.ellipse(cx - 2, cy + 2, 9, 7), (l) => (l.light > 0.55 ? S1 : S0), { depth: 3, onPaint: true });
    // The sigil: a gold diamond on the chest (the weald's house).
    cv.part(sdf.poly([[cx + 4, cy - 10], [cx + 10, cy - 3], [cx + 4, cy + 4], [cx - 2, cy - 3]]), (l) => (l.light > 0.5 ? Y1 : B2), { depth: 2, contour: V1 });
    if (dmg) {
      // Phase 2: roots burst out of the breastplate, ember-lit at their cracks.
      for (const [x0, y0, x1, y1] of [[cx - 12, cy - 14, cx - 2, cy + 4], [cx + 14, cy - 12, cx + 4, cy + 6], [cx - 8, cy + 14, cx + 8, cy + 8]] as const) {
        cv.part(limb([x0, y0], [x1, y1], 3, 2), bark, { depth: 1.8, contour: V1 });
        cv.set(Math.round((x0 + x1) / 2), Math.round((y0 + y1) / 2), T);
      }
    }
  },

  paintWeapon(cv: Canvas, J: Joints, p: KPose): void {
    // The greatsword: a bark-wrapped grip, a gold crossguard, a wide steel blade with a fuller.
    const bt = J.at(-30);
    const g1 = J.at(6);
    cv.part(limb(bt, g1, 3, 3), bark, { depth: 1.8, contour: V1 });
    cv.part(sdf.circle(bt[0], bt[1], 4.4), (l) => (l.light > 0.5 ? Y1 : B2), { depth: 1.6, contour: V1 });
    const blade = sdf.poly([J.at(8, -5), J.at(8, 5), J.at(64, 5), J.at(76, 0), J.at(64, -5)]);
    cv.part(blade, (l) => (l.rim > 0.4 && l.d > -1.2 ? S3 : l.light > 0.6 ? S3 : l.light > 0.3 ? S2 : S1), { depth: 2.4, contour: V1 });
    const f0 = J.at(12);
    const f1 = J.at(62);
    cv.line(f0[0], f0[1], f1[0], f1[1], S0);
    const gx = J.at(7);
    cv.part(limb(J.at(7, -9), J.at(7, 9), 2.4, 2.4), (l) => (l.light > 0.5 ? Y1 : B3), { depth: 1.4, contour: V1 });
    void gx;
    if (p.wglow > 1.25) {
      const a = J.at(20);
      const b = J.at(66);
      cv.line(a[0], a[1], b[0], b[1], S3);
    }
  },

  paintHead(cv: Canvas, J: Joints, p: KPose): void {
    const [hx, hy] = J.head;
    const dmg = p.dmg === 1;
    // The black-iron antlers behind the helm, then the great helm: a flat top, a visor slit (its glow painted last).
    antler(cv, hx, hy, -1, false);
    antler(cv, hx, hy, 1, dmg);
    cv.part(sdf.smooth(2, sdf.ellipse(hx, hy - 1, 11, 11.5), sdf.box(hx + 1, hy + 7, 8, 5.5, 0, 2)), armor, { depth: 4, contour: V1 });
    cv.part(sdf.box(hx + 3, hy + 1.5, 7.5, 2.4, 0, 0.6), (l) => (l.d > -1 ? V1 : O), { depth: 1.2 });
    cv.line(hx - 6, hy - 4, hx + 8, hy - 4, S0);
    // A band of gold under the antlers; a root curling over the brow.
    cv.part(sdf.box(hx + 0.5, hy - 9.5, 10.5, 2, 0, 0.6), (l) => (l.light > 0.5 ? Y1 : B2), { depth: 1.2, contour: V1 });
    cv.line(hx - 8, hy - 1, hx - 3, hy + 6, B3);
  },

  paintPauldron(cv: Canvas, _J: Joints, p: KPose, near: boolean, cx: number, cy: number): void {
    if (p.dmg === 1 && !near) {
      // Gone: a clump of roots where it was.
      cv.part(sdf.ellipse(cx - 1, cy - 1, 8, 6), bark, { depth: 2.4, contour: V1 });
      cv.line(cx - 6, cy - 4, cx + 3, cy + 3, B3);
      return;
    }
    const [rx, ry] = this.dims.pauldron;
    const k = near ? 1 : 0.88;
    cv.part(sdf.smooth(2, sdf.ellipse(cx + 1, cy, rx * k, ry * k), sdf.ellipse(cx + 4, cy + 5, rx * k * 0.75, ry * k * 0.9)), armor, { depth: 4.5, contour: V1 });
    // Rivets, and roots curling over the plate; a spike on the near one.
    cv.line(cx - 9 * k, cy - 3, cx + 2, cy + 4 * k, B2);
    cv.line(cx + 2, cy + 4 * k, cx + 10 * k, cy - 1, B3);
    cv.part(spike([cx - 3, cy - 7 * k], [cx + 5, cy - 6 * k], [cx + 1, cy - 17 * k]), shade([S0, S1, S2], S3), { depth: 1.8, contour: V1 });
    if (near) rect(cv, cx + 7, cy + 2, 2, 2, Y1);
  },

  paintEmissive(cv: Canvas, J: Joints, p: KPose): void {
    const [cx, cy] = J.chest;
    const [hx, hy] = J.head;
    const g = p.glow;
    const dmg = p.dmg === 1;
    // The visor slit: torch-orange eyes, flaring in a roar or a charge.
    const ey = Math.round(hy + 1);
    const eye = g < 0.4 ? B1 : T;
    rect(cv, Math.round(hx + 0.5), ey, 3, g > 1.4 ? 2 : 1, eye);
    rect(cv, Math.round(hx + 6), ey, 3, g > 1.4 ? 2 : 1, eye);
    if (g > 1.4) {
      cv.set(Math.round(hx + 1), ey, G);
      cv.set(Math.round(hx + 7), ey, G);
    }
    // Embers in the root cracks (phase 2: many; a king at rest: a few).
    const sparks: (readonly [number, number])[] = dmg ? [[-12, -8], [-6, -2], [10, -6], [6, 2], [0, 10], [-9, 6]] : [[-8, -9], [8, -2]];
    for (const [dx, dy] of sparks) if (g > 0.3) cv.set(Math.round(cx + dx), Math.round(cy + dy), g > 1.3 ? T : B3);
    if (p.glint === 'weapon') {
      const t = J.at(76);
      rect(cv, Math.round(t[0]) - 1, Math.round(t[1]) - 1, 3, 3, G);
    } else if (p.glint === 'crown') rect(cv, Math.round(hx + 11) - 1, Math.round(hy - 34) - 1, 3, 3, G);
    else if (p.glint === 'heart') rect(cv, Math.round(cx + 4) - 1, Math.round(cy - 3) - 1, 3, 3, G);
  },
};
