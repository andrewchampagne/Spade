/**
 * The carnival behind the big top (BAZAAR; the user, 2026-12-12: "a more interesting background"). The tent is open at
 * the back onto a twilight fairground, painted per Joker: Red under a sunset with a crescent moon, Black under a
 * moonlit night with a great smiling moon, Loki under an aurora. Planes, far to near: the sky (stars, the moon, low
 * clouds), the far hills (distant tents, a scatter of lights, the Ferris wheel's legs), the wheel itself (repainted as
 * it turns: rim bulbs chasing, gondolas hanging upright), the midway (striped tents and a carousel, swagged with
 * string lights that blink between two frames). Balloons and stars are small sprites. Hard pixels, palette ramps,
 * dither bands, fogged toward the sky so the tent in front stays the brightest, highest-contrast plane.
 *
 * Coordinates are screen pixels at the reference camera (the card's centre; `bigtop.view.ts` places each plane with
 * its scroll factor so it lands there). A plane spans x -250…890 so it also fills the whole-card view of the dive.
 */
import { SHOP } from '../../palettes.ts';
import { bayer, hex, mix, Pix, ramp, rng } from './paint.view.ts';

export type Variant = 'red' | 'black' | 'loki';

/** The horizon (screen y at the reference camera). */
export const HY = 200;
/** Every plane's left edge and width. */
export const X0 = -250;
export const PW = 1140;
/** The sky plane: its top and height. */
export const SKY_Y0 = -140;
export const SKY_H = 640;
/** The far hills plane. */
export const FAR_Y0 = 30;
export const FAR_H = 470;
/** The midway plane. */
export const MID_Y0 = 110;
export const MID_H = 390;
/** The Ferris wheel: hub (screen-ref) and radius. */
export const WHEEL = { x: 430, y: 116, r: 56 } as const;

export interface Theme {
  /** Top of the sky → the horizon (8). */
  readonly sky: readonly number[];
  /** Stripe A (the canvas) and B (cream or white): lit, body, shade. */
  readonly a: readonly number[];
  readonly b: readonly number[];
  /** The canvas's darkest step: outlines. */
  readonly line: number;
  /** Trim: dark, mid, light (gold, or silver for the Black Joker). */
  readonly trim: readonly number[];
  /** The valance accent: shade, body, light. */
  readonly acc: readonly number[];
  readonly party: readonly number[];
  readonly cream: readonly number[];
  /** The moon: shade, body, light. */
  readonly moon: readonly number[];
  readonly moonKind: 'crescent' | 'full';
  readonly aurora: boolean;
  /** A sunset glow over the horizon. */
  readonly glow: boolean;
}

const R = SHOP.ramps;
const h = (k: string): number[] => R[k]!.map(hex);

export function theme(v: Variant): Theme {
  const cream = h('cream');
  const party = h('party');
  const silver = h('silverTrim');
  if (v === 'black') {
    const c = h('blackCanvas');
    return {
      sky: h('blackSky'), a: [c[3]!, c[2]!, c[1]!], b: [silver[2]!, silver[1]!, c[4]!], line: c[0]!, trim: silver, acc: h('pink'),
      party, cream, moon: [silver[0]!, silver[1]!, silver[2]!], moonKind: 'full', aurora: false, glow: false,
    };
  }
  const c = h(v === 'red' ? 'redCanvas' : 'lokiCanvas');
  return {
    sky: h(v === 'red' ? 'redSky' : 'lokiSky'), a: [c[3]!, c[2]!, c[1]!], b: [cream[2]!, cream[1]!, cream[0]!], line: c[0]!, trim: h('trim'),
    acc: h(v === 'red' ? 'teal' : 'violet'), party, cream, moon: cream, moonKind: 'crescent', aurora: v === 'loki', glow: v === 'red',
  };
}

const clamp01 = (t: number): number => Math.max(0, Math.min(1, t));

// ---- the sky -------------------------------------------------------------------------------------------------------

