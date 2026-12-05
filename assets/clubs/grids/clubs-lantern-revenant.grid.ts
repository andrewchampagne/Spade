/**
 * Lantern Revenant (DESIGN_BIBLE §13.2, Elite, L 56×64): a tall lamplighter's ghost in a tattered night-blue cloak
 * whose rags burn at the hem with cyan ghost-fire, a slate pauldron, a deep hood with a cracked pale mask and **one
 * ember eye**, and a long bronze pole with a hook from which its great lantern hangs (its weapon and its light).
 * 80×68 frames, feet on the bottom row, facing right; the body ≈ 30×64, ≈ 56 wide with the pole and lantern.
 * Clips: idle 2, move 4 (a glide; the rags stir), windup 2 + attack 3 (the combo: drawn back over the shoulder, then
 * sweep, follow-through, backhand), slamWindup 2 + slam 2 (raised overhead, brought down), throwWindup 2 + throw 2
 * (the lantern unhooked and hurled), recover 1 (spent, leaning on the planted pole), gutter 2 (the lantern sputters
 * out), stalk 2 (dark lantern, only the eye), lungeWindup 2 (the eye flares) + lunge 2, hurt 1, death 4 (the cloak
 * collapses, the lantern falls and dies). Every windup's last frame carries the #fff4c8 glint on the attacking part
 * (the hook, the lantern, or the ember eye in the dark). 14 colours: `CLUBS` void, stone, amber, biolume + glint.
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';

const W = 80;
const H = 68;
const r = CLUBS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', c('void', 0), c('void', 1), c('void', 2), c('void', 3), c('stone', 1), c('stone', 2), c('stone', 3),
  c('amber', 0), c('amber', 1), c('amber', 2), c('amber', 3), c('biolume', 0), UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const V1 = 2;
const V2 = 3;
const V3 = 4;
const S1 = 5;
const S2 = 6;
const S3 = 7;
const A0 = 8;
const A1 = 9;
const A2 = 10;
const A3 = 11;
const B0 = 12;
const X = 13;

type Lamp = 'lit' | 'dim' | 'dark';
type Eye = 'ember' | 'flare' | 'dim' | 'off';
type Pt = readonly [number, number];

const LANTERN = `
...o...
..oao..
.oaaao.
oaGGGao
oaGYGao
oaGYGao
oaGGGao
.oaaao.
..ooo..`;
const lampKey = (l: Lamp): Record<string, number> => ({
  o: O, a: A1,
  G: l === 'lit' ? A2 : l === 'dim' ? A0 : V2,
  Y: l === 'lit' ? A3 : l === 'dim' ? A2 : V3,
});

interface Pose {
  /** Whole-body offset and the lean of its top (hood, shoulders) forward. */
  dx?: number;
  dy?: number;
  lean?: number;
  /** Rag phase (the hem's tatters). */
  hem?: number;
  /** Near hand. */
  hand?: Pt;
  /** The pole: butt → tip (the hook is at the tip). Null: no pole drawn. */
  pole?: readonly [Pt, Pt] | null;
  /** The lantern's top-centre (hanging from the hook unless placed), or null (thrown). */
  lamp?: Pt | null;
  lit?: Lamp;
  /** Chain from the hook to the lantern. */
  chain?: boolean;
  eye?: Eye;
  /** #fff4c8 glints (plus-shaped) at these points. */
  glints?: readonly Pt[];
}

const IDLE_POLE: readonly [Pt, Pt] = [[51, 64], [55, 4]];

function line(p: Pix, a: Pt, b: Pt, ink: number, lit: number): void {
  const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1);
  // 2 px thick: the core plus a lit edge on the upper/front side.
  const steep = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(a[0] + ((b[0] - a[0]) * i) / n);
    const y = Math.round(a[1] + ((b[1] - a[1]) * i) / n);
    p.p(x, y, ink);
    if (steep) p.p(x + 1, y, lit);
    else p.p(x, y - 1, lit);
  }
}

