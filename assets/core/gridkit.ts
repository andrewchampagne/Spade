/**
 * A tiny paint helper for procedurally drawn grids (`assets/<pack>/grids/*.grid.ts`): a palette-indexed canvas
 * whose rows come out as the grid format's base-36 strings. Deterministic; no randomness here (pass a seed to `h`).
 */
export class Pix {
  readonly px: Uint8Array;
  constructor(readonly w: number, readonly h: number) {
    this.px = new Uint8Array(w * h);
  }
  /** Sets one pixel (index 0 erases); out-of-bounds is ignored. */
  p(x: number, y: number, c: number): this {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c;
    return this;
  }
  r(x: number, y: number, w: number, h: number, c: number): this {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.p(xx, yy, c);
    return this;
  }
  get(x: number, y: number): number {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.px[y * this.w + x]! : 0;
  }
  /** Letter art at (x, y): each character maps through `key` ('.' or ' ' = leave as is). */
  art(x: number, y: number, s: string, key: Readonly<Record<string, number>>): this {
    s.split('\n')
      .map((l) => l.replace(/^\s+|\s+$/g, ''))
      .filter((l) => l.length)
      .forEach((line, dy) => [...line].forEach((ch, dx) => ch !== '.' && ch !== ' ' && this.p(x + dx, y + dy, key[ch] ?? 0)));
    return this;
  }
  /** Adds a 1-px outline of colour `c` around every opaque pixel (4-neighbours), on transparent pixels only. */
  outline(c: number): this {
    const copy = this.px.slice();
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (copy[y * this.w + x]) continue;
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
          const xx = x + dx!;
          const yy = y + dy!;
          return xx >= 0 && yy >= 0 && xx < this.w && yy < this.h && copy[yy * this.w + xx];
        });
        if (near) this.px[y * this.w + x] = c;
      }
    return this;
  }
  clone(): Pix {
    const o = new Pix(this.w, this.h);
    o.px.set(this.px);
    return o;
  }
  /** Mirrors left ↔ right. */
  flipX(): Pix {
    const o = new Pix(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) o.px[y * this.w + x] = this.px[y * this.w + this.w - 1 - x]!;
    return o;
  }
  /** Shifts the art by (dx, dy), clearing what scrolls in. */
  shift(dx: number, dy: number): Pix {
    const o = new Pix(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) o.p(x + dx, y + dy, this.px[y * this.w + x]!);
    return o;
  }
  /** Only the pixels whose index is in `keep` (an emissive overlay). */
  only(keep: ReadonlySet<number>): Pix {
    const o = new Pix(this.w, this.h);
    this.px.forEach((c, i) => (o.px[i] = keep.has(c) ? c : 0));
    return o;
  }
  rows(): string[] {
    const out: string[] = [];
    for (let y = 0; y < this.h; y++) out.push([...this.px.subarray(y * this.w, (y + 1) * this.w)].map((c) => c.toString(36)).join(''));
    return out;
  }
}

/** A 0–1 hash of integers (seeded variation in procedural grids). */
export function h(...n: number[]): number {
  let v = 0x9e3779b9;
  for (const k of n) {
    v ^= k | 0;
    v = Math.imul(v, 0x85ebca6b);
    v ^= v >>> 13;
  }
  v = Math.imul(v ^ (v >>> 16), 0xc2b2ae35);
  return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
}
