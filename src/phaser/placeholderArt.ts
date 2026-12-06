/**
 * Placeholder textures generated at runtime (ARCHITECTURE §8.6 "generated in code"): a flat-colour 47-blob
 * tileset laid out 8×6 like `art:build`'s, a mechanics/backwall sheet, the gilt card frame, Bayer-dithered light
 * discs, Nil's box and the seal. Real atlases replace them by key as they land (P2-T05, T09).
 */
import type Phaser from 'phaser';
import { BLOB_MASKS, E, N, NE, NW, S, SE, SW, W } from '../sim/level/blob.ts';

const TS = 16;

/**
 * Mechanics/backwall sheet frames (8 columns, 3 rows). The backwall is `BACKWALL_FRAMES` frames from `backwall`:
 * a 4×2-tile macro, frame `backwall + (x % 4) + 4 * (y % 2)` (biome kits paint a seamless 64×32 pattern there).
 */
export const MECH = {
  oneway: 0, spikeUp: 1, spikeDown: 2, spikeLeft: 3, spikeRight: 4, crumble: 5, crumbleShake: 6, liquid: 7,
  vine: 8, bounce: 9, updraft: 10, bridgeOff: 11, bridgeLit: 12, gateClosed: 13, gateOpen: 14, backwall: 15,
  backwallAlt: 16,
  /** 'H' (2026-12-05): the sheet's last cell, after the 8 backwall frames. */
  ladder: 23,
} as const;
export const BACKWALL_FRAMES = 8;

/** The backwall frame for cell (x, y). */
export const backwallFrame = (x: number, y: number): number => MECH.backwall + (x % 4) + 4 * (y % 2);

export interface TilePalette {
  /** Backwall dark → light. */
  readonly back: readonly string[];
  /** Terrain dark → light. */
  readonly rock: readonly string[];
  /** Accent (rims, bounce, bridges). */
  readonly accent: string;
  readonly hazard: string;
  readonly liquid: string;
}

function canvas(scene: Phaser.Scene, key: string, w: number, h: number): CanvasRenderingContext2D | null {
  if (scene.textures.exists(key)) return null;
  const tex = scene.textures.createCanvas(key, w, h);
  return tex ? tex.getContext() : null;
}

function refresh(scene: Phaser.Scene, key: string): void {
  (scene.textures.get(key) as Phaser.Textures.CanvasTexture).refresh();
}

const at = (arr: readonly string[], i: number): string => arr[Math.max(0, Math.min(arr.length - 1, i))]!;

/** The 47-blob terrain tileset: base fill, a lit rim on open tops, dark lips on open sides and bottoms, inner corners. */
export function makeTileset(scene: Phaser.Scene, key: string, pal: TilePalette): void {
  const g = canvas(scene, key, 8 * TS, 6 * TS);
  if (!g) return;
  BLOB_MASKS.forEach((m, i) => {
    const ox = (i % 8) * TS;
    const oy = Math.floor(i / 8) * TS;
    const fill = (x: number, y: number, w: number, h: number, c: string): void => {
      g.fillStyle = c;
      g.fillRect(ox + x, oy + y, w, h);
    };
    fill(0, 0, TS, TS, at(pal.rock, 1));
    // A little stone texture, fixed per frame so it tiles.
    for (let k = 0; k < 5; k++) fill((i * 5 + k * 7) % 14 + 1, (i * 3 + k * 5) % 13 + 2, 2, 1, at(pal.rock, 0));
    if (!(m & N)) {
      fill(0, 0, TS, 3, at(pal.rock, 2));
      fill(0, 0, TS, 1, at(pal.rock, 3));
    }
    if (!(m & S)) fill(0, TS - 2, TS, 2, at(pal.rock, 0));
    if (!(m & W)) fill(0, 0, 2, TS, at(pal.rock, 0));
    if (!(m & E)) fill(TS - 2, 0, 2, TS, at(pal.rock, 0));
    if (!(m & W) && !(m & N)) fill(0, 0, 2, 1, at(pal.rock, 3));
    if (!(m & E) && !(m & N)) fill(TS - 2, 0, 2, 1, at(pal.rock, 3));
    // Inner corners (both edges solid, the diagonal open).
    if (m & N && m & E && !(m & NE)) fill(TS - 2, 0, 2, 2, at(pal.rock, 0));
    if (m & N && m & W && !(m & NW)) fill(0, 0, 2, 2, at(pal.rock, 0));
    if (m & S && m & E && !(m & SE)) fill(TS - 2, TS - 2, 2, 2, at(pal.rock, 0));
    if (m & S && m & W && !(m & SW)) fill(0, TS - 2, 2, 2, at(pal.rock, 0));
  });
  refresh(scene, key);
}

