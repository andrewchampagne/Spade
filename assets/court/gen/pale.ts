/**
 * The King of the Pale Throne's skin (K♠, BIBLE §14.6; BOSSES stream): a ghost-king of cloud and ink. Grey-white plate on
 * a tall thin frame, a helm with an ink-black void for a face and two pearl eyes, a sunburst crown of pale spikes, a
 * tattered cloud mantle that trails in wisps, and a long scythe-sword (a curved blade at the head of a banded shaft).
 * Phase 2 (`dmg`): the helm broken open on the void, the far pauldron gone, the breastplate cracked on violet light.
 * 16 colours: `SPADES` ink, shadow, cloud, violet, pearl + glint.
 */
import { SPADES, UNIVERSAL } from '../../../src/content/palettes.ts';
import { sdf, type Canvas, type Sdf } from './rig.ts';
import { rect, shade, limb, h, type Joints, type KingSkin, type KPose } from './rig.ts';

const r = SPADES.ramps;
export const PALE_PALETTE = [
  '#000000', r['ink']![0]!, r['ink']![1]!, r['ink']![2]!, r['ink']![3]!, r['shadow']![1]!, r['shadow']![2]!, r['cloud']![0]!, r['cloud']![1]!,
  r['cloud']![2]!, r['cloud']![3]!, r['cloud']![4]!, r['violet']![0]!, r['violet']![1]!, r['pearl']![1]!, r['pearl']![2]!, UNIVERSAL.ramps['glint']![0]!,
] as const;
const O = 1;
const I1 = 2;
const I2 = 3;
const I3 = 4;
const H1 = 5;
const H2 = 6;
const C0 = 7;
const C1 = 8;
const C2 = 9;
const C3 = 10;
const W = 11;
const V0 = 12;
const V1 = 13;
const P1 = 14;
const P2 = 15;
const G = 16;

type P2D = readonly [number, number];
const armor = shade([H1, C0, C1, C2], C3);
const cloud = shade([H1, H2, C0, C1], C3);
const hem = 126;

/** A thin spike from a base point to a tip. */
const spike = (b0: P2D, b1: P2D, tip: P2D): Sdf => sdf.poly([b0, b1, tip]);

/** The crown's sunburst: base and tip of spike i of 7 around the helm. */
const rays = (hx: number, hy: number, i: number, dmg: boolean): { b: P2D; t: P2D; n: P2D } => {
  const a = (-165 + i * 25) * (Math.PI / 180);
  const len = (i % 2 === 0 ? 20 : 13) * (dmg && i > 4 ? 0.4 : 1);
  const bx = hx + Math.cos(a) * 9;
  const by = hy - 3 + Math.sin(a) * 11;
  return { b: [bx, by], t: [bx + Math.cos(a) * len, by + Math.sin(a) * len], n: [-Math.sin(a) * 1.8, Math.cos(a) * 1.8] };
};