/** A soft cloud bank: discs along a line, a lit rim on top. */
function cloud(p: Pix, cx: number, cy: number, w: number, body: number, rim: number, seed: number): void {
  const r = rng(seed);
  const n = Math.max(3, Math.round(w / 14));
  const lobes: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) - 0.5;
    const rad = 7 + r() * 6 * (1 - Math.abs(t) * 1.2);
    lobes.push([cx + t * w, cy - rad * 0.4 + r() * 2, rad]);
  }
  const inside = (x: number, y: number): boolean => y <= cy + 3 && lobes.some(([lx, ly, lr]) => Math.hypot(x - lx, (y - ly) * 1.4) <= lr);
  for (let y = Math.floor(cy - 16); y <= cy + 3; y++)
    for (let x = Math.floor(cx - w / 2 - 14); x <= cx + w / 2 + 14; x++) {
      if (!inside(x, y)) continue;
      p.set(x - X0, y - SKY_Y0, inside(x, y - 2) ? body : rim);
    }
}

/** The sky plane (static): a dithered twilight, stars, the moon or the aurora, low clouds. */
export function paintSky(t: Theme): Pix {
  const p = new Pix(PW, SKY_H);
  const s = t.sky;
  for (let v = 0; v < SKY_H; v++) {
    const y = v + SKY_Y0;
    for (let u = 0; u < PW; u++) {
      const x = u + X0;
      if (y > HY + 4) {
        p.set(u, v, s[1]!);
        continue;
      }
      let k = Math.pow(clamp01((y + 40) / (HY + 40)), 1.15);
      // The Red Joker's sunset: the horizon glows warmer toward the middle.
      if (t.glow) k += 0.16 * Math.exp(-(((x - 300) / 300) ** 2)) * clamp01((y - (HY - 110)) / 110);
      p.set(u, v, ramp(s, k, u, v));
    }
  }
  // The aurora (Loki): two soft ribbons swaying across the upper sky, bright along their lower hem, fading upward
  // through faint streaks into a violet fringe, and waxing and waning along their length.
  if (t.aurora) {
    const steps = [mix(s[2]!, t.acc[0]!, 0.5), mix(s[3]!, s[5]!, 0.5), s[5]!, s[6]!, s[7]!];
    for (const [base, amp, ph, gain] of [[70, 18, 0, 1], [112, 10, 2.1, 0.7]] as const)
      for (let x = X0; x < X0 + PW; x++) {
        const yc = base + amp * Math.sin(x / 120 + ph) + 6 * Math.sin(x / 41 + ph * 1.7);
        const tall = 30 + 12 * Math.sin(x / 57 + ph);
        const env = gain * clamp01(0.35 + 0.65 * Math.sin(x / 170 + ph * 0.9 + 0.6));
        const streak = 0.8 + 0.2 * Math.sin(x * 0.19 + 2 * Math.sin(x * 0.033 + ph));
        for (let y = Math.floor(yc - tall); y <= yc + 3; y++) {
          const up = y <= yc ? Math.pow(clamp01(1 - (yc - y) / tall), 1.6) : clamp01(1 - (y - yc) / 3);
          const i = up * streak * env;
          if (i < 0.12) continue;
          p.set(x - X0, y - SKY_Y0, ramp(steps, i, x, y));
        }
      }
  }
  // Stars: faint specks high up, a few bright ones (the twinkling ones are sprites, `STARS`).
  const r = rng(91);
  for (let i = 0; i < 520; i++) {
    const x = X0 + Math.floor(r() * PW);
    const y = SKY_Y0 + Math.floor(r() * (HY - 70 - SKY_Y0));
    const k = clamp01((y + 40) / (HY + 40));
    if (r() < k * 1.4) continue;
    p.set(x - X0, y - SKY_Y0, r() < 0.3 ? mix(t.cream[2]!, s[6]!, 0.3) : mix(s[5]!, s[6]!, 0.5));
  }
  // The moon, with a dithered halo.
  const m = t.moon;
  const full = t.moonKind === 'full';
  const [mx, my, mr] = full ? [470, 70, 30] : t.aurora ? [560, 34, 11] : [150, 54, 13];
  for (let y = my - mr - 16; y <= my + mr + 16; y++)
    for (let x = mx - mr - 16; x <= mx + mr + 16; x++) {
      const d = Math.hypot(x + 0.5 - mx, y + 0.5 - my);
      if (d > mr && d < mr + 15) {
        const k = 1 - (d - mr) / 15;
        if (k * k * 0.85 > bayer(x, y)) p.set(x - X0, y - SKY_Y0, mix(s[5]!, s[7]!, 0.35 + k * 0.3));
        continue;
      }
      if (d > mr) continue;
      let c: number;
      if (full) {
        const dark = (x - mx) * 0.6 + (y - my) * 0.8 > mr * 0.45 + (bayer(x, y) - 0.5) * 5;
        c = dark ? m[0]! : d < mr - 1.5 && x < mx - 6 && y < my - 6 ? m[2]! : m[1]!;
      } else {
        // A crescent: the disc minus a shifted disc.
        if (Math.hypot(x + 0.5 - (mx + mr * 0.42), y + 0.5 - (my - mr * 0.28)) < mr * 0.92) continue;
        c = d > mr - 1.2 ? m[1]! : m[2]!;
      }
      p.set(x - X0, y - SKY_Y0, c);
    }
  if (full) {
    // Craters and a sleepy smile: the man in the moon.
    for (const [cx, cy, cr] of [[-14, 10, 3], [12, -14, 2.5], [16, 8, 2], [-6, -18, 1.6]] as const) p.disc(mx - X0 + cx, my - SKY_Y0 + cy, cr, m[0]!);
    const face = m[0]!;
    for (const ex of [-9, 5]) for (let i = 0; i < 5; i++) p.set(mx - X0 + ex + i, my - SKY_Y0 - 3 + (i === 0 || i === 4 ? -1 : 0), face);
    for (let i = -5; i <= 5; i++) p.set(mx - X0 - 2 + i, my - SKY_Y0 + 8 + Math.round(Math.sqrt(Math.max(0, 25 - i * i)) * 0.5), face);
  }
  // Low clouds lit from below by the fair (not on the aurora night).
  if (!t.aurora) {
    const body = t.glow ? s[4]! : s[3]!;
    const rim = t.glow ? s[6]! : s[5]!;
    for (const [cx, cy, w, seed] of [[-140, 168, 120, 1], [70, 150, 90, 2], [300, 178, 150, 3], [610, 160, 110, 4], [800, 140, 90, 5], [250, 96, 60, 6]] as const)
      cloud(p, cx, cy, w, body, rim, seed);
  }
  return p;
}

