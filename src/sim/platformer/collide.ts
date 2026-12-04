/**
 * Celeste-style actor movement against the tile grid (ported from the demo unchanged). Positions are INTEGER sub-units
 * (SUB per tile); each axis moves separately one sub-unit at a time, carrying a fractional remainder.
 * Exact, deterministic, and cheap enough for the headless validator.
 */
import type { TileMap } from './tilemap.ts';

export const SUB = 32;

export interface Body {
  /** top-left, sub-units (integers) */
  x: number;
  y: number;
  /** size, sub-units */
  w: number;
  h: number;
  remX: number;
  remY: number;
}

export function overlapsSolid(map: TileMap, x: number, y: number, w: number, h: number): boolean {
  const x0 = Math.floor(x / SUB);
  const x1 = Math.floor((x + w - 1) / SUB);
  const y0 = Math.floor(y / SUB);
  const y1 = Math.floor((y + h - 1) / SUB);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (map.solid(tx, ty)) return true;
  return false;
}

/** A one-way surface directly under the body's feet (feet exactly on the tile top). */
export function oneWayBelow(map: TileMap, x: number, y: number, w: number, h: number): boolean {
  const bottom = y + h;
  if (bottom % SUB !== 0) return false;
  const ty = bottom / SUB;
  const x0 = Math.floor(x / SUB);
  const x1 = Math.floor((x + w - 1) / SUB);
  for (let tx = x0; tx <= x1; tx++) if (map.oneWay(tx, ty)) return true;
  return false;
}

/**
 * A one-way surface at the body's head, the floor when gravity is inverted: the plank is drawn along the tile's top
 * edge, so Nil hangs from that edge (head exactly on the top of a one-way tile), mirroring how he stands on it.
 */
export function oneWayAbove(map: TileMap, x: number, y: number, w: number): boolean {
  if (y % SUB !== 0) return false;
  const ty = y / SUB;
  const x0 = Math.floor(x / SUB);
  const x1 = Math.floor((x + w - 1) / SUB);
  for (let tx = x0; tx <= x1; tx++) if (map.oneWay(tx, ty)) return true;
  return false;
}

/** Standing on something: below the feet, or above the head when `grav` is −1 (the God's Flip, DESIGN_BIBLE §15.2). */
export function onGround(map: TileMap, b: Body, dropThrough = false, grav: 1 | -1 = 1): boolean {
  if (grav < 0) return overlapsSolid(map, b.x, b.y - 1, b.w, b.h) || (!dropThrough && oneWayAbove(map, b.x, b.y, b.w));
  if (overlapsSolid(map, b.x, b.y + 1, b.w, b.h)) return true;
  return !dropThrough && oneWayBelow(map, b.x, b.y, b.w, b.h);
}

/** Tile under the body's centre-bottom (for crumble / bounce / surface queries). */
export function tilesUnderFeet(b: Body): [number, number, number] {
  const ty = Math.floor((b.y + b.h) / SUB);
  return [Math.floor(b.x / SUB), Math.floor((b.x + b.w - 1) / SUB), ty];
}

/** Move horizontally. Returns true if blocked. */
export function moveX(map: TileMap, b: Body, amount: number): boolean {
  b.remX += amount;
  let move = Math.round(b.remX);
  if (move === 0) return false;
  b.remX -= move;
  const sign = Math.sign(move);
  while (move !== 0) {
    if (!overlapsSolid(map, b.x + sign, b.y, b.w, b.h)) {
      b.x += sign;
      move -= sign;
    } else {
      b.remX = 0;
      return true;
    }
  }
  return false;
}

/**
 * Move vertically (y down). One-way surfaces block downward motion unless `dropThrough`.
 * Moving up into a ceiling corner nudges sideways by up to `cornerCorrect` sub-units (DESIGN_BIBLE §3.1).
 * `grav` −1 (the God's Flip) mirrors both: one-ways block upward motion and the correction applies moving down.
 * Returns true if blocked.
 */
export function moveY(map: TileMap, b: Body, amount: number, dropThrough = false, cornerCorrect = 0, preferDir = 0, grav: 1 | -1 = 1): boolean {
  b.remY += amount;
  let move = Math.round(b.remY);
  if (move === 0) return false;
  b.remY -= move;
  const sign = Math.sign(move);
  while (move !== 0) {
    const oneWay = sign === grav && !dropThrough && (grav > 0 ? oneWayBelow(map, b.x, b.y, b.w, b.h) : oneWayAbove(map, b.x, b.y, b.w));
    const blocked = overlapsSolid(map, b.x, b.y + sign, b.w, b.h) || oneWay;
    if (!blocked) {
      b.y += sign;
      move -= sign;
      continue;
    }
    if (sign === -grav && cornerCorrect > 0) {
      let nudged = false;
      const order = preferDir < 0 ? [-1, 1] : [1, -1];
      for (let d = 1; d <= cornerCorrect && !nudged; d++) {
        for (const dir of order) {
          const nx = b.x + dir * d;
          if (!overlapsSolid(map, nx, b.y, b.w, b.h) && !overlapsSolid(map, nx, b.y + sign, b.w, b.h)) {
            b.x = nx;
            nudged = true;
            break;
          }
        }
      }
      if (nudged) continue;
    }
    b.remY = 0;
    return true;
  }
  return false;
}

/** AABB overlap test in tiles. */
export function boxesOverlap(ax0: number, ay0: number, ax1: number, ay1: number, bx0: number, by0: number, bx1: number, by1: number): boolean {
  return ax0 < bx1 && ax1 > bx0 && ay0 < by1 && ay1 > by0;
}

/** Body bounds in tiles. */
export function bodyBox(b: Body): [number, number, number, number] {
  return [b.x / SUB, b.y / SUB, (b.x + b.w) / SUB, (b.y + b.h) / SUB];
}
