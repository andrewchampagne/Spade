/**
 * The Ace sanctum's art as pure pixel grids (DESIGN_BIBLE §10; P3-BZ-T09), painted per suit from the palettes and
 * drawn at 1× by `sanctum.view.ts` (canvas textures, never scaled):
 * - `basinFrames`: BAZAAR's generic basin (48×32): a gilt vessel in the shape of the suit's Ace pip on a stepped
 *   plinth, brimming with light-water (4 shimmer frames), a drain (4 frames: the water sinks) and the drained basin.
 *   A suit stream's `fountain-basin-<S>` prop replaces it when registered.
 * - `statueFrames`: the two winged, veiled water-bearers (128×64, bottom-centred on the fountain) on carved plinths,
 *   tipping gilt amphorae that pour arcs of light-water into the basin (4 flowing frames), and dry (1).
 * - `chestFrames`: the chest (24×24): gilt-banded dark wood with the suit's pip on its lock; closed, open (lid up,
 *   gold heaped inside).
 * - `roseWindow`: the round window (80×80) behind the god-rays: a stone ring, tracery around the suit's pip, glass in
 *   the suit's light; `rayTexture`: the god-rays (176×200), dithered beams for an additive layer.
 * Colours are '#rrggbb' or '' (transparent), as `IconPix`. Pure.
 */
import { CLUBS, DIAMONDS, HEARTS, SPADES, UI, UNIVERSAL } from '../../palettes.ts';
import type { Suit } from '../../../schema/index.ts';
import { SHAPES, type IconPix } from '../icons.ts';

/** A suit's sanctum colours: light-water (dark → bright), statue stone (dark → light), glass. */
export interface SanctumInk {
  readonly water: readonly [string, string, string, string];
  readonly stone: readonly [string, string, string, string];
  readonly glass: readonly [string, string, string];
}

const r = (ramp: readonly string[] | undefined, i: number): string => ramp![i]!;
const INK = r(UNIVERSAL.ramps['ink'], 0);
const GLINT = r(UNIVERSAL.ramps['glint'], 0);
const FLASH = r(UNIVERSAL.ramps['flash'], 0);
const GILT = [r(UI.ramps['gilt'], 0), r(UI.ramps['gilt'], 1), r(UI.ramps['gilt'], 2), GLINT] as const;
const DEEP = r(UI.ramps['ink'], 2);
const GOLD = [r(UNIVERSAL.ramps['gold'], 0), r(UNIVERSAL.ramps['gold'], 1)] as const;
const C = CLUBS.ramps;
const S = SPADES.ramps;
const D = DIAMONDS.ramps;
const H = HEARTS.ramps;

export const SANCTUM_INK: Readonly<Record<Suit, SanctumInk>> = {
  C: { water: [r(C['moss'], 1), r(C['moss'], 3), r(C['biolume'], 0), r(C['biolume'], 1)], stone: [r(C['stone'], 0), r(C['stone'], 1), r(C['stone'], 2), r(C['stone'], 3)], glass: [r(C['crystal'], 0), r(C['moss'], 2), r(C['biolume'], 0)] },
  S: { water: [r(S['shadow'], 2), r(S['sky'], 0), r(S['sky'], 2), r(S['cloud'], 4)], stone: [r(S['shadow'], 0), r(S['shadow'], 2), r(S['cloud'], 1), r(S['cloud'], 2)], glass: [r(S['violet'], 0), r(S['sky'], 0), r(S['cloud'], 3)] },
  D: { water: [r(D['foliage'], 2), r(D['roseGold'], 0), r(D['roseGold'], 1), FLASH], stone: [r(D['steel'], 0), r(D['steel'], 1), r(D['steel'], 2), r(D['steel'], 3)], glass: [r(D['foliage'], 1), r(D['roseGold'], 2), r(D['roseGold'], 1)] },
  H: { water: [r(H['rock'], 3), r(H['ember'], 0), r(H['ember'], 1), r(H['snow'], 1)], stone: [r(H['rock'], 0), r(H['rock'], 1), r(H['rock'], 2), r(H['rock'], 3)], glass: [r(H['sky'], 2), r(H['sky'], 4), r(H['sky'], 5)] },
};