/** The twinkling stars (screen-ref), away from the moon. */
export const STARS: readonly [number, number][] = [
  [30, 22], [96, 70], [212, 16], [262, 84], [330, 40], [388, 8], [530, 30], [600, 92], [640, 18], [-60, 40], [-160, 90], [720, 60], [820, 20],
];

// ---- the far hills -------------------------------------------------------------------------------------------------

/** The far ridge's height at x. */
export const ridge = (x: number): number => Math.round(HY - 10 + 5 * Math.sin(x / 83 + 1) + 4 * Math.sin(x / 31 + 2) + 2 * Math.sin(x / 13));

/** A small far tent: a striped cone on the ridge with a pennant. */
function farTent(p: Pix, t: Theme, x: number, w: number, hgt: number, flag: number): void {
  const base = ridge(x) + 3;
  const fa = mix(t.a[1]!, t.sky[4]!, 0.5);
  const fb = mix(t.b[1]!, t.sky[4]!, 0.5);
  for (let j = 0; j <= hgt; j++) {
    const half = Math.round((j / hgt) * (w / 2));
    for (let u = -half; u <= half; u++) p.set(x + u - X0, base - hgt + j - FAR_Y0, Math.floor((u + 64) / 3) % 2 ? fa : fb);
  }
  p.line(x - X0, base - hgt - FAR_Y0, x - X0, base - hgt - 4 - FAR_Y0, t.sky[2]!);
  p.rect(x + 1 - X0, base - hgt - 4 - FAR_Y0, 3, 2, mix(flag, t.sky[4]!, 0.3));
}