function revenant(o: Pose = {}): Pix {
  const { dx = 0, dy = 0, lean = 0, hem = 0, hand = [52, 40], pole = IDLE_POLE, lit = 'lit', chain = true, eye = 'ember', glints = [] } = o;
  const p = new Pix(W, H);
  // Cloak: shoulders to the tattered hem, leaning by `lean` at the top; long rags of uneven length.
  const top = 25 + dy;
  const bot = 67;
  const RAG = [3, 6, 2, 5, 1, 4, 6, 2];
  const ragCut = (x: number, y: number, from: number): boolean => {
    const len = RAG[(Math.floor((x + hem) / 3) % RAG.length + RAG.length) % RAG.length]!;
    return y - from > len;
  };
  const shade = (u: number): number => (u > 0.74 ? S1 : u > 0.32 ? V3 : V2);
  for (let y = Math.max(0, top); y <= bot; y++) {
    const t = (y - top) / Math.max(1, bot - top);
    const L = Math.round(32 + (23 - 32) * t + dx + lean * (1 - t));
    const R = Math.round(52 + (57 - 52) * t + dx + lean * (1 - t));
    for (let x = L; x <= R; x++) {
      if (y >= 61 && ragCut(x, y, 61)) continue;
      const u = (x - L) / Math.max(1, R - L);
      let v = shade(u);
      if (y > 40 + dy && (Math.abs(u - 0.52) < 0.03 || Math.abs(u - 0.2) < 0.03)) v = V2;
      p.p(x, y, v);
    }
  }
  // Ghost-fire on the rags' tips: the lowest pixel of each rag's middle column.
  for (let x = 1; x < W; x++) {
    if ((x + hem) % 3 !== 1) continue;
    for (let y = bot; y >= 60; y--)
      if (p.get(x, y) >= V1 && p.get(x, y) <= S1) {
        p.p(x, y, B0);
        if (y >= 65) p.p(x, y - 1, B0);
        break;
      }
  }
  // The mantle: a broad shoulder cape over the cloak, its own rags, a dark seam under it.
  const mantle = new Uint8Array(W * H);
  const mTop = top - 1;
  const mBot = top + 13;
  for (let y = Math.max(0, mTop); y <= mBot + 4; y++) {
    const t = Math.min(1, (y - mTop) / (mBot - mTop));
    const L = Math.round(31 - 6 * t + dx + lean);
    const R = Math.round(53 + 4 * t + dx + lean);
    for (let x = L; x <= R; x++) {
      if (y > mBot - 1 && ragCut(x + 1, y, mBot - 1)) continue;
      const u = (x - L) / Math.max(1, R - L);
      p.p(x, y, y === mTop ? S1 : shade(u + 0.06));
      if (x >= 0 && x < W) mantle[y * W + x] = 1;
    }
  }
  for (let x = 0; x < W; x++)
    for (let y = 0; y < H - 1; y++) {
      const below = p.get(x, y + 1);
      if (mantle[y * W + x] && !mantle[(y + 1) * W + x] && below >= V2 && below <= S1) p.p(x, y + 1, V1);
    }
  // Hood with its back point, the face's dark, the mask.
  const hx = 42 + dx + lean;
  const hy = 18 + dy;
  for (let y = hy - 10; y <= hy + 9; y++)
    for (let x = hx - 9; x <= hx + 9; x++) {
      const inHood = ((x + 0.5 - hx) / 7.5) ** 2 + ((y + 0.5 - hy) / 8.5) ** 2 <= 1;
      const tip = y < hy - 3 && y >= hy - 9 && x <= hx - 2 && x >= hx - 2 - (y - (hy - 9)) && x >= hx - 8;
      if (!inHood && !tip) continue;
      const u = (x - (hx - 7.5)) / 15;
      p.p(x, y, u > 0.7 ? S1 : u > 0.3 ? V3 : V2);
    }
  for (let y = hy - 5; y <= hy + 6; y++)
    for (let x = hx + 1; x <= hx + 8; x++)
      if (((x + 0.5 - (hx + 4.5)) / 3.4) ** 2 + ((y + 0.5 - (hy + 2)) / 4.8) ** 2 <= 1 && p.get(x, y)) p.p(x, y, O);
  // The mask: pale, cracked, one eye.
  const mx = hx + 3;
  const my = hy - 2;
  p.r(mx, my - 1, 5, 8, S3).r(mx, my + 5, 5, 2, S2).p(mx + 4, my - 1, S2).p(mx + 4, my + 6, O).p(mx + 3, my + 3, O).p(mx + 4, my + 4, O).p(mx + 2, my + 6, O);
  if (eye === 'off') p.r(mx + 1, my + 1, 2, 1, O);
  else {
    const core = eye === 'dim' ? A1 : A3;
    const rim = eye === 'dim' ? A0 : A2;
    p.r(mx + 1, my + 1, 2, 2, rim).p(mx + 1, my + 1, core).p(mx + 2, my, O).p(mx + 1, my, O);
  }
  // Pauldron.
  const px = 47 + dx + lean;
  const py = 26 + dy;
  for (let y = py - 4; y <= py + 4; y++)
    for (let x = px - 6; x <= px + 6; x++)
      if (((x + 0.5 - px) / 5.5) ** 2 + ((y + 0.5 - py) / 3.6) ** 2 <= 1) p.p(x, y, y < py - 1 ? S3 : y < py + 2 ? S2 : S1);
  // Pole and hook.
  if (pole) {
    line(p, pole[0], pole[1], A0, A1);
    const [tx, ty] = pole[1];
    p.p(tx, ty - 1, S3).p(tx + 1, ty - 2, S3).p(tx + 2, ty - 2, S3).p(tx + 3, ty - 1, S3).p(tx + 3, ty, S2).p(tx + 3, ty + 1, S2);
  }
  // Lantern: from the hook (with a chain), or placed.
  const lamp = o.lamp === undefined ? (pole ? ([pole[1][0] + 3, pole[1][1] + 3] as Pt) : null) : o.lamp;
  if (lamp) {
    if (chain && pole) p.p(lamp[0], lamp[1] - 1, A0).p(lamp[0], lamp[1] - 2, A0);
    p.art(lamp[0] - 3, lamp[1], LANTERN, lampKey(lit));
  }
  // Near arm: sleeve from the pauldron to the gauntlet on the pole.
  const [hx2, hy2] = hand;
  const sx = px - 1;
  const sy = py + 3;
  const n = Math.max(Math.abs(hx2 - sx), Math.abs(hy2 - sy), 1);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(sx + ((hx2 - sx) * i) / n);
    const y = Math.round(sy + ((hy2 - sy) * i) / n);
    p.r(x - 1, y - 1, 3, 3, V3).p(x, y - 1, S1);
  }
  p.r(hx2 - 1, hy2 - 1, 3, 3, S2).p(hx2, hy2 - 1, S3).p(hx2 + 1, hy2 - 1, S3);
  p.outline(O);
  // The lit rim: top and front edges of cloak and hood catch the light.
  const src = p.clone();
  for (let y = 1; y < H; y++)
    for (let x = 0; x < W - 1; x++) {
      const v = src.get(x, y);
      if (v < V2 || v > S1) continue;
      if (src.get(x, y - 1) === O && src.get(x, y - 2) === 0) p.p(x, y, S2);
      else if (src.get(x + 1, y) === O && src.get(x + 2, y) === 0 && y < 56) p.p(x, y, S1);
    }
  if (eye === 'flare') {
    const ex = mx + 1;
    const ey = my + 1;
    p.p(ex - 1, ey, A2).p(ex, ey - 1, A2).p(ex + 3, ey, X).p(ex + 4, ey, X).p(ex + 3, ey - 1, X).p(ex + 3, ey + 1, X).p(ex + 5, ey, X);
  }
  for (const [gx, gy] of glints) p.p(gx, gy, X).p(gx - 1, gy, X).p(gx + 1, gy, X).p(gx, gy - 1, X).p(gx, gy + 1, X);
  return p;
}