/** Mechanics and backwall frames. */
export function makeMechSheet(scene: Phaser.Scene, key: string, pal: TilePalette): void {
  const g = canvas(scene, key, 8 * TS, 3 * TS);
  if (!g) return;
  const frame = (i: number, draw: (f: (x: number, y: number, w: number, h: number, c: string) => void) => void): void => {
    const ox = (i % 8) * TS;
    const oy = Math.floor(i / 8) * TS;
    draw((x, y, w, h, c) => {
      g.fillStyle = c;
      g.fillRect(ox + x, oy + y, w, h);
    });
  };
  frame(MECH.oneway, (f) => {
    f(0, 0, TS, 4, at(pal.rock, 2));
    f(0, 0, TS, 1, at(pal.rock, 3));
    f(2, 4, 2, 3, at(pal.rock, 0));
    f(12, 4, 2, 3, at(pal.rock, 0));
  });
  const spike = (i: number, dir: 'up' | 'down' | 'left' | 'right'): void =>
    frame(i, (f) => {
      // Four teeth per tile; each tooth is 4 px wide at its base and steps in to a pale tip (hazards glow at their tips).
      for (let k = 0; k < 4; k++)
        for (let s = 0; s < 4; s++) {
          const c = s === 3 ? '#fff4c8' : pal.hazard;
          const across = k * 4 + Math.floor(s / 2);
          const width = 4 - s;
          const depth = s * 2;
          if (dir === 'up') f(across, TS - 2 - depth, width, 2, c);
          else if (dir === 'down') f(across, depth, width, 2, c);
          else if (dir === 'left') f(depth, across, 2, width, c);
          else f(TS - 2 - depth, across, 2, width, c);
        }
    });
  spike(MECH.spikeUp, 'up');
  spike(MECH.spikeDown, 'down');
  spike(MECH.spikeLeft, 'left');
  spike(MECH.spikeRight, 'right');
  frame(MECH.crumble, (f) => {
    f(0, 0, TS, 8, at(pal.rock, 1));
    f(0, 0, TS, 1, at(pal.rock, 3));
    for (let x = 3; x < TS; x += 5) f(x, 1, 1, 6, at(pal.rock, 0));
  });
  frame(MECH.crumbleShake, (f) => {
    f(1, 1, TS - 1, 8, at(pal.rock, 1));
    for (let x = 4; x < TS; x += 5) f(x, 2, 1, 6, at(pal.rock, 0));
  });
  frame(MECH.liquid, (f) => {
    f(0, 4, TS, TS - 4, pal.liquid);
    f(0, 4, TS, 1, '#fff4c8');
  });
  frame(MECH.vine, (f) => {
    f(7, 0, 2, TS, pal.accent);
    f(5, 4, 2, 2, pal.accent);
    f(9, 10, 2, 2, pal.accent);
  });
  frame(MECH.ladder, (f) => {
    f(2, 0, 2, TS, at(pal.rock, 3));
    f(12, 0, 2, TS, at(pal.rock, 3));
    for (const y of [2, 7, 12]) f(2, y, 12, 2, pal.accent);
  });
  frame(MECH.bounce, (f) => {
    f(1, 8, TS - 2, 8, at(pal.rock, 2));
    f(2, 6, TS - 4, 2, pal.accent);
  });
  frame(MECH.updraft, (f) => {
    for (let x = 2; x < TS; x += 5) f(x, (x * 3) % 8, 1, 6, pal.accent);
  });
  frame(MECH.bridgeOff, (f) => {
    for (let x = 0; x < TS; x += 4) f(x, 0, 2, 2, at(pal.back, 2));
  });
  frame(MECH.bridgeLit, (f) => {
    f(0, 0, TS, 3, pal.accent);
    f(0, 0, TS, 1, '#fff4c8');
  });
  frame(MECH.gateClosed, (f) => {
    for (let x = 1; x < TS; x += 5) f(x, 0, 3, TS, at(pal.rock, 2));
    f(0, 6, TS, 2, at(pal.rock, 0));
  });
  frame(MECH.gateOpen, (f) => f(1, 0, TS - 2, 2, at(pal.rock, 0)));
  frame(MECH.backwall, (f) => {
    f(0, 0, TS, TS, at(pal.back, 1));
    f(0, 15, TS, 1, at(pal.back, 0));
    f(7, 0, 1, 8, at(pal.back, 0));
    f(0, 7, TS, 1, at(pal.back, 0));
  });
  for (let k = 1; k < BACKWALL_FRAMES; k++)
    frame(MECH.backwall + k, (f) => {
      f(0, 0, TS, TS, at(pal.back, 1));
      f(0, 7, TS, 1, at(pal.back, 0));
      if (k % 2) {
        f(3, 0, 1, 7, at(pal.back, 0));
        f(11, 8, 1, 8, at(pal.back, 0));
      } else {
        f(0, 15, TS, 1, at(pal.back, 0));
        f(7, 0, 1, 8, at(pal.back, 0));
      }
    });
  refresh(scene, key);
}