/** The far plane (static): rolling hills with distant tents and lights, and the Ferris wheel's legs. */
export function paintFar(t: Theme): Pix {
  const p = new Pix(PW, FAR_H);
  const s = t.sky;
  for (let x = X0; x < X0 + PW; x++) {
    const top = ridge(x);
    for (let y = top; y < FAR_Y0 + FAR_H; y++) p.set(x - X0, y - FAR_Y0, y === top ? s[4]! : y < top + 3 ? s[3]! : s[2]!);
  }
  const r = rng(17);
  for (const [x, w, hgt] of [[-200, 14, 12], [-110, 10, 9], [-30, 16, 13], [60, 12, 10], [150, 18, 14], [250, 11, 9], [330, 14, 12], [540, 16, 13], [620, 10, 8], [700, 14, 12], [790, 12, 10], [860, 16, 13]] as const)
    farTent(p, t, x, w, hgt, t.party[Math.floor(r() * t.party.length)]!);
  // A scatter of lights on the fairground below the ridge.
  for (let i = 0; i < 140; i++) {
    const x = X0 + Math.floor(r() * PW);
    const y = ridge(x) + 4 + Math.floor(r() * 16);
    p.set(x - X0, y - FAR_Y0, mix(t.party[i % t.party.length]!, s[4]!, 0.2 + r() * 0.3));
  }
  // The Ferris wheel's A-frame: two legs from the hub to the ground, a cross brace, a boarding platform.
  const struct = mix(s[2]!, s[3]!, 0.5);
  const g = ridge(WHEEL.x) + 2;
  for (const dx of [-1, 0]) {
    p.line(WHEEL.x + dx - X0, WHEEL.y - FAR_Y0, WHEEL.x - 30 + dx - X0, g - FAR_Y0, struct);
    p.line(WHEEL.x + dx - X0, WHEEL.y - FAR_Y0, WHEEL.x + 30 + dx - X0, g - FAR_Y0, struct);
  }
  p.line(WHEEL.x - 18 - X0, g - 30 - FAR_Y0, WHEEL.x + 18 - X0, g - 30 - FAR_Y0, struct);
  p.rect(WHEEL.x - 12 - X0, g - 6 - FAR_Y0, 24, 2, struct);
  return p;
}

// ---- the Ferris wheel ----------------------------------------------------------------------------------------------

/** The wheel's canvas size (rim, bulbs and the hanging gondolas). */
export const WHEEL_SIZE = 2 * (WHEEL.r + 12);

/** Paints the wheel at `angle` (radians) into `p` (cleared first); bulbs lit by `chase` (0–2). */
export function paintWheel(p: Pix, t: Theme, angle: number, chase: number): void {
  p.clear();
  const c = WHEEL.r + 12;
  const R0 = WHEEL.r;
  const s = t.sky;
  const struct = mix(s[3]!, s[4]!, 0.55);
  for (let y = 0; y < WHEEL_SIZE; y++)
    for (let x = 0; x < WHEEL_SIZE; x++) {
      const d = Math.hypot(x + 0.5 - c, y + 0.5 - c);
      if (Math.abs(d - R0) < 0.6 || Math.abs(d - (R0 - 6)) < 0.55) p.set(x, y, struct);
    }
  for (let k = 0; k < 8; k++) {
    const a = angle + (k * Math.PI) / 4;
    p.line(c, c, c + Math.cos(a) * (R0 - 6), c + Math.sin(a) * (R0 - 6), struct);
    // A strut between the rings, half a step on.
    const b = a + Math.PI / 8;
    p.line(c + Math.cos(b) * (R0 - 6), c + Math.sin(b) * (R0 - 6), c + Math.cos(b) * R0, c + Math.sin(b) * R0, struct);
  }
  p.disc(c, c, 4, t.trim[0]!).disc(c, c, 2, t.trim[1]!);
  // Rim bulbs chasing round in party colours.
  for (let k = 0; k < 24; k++) {
    const a = angle + (k * Math.PI) / 12;
    const col = t.party[k % t.party.length]!;
    p.set(c + Math.cos(a) * R0, c + Math.sin(a) * R0, (k + chase) % 3 ? col : mix(col, s[3]!, 0.6));
  }
  // Gondolas hang upright from the rim at each spoke.
  for (let k = 0; k < 8; k++) {
    const a = angle + (k * Math.PI) / 4;
    const gx = Math.round(c + Math.cos(a) * R0);
    const gy = Math.round(c + Math.sin(a) * R0);
    const roof = t.party[k % t.party.length]!;
    p.set(gx, gy + 1, struct);
    p.rect(gx - 3, gy + 2, 7, 2, roof).rect(gx - 2, gy + 2, 5, 1, mix(roof, 0xffffff, 0.3));
    p.rect(gx - 3, gy + 4, 7, 4, mix(t.cream[1]!, s[4]!, 0.35)).rect(gx - 2, gy + 5, 5, 2, mix(s[1]!, s[2]!, 0.5));
    p.rect(gx - 3, gy + 8, 7, 1, struct);
  }
}

