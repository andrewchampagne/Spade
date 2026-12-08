/**
 * The Kings' pose import (BOSSES stream; the user, 2026-12-08: "using spritecook ... much better design and
 * animations"). Each King is one SpriteCook pose sheet (`assets/court/source/<id>.poses.png`, the generator's raw
 * 1024² output; asset ids and hashes in `spritecook-assets.json`): nine poses of the same character in a 3×3 grid on
 * white. Build time only, deterministic:
 *
 * 1. **Key.** The white background is flood-filled from the sheet's border (a near-white, low-saturation run), so a
 *    pale mask or beard inside the dark outline is never cut.
 * 2. **Scale.** A 3×3 box: each game pixel is the mean of the figure's own raw pixels in its 3×3 block (background
 *    never bleeds in, so no halo); it is opaque when 5 of the 9 are figure. The raws are drawn on a 4-px grid, so ÷3 is
 *    a 4/3 enlargement of the drawing: the King keeps his 96-px body (the user: "same size as what he already is").
 * 3. **Palette.** Every pixel goes to its nearest colour (OKLab) of the suit's ramps; the most used `colours` stay
 *    (plus the accents a King must keep), then every pixel is mapped again onto that set. No dithering.
 * 4. **Tidy.** A lone pixel whose four neighbours agree takes their colour (generator noise).
 * 5. **Cells.** Connected pieces are grouped into the cell holding their centre, so a sword tip that crosses a cell
 *    line stays with its owner; each pose is cropped to its pieces.
 */
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';

/** One pose: `px` holds palette indices (0 = transparent), row-major, `w × h`. */
export interface Pose {
  readonly w: number;
  readonly h: number;
  readonly px: Uint8Array;
}

export interface Imported {
  /** Palette: index 0 transparent ('#000000'), then the chosen colours (darkest first). */
  readonly palette: string[];
  /** Poses by cell, row-major: index = row × 3 + col. */
  readonly poses: Pose[];
}

type RGB = readonly [number, number, number];
type Lab = readonly [number, number, number];