/** The gilt card frame for a W×H-tile card: a 2-tile band with rounded outer corners (visual only, ARCH §5.3). */
export function makeFrame(scene: Phaser.Scene, key: string, wTiles: number, hTiles: number): void {
  const w = wTiles * TS;
  const h = hTiles * TS;
  const g = canvas(scene, key, w, h);
  if (!g) return;
  const R = 6 * TS;
  const band = 2 * TS;
  const outside = (x: number, y: number, ww: number, hh: number, r: number, ox = 0, oy = 0): boolean => {
    const cx = Math.min(Math.max(x, ox + r), ox + ww - r);
    const cy = Math.min(Math.max(y, oy + r), oy + hh - r);
    return Math.hypot(x - cx, y - cy) > r;
  };
  const img = g.createImageData(w, h);
  const put = (x: number, y: number, c: number): void => {
    const i = (y * w + x) * 4;
    img.data[i] = (c >> 16) & 255;
    img.data[i + 1] = (c >> 8) & 255;
    img.data[i + 2] = c & 255;
    img.data[i + 3] = 255;
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const inBand = x < band || y < band || x >= w - band || y >= h - band;
      if (!inBand || outside(x + 0.5, y + 0.5, w, h, R)) continue;
      const edgeOuter = outside(x + 0.5, y + 0.5, w, h, R - 1);
      const inner = x === band - 1 || y === band - 1 || x === w - band || y === h - band;
      const line = x === 6 || y === 6 || x === w - 7 || y === h - 7;
      put(x, y, edgeOuter ? 0x0d0a10 : inner ? 0xf0d38a : line ? 0xc9a352 : (x + y) % 4 === 0 ? 0x8a6a2a : 0x6a4a1a);
    }
  g.putImageData(img, 0, 0);
  refresh(scene, key);
}

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** A white light disc of radius r px: solid core, Bayer-dithered falloff (no mixels: never scale it). */
export function makeLightDisc(scene: Phaser.Scene, r: number): string {
  const key = `light-${r}`;
  const g = canvas(scene, key, 2 * r, 2 * r);
  if (!g) return key;
  const img = g.createImageData(2 * r, 2 * r);
  for (let y = 0; y < 2 * r; y++)
    for (let x = 0; x < 2 * r; x++) {
      const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r;
      const level = d < 0.55 ? 1 : d >= 1 ? 0 : 1 - (d - 0.55) / 0.45;
      if (level * 16 <= BAYER4[(y % 4) * 4 + (x % 4)]!) continue;
      const i = (y * 2 * r + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  refresh(scene, key);
  return key;
}

/** Nil as a box until his sheet (P2-T05): 12×22, charcoal cloak, gilt lining, porcelain mask, ember eye. */
export function makeNilBox(scene: Phaser.Scene, key: string): void {
  const g = canvas(scene, key, 12, 22);
  if (!g) return;
  const f = (x: number, y: number, w: number, h: number, c: string): void => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  f(1, 2, 10, 20, '#0d0a10');
  f(2, 3, 8, 18, '#2b2834');
  f(2, 10, 1, 11, '#c9a352');
  f(3, 0, 6, 3, '#0d0a10');
  f(4, 4, 5, 4, '#ece6dc');
  f(7, 5, 1, 1, '#ff8a3a');
  f(1, 9, 10, 2, '#8e3039');
  refresh(scene, key);
}

/** A seal: a gold sigil in a crystal cage on a plinth (12×16), and its broken stub. */
export function makeSeal(scene: Phaser.Scene, key: string): void {
  const g = canvas(scene, key, 24, 16);
  if (!g) return;
  const f = (x: number, y: number, w: number, h: number, c: string): void => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  for (const ox of [0, 12]) {
    f(ox + 1, 13, 10, 3, '#5a5060');
    f(ox + 2, 12, 8, 1, '#b7a888');
  }
  f(2, 1, 1, 11, '#a8fff0');
  f(9, 1, 1, 11, '#a8fff0');
  f(3, 0, 6, 1, '#a8fff0');
  for (let i = 0; i < 4; i++) f(6 - i, 3 + i, 2 * i, 1, '#ffd88a'), f(6 - i, 10 - i, 2 * i, 1, '#e0a040');
  f(14, 11, 2, 1, '#a8fff0');
  f(19, 10, 1, 2, '#a8fff0');
  refresh(scene, key);
  const tex = scene.textures.get(key);
  tex.add('whole', 0, 0, 0, 12, 16);
  tex.add('broken', 0, 12, 0, 12, 16);
}