const idle = [revenant(), revenant({ dy: 1, hem: 1, hand: [52, 41], lamp: [59, 8] })];
const move = [0, 1, 2, 3].map((i) => revenant({ hem: i, dy: i % 2 ? -1 : 0, lean: 1, pole: [[51, 64], [56 + (i % 2), 4 + (i % 2 ? -1 : 0)]], hand: [53, 40 - (i % 2)] }));
/** The combo: drawn back over the shoulder (the hook glints), then sweep, follow-through, backhand. */
const backPole: readonly [Pt, Pt] = [[56, 42], [21, 12]];
const windup = [
  revenant({ lean: -1, hand: [46, 32], pole: backPole }),
  revenant({ lean: -2, hand: [45, 31], pole: [[56, 43], [20, 11]], glints: [[22, 8]] }),
];
const attack = [
  revenant({ lean: 2, hem: 1, hand: [55, 36], pole: [[40, 40], [72, 31]] }),
  revenant({ lean: 3, hem: 2, hand: [56, 40], pole: [[44, 32], [70, 56]] }),
  revenant({ lean: 2, hem: 3, hand: [55, 32], pole: [[42, 46], [72, 16]] }),
];
/** The slam: raised high behind the head (the lantern glints), brought down ahead. */
const slamWindup = [
  revenant({ lean: -1, dy: -1, hand: [49, 14], pole: [[54, 26], [30, 3]], lamp: [31, 6] }),
  revenant({ lean: -2, dy: -1, hand: [48, 13], pole: [[54, 25], [29, 2]], lamp: [30, 5], glints: [[30, 9]] }),
];
const slam = [
  revenant({ lean: 3, dy: 2, hem: 1, hand: [57, 42], pole: [[46, 30], [72, 56]], lamp: [75, 59] }),
  revenant({ lean: 3, dy: 1, hem: 2, hand: [57, 42], pole: [[46, 30], [72, 56]], lamp: [75, 59] }),
];
/** The throw: the lantern unhooked and swung back low (it glints), then hurled (the hook hangs empty). */
const throwWindup = [
  revenant({ lean: -1, hand: [48, 46], pole: [[51, 64], [56, 5]], lamp: [30, 42], chain: false }),
  revenant({ lean: -2, hand: [47, 47], pole: [[51, 64], [56, 5]], lamp: [28, 40], chain: false, glints: [[28, 44]] }),
];
const thrown = [
  revenant({ lean: 3, hem: 1, hand: [58, 34], pole: [[50, 64], [57, 5]], lamp: null }),
  revenant({ lean: 1, hem: 2, hand: [55, 38], pole: [[51, 64], [56, 5]], lamp: null }),
];
/** Spent: leaning on the planted pole, the lantern on the floor. */
const recover = [revenant({ lean: 2, dy: 2, hem: 2, hand: [55, 44], pole: [[46, 30], [66, 60]], lamp: [70, 59] })];
/** Lights Out: the lantern sputters (the eye glints), then only the eye. */
const gutter = [revenant({ lit: 'dim' }), revenant({ lit: 'dark', eye: 'flare', hem: 1 })];
const stalk = [
  revenant({ lit: 'dark', lean: 2, hem: 1, pole: [[51, 64], [57, 5]] }),
  revenant({ lit: 'dark', lean: 2, hem: 3, dy: -1, pole: [[51, 64], [57, 4]] }),
];
const lungeWindup = [
  revenant({ lit: 'dark', lean: -2, dy: 3, hand: [49, 44], pole: [[34, 52], [66, 34]] }),
  revenant({ lit: 'dark', lean: -3, dy: 3, hand: [48, 44], pole: [[33, 52], [65, 34]], eye: 'flare' }),
];
const lunge = [
  revenant({ lit: 'dark', lean: 5, dy: 2, hem: 1, hand: [58, 38], pole: [[38, 44], [71, 33]] }),
  revenant({ lit: 'dark', lean: 5, dy: 2, hem: 3, hand: [58, 38], pole: [[38, 44], [71, 33]] }),
];
const hurt = [revenant({ lean: -2, eye: 'dim', hand: [50, 40], pole: [[50, 64], [53, 4]] })];
/** Death: the cloak sags and collapses, the lantern drops and dies, the eye goes out. */
const death = [
  revenant({ lean: -2, dy: 1, eye: 'dim', lit: 'dim', pole: [[50, 64], [53, 4]] }),
  revenant({ lean: -1, dy: 8, eye: 'dim', lit: 'dim', hand: [52, 46], pole: [[48, 64], [64, 20]], lamp: [60, 59], chain: false }),
  revenant({ lean: 0, dy: 18, eye: 'off', lit: 'dark', hand: [52, 54], pole: null, lamp: [60, 59] }),
  revenant({ lean: 0, dy: 30, eye: 'off', lit: 'dark', hand: [50, 62], pole: null, lamp: [60, 59] }),
];

const rows = (ps: Pix[]): string[][] => ps.map((q) => q.rows());
const sheet: GridSheet = {
  id: 'clubs-lantern-revenant',
  palette,
  frameW: W,
  frameH: H,
  clips: {
    idle: rows(idle),
    move: rows(move),
    windup: rows(windup),
    attack: rows(attack),
    slamWindup: rows(slamWindup),
    slam: rows(slam),
    throwWindup: rows(throwWindup),
    throw: rows(thrown),
    recover: rows(recover),
    gutter: rows(gutter),
    stalk: rows(stalk),
    lungeWindup: rows(lungeWindup),
    lunge: rows(lunge),
    hurt: rows(hurt),
    death: rows(death),
  },
};

export default sheet;