const SHAPE_KEY: Readonly<Record<Suit, string>> = { C: 'club', S: 'spade', D: 'diamond', H: 'heart' };

/** A blank canvas. */
class Canvas {
  readonly px: string[];
  constructor(readonly w: number, readonly h: number) {
    this.px = new Array<string>(w * h).fill('');
  }
  set(x: number, y: number, c: string): void {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c;
  }
  get(x: number, y: number): string {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.px[y * this.w + x]! : '';
  }
  /** An ink outline around every painted pixel (4-neighbours). */
  outline(c = INK): this {
    const add: number[] = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++)
        if (!this.get(x, y) && (this.get(x + 1, y) || this.get(x - 1, y) || this.get(x, y + 1) || this.get(x, y - 1))) add.push(y * this.w + x);
    for (const i of add) this.px[i] = c;
    return this;
  }
  mirrorLeftToRight(): this {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w / 2; x++) this.set(this.w - 1 - x, y, this.get(x, y));
    return this;
  }
  pix(): IconPix {
    return { w: this.w, h: this.h, px: this.px.slice() };
  }
}

/** The suit's pip as an inside test over a box (cx, cy, half-size). */
const pipAt = (suit: Suit, cx: number, cy: number, half: number) => (x: number, y: number): boolean =>
  SHAPES[SHAPE_KEY[suit]]!((x + 0.5 - cx) / half, (y + 0.5 - cy) / half);

// ── the basin (48×32) ────────────────────────────────────────────────────────────────────────────────────────

export const BASIN_W = 48;
export const BASIN_H = 32;

/**
 * One basin frame. `level` 1 = brimming, 0 = dry; `t` the shimmer phase (0–3). The vessel is the suit's pip (front
 * face gilt, lit top-left, shaded right, an embossed inner line), hollowed in its upper half where the light-water
 * shows; a stepped plinth under it.
 */