// ---- the midway ----------------------------------------------------------------------------------------------------

/** The midway's ground line (screen-ref y). */
export const GY = HY + 24;

interface Booth {
  readonly x: number;
  readonly w: number;
  readonly h: number;
  readonly kind: 'tent' | 'carousel';
}

/** The midway's booths, left to right (some off the gameplay view, for the dive's whole-card view). */
const BOOTHS: readonly Booth[] = [
  { x: -190, w: 64, h: 52, kind: 'tent' },
  { x: -70, w: 90, h: 44, kind: 'carousel' },
  { x: 40, w: 70, h: 58, kind: 'tent' },
  { x: 200, w: 96, h: 46, kind: 'carousel' },
  { x: 318, w: 46, h: 40, kind: 'tent' },
  { x: 580, w: 66, h: 54, kind: 'tent' },
  { x: 720, w: 92, h: 46, kind: 'carousel' },
  { x: 850, w: 58, h: 50, kind: 'tent' },
];

/** The top of a booth (where its string lights tie on). */
const peak = (b: Booth): [number, number] => [b.x, GY - b.h - 4];

/** The midway plane; `frame` (0/1) swaps which string-light bulbs burn bright. */
export function paintMid(t: Theme, frame: number): Pix {
  const p = new Pix(PW, MID_H);
  const s = t.sky;
  const fog = (c: number, k = 0.34): number => mix(c, s[4]!, k);
  const at = (x: number, y: number, c: number): void => {
    p.set(x - X0, y - MID_Y0, c);
  };
  // The ground: a lawn lit by the fair, falling into the dusk, a sandy path along it.
  for (let x = X0; x < X0 + PW; x++)
    for (let y = GY; y < MID_Y0 + MID_H; y++) {
      const k = 1 - Math.min(1, (y - GY) / 70);
      const path = y >= GY + 26 && y < GY + 33;
      at(x, y, y === GY ? fog(s[3]!, 0.2) : path ? ramp([s[2]!, mix(s[3]!, t.cream[0]!, 0.25)], y === GY + 26 ? 1 : 0.55, x, y) : ramp([s[1]!, s[2]!, s[3]!], k * 0.9, x, y));
    }
  // A picket fence along the path, lamp posts with warm halos, and the fair's lights scattered down the dark.
  const fence = fog(t.cream[0]!, 0.45);
  for (let x = X0; x < X0 + PW; x++) {
    at(x, GY + 21, fence);
    at(x, GY + 24, fence);
    if ((x - X0) % 6 === 0) for (let y = GY + 19; y < GY + 26; y++) at(x, y, y === GY + 19 ? fog(t.cream[2]!, 0.4) : fence);
  }
  for (let x = X0 + 30; x < X0 + PW; x += 74) {
    for (let y = GY + 4; y <= GY + 25; y++) at(x, y, mix(s[1]!, t.line, 0.4));
    for (let y = GY - 12; y <= GY + 14; y++)
      for (let u = x - 12; u <= x + 12; u++) {
        const d = Math.hypot(u - x, (y - (GY + 3)) * 1.1) / 12;
        if (d < 1 && (1 - d) * (1 - d) * 0.8 > bayer(u, y) && p.has(u - X0, y - MID_Y0)) at(u, y, mix(s[3]!, t.trim[1]!, 0.35));
      }
    p.rect(x - 1 - X0, GY + 2 - MID_Y0, 3, 3, t.trim[2]!).rect(x - 1 - X0, GY + 1 - MID_Y0, 3, 1, mix(s[1]!, t.line, 0.4));
  }
  const sr = rng(23);
  for (let i = 0; i < 220; i++) {
    const x = X0 + Math.floor(sr() * PW);
    const y = GY + 36 + Math.floor(sr() * (MID_Y0 + MID_H - GY - 40));
    p.set(x - X0, y - MID_Y0, mix(t.party[i % t.party.length]!, s[2]!, 0.15 + 0.5 * Math.min(1, (y - GY) / 160)));
  }
  const line = fog(t.line, 0.3);
  for (const b of BOOTHS) {
    const half = Math.floor(b.w / 2);
    if (b.kind === 'tent') {
      // Walls: vertical stripes; a dark doorway with a warm glow.
      const wallH = Math.round(b.h * 0.42);
      for (let y = GY - wallH; y < GY; y++)
        for (let x = b.x - half + 3; x <= b.x + half - 3; x++) at(x, y, Math.floor((x - b.x + 64) / 6) % 2 ? fog(t.a[1]!) : fog(t.b[1]!));
      for (let y = GY - 12; y < GY; y++) for (let x = b.x - 5; x <= b.x + 5; x++) at(x, y, y < GY - 10 && Math.abs(x - b.x) > 3 ? fog(t.a[1]!) : fog(t.trim[1]!, 0.25));
      // The roof: a cone of radiating stripes down to a scalloped eave.
      const top = GY - b.h;
      const eave = GY - wallH;
      for (let y = top; y <= eave; y++) {
        const w = Math.round(((y - top) / (eave - top)) * half);
        for (let x = b.x - w; x <= b.x + w; x++) {
          const k = Math.floor(((x - b.x) / Math.max(1, y - top + 6)) * 5 + 64);
          at(x, y, x === b.x - w || x === b.x + w ? line : k % 2 ? fog(t.a[0]!) : fog(t.b[0]!));
        }
      }
      for (let x = b.x - half; x <= b.x + half; x++) {
        const sc = 2 + Math.round(2 * Math.sin((((x - b.x + 64) % 8) + 0.5) / 8 * Math.PI));
        for (let y = eave; y < eave + sc; y++) at(x, y, y === eave + sc - 1 ? fog(t.trim[1]!, 0.3) : fog(t.acc[1]!));
      }
      at(b.x, top - 1, line);
      for (let y = top - 6; y < top; y++) at(b.x, y, line);
      for (let i = 0; i < 4; i++) at(b.x + 1 + i, top - 6 + (i >> 1), fog(t.party[(b.x + 300) % t.party.length]!, 0.2));
    } else {
      // A carousel: a wide low cone, a scalloped eave hung with bulbs, gilt poles over a dark ring.
      const top = GY - b.h;
      const eave = GY - Math.round(b.h * 0.58);
      for (let y = top; y <= eave; y++) {
        const w = Math.round(4 + ((y - top) / (eave - top)) * (half - 4));
        for (let x = b.x - w; x <= b.x + w; x++) at(x, y, x === b.x - w || x === b.x + w ? line : Math.floor((x - b.x + 64) / 5) % 2 ? fog(t.a[0]!) : fog(t.b[0]!));
      }
      for (let x = b.x - half; x <= b.x + half; x++) {
        const sc = 3 + Math.round(2 * Math.sin((((x - b.x + 64) % 10) + 0.5) / 10 * Math.PI));
        for (let y = eave + 1; y < eave + 1 + sc; y++) at(x, y, y === eave + sc ? fog(t.trim[1]!, 0.2) : fog(t.acc[1]!));
        if ((x - b.x + 64) % 10 === 5) at(x, eave + 1 + sc, (x + frame) % 20 < 10 ? t.trim[2]! : fog(t.trim[1]!, 0.4));
      }
      for (let y = eave + 6; y < GY; y++) for (let x = b.x - half + 4; x <= b.x + half - 4; x++) at(x, y, y > GY - 4 ? fog(t.trim[0]!, 0.3) : mix(s[1]!, s[2]!, 0.4));
      for (let x = b.x - half + 7; x < b.x + half - 4; x += 9) for (let y = eave + 6; y < GY - 4; y++) at(x, y, fog(t.trim[1]!, 0.3));
      // Horses mid-gallop between the poles: a little silhouette each, bobbing between the frames.
      for (let x = b.x - half + 10, i = 0; x < b.x + half - 8; x += 9, i++) {
        const y = GY - 12 + ((i + frame) % 2);
        p.rect(x - X0, y - MID_Y0, 5, 3, fog(t.b[1]!, 0.25)).rect(x + 4 - X0, y - 2 - MID_Y0, 2, 3, fog(t.b[1]!, 0.25));
      }
      for (let y = top - 5; y < top; y++) at(b.x, y, line);
      p.rect(b.x - 1 - X0, top - 7 - MID_Y0, 3, 2, fog(t.trim[1]!, 0.2));
    }
  }
  // String lights swagged from peak to peak.
  for (let i = 0; i + 1 < BOOTHS.length; i++) {
    const [x0, y0] = peak(BOOTHS[i]!);
    const [x1, y1] = peak(BOOTHS[i + 1]!);
    const sag = Math.min(26, 8 + (x1 - x0) * 0.1);
    let n = 0;
    for (let x = x0 + 1; x < x1; x++) {
      const u = (x - x0) / (x1 - x0);
      const y = Math.round(y0 + (y1 - y0) * u + sag * 4 * u * (1 - u));
      at(x, y, fog(t.sky[2]!, 0.1));
      if ((x - x0) % 7 === 3) {
        const col = t.party[(n + i) % t.party.length]!;
        const lit = (n + frame) % 2 === 0;
        p.rect(x - X0, y + 1 - MID_Y0, 1, 2, lit ? col : fog(col, 0.55));
        if (lit) at(x, y + 3, mix(col, 0xffffff, 0.5));
        n++;
      }
    }
  }
  return p;
}