export const PALE: KingSkin = {
  palette: PALE_PALETTE,
  O, rim: C3, glint: G,
  armor: [H1, C0, C1, C2],
  cloth: [I1, I2, I3],
  dims: { chestRx: 17, chestRy: 22, waist: 12, pauldron: [11, 8], legW: 5.8, headR: 9, headDx: 3, headDy: 2, shoulderDx: 17 },

  paintBack(cv: Canvas, J: Joints, p: KPose): void {
    const [cx, cy] = J.chest;
    const dmg = p.dmg === 1;
    // The mantle: a vast cloud-cloak off the shoulders, its hem a rolling wave, longer and more torn in phase 2.
    const pts: P2D[] = [[cx - 12, cy - 20], [cx + 8, cy - 16], [cx + 10, hem - 8]];
    const m = 22;
    for (let i = 0; i <= m; i++) {
      const t = i / m;
      const x = cx + 8 - t * (56 + p.cloak * 1.4 + (dmg ? 8 : 0));
      const wave = (0.5 + 0.5 * Math.sin(p.flutter + i * 1.25)) * (dmg ? 11 : 7);
      pts.push([x, hem - 2 - wave - t * 4 - (dmg && i % 3 === 0 ? 7 : 0)]);
    }
    pts.push([cx - 44 - p.cloak, cy + 6]);
    cv.part(sdf.poly(pts), cloud, { depth: 7, contour: I2 });
    // Cloud wisps shed behind it: small pale puffs trailing off the hem.
    for (let i = 0; i < 4; i++) {
      const wx = cx - 40 - p.cloak * (0.6 + i * 0.15) - i * 5 + Math.sin(p.flutter + i) * 2;
      const wy = hem - 14 - i * 9 + Math.cos(p.flutter * 0.7 + i * 2) * 2;
      cv.part(sdf.circle(wx, wy, 5 - i * 0.7), cloud, { depth: 3, contour: I2 });
    }
    // An ink lining under the collar.
    cv.part(sdf.ellipse(cx - 2, cy - 16, 12, 5), (l) => (l.light > 0.6 ? I3 : I2), { depth: 3, onPaint: true });
  },

  paintTorso(cv: Canvas, J: Joints, p: KPose): void {
    const [cx, cy] = J.chest;
    const dmg = p.dmg === 1;
    // Ink seams down the breastplate, a pearl belt and buckle.
    cv.line(cx + 3, cy - 20, cx + 3, cy + 6, I3);
    cv.line(cx - 10, cy - 10, cx + 3, cy - 4, I3);
    cv.line(cx + 16, cy - 10, cx + 3, cy - 4, I3);
    cv.part(sdf.box(J.hipX + 1, J.hipY - 11, 12, 2.6, 0, 1), (l) => (l.light > 0.5 ? P2 : P1), { depth: 1.4, contour: I2 });
    cv.part(sdf.circle(J.hipX + 4, J.hipY - 11, 3), (l) => (l.light > 0.5 ? P2 : P1), { depth: 1.6, contour: I2 });
    // The violet gem in a ring of pearl (its light is painted last).
    cv.part(sdf.circle(cx + 3, cy - 4, 6.4), (l) => (l.d > -1.3 ? P1 : I1), { depth: 2 });
    if (dmg) {
      // The breastplate split open on the void, violet light in the cracks.
      cv.part(sdf.poly([[cx - 12, cy - 12], [cx - 2, cy - 8], [cx - 5, cy + 8], [cx - 13, cy + 4]]), (l) => (l.d > -1.1 ? I3 : O), { depth: 2 });
      cv.line(cx - 12, cy - 12, cx - 5, cy - 2, V1);
      cv.line(cx + 16, cy - 8, cx + 10, cy + 1, V1);
      cv.line(cx + 10, cy + 1, cx + 14, cy + 11, V1);
    }
  },

  paintWeapon(cv: Canvas, J: Joints, p: KPose): void {
    // The scythe-sword: a banded shaft and a long curved blade at its head (tip glint on the blade's point).
    const bt = J.at(-36);
    const hd = J.at(80);
    cv.part(limb(bt, hd, 2.9, 2.6), shade([I1, I3, H1, H2], C1), { depth: 2, contour: O });
    for (const k of [-30, -4, 24, 52]) {
      const q = J.at(k);
      cv.part(sdf.circle(q[0], q[1], 3.4), (l) => (l.light > 0.5 ? P2 : P1), { depth: 1.4, contour: I2 });
    }
    const blade = sdf.poly([J.at(38, 3), J.at(60, 17), J.at(82, 24), J.at(98, 17), J.at(92, 9), J.at(72, 11), J.at(52, 5)]);
    cv.part(blade, (l) => (l.rim > 0.4 && l.d > -1.3 ? W : l.light > 0.6 ? C3 : l.light > 0.3 ? C2 : C1), { depth: 2.4, contour: I2 });
    cv.part(sdf.circle(hd[0], hd[1], 4), (l) => (l.light > 0.5 ? P2 : P1), { depth: 1.6, contour: I2 });
    if (p.wglow > 1.25) {
      const a = J.at(60, 17);
      const b = J.at(90, 20);
      cv.line(a[0], a[1], b[0], b[1], W);
    }
  },

  paintHead(cv: Canvas, J: Joints, p: KPose): void {
    const [hx, hy] = J.head;
    const dmg = p.dmg === 1;
    // The crown's sunburst of pale spikes behind the helm, then the tall helm and its ink void.
    for (let i = 0; i < 7; i++) {
      const q = rays(hx, hy, i, dmg);
      cv.part(spike([q.b[0] - q.n[0], q.b[1] - q.n[1]], [q.b[0] + q.n[0], q.b[1] + q.n[1]], q.t), shade([C0, C1, C2], C3), { depth: 1.6, contour: I2 });
    }
    cv.part(sdf.smooth(2, sdf.ellipse(hx, hy - 1, 9.5, 12.5), sdf.box(hx + 1, hy + 8, 6.5, 5, 0, 2)), armor, { depth: 4, contour: I2 });
    if (dmg) cv.erase(sdf.poly([[hx + 1, hy - 15], [hx + 14, hy - 9], [hx + 8, hy - 3], [hx + 5, hy - 8]]));
    cv.part(sdf.ellipse(hx + 3.5, hy + 1.5, 6.4, 8.4), (l) => (l.d > -1 ? I1 : O), { depth: 1.5 });
    // A pearl brow-jewel.
    cv.part(sdf.circle(hx + 1, hy - 9, 1.8), (l) => (l.light > 0.5 ? P2 : P1), { depth: 1 });
  },

  paintPauldron(cv: Canvas, _J: Joints, p: KPose, near: boolean, cx: number, cy: number): void {
    if (p.dmg === 1 && !near) {
      // Gone: a few drifting plates and a puff.
      cv.part(sdf.circle(cx - 2, cy - 4, 4), cloud, { depth: 2, contour: I2 });
      return;
    }
    const [rx, ry] = this.dims.pauldron;
    const k = near ? 1 : 0.86;
    cv.part(sdf.smooth(2, sdf.ellipse(cx + 1, cy, rx * k, ry * k), sdf.ellipse(cx + 3, cy + 4, rx * k * 0.75, ry * k * 0.9)), armor, { depth: 4, contour: I2 });
    // A puff of cloud on top, a pearl stud.
    cv.part(sdf.circle(cx - 1, cy - 8 * k, 4.6 * k), cloud, { depth: 3, contour: I2 });
    cv.part(sdf.circle(cx + 4, cy - 6 * k, 3.4 * k), cloud, { depth: 2.4, contour: I2 });
    if (near) cv.part(sdf.circle(cx + 6, cy + 2, 1.8), (l) => (l.light > 0.5 ? P2 : P1), { depth: 1 });
    if (p.dmg === 1 && near) {
      cv.line(cx - 7, cy - 3, cx - 1, cy + 1, V1);
      cv.line(cx - 1, cy + 1, cx - 3, cy + 6, V1);
    }
  },

  paintEmissive(cv: Canvas, J: Joints, p: KPose): void {
    const [cx, cy] = J.chest;
    const [hx, hy] = J.head;
    const g = p.glow;
    const dmg = p.dmg === 1;
    // The gem: violet with a pearl core, flaring in a roar or a decree.
    const R = g < 0.4 ? 2 : g < 1.2 ? 3 : g < 1.7 ? 3.8 : 4.6;
    for (let y = -6; y <= 6; y++)
      for (let x = -6; x <= 6; x++) {
        const d = Math.hypot(x, y);
        if (d <= R) cv.set(Math.round(cx + 3 + x), Math.round(cy - 4 + y), d < R * 0.4 ? (g > 1.3 ? G : P2) : d < R * 0.75 ? V1 : V0);
        else if (g > 1.3 && d < R + 1.4 && h(x, y, 9) > 0.45) cv.set(Math.round(cx + 3 + x), Math.round(cy - 4 + y), V0);
      }
    // The eyes: two pearl slits in the void (violet and larger in phase 2).
    const ey = Math.round(hy + 0.5);
    const eye = g < 0.4 ? I3 : dmg ? V1 : P2;
    rect(cv, Math.round(hx + 1), ey, 3, dmg ? 2 : 1, eye);
    rect(cv, Math.round(hx + 6), ey, 2, dmg ? 2 : 1, eye);
    if (g > 1.4) {
      cv.set(Math.round(hx + 2), ey, W);
      cv.set(Math.round(hx + 6), ey, W);
    }
    // The crown's tips: pearl points; the glint on the crown's centre spike or the blade's point.
    for (let i = 0; i < 7; i += 2) {
      const q = rays(hx, hy, i, dmg);
      cv.set(Math.round(q.t[0]), Math.round(q.t[1]), g < 0.4 ? C1 : P2);
    }
    if (p.glint === 'weapon') {
      const t = J.at(97, 15);
      rect(cv, Math.round(t[0]) - 1, Math.round(t[1]) - 1, 3, 3, G);
    } else if (p.glint === 'crown') {
      const q = rays(hx, hy, 3, dmg);
      rect(cv, Math.round(q.t[0]) - 1, Math.round(q.t[1]) - 1, 3, 3, G);
    } else if (p.glint === 'heart') rect(cv, Math.round(cx + 3) - 1, Math.round(cy - 4) - 1, 3, 3, G);
  },
};
