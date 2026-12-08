/**
 * Falling crystal (`court-crystal-fall`; the King Beneath's slam hazard, ♣): a violet crystal spear 24×48, rough root
 * in the roof on the top rows, its cyan-lit tip on the bottom row. Clips: idle 1 (hanging), windup 4 (the shiver, ±1 px,
 * the #fff4c8 glint on the tip), attack 1 (falling), shatter 5 (bursts into shards on the floor), death aliases it.
 * 10 colours: `CLUBS` crystal, biolume, stone, the glint. Procedural (`Pix`).
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { h, Pix } from '../../core/gridkit.ts';

const W = 24;
const H = 48;
const r = CLUBS.ramps;
const palette = ['#000000', r['void']![0]!, ...r['crystal']!, ...r['biolume']!, UNIVERSAL.ramps['glint']![0]!, r['stone']![1]!, r['stone']![2]!];
const O = 1;
const X1 = 2;
const X2 = 3;
const X3 = 4;
const B0 = 5;
const B1 = 6;
const G = 7;
const S1 = 8;
const S2 = 9;

/** The spear's half width at row y (a rough root for the first rows, then a long taper to the tip). */
const half = (y: number): number => (y < 9 ? 8.5 - (y < 3 ? 1.5 - y * 0.5 : 0) + Math.sin(y * 2.1) * 0.6 : Math.max(0.4, 8.6 * (1 - (y - 9) / 38) ** 1.15));

function crystal(dx = 0, glint = false): Pix {
  const p = new Pix(W, H);
  for (let y = 0; y < H; y++) {
    const hw = half(y);
    for (let x = 0; x < W; x++) {
      const u = x + 0.5 - 12;
      if (Math.abs(u) > hw) continue;
      const root = y < 8;
      const t = u / Math.max(0.5, hw);
      let c = t < -0.35 ? X1 : t > 0.45 ? X3 : X2;
      if (root) c = h(x, y, 3) > 0.55 ? S2 : S1;
      else if (Math.abs(u - hw * 0.15) < 0.55 && y > 12) c = X1;
      p.p(x + dx, y, c);
    }
  }
  // The cyan-lit tip.
  for (let y = H - 9; y < H; y++) for (let x = 0; x < W; x++) if (p.get(x - dx, y) === X2 || p.get(x - dx, y) === X3) p.p(x, y, y > H - 4 ? B1 : B0);
  if (glint) p.r(11 + dx, H - 6, 2, 3, G);
  return p.outline(O);
}

/** Shards of the crystal flung out of a burst (frame k of 5). */
function burst(k: number): Pix {
  const p = new Pix(W, H);
  const spread = 2 + k * 3.4;
  const n = Math.max(2, 9 - k * 2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI + 0.2 + h(i, 4) * 0.4;
    const x = Math.round(12 + Math.cos(a) * spread * (0.6 + h(i, 5)) * 1.2);
    const y = Math.round(H - 3 - Math.sin(a) * spread * (0.7 + h(i, 6)) * 1.1 + k * k * 0.9);
    const c = i % 3 === 0 ? X3 : i % 3 === 1 ? X2 : X1;
    p.r(x, y, 2, 2, c);
    if (k < 3 && i % 2 === 0) p.p(x + 1, y - 1, B1);
  }
  if (k === 0) p.r(8, H - 6, 8, 6, B0).r(10, H - 5, 4, 4, B1).r(11, H - 4, 2, 2, G);
  if (k === 1) p.r(9, H - 5, 6, 4, B0).r(11, H - 4, 2, 2, B1);
  // The stump left standing on the floor, crumbling.
  for (let y = H - 3; y < H; y++) for (let x = 7 + k; x < 17 - k; x++) if (h(x, y, k) > 0.25 * k) p.p(x, y, x < 11 ? X1 : X2);
  return p.outline(O);
}

const hang = crystal();
const rows = (frames: Pix[]): string[][] => frames.map((f) => f.rows());
const shatter = rows([0, 1, 2, 3, 4].map(burst));
const sheet: GridSheet = {
  id: 'court-crystal-fall',
  palette,
  frameW: W,
  frameH: H,
  clips: {
    idle: rows([hang]),
    move: rows([hang]),
    windup: rows([crystal(0), crystal(1), crystal(0, true), crystal(-1, true)]),
    attack: rows([crystal(0, true)]),
    hurt: rows([hang]),
    shatter,
    death: shatter,
  },
};

export default sheet;
