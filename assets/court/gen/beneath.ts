/**
 * The King Beneath's skin (K♣, BIBLE §14.6; BOSSES stream): a buried cave monarch, hunched under a mantle of
 * stalactite-spikes crusted with violet crystal, a hollow ribcage with a cyan lantern for a heart, an amber
 * lantern-crown, and a crystal-headed scepter-maul. 16 colours: `CLUBS` void, stone, crystal, amber, biolume + glint.
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import { sdf, type Canvas, type Sdf } from './rig.ts';
import { h, rect, shade, limb, type Joints, type KingSkin, type KPose } from './rig.ts';

const r = CLUBS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
export const BENEATH_PALETTE = [
  '#000000', c('void', 0), c('void', 1), c('void', 2), c('void', 3), c('stone', 1), c('stone', 2), c('stone', 3),
  c('crystal', 0), c('crystal', 1), c('crystal', 2), c('amber', 1), c('amber', 2), c('amber', 3), c('biolume', 0), c('biolume', 1),
  UNIVERSAL.ramps['glint']![0]!,
] as const;
const O = 1;
const V1 = 2;
const V2 = 3;
const V3 = 4;
const S1 = 5;
const S2 = 6;
const S3 = 7;
const X1 = 8;
const X2 = 9;
const X3 = 10;
const A1 = 11;
const A2 = 12;
const A3 = 13;
const B0 = 14;
const B1 = 15;
const G = 16;
/** The crown's spike offsets from the head's centre. */
const CROWN = [-9, -4.5, 0.5, 5.5, 10] as const;
const lanternAt = (hx: number, hy: number, i: number): P2 => [Math.round(hx + CROWN[i]! + (i - 2) * 0.6), Math.round(hy - 10 - 14 - 3)];

type P2 = readonly [number, number];
const armor = shade([V3, S1, S2, S3], S3);
const crystal = shade([X1, X2, X3], X3);

/** A polygon spike from a base segment to a tip. */
const spike = (b0: P2, b1: P2, tip: P2): Sdf => sdf.poly([b0, b1, tip]);