export function basinFrame(suit: Suit, level: number, t: number): IconPix {
  const ink = SANCTUM_INK[suit];
  const cv = new Canvas(BASIN_W, BASIN_H);
  const cx = 24;
  const half = 15;
  const cy = 14;
  const inside = pipAt(suit, cx, cy, half);
  const inner = pipAt(suit, cx, cy, half - 3.2);
  const deep = pipAt(suit, cx, cy, half - 6.5);
  // The plinth: two steps.
  for (let x = 12; x < 36; x++) for (let y = 28; y < 32; y++) cv.set(x, y, y === 28 ? GILT[2] : x < 14 ? GILT[1] : x > 33 ? GILT[0] : GILT[1]);
  for (let x = 17; x < 31; x++) for (let y = 25; y < 28; y++) cv.set(x, y, y === 25 ? GILT[2] : x > 28 ? GILT[0] : GILT[1]);
  // The vessel: the pip, its top half a pool.
  let top = BASIN_H;
  let bottom = 0;
  for (let y = 0; y < BASIN_H; y++) for (let x = 0; x < BASIN_W; x++) if (inside(x, y)) {
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  const poolTop = top + 2;
  const poolBottom = Math.round(cy + 1);
  const surface = Math.round(poolBottom - (poolBottom - poolTop) * level);
  for (let y = 0; y < BASIN_H; y++)
    for (let x = 0; x < BASIN_W; x++) {
      if (!inside(x, y)) continue;
      const dx = x + 0.5 - cx;
      const pool = inner(x, y) && y <= poolBottom;
      if (pool) {
        if (y < surface) {
          // The dry inside: deep shadow, a gilt lip.
          cv.set(x, y, deep(x, y) ? DEEP : GILT[0]);
        } else if (y === surface && level > 0) cv.set(x, y, (x + t) % 4 === 0 ? FLASH : ink.water[3]);
        else {
          // Light-water: bright near the surface, a moving diagonal shimmer.
          const d = y - surface;
          const band = (x + y * 2 + t * 3) % 9;
          cv.set(x, y, band === 0 ? ink.water[3] : d < 2 ? ink.water[2] : d < 5 || band < 3 ? ink.water[1] : ink.water[0]);
        }
        continue;
      }
      // The gilt face: lit rim top-left, shade right and below, an embossed line under the pool.
      const edgeL = !inside(x - 1, y) || !inside(x, y - 1);
      const edgeR = !inside(x + 1, y) || !inside(x, y + 1);
      if (edgeL) cv.set(x, y, GILT[3]);
      else if (edgeR) cv.set(x, y, GILT[0]);
      else if (inner(x, y) && !inner(x, y - 1)) cv.set(x, y, GILT[0]);
      else if (dx > half * 0.45 || y > bottom - 3) cv.set(x, y, (x + y) % 2 ? GILT[0] : GILT[1]);
      else cv.set(x, y, GILT[dx < -half * 0.4 && y < cy + 4 ? 2 : 1]);
    }
  // A glint on the upper-left of the face.
  const gy = Math.min(bottom - 4, poolBottom + 3);
  for (let k = 0; k < 3; k++) if (inside(cx - 8 + k, gy - k) && !inner(cx - 8 + k, gy - k)) cv.set(cx - 8 + k, gy - k, FLASH);
  // Bubbles rising off the water and the spill over the rim.
  if (level > 0.9) {
    const bx = [cx - 5, cx + 1, cx + 6];
    bx.forEach((b, i) => {
      const y = surface - 1 - ((t + i * 2) % 4);
      if (y >= 0) cv.set(b, y, ink.water[3]);
    });
  }
  cv.outline();
  return cv.pix();
}

/** The basin's clips: `idle` (4), `drain` (4: the water sinks), `drained` (1). */
export function basinFrames(suit: Suit): { idle: IconPix[]; drain: IconPix[]; drained: IconPix } {
  return {
    idle: [0, 1, 2, 3].map((t) => basinFrame(suit, 1, t)),
    drain: [0.75, 0.5, 0.28, 0.1].map((l, i) => basinFrame(suit, l, i)),
    drained: basinFrame(suit, 0, 0),
  };
}

// ── the statues (128×48) ─────────────────────────────────────────────────────────────────────────────────────

export const STATUES_W = 128;
export const STATUES_H = 64;

/** Even-odd point-in-polygon at (x, y). */
function inPoly(pts: readonly (readonly [number, number])[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]!;
    const [xj, yj] = pts[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Two winged, veiled water-bearers on carved plinths (the user, 2026-12-10: "can you also update the statues so they
 * look better"): each bows toward the basin (the frame's centre) under a gilt halo, a gilt amphora on the inner
 * shoulder, wings folded behind, a gilt cord and hem; lit on the side facing the basin's light; the plinth carries the
 * suit's pip in gilt. `flow` is the pour's phase (0–3) or -1 dry. Painted on the left half and mirrored.
 */
export function statueFrame(suit: Suit, flow: number): IconPix {
  const ink = SANCTUM_INK[suit];
  const st = ink.stone;
  const cv = new Canvas(STATUES_W, STATUES_H);
  const sx = 20; // the left figure's axis
  // Across a part, u = −1 (outer, shadowed) … +1 (toward the basin, lit).
  const tone = (u: number): string => (u > 0.45 ? st[3] : u > -0.1 ? st[2] : u > -0.6 ? st[1] : st[0]);
  const darker = (c: string): string => (c === st[3] ? st[2] : c === st[2] ? st[1] : st[0]);

  // The wing, folded behind on the outer side: rows of coverts over long primaries, its top edge catching the light.
  const wing: [number, number][] = [[sx - 2, 25], [sx - 4, 16], [sx - 7, 9], [sx - 10, 5], [sx - 13, 4], [sx - 15, 6], [sx - 16, 12], [sx - 17, 24], [sx - 16, 36], [sx - 13, 47], [sx - 11, 45], [sx - 8, 36], [sx - 5, 29]];
  for (let y = 0; y < 50; y++)
    for (let x = 0; x < sx; x++) {
      if (!inPoly(wing, x + 0.5, y + 0.5)) continue;
      let c: string;
      if (y < 21) {
        const ly = (y - 4) % 4;
        c = ly === 3 && (x + Math.floor((y - 4) / 4) * 2) % 4 !== 0 ? st[0] : ly === 0 ? st[2] : st[1];
      } else c = (x + 40) % 3 === 0 ? st[0] : (x + 40) % 3 === 1 ? st[1] : st[2];
      cv.set(x, y, c);
    }
  for (let x = 0; x < sx; x++)
    for (let y = 0; y < 30; y++)
      if (cv.get(x, y)) {
        cv.set(x, y, st[3]);
        break;
      }

  // The halo, a gilt ring behind the head.
  const hx = sx + 1.5;
  const hy = 12.5;
  for (let y = 3; y < 23; y++)
    for (let x = sx - 8; x < sx + 11; x++) if (y + 0.5 < hy + 3 && Math.abs(Math.hypot(x + 0.5 - hx, y + 0.5 - hy) - 7) < 0.6) cv.set(x, y, x + 0.5 > hx ? GILT[2] : GILT[1]);

  // The robe from the shoulders to the plinth: a slim waist, a flared skirt with folds, a gilt cord and hem.
  const hwAt = (y: number): number => (y < 22 ? 5 : y < 27 ? 6 : y < 31 ? 6 - (y - 26) * 0.5 : y < 35 ? 4 + (y - 30) * 0.25 : 5 + ((y - 34) / 15) * 3.5);
  for (let y = 21; y < 50; y++) {
    const hw = hwAt(y);
    for (let x = Math.round(sx - hw); x <= Math.round(sx + hw); x++) {
      const u = (x + 0.5 - sx) / hw;
      let c = tone(u);
      if (y > 35 && y < 46 && (x - sx + 30) % 3 === 0) c = darker(c);
      if (y === 30 || y === 31) c = u > 0.2 ? GILT[2] : GILT[1];
      if (y === 46) c = u > 0.3 ? GILT[2] : GILT[1];
      if (y === 47) c = GILT[0];
      cv.set(x, y, c);
    }
  }
  cv.set(sx + 2, 32, GILT[1]);
  cv.set(sx + 2, 33, GILT[1]);
  cv.set(sx + 2, 34, GILT[2]);

  // The veiled head, bowed toward the basin; the veil falls over the shoulders. The face is lit, its eyes closed.
  for (let y = 7; y < 25; y++)
    for (let x = sx - 6; x <= sx + 7; x++) {
      const head = Math.hypot((x + 0.5 - (sx + 1)) / 4.4, (y + 0.5 - 13) / 5.2) <= 1;
      const mantle = y >= 16 && Math.abs(x + 0.5 - sx) <= 3.5 + (y - 16) * 0.45;
      if (!head && !mantle) continue;
      const u = (x + 0.5 - (sx + 1)) / 4.4;
      cv.set(x, y, y < 10 && u > -0.4 ? st[3] : tone(u * 0.9 - 0.2));
    }
  for (let y = 10; y < 19; y++) cv.set(sx + 1, y, st[1]);
  for (let y = 11; y < 19; y++)
    for (let x = sx + 2; x <= sx + 5; x++) if (Math.hypot((x + 0.5 - (sx + 3.6)) / 1.9, (y + 0.5 - 14.5) / 3) <= 1) cv.set(x, y, st[3]);
  cv.set(sx + 3, 14, st[1]);
  cv.set(sx + 4, 14, st[1]);
  cv.set(sx + 6, 15, st[3]);

  // The amphora on the inner shoulder, tipped toward the basin; the sleeve under it and a hand at its foot.
  for (let k = 0; k < 7; k++) {
    const x = sx + 3 + k;
    const y = 25 - Math.floor(k * 0.5);
    cv.set(x, y, st[3]);
    cv.set(x, y + 1, st[2]);
    cv.set(x, y + 2, st[1]);
  }
  const ax = sx + 11;
  const ay = 18;
  const tilt = 0.6;
  for (let y = ay - 7; y <= ay + 7; y++)
    for (let x = ax - 7; x <= ax + 7; x++) {
      const dx = x + 0.5 - ax;
      const dy = y + 0.5 - ay;
      const rx = dx * Math.cos(tilt) + dy * Math.sin(tilt);
      const ry = -dx * Math.sin(tilt) + dy * Math.cos(tilt);
      if (Math.hypot(rx / 3.6, ry / 5.2) > 1) continue;
      cv.set(x, y, rx > 1.4 || ry < -3 ? GILT[2] : rx < -1.6 || ry > 3 ? GILT[0] : GILT[1]);
    }
  // A band round the belly, the handles, the neck and lip toward the basin.
  for (let k = -3; k <= 3; k++) {
    const x = Math.round(ax + k * Math.cos(tilt));
    const y = Math.round(ay + 1 + k * Math.sin(tilt));
    cv.set(x, y, GILT[0]);
  }
  cv.set(ax - 4, ay - 2, GILT[0]);
  cv.set(ax - 5, ay - 1, GILT[0]);
  cv.set(ax - 4, ay, GILT[0]);
  for (let k = 0; k < 4; k++) {
    cv.set(ax + 3 + k, ay - 5 - k, GILT[1]);
    cv.set(ax + 4 + k, ay - 5 - k, GILT[0]);
  }
  cv.set(ax + 7, ay - 9, GILT[3]);
  cv.set(ax + 8, ay - 9, GILT[2]);
  cv.set(ax + 6, ay - 9, GILT[2]);
  cv.set(ax - 2, ay + 5, st[3]);
  cv.set(ax - 1, ay + 6, st[3]);
  cv.set(ax, ay + 6, st[2]);

  // The plinth: a lit lip, a carved die with the suit's pip in gilt, a stepped base.
  for (let x = sx - 11; x <= sx + 11; x++) {
    const u = (x + 0.5 - sx) / 11;
    cv.set(x, 50, st[3]);
    cv.set(x, 51, tone(u + 0.6));
    if (Math.abs(x - sx) <= 10) cv.set(x, 52, st[0]);
    cv.set(x, 61, st[3]);
    cv.set(x, 62, tone(u + 0.3));
    cv.set(x, 63, tone(u - 0.2));
  }
  for (let y = 53; y < 61; y++)
    for (let x = sx - 9; x <= sx + 9; x++) cv.set(x, y, x === sx + 9 ? st[3] : x === sx - 9 ? st[0] : tone(((x + 0.5 - sx) / 9) * 0.8));
  const pin = pipAt(suit, sx + 0.5, 57, 3.3);
  for (let y = 53; y < 61; y++) for (let x = sx - 4; x <= sx + 5; x++) if (pin(x, y)) cv.set(x, y, x > sx ? GILT[2] : GILT[1]);
  cv.outline();

  // The pour: an arc from the amphora's lip down into the basin (its water 14 px below the basin's top).
  if (flow >= 0) {
    const x0 = ax + 9;
    const y0 = ay - 9;
    const x1 = STATUES_W / 2 - 7;
    const y1 = STATUES_H - BASIN_H + 14;
    const n = 56;
    let k = 0;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const x = Math.round(x0 + (x1 - x0) * u);
      const y = Math.round(y0 + (y1 - y0) * u * u - 5 * u * (1 - u));
      const lit = (k++ + flow * 3) % 6 < 2;
      if (!cv.get(x, y) || cv.get(x, y) === INK) cv.set(x, y, lit ? ink.water[3] : ink.water[2]);
      if (!cv.get(x, y + 1) || cv.get(x, y + 1) === INK) cv.set(x, y + 1, ink.water[1]);
    }
    const sp = [[-2, -3], [2, -4], [-4, -1], [3, -2]][flow]!;
    cv.set(x1 + sp[0]!, y1 + sp[1]!, ink.water[3]);
  }
  return cv.mirrorLeftToRight().pix();
}

export function statueFrames(suit: Suit): { idle: IconPix[]; dry: IconPix } {
  return { idle: [0, 1, 2, 3].map((f) => statueFrame(suit, f)), dry: statueFrame(suit, -1) };
}

// ── the chest (24×24) ────────────────────────────────────────────────────────────────────────────────────────

export const CHEST_W = 24;
export const CHEST_H = 24;

/** The chest, closed or open: dark wood in gilt bands, a pip lock plate; open, its lid up and gold heaped inside. */
export function chestFrame(suit: Suit, open: boolean): IconPix {
  const cv = new Canvas(CHEST_W, CHEST_H);
  const WOOD = r(HEARTS.ramps['wood'], 0);
  const WOOD2 = r(HEARTS.ramps['wood'], 1);
  const body = { x0: 2, x1: 21, y0: 13, y1: 23 };
  // Body: wood planks, gilt corner bands and a gilt rim.
  for (let y = body.y0; y <= body.y1; y++)
    for (let x = body.x0; x <= body.x1; x++) {
      const band = x <= body.x0 + 1 || x >= body.x1 - 1 || y === body.y1;
      const rim = y === body.y0;
      cv.set(x, y, rim ? GILT[2] : band ? (x <= body.x0 + 1 ? GILT[2] : GILT[1]) : y % 4 === 2 ? WOOD : WOOD2);
    }
  if (!open) {
    // The lid: a rounded top, banded.
    for (let y = 6; y < 13; y++)
      for (let x = body.x0; x <= body.x1; x++) {
        const round = y === 6 && (x < body.x0 + 2 || x > body.x1 - 2);
        if (round) continue;
        const band = x <= body.x0 + 1 || x >= body.x1 - 1 || x === 11 || x === 12;
        cv.set(x, y, band ? (y === 6 ? GILT[3] : GILT[1]) : y === 7 ? WOOD2 : y === 12 ? WOOD : WOOD2);
      }
    // The lock plate with the suit's pip.
    const pip = pipAt(suit, 11.5, 13.5, 3.2);
    for (let y = 10; y < 17; y++)
      for (let x = 9; x < 15; x++) cv.set(x, y, pip(x, y) ? SANCTUM_INK[suit].water[2] : y === 10 || x === 9 ? GILT[3] : GILT[1]);
  } else {
    // The lid thrown back (seen edge-on above), the inside dark, gold heaped and shining.
    for (let y = 1; y < 8; y++)
      for (let x = body.x0 + 1; x <= body.x1 - 1; x++) cv.set(x, y, x <= body.x0 + 2 || x >= body.x1 - 2 || y === 1 ? GILT[1] : y < 3 ? WOOD2 : WOOD);
    for (let y = 8; y < 13; y++) for (let x = body.x0; x <= body.x1; x++) cv.set(x, y, x <= body.x0 + 1 || x >= body.x1 - 1 ? GILT[0] : DEEP);
    for (let x = body.x0 + 2; x <= body.x1 - 2; x++) {
      const h = 2 + Math.round(2 * Math.sin(((x - body.x0) / 18) * Math.PI));
      for (let y = 13 - h; y < 13; y++) cv.set(x, y, (x + y) % 3 === 0 ? GOLD[1] : y === 13 - h ? GLINT : GOLD[0]);
    }
    cv.set(8, 9, FLASH);
    cv.set(15, 10, FLASH);
  }
  cv.outline();
  return cv.pix();
}

// ── the rose window (80×80) and the god-rays ────────────────────────────────────────────────────────────────

export const WINDOW_SIZE = 80;

/** A round window: a stone ring, eight mullions, the suit's pip in lead at the centre, glass in the suit's light. */
export function roseWindow(suit: Suit): IconPix {
  const ink = SANCTUM_INK[suit];
  const cv = new Canvas(WINDOW_SIZE, WINDOW_SIZE);
  const c = WINDOW_SIZE / 2;
  const pip = pipAt(suit, c, c, 13);
  const pipEdge = pipAt(suit, c, c, 15);
  for (let y = 0; y < WINDOW_SIZE; y++)
    for (let x = 0; x < WINDOW_SIZE; x++) {
      const dx = x + 0.5 - c;
      const dy = y + 0.5 - c;
      const d = Math.hypot(dx, dy);
      if (d > 38) continue;
      if (d > 33) {
        cv.set(x, y, d > 36.5 ? ink.stone[0] : dx + dy < -8 ? ink.stone[3] : dx + dy > 8 ? ink.stone[1] : ink.stone[2]);
        continue;
      }
      if (pip(x, y)) {
        cv.set(x, y, dx + dy < -6 ? FLASH : ink.glass[2]);
        continue;
      }
      if (pipEdge(x, y)) {
        cv.set(x, y, INK);
        continue;
      }
      // Mullions: eight spokes and an inner ring of lead.
      const a = Math.atan2(dy, dx);
      const spoke = Math.abs(Math.sin(a * 4)) * d < 1.1;
      if (spoke || Math.abs(d - 24) < 0.8) {
        cv.set(x, y, ink.stone[1]);
        continue;
      }
      const pane = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 8) + (d > 24 ? 8 : 0);
      cv.set(x, y, pane % 3 === 0 ? ink.glass[0] : pane % 3 === 1 ? ink.glass[1] : (x + y) % 2 ? ink.glass[1] : ink.glass[2]);
    }
  return cv.pix();
}

export const RAYS_W = 176;
export const RAYS_H = 200;

/**
 * God-rays from the window (top centre) down to the floor: five beams fanning out, dithered so they fade with
 * depth. One colour (the suit's light) for an additive layer; '' where dark.
 */
export function rayTexture(suit: Suit): IconPix {
  const ink = SANCTUM_INK[suit];
  const cv = new Canvas(RAYS_W, RAYS_H);
  const c = RAYS_W / 2;
  const beams = [
    { a: 0, w: 9, s: 1 },
    { a: -0.2, w: 6, s: 0.8 },
    { a: 0.2, w: 6, s: 0.8 },
    { a: -0.38, w: 4, s: 0.6 },
    { a: 0.38, w: 4, s: 0.6 },
  ];
  // 4×4 ordered dither.
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let y = 0; y < RAYS_H; y++)
    for (let x = 0; x < RAYS_W; x++) {
      let v = 0;
      for (const b of beams) {
        const bx = c + Math.tan(b.a) * y;
        const hw = b.w + y * 0.05;
        const off = Math.abs(x + 0.5 - bx);
        if (off < hw) v = Math.max(v, b.s * (1 - off / hw) * (1 - (y / RAYS_H) * 0.75));
      }
      if (v <= 0) continue;
      const thr = (BAYER[(y % 4) * 4 + (x % 4)]! + 0.5) / 16;
      if (v * 1.3 > thr) cv.set(x, y, v > 0.6 ? ink.water[3] : ink.water[2]);
    }
  return cv.pix();
}
