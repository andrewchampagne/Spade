/**
 * The Void without its card border (VOID stream; the user, 2026-12-12: "get rid of the card border, i dont like it").
 * The four Void cards keep the card layout under the hood (its size, its nooks, the walls every brain reads), but the
 * gilt frame is no longer drawn: the arena opens onto the cosmos. The frame's tiles stay solid, so the arena's walls
 * are invisible; the cosmos sky marks them with a veil of starlight (`cosmos.view.ts`).
 *
 * Where the terrain meets the frame (the floor's ends and underside, the God's table), the frame's band cells are drawn
 * as more slab with the biome's own tileset, so every slab ends in a finished edge instead of a cut. For GOD the top
 * band is drawn as a slab hung upside down (its marble face down): the ceiling the Flip stands Nil on.
 *
 * God-like dressing (the user: platforms "more flat and god like"): a soft violet underglow along every slab's
 * underside, and under each floating one-way slab a small gold-capped marble keystone with a violet gem.
 */
import Phaser from 'phaser';
import type { LevelSim } from '../../../sim/level/sim.ts';
import { blobIndex, neighbourMask } from '../../../sim/level/blob.ts';
import { T } from '../../../sim/platformer/tilemap.ts';
import { FRAME } from '../spec.ts';
import { Pix } from './paint.view.ts';

const TS = 16;

/** What the unframing made (the room destroys it with the scene). */
export interface Unframed {
  readonly objs: Phaser.GameObjects.GameObject[];
  destroy(): void;
}

/** The keystone under a floating slab: a gold cap, a tapering marble wedge, a violet gem at its point (9×7). */
function keystone(scene: Phaser.Scene, c: { gold: number; goldLit: number; marble: number; shade: number; gem: number; ink: number }): string {
  const key = 'void-keystone';
  if (scene.textures.exists(key)) return key;
  const p = new Pix(9, 7);
  p.rect(0, 0, 9, 1, c.goldLit);
  p.rect(1, 1, 7, 1, c.gold);
  p.rect(2, 2, 5, 1, c.marble);
  p.rect(2, 3, 5, 1, c.shade);
  p.rect(3, 4, 3, 1, c.shade);
  p.set(4, 5, c.gem);
  p.set(4, 6, c.ink);
  p.set(2, 2, c.shade);
  p.texture(scene, key);
  return key;
}

/** The dressing's colours: the underglow's tint, and the keystone's. */
export interface FrameColors {
  readonly glow: number;
  readonly gold: number;
  readonly goldLit: number;
  readonly marble: number;
  readonly shade: number;
  readonly gem: number;
  readonly ink: number;
}

/**
 * Hides the gilt frame and draws the slab band. `ceiling`: draw the whole top band as an upside-down slab (GOD).
 * The camera's clear colour becomes the void's ink (the felt showed past the card's edge).
 */
export function unframe(scene: Phaser.Scene, sim: LevelSim, tileset: string, ceiling: boolean, glowKey: string, col: FrameColors): Unframed {
  const level = sim.level;
  const { w: W, h: H, map } = level;
  const objs: Phaser.GameObjects.GameObject[] = [];
  const frameKey = `ph-frame-${W}x${H}`;
  for (const o of scene.children.list) if (o instanceof Phaser.GameObjects.Image && o.texture.key === frameKey) o.setVisible(false);
  scene.cameras.main.setBackgroundColor(col.ink);
  if (!scene.textures.exists(tileset)) return { objs, destroy: () => undefined };

  const isFrame = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H && map.get(x, y) === T.Frame;
  const terrain = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    const t = map.get(x, y);
    return t === T.Solid || t === T.Breakable;
  };
  const band = new Set<number>();
  const key = (x: number, y: number): number => y * W + x;
  // 1. Every frame cell beside the terrain (the framework drew the terrain as if the frame were solid there).
  for (let y = FRAME; y < H - FRAME; y++)
    for (let x = FRAME; x < W - FRAME; x++) {
      if (!terrain(x, y)) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (isFrame(x + dx, y + dy)) band.add(key(x + dx, y + dy));
    }
  const vis = (x: number, y: number): boolean => terrain(x, y) || band.has(key(x, y)) || (ceiling && y >= 0 && y < FRAME && x >= 0 && x < W);
  // 2. The diagonal frame cells a terrain tile's corner reads (both sides between them solid), so corners close.
  for (let y = FRAME; y < H - FRAME; y++)
    for (let x = FRAME; x < W - FRAME; x++) {
      if (!terrain(x, y)) continue;
      for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const)
        if (isFrame(x + dx, y + dy) && vis(x + dx, y) && vis(x, y + dy)) band.add(key(x + dx, y + dy));
    }

  const tm = scene.make.tilemap({ width: W, height: H, tileWidth: TS, tileHeight: TS });
  const tiles = tm.addTilesetImage('void-band', tileset, TS, TS, 0, 0, 1);
  const layer = tiles ? tm.createBlankLayer('void-band', tiles) : null;
  if (!layer) {
    tm.destroy();
    return { objs, destroy: () => undefined };
  }
  layer.setDepth(40);
  for (const k of band) {
    const x = k % W;
    const y = Math.floor(k / W);
    if (ceiling && y < FRAME) continue;
    layer.putTileAt(1 + blobIndex(neighbourMask(x, y, vis)), x, y);
  }
  if (ceiling)
    for (let y = 0; y < FRAME; y++)
      for (let x = 0; x < W; x++) {
        // Hung upside down: the mask of the mirrored neighbourhood, the tile flipped, so its marble face looks down.
        const t = layer.putTileAt(1 + blobIndex(neighbourMask(x, y, (xx, yy) => vis(xx, 2 * y - yy))), x, y);
        t.flipY = true;
      }
  objs.push(layer);

  // The underglow: a soft violet light along every slab's underside (one glow per 3 tiles of edge), behind the slab.
  const solidBelow = (x: number, y: number): boolean => vis(x, y + 1) || (y + 1 < H && map.get(x, y + 1) === T.OneWay);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (x % 3 !== 1 || !vis(x, y) || solidBelow(x, y) || (ceiling && y < FRAME)) continue;
      objs.push(scene.add.image(x * TS + 8, (y + 1) * TS + 4, glowKey).setDisplaySize(64, 22).setTint(col.glow).setAlpha(0.32).setBlendMode(Phaser.BlendModes.ADD).setDepth(39));
    }
  // The floating slabs: each run of one-ways gets its underglow and one keystone under its middle.
  const stone = keystone(scene, col);
  for (let y = 0; y < H; y++) {
    let x = 0;
    while (x < W) {
      if (map.get(x, y) !== T.OneWay) {
        x++;
        continue;
      }
      const x0 = x;
      while (x < W && map.get(x, y) === T.OneWay) x++;
      const n = x - x0;
      const mid = ((x0 + x) / 2) * TS;
      for (let k = 0; k < n; k += 2) objs.push(scene.add.image((x0 + k + 1) * TS, y * TS + 10, glowKey).setDisplaySize(52, 18).setTint(col.glow).setAlpha(0.3).setBlendMode(Phaser.BlendModes.ADD).setDepth(39));
      objs.push(scene.add.image(Math.round(mid - 4.5), y * TS + 8, stone).setOrigin(0).setDepth(40));
    }
  }
  return {
    objs,
    destroy: () => {
      for (const o of objs) o.destroy();
      tm.destroy();
    },
  };
}