const hexRgb = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** sRGB 0–255 → OKLab (Björn Ottosson). */
function oklab([r8, g8, b8]: RGB): Lab {
  const lin = (c: number): number => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const r = lin(r8);
  const g = lin(g8);
  const b = lin(b8);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
const dist = (a: Lab, b: Lab): number => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/** Lightness of a hex colour (OKLab L), for ordering darkest first. */
export const lightness = (hex: string): number => oklab(hexRgb(hex))[0];

export interface ImportSpec {
  /** The raw pose sheet (a path from the repo root). */
  readonly file: string;
  /** Candidate colours (the suit's ramps, dark → light). */
  readonly ramps: readonly string[];
  /** How many of the candidates to keep (the most used), before the `keep` accents are added. */
  readonly colours: number;
  /** Accents that stay even when rare (eyes, lanterns, crystals). */
  readonly keep?: readonly string[];
  /** The grid's cell count per side (3). */
  readonly grid?: number;
}

const SCALE = 3;

export function importPoses(spec: ImportSpec): Imported {
  const png = PNG.sync.read(readFileSync(spec.file));
  const W = png.width;
  const H = png.height;
  const d = png.data;
  const at = (x: number, y: number): number => (y * W + x) * 4;

  // 1. Key: flood the near-white background from the border.
  const bg = new Uint8Array(W * H);
  const whiteish = (i: number): boolean => {
    const r = d[i]!;
    const g = d[i + 1]!;
    const b = d[i + 2]!;
    const lo = Math.min(r, g, b);
    return lo >= 206 && Math.max(r, g, b) - lo <= 34;
  };
  const stack: number[] = [];
  const seed = (x: number, y: number): void => {
    const k = y * W + x;
    if (!bg[k] && whiteish(k * 4)) {
      bg[k] = 1;
      stack.push(k);
    }
  };
  for (let x = 0; x < W; x++) {
    seed(x, 0);
    seed(x, H - 1);
  }
  for (let y = 0; y < H; y++) {
    seed(0, y);
    seed(W - 1, y);
  }
  const flood = (): void => {
    while (stack.length) {
      const k = stack.pop()!;
      const x = k % W;
      const y = (k - x) / W;
      if (x > 0) seed(x - 1, y);
      if (x < W - 1) seed(x + 1, y);
      if (y > 0) seed(x, y - 1);
      if (y < H - 1) seed(x, y + 1);
    }
  };
  flood();
  // Gaps the outline encloses (between an arm and the body): a large run of near-pure white is background too; a pale
  // mask, a beard or a highlight is greyer, tinted or small.
  const seen = new Uint8Array(W * H);
  for (let k0 = 0; k0 < W * H; k0++) {
    if (bg[k0] || seen[k0]) continue;
    const i0 = k0 * 4;
    const pure = (i: number): boolean => Math.min(d[i]!, d[i + 1]!, d[i + 2]!) >= 236 && Math.max(d[i]!, d[i + 1]!, d[i + 2]!) - Math.min(d[i]!, d[i + 1]!, d[i + 2]!) <= 18;
    if (!pure(i0)) continue;
    const run = [k0];
    seen[k0] = 1;
    for (let j = 0; j < run.length; j++) {
      const k = run[j]!;
      const x = k % W;
      const y = (k - x) / W;
      for (const nk of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, y > 0 ? k - W : -1, y < H - 1 ? k + W : -1])
        if (nk >= 0 && !seen[nk] && !bg[nk] && pure(nk * 4)) {
          seen[nk] = 1;
          run.push(nk);
        }
    }
    if (run.length < 300) continue;
    for (const k of run) {
      bg[k] = 1;
      stack.push(k);
    }
    flood();
  }

  // 2. Scale: 3×3 boxes of figure pixels only.
  const w = Math.floor(W / SCALE);
  const h = Math.floor(H / SCALE);
  const rgb = new Float32Array(w * h * 3);
  const on = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let n = 0;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let yy = 0; yy < SCALE; yy++)
        for (let xx = 0; xx < SCALE; xx++) {
          const sx = x * SCALE + xx;
          const sy = y * SCALE + yy;
          if (bg[sy * W + sx]) continue;
          const i = at(sx, sy);
          r += d[i]!;
          g += d[i + 1]!;
          b += d[i + 2]!;
          n++;
        }
      if (n >= 5) {
        const k = y * w + x;
        on[k] = 1;
        rgb[k * 3] = r / n;
        rgb[k * 3 + 1] = g / n;
        rgb[k * 3 + 2] = b / n;
      }
    }

  // 3. Palette: nearest suit colour, keep the most used, map again.
  const cand = spec.ramps.map((hx) => ({ hx, lab: oklab(hexRgb(hx)) }));
  const labs = new Array<Lab>(w * h);
  const count = new Map<string, number>();
  for (let k = 0; k < w * h; k++) {
    if (!on[k]) continue;
    const lab = oklab([rgb[k * 3]!, rgb[k * 3 + 1]!, rgb[k * 3 + 2]!]);
    labs[k] = lab;
    let best = cand[0]!;
    let bd = Infinity;
    for (const c of cand) {
      const dd = dist(lab, c.lab);
      if (dd < bd) {
        bd = dd;
        best = c;
      }
    }
    count.set(best.hx, (count.get(best.hx) ?? 0) + 1);
  }
  const chosen = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, spec.colours).map(([hx]) => hx);
  for (const k of spec.keep ?? []) if (!chosen.includes(k)) chosen.push(k);
  chosen.sort((a, b) => lightness(a) - lightness(b));
  const set = chosen.map((hx) => oklab(hexRgb(hx)));
  const idx = new Uint8Array(w * h);
  for (let k = 0; k < w * h; k++) {
    if (!on[k]) continue;
    let bi = 0;
    let bd = Infinity;
    set.forEach((c, i) => {
      const dd = dist(labs[k]!, c);
      if (dd < bd) {
        bd = dd;
        bi = i;
      }
    });
    idx[k] = bi + 1;
  }

  // 4. Tidy: a lone pixel inside four agreeing neighbours takes their colour.
  const out = idx.slice();
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const k = y * w + x;
      const v = idx[k]!;
      if (!v) continue;
      const n = idx[k - 1]!;
      if (n && n !== v && idx[k + 1] === n && idx[k - w] === n && idx[k + w] === n) out[k] = n;
    }

  // 5. Cells: connected pieces (8-way) grouped by the cell holding their centre.
  const grid = spec.grid ?? 3;
  const cell = w / grid;
  const label = new Int32Array(w * h).fill(-1);
  const groups: { xs: number[]; ys: number[] }[][] = Array.from({ length: grid * grid }, () => []);
  for (let k0 = 0; k0 < w * h; k0++) {
    if (!out[k0] || label[k0]! >= 0) continue;
    const xs: number[] = [];
    const ys: number[] = [];
    const st = [k0];
    label[k0] = k0;
    while (st.length) {
      const k = st.pop()!;
      const x = k % w;
      const y = (k - x) / w;
      xs.push(x);
      ys.push(y);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const nk = ny * w + nx;
          if (out[nk] && label[nk]! < 0) {
            label[nk] = k0;
            st.push(nk);
          }
        }
    }
    if (xs.length < 2) continue;
    const cx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const cy = ys.reduce((a, b) => a + b, 0) / ys.length;
    const c = Math.min(grid - 1, Math.floor(cy / cell)) * grid + Math.min(grid - 1, Math.floor(cx / cell));
    groups[c]!.push({ xs, ys });
  }
  const poses = groups.map((pieces) => {
    const allX = pieces.flatMap((p) => p.xs);
    const allY = pieces.flatMap((p) => p.ys);
    const x0 = Math.min(...allX);
    const y0 = Math.min(...allY);
    const pw = Math.max(...allX) - x0 + 1;
    const ph = Math.max(...allY) - y0 + 1;
    const px = new Uint8Array(pw * ph);
    for (const p of pieces) p.xs.forEach((x, i) => (px[(p.ys[i]! - y0) * pw + (x - x0)] = out[p.ys[i]! * w + x]!));
    return { w: pw, h: ph, px };
  });
  return { palette: ['#000000', ...chosen], poses };
}