// ---- small sprites -------------------------------------------------------------------------------------------------

/** A party balloon on its string (7×17). */
export function paintBalloon(t: Theme, colour: number): Pix {
  const p = new Pix(7, 17);
  const edge = mix(colour, t.line, 0.45);
  const inside = (x: number, y: number): boolean => ((x + 0.5 - 3.5) / 3.4) ** 2 + ((y + 0.5 - 4.6) / 4.6) ** 2 <= 1;
  for (let y = 0; y < 10; y++)
    for (let x = 0; x < 7; x++) {
      if (!inside(x, y)) continue;
      const rim = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      p.set(x, y, rim ? edge : colour);
    }
  p.set(2, 2, mix(colour, 0xffffff, 0.75)).set(2, 3, mix(colour, 0xffffff, 0.45));
  p.set(3, 10, edge);
  const str = mix(t.cream[1]!, t.sky[4]!, 0.3);
  for (let y = 11; y < 17; y++) p.set(3 + (y > 12 && y < 15 ? 1 : 0), y, str);
  return p;
}

/** A twinkling star (5×5 plus). */
export function paintStar(t: Theme): Pix {
  const p = new Pix(5, 5);
  const arm = mix(t.cream[2]!, t.sky[5]!, 0.5);
  p.set(2, 0, arm).set(2, 4, arm).set(0, 2, arm).set(4, 2, arm);
  p.set(2, 1, t.cream[2]!).set(2, 3, t.cream[2]!).set(1, 2, t.cream[2]!).set(3, 2, t.cream[2]!).set(2, 2, 0xffffff);
  return p;
}
