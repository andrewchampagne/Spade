/**
 * The level miniature (ARCHITECTURE §6.1, §6.5; DESIGN_BIBLE §4.2): the card's face shows its level, so the dive
 * opens onto it and the discard pile keeps it. Painted from the `BuiltLevel` at a whole number of face pixels per
 * tile (crisper than decimating a 16 px render), inside the stock-and-frame card every face starts from: backwall,
 * rock, hazards, seals (whole or broken) and the exit nook. Landscape cards are turned into the stored 126×176 face.
 * P2-T16.3: a free-layout level (any rectangle) is fitted inside the face the same way, its bound painted as dark
 * rock and no gilt band line (the card's own frame is the face's); card layouts are unchanged.
 */
import type { CardId } from '../schema/index.ts';
import type { BuiltLevel } from '../sim/level/build.ts';
import { T } from '../sim/platformer/tilemap.ts';
import type { TilePalette } from '../phaser/placeholderArt.ts';
import { blankFace, FACE_H, FACE_W, faceOrientation } from '../table/faces.ts';

/** The inner frame of `blankFace` sits 4 px in; the level starts 2 px inside it. */
const INSET = 7;

/** Paints the miniature as the card texture stores it (126×176 RGBA rows, landscape turned 90° clockwise). */
export function paintMiniature(id: CardId, level: BuiltLevel, pal: TilePalette, sealsStanding?: readonly boolean[], exitOpen = false): ImageData {
  const land = faceOrientation(id) === 'landscape';
  const up = document.createElement('canvas');
  up.width = land ? FACE_H : FACE_W;
  up.height = land ? FACE_W : FACE_H;
  const g = up.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingEnabled = false;
  blankFace(g);
  const { w: W, h: H, map } = level;
  const free = level.layout === 'free';
  const k = Math.max(1, Math.floor(Math.min((up.width - 2 * INSET) / W, (up.height - 2 * INSET) / H)));
  const ox = Math.floor((up.width - W * k) / 2);
  const oy = Math.floor((up.height - H * k) / 2);
  const back = pal.back[0] ?? '#0f0e13';
  const wall = pal.back[1] ?? back;
  const rock = pal.rock[1] ?? '#46434f';
  const rim = pal.rock[2] ?? rock;
  const cell = (x: number, y: number, c: string, w = 1, h = 1): void => {
    g.fillStyle = c;
    g.fillRect(ox + x * k, oy + y * k, w * k, h * k);
  };
  g.fillStyle = back;
  g.fillRect(ox, oy, W * k, H * k);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const t = map.get(x, y);
      if (t === T.Frame) cell(x, y, free ? (pal.rock[0] ?? '#1c1a22') : '#2a2118');
      else if (level.blob[i] !== 255) cell(x, y, map.solid(x, y - 1) ? rock : rim);
      else if (t === T.Spike) cell(x, y, pal.hazard);
      else if (t === T.Liquid) cell(x, y, pal.liquid);
      else if (t === T.OneWay || t === T.Bridge || t === T.Bounce) cell(x, y, pal.accent);
      else if (level.backwall[i]) cell(x, y, wall);
    }
  // Card layout: the gilt frame band's inner edge, so the card reads as a card.
  if (!free) {
    g.fillStyle = '#c9a352';
    g.fillRect(ox + 2 * k - 1, oy + 2 * k - 1, (W - 4) * k + 2, 1);
    g.fillRect(ox + 2 * k - 1, oy + (H - 2) * k, (W - 4) * k + 2, 1);
    g.fillRect(ox + 2 * k - 1, oy + 2 * k - 1, 1, (H - 4) * k + 2);
    g.fillRect(ox + (W - 2) * k, oy + 2 * k - 1, 1, (H - 4) * k + 2);
  }
  // The exit nook glows once open; seals: bright while standing, dim once broken.
  const e = level.exit;
  if (exitOpen) cell(e.x, e.y, '#f0d38a', e.w, e.h);
  level.seals.forEach((s, n) => {
    const standing = sealsStanding ? sealsStanding[n] !== false : true;
    const c = standing ? '#f4e6b8' : (pal.rock[0] ?? '#2c2a34');
    const size = Math.max(2, k);
    g.fillStyle = c;
    g.fillRect(ox + s.x * k + Math.floor((k - size) / 2), oy + s.y * k + Math.floor((k - size) / 2), size, size);
  });
  if (!land) return g.getImageData(0, 0, FACE_W, FACE_H);
  const c = document.createElement('canvas');
  c.width = FACE_W;
  c.height = FACE_H;
  const r = c.getContext('2d', { willReadFrequently: true })!;
  r.imageSmoothingEnabled = false;
  r.translate(FACE_W, 0);
  r.rotate(Math.PI / 2);
  r.drawImage(up, 0, 0);
  return r.getImageData(0, 0, FACE_W, FACE_H);
}

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** An ordered (4×4 Bayer) dither from face `a` to face `b`: pixel by pixel once `t` passes its threshold. */
export function ditherFaces(a: ImageData, b: ImageData, t: number, out?: ImageData): ImageData {
  const o = out ?? new ImageData(a.width, a.height);
  const { width: w, height: h } = a;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const src = t > (BAYER4[(y & 3) * 4 + (x & 3)]! + 0.5) / 16 ? b.data : a.data;
      const i = (y * w + x) * 4;
      o.data[i] = src[i]!;
      o.data[i + 1] = src[i + 1]!;
      o.data[i + 2] = src[i + 2]!;
      o.data[i + 3] = src[i + 3]!;
    }
  return o;
}
