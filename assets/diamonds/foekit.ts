/**
 * Paint helpers for the ♦ enemy grids (`assets/diamonds/grids/diamonds-*.grid.ts`): lines, discs, palette swaps and
 * layer stacking over the core `Pix` canvas, so each creature is drawn once as parts (body, gear, weapon) and its
 * frames and variants are composed from them. Deterministic; no randomness.
 */
import { Pix } from '../core/gridkit.ts';

export { Pix };

/** A 1-px line from (x0, y0) to (x1, y1) (Bresenham). */
export function line(p: Pix, x0: number, y0: number, x1: number, y1: number, c: number): Pix {
  let x = Math.round(x0);
  let y = Math.round(y0);
  const xe = Math.round(x1);
  const ye = Math.round(y1);
  const dx = Math.abs(xe - x);
  const dy = -Math.abs(ye - y);
  const sx = x < xe ? 1 : -1;
  const sy = y < ye ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    p.p(x, y, c);
    if (x === xe && y === ye) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
  return p;
}

/** A filled disc of radius r (px) centred on (cx, cy). */
export function disc(p: Pix, cx: number, cy: number, r: number, c: number): Pix {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.25) p.p(x, y, c);
  return p;
}

/** Palette-index swap (a variant's colours, a doused or broken look). */
export function swap(p: Pix, map: Readonly<Record<number, number>>): Pix {
  const q = p.clone();
  for (let i = 0; i < q.px.length; i++) q.px[i] = map[q.px[i]!] ?? q.px[i]!;
  return q;
}

/** Stacks layers (later on top; index 0 is see-through) into a new canvas. */
export function stack(w: number, h: number, ...layers: readonly (Pix | null | undefined)[]): Pix {
  const o = new Pix(w, h);
  for (const l of layers) if (l) for (let i = 0; i < l.px.length; i++) if (l.px[i]) o.px[i] = l.px[i]!;
  return o;
}

/** Letter art on a fresh `w`×`h` canvas at (x, y). */
export function art(w: number, h: number, x: number, y: number, s: string, key: Readonly<Record<string, number>>): Pix {
  return new Pix(w, h).art(x, y, s, key);
}

/** Adds an outline of colour `c` around the opaque pixels (4-neighbours), only where the canvas is clear. */
export function outlined(p: Pix, c: number): Pix {
  return p.clone().outline(c);
}

/** Keeps a fraction of opaque pixels (a deterministic crumble for death frames): every pixel whose hash is < keep. */
export function crumble(p: Pix, keep: number, salt: number): Pix {
  const o = p.clone();
  for (let i = 0; i < o.px.length; i++) {
    if (!o.px[i]) continue;
    let v = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(salt + 7, 0x85ebca6b);
    v ^= v >>> 15;
    v = Math.imul(v, 0x2c1b3c6d);
    v ^= v >>> 12;
    if ((v >>> 0) / 4294967296 >= keep) o.px[i] = 0;
  }
  return o;
}
