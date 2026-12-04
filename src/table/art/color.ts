/**
 * Packed colours for the table's pixel art (ARCHITECTURE §13: `rgba` + `toOklab` from v1's `art/color.ts`).
 * A colour is 0xRRGGBBAA as an unsigned 32-bit number. No DOM; Node-safe.
 */

/** A packed colour: 0xRRGGBBAA. */
export type Rgba = number;

export const TRANSPARENT: Rgba = 0;

/** '#rrggbb' (or '#rrggbbaa') to a packed colour. */
export function rgba(hex: string, alpha = 255): Rgba {
  const h = hex.startsWith('#') ? hex.slice(1) : hex;
  if (h.length !== 6 && h.length !== 8) throw new Error(`bad colour "${hex}"`);
  const v = parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(v)) throw new Error(`bad colour "${hex}"`);
  const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) : alpha;
  return ((v << 8) | (a & 255)) >>> 0;
}

export const alphaOf = (c: Rgba): number => c & 255;

/** sRGB (0–255 channels) to OKLab (the table post's soft quantize works in it). */
export function toOklab(r: number, g: number, b: number): [number, number, number] {
  const lin = (u: number): number => {
    const x = u / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  const R = lin(r);
  const G = lin(g);
  const B = lin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