export const BENEATH: KingSkin = {
  palette: BENEATH_PALETTE,
  O, rim: S3, glint: G,
  armor: [V3, S1, S2, S3],
  cloth: [V1, V2, V3],
  dims: { chestRx: 21, chestRy: 22, waist: 15, pauldron: [13, 9], legW: 6.8, headR: 10, headDx: 4, headDy: 3, shoulderDx: 20 },

  paintBack(cv: Canvas, J: Joints, p: KPose): void {
    const [cx, cy] = J.chest;
    // The mantle's stalactite crest: crystal-crusted spikes fanning up and back from the hunched shoulders.
    const broken = p.dmg === 1;
    const n = 7;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const bx = cx - 26 + t * 30;
      const by = cy - 14 + (t - 0.5) * 3;
      const ang = (1.95 + t * 0.15) * Math.PI - t * 0.5 * Math.PI * 0.55;
      let len = (i % 2 === 0 ? 30 : 21) + (i === 2 ? 5 : 0);
      if (broken && (i === 1 || i === 3 || i === 5)) len *= 0.45;
      const tip: P2 = [bx + Math.cos(ang) * len * 0.8 - 3 + p.cloak * 0.2, by - Math.abs(Math.sin(ang)) * len - 2];
      cv.part(spike([bx - 5, by + 3], [bx + 5, by + 3], tip), crystal, { depth: 3, contour: V1 });
    }
    // The cloak: a ragged sheet of cave-dark cloth from the shoulders, trailing behind, hem torn into stalagmite points.
    const hem = FH_HEM;
    const lx = cx - 34 - p.cloak;
    const pts: P2[] = [[cx - 14, cy - 18], [cx + 8, cy - 15], [cx + 12, hem - 14]];
    const m = 9;
    for (let i = 0; i <= m; i++) {
      const t = i / m;
      const x = cx + 10 - t * (46 + p.cloak) + Math.sin(p.flutter + t * 5) * 1.5;
      const tooth = (i % 2 === 0 ? 0 : 7) + h(i, 3) * 4;
      pts.push([x, hem - tooth - t * 1.5 + Math.sin(p.flutter * 0.8 + i) * 0.8]);
    }
    pts.push([lx, cy + 10]);
    cv.part(sdf.poly(pts), (l) => (l.rim > 0.6 && l.d > -1.3 ? S1 : l.light > 0.62 ? V3 : l.light > 0.3 ? V2 : V1), { depth: 6, contour: O });
    // A violet crystal cluster growing off the cloak's lower back.
    const gx = cx - 28 - p.cloak * 0.4;
    const gy = hem - 16;
    cv.part(spike([gx - 4, gy + 6], [gx + 4, gy + 6], [gx - 2, gy - 12]), crystal, { depth: 2.5, contour: V1 });
    cv.part(spike([gx + 3, gy + 6], [gx + 10, gy + 6], [gx + 9, gy - 5]), crystal, { depth: 2, contour: V1 });
  },

  paintTorso(cv: Canvas, J: Joints, p: KPose): void {
    const [cx, cy] = J.chest;
    const dmg = p.dmg === 1;
    // Crystal crust on the plates: clusters at the sides and belly.
    cv.part(spike([cx - 17, cy + 14], [cx - 9, cy + 18], [cx - 15, cy + 4]), crystal, { depth: 2, contour: V1 });
    cv.part(spike([cx + 13, cy + 18], [cx + 19, cy + 8], [cx + 20, cy + 15]), crystal, { depth: 2, contour: V1 });
    // The belt of stone and the buckle.
    cv.part(sdf.box(J.hipX + 1, J.hipY - 11, 14, 3, 0, 1), armor, { depth: 1.6, contour: V1 });
    cv.part(sdf.box(J.hipX + 5, J.hipY - 11, 3, 3.4, 0, 0.6), crystal, { depth: 1.2 });
    // The hollow ribcage: a cavity, the ribs (a spine and arcs) and the lantern-heart.
    const ox = cx + 3;
    const oy = cy - 1;
    const cav = sdf.ellipse(ox, oy, dmg ? 11.5 : 10, dmg ? 14 : 12.5);
    cv.part(cav, (l) => (l.d > -1.2 ? V1 : O), { depth: 2 });
    for (let i = 0; i < 4; i++) {
      const yy = oy - 8 + i * 5.2;
      const hw = 8.2 - Math.abs(i - 1.2) * 1.4 - (dmg && i === 2 ? 3 : 0);
      cv.line(ox - hw, yy + 1.5, ox - 1, yy, S2);
      cv.line(ox + 1, yy, ox + hw, yy + 1.2, S3, (t) => dmg && i === 1 && t > 0.55);
    }
    cv.line(ox, oy - 12, ox, oy + 12, S1);
    if (dmg) {
      // The breastplate cracked through: cyan light leaking from the seams.
      cv.line(cx - 15, cy - 14, cx - 9, cy - 7, B0);
      cv.line(cx - 9, cy - 7, cx - 12, cy + 2, B0);
      cv.line(cx + 16, cy - 10, cx + 12, cy - 3, B0);
      cv.line(cx + 12, cy - 3, cx + 15, cy + 8, B0);
      cv.line(cx - 6, cy + 14, cx - 2, cy + 9, B0);
    }
  },

  paintWeapon(cv: Canvas, J: Joints, p: KPose): void {
    // The scepter-maul: a long stone-iron shaft with a collar and a crystal cluster for a head.
    const bt = J.at(-30);
    const nk = J.at(40);
    cv.part(limb(bt, nk, 3.6, 3.2), (l) => (l.rim > 0.5 && l.d > -1.2 ? S3 : l.light > 0.6 ? S2 : S1), { depth: 2.2, contour: V1 });
    cv.part(sdf.circle(bt[0], bt[1], 4.4), armor, { depth: 1.5, contour: V1 });
    for (const k of [-4, 8]) {
      const q = J.at(k);
      cv.part(sdf.circle(q[0], q[1], 3.5), armor, { depth: 1.4, contour: V1 });
    }
    // The head: a collar and three crystals (centre long, two splayed).
    const c0 = J.at(43);
    cv.part(sdf.circle(c0[0], c0[1], 5.4), armor, { depth: 2, contour: V1 });
    const crys = (k: number, f: number, len: number, spread: number, wid: number): void => {
      const base = J.at(k, f);
      const a = Math.atan2(J.u[1], J.u[0]) + spread;
      const tip: P2 = [base[0] + Math.cos(a) * len, base[1] + Math.sin(a) * len];
      const nx = -Math.sin(a) * wid;
      const ny = Math.cos(a) * wid;
      cv.part(spike([base[0] - nx, base[1] - ny], [base[0] + nx, base[1] + ny], tip), crystal, { depth: 2.4, contour: V1 });
    };
    crys(44, 0, 30, 0, 6);
    crys(43, -2, 22, 0.62, 5);
    crys(43, 2, 22, -0.62, 5);
    // Charged: the crystals burn cyan from within.
    if (p.wglow > 1.25) {
      const tip = J.at(70);
      const mid = J.at(56);
      cv.line(mid[0], mid[1], tip[0], tip[1], B1);
      cv.line(J.at(46)[0], J.at(46)[1], mid[0], mid[1], B0);
    }
  },

  paintHead(cv: Canvas, J: Joints, p: KPose): void {
    const [hx, hy] = J.head;
    const dmg = p.dmg === 1;
    // The helm: a tall skull of stone, its face a dark cowl; a heavy brow and a stone jaw that drops when it roars.
    const jaw = p.open * 5;
    cv.part(sdf.smooth(2, sdf.ellipse(hx, hy - 1, 10.5, 11.5), sdf.box(hx + 1.5, hy + 8 + jaw * 0.2, 7.5, 5, 0, 2)), armor, { depth: 4, contour: V1 });
    cv.part(sdf.ellipse(hx + 4, hy + 1.5, 6, 6.6), (l) => (l.d > -1 ? V1 : O), { depth: 1.5 });
    if (p.open > 0.2) cv.part(sdf.box(hx + 3.5, hy + 8 + jaw * 0.5, 5, 2 + jaw * 0.6, 0, 1), (l) => (l.light > 0.7 ? S2 : O), { depth: 1.2 });
    // The crown: a band, five spikes (the tall three carry lanterns), cracked in phase 2.
    cv.part(sdf.box(hx + 0.5, hy - 9.5, 10.8, 2.6, 0, 0.8), armor, { depth: 1.6, contour: V1 });
    CROWN.forEach((dx, i) => {
      let len = i % 2 === 0 ? 14 : 8;
      if (dmg && i === 3) len = 3;
      const bx = hx + dx;
      const by = hy - 10;
      cv.part(spike([bx - 2.2, by + 1], [bx + 2.2, by + 1], [bx + (i - 2) * 0.6, by - len]), armor, { depth: 1.6, contour: V1 });
      if (i % 2 === 0 && !(dmg && i === 4)) {
        // The lantern cage hangs from the tip (its flame is painted last, after the outline).
        cv.part(sdf.box(bx + (i - 2) * 0.6, by - len - 3, 3, 4, 0, 0.7), (l) => (l.light > 0.55 ? A1 : V2), { depth: 1.4, contour: V1 });
      }
    });
  },

  paintPauldron(cv: Canvas, _J: Joints, p: KPose, near: boolean, cx: number, cy: number): void {
    // Phase 2: the far pauldron has shattered off; the near one is cracked and glowing from within.
    if (p.dmg === 1 && !near) {
      cv.part(spike([cx - 6, cy + 2], [cx + 6, cy + 4], [cx + 1, cy - 9]), crystal, { depth: 2, contour: V1 });
      return;
    }
    const [rx, ry] = this.dims.pauldron;
    const k = near ? 1 : 0.86;
    cv.part(sdf.smooth(2, sdf.ellipse(cx + 1, cy, rx * k, ry * k), sdf.ellipse(cx + 4, cy + 4, rx * k * 0.75, ry * k * 0.9)), armor, { depth: 4, contour: V1 });
    // A crystal crust on top: two spikes (one broken in phase 2).
    const broke = p.dmg === 1 && near;
    cv.part(spike([cx - 6, cy - 5], [cx + 1, cy - 5], [cx - 4, cy - 17 * k * (broke ? 0.45 : 1)]), crystal, { depth: 2.2, contour: V1 });
    cv.part(spike([cx + 1, cy - 6], [cx + 8, cy - 5], [cx + 7, cy - 13 * k]), crystal, { depth: 2, contour: V1 });
    if (near) cv.part(sdf.circle(cx + 7, cy + 2, 2.2), crystal, { depth: 1.2 });
    if (p.dmg === 1 && near) {
      cv.line(cx - 8, cy - 4, cx - 2, cy + 1, B0);
      cv.line(cx - 2, cy + 1, cx - 4, cy + 7, B0);
      cv.line(cx - 2, cy + 1, cx + 5, cy + 4, B0);
    }
  },

  paintEmissive(cv: Canvas, J: Joints, p: KPose): void {
    const [cx, cy] = J.chest;
    const [hx, hy] = J.head;
    const g = p.glow;
    const dmg = p.dmg === 1;
    // The lantern-heart: a cyan ring, a bright core, a halo of ribs lit from within.
    const ox = cx + 3;
    const oy = cy + 1;
    const R = g < 0.4 ? 2 : g < 1.2 ? 3.2 : g < 1.7 ? 4 : 4.8;
    for (let y = -6; y <= 6; y++)
      for (let x = -6; x <= 6; x++) {
        const d = Math.hypot(x * 0.95, y);
        if (d <= R) cv.set(Math.round(ox + x), Math.round(oy + y), d < R * 0.45 ? (g > 1.3 ? G : B1) : d < R * 0.8 ? B1 : B0);
        else if (g > 1.3 && d < R + 1.6 && h(x, y, 5) > 0.4) cv.set(Math.round(ox + x), Math.round(oy + y), B0);
      }
    if (dmg) cv.set(Math.round(ox + 5), Math.round(oy - 4), B0);
    // The eyes: two cyan slits in the cowl (a single one in phase 2: the other put out).
    const ex = hx + 4;
    const ey = hy + 0.5;
    const eye = g < 0.4 ? V3 : g > 1.4 ? B1 : B0;
    rect(cv, Math.round(ex - 2), Math.round(ey), 3, 1, eye);
    if (!dmg) rect(cv, Math.round(ex + 3), Math.round(ey), 2, 1, eye);
    // The crown's lanterns: flames in the cages (the phase-2 dark leaves only these lit).
    for (const i of [0, 2, 4]) {
      if (dmg && i === 4) continue;
      const [bx, by] = lanternAt(hx, hy, i);
      const f = g < 0.4 ? 0 : g < 1.3 ? 1 : 2;
      if (f === 0) continue;
      rect(cv, bx - 1, by - 1, 3, 3, A2);
      cv.set(bx, by, f > 1 ? A3 : A2);
      cv.set(bx, by - 1, A3);
      if (f > 1) {
        cv.set(bx, by - 2, G);
        cv.set(bx - 2, by, A1);
        cv.set(bx + 2, by, A1);
      }
    }
    // The glint: on the crystal head (a windup's last frame) or the crown's centre lantern.
    if (p.glint === 'weapon') {
      const t = J.at(74);
      rect(cv, Math.round(t[0]) - 1, Math.round(t[1]) - 1, 3, 3, G);
    } else if (p.glint === 'crown') rect(cv, lanternAt(hx, hy, 2)[0] - 1, lanternAt(hx, hy, 2)[1] - 2, 3, 3, G);
    else if (p.glint === 'heart') rect(cv, Math.round(ox) - 1, Math.round(oy) - 1, 3, 3, G);
  },
};

const FH_HEM = 126;
