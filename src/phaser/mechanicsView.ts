/**
 * Plain placeholder looks for the P2-T08 mechanics and interactables (the view only; it reads the sim): ropes,
 * gust streaks (sparse while telegraphing, dense while blowing), glowblooms (lit, blinking in their last second),
 * timed tile edits, and the interactables (pedestal, Fool's Fortune, fountain, chest, tablet) with an F key cap over
 * the focused one. Streams replace these by skin key (`BiomeDef.skins`: rope, gust, glowbloom) and BAZAAR's props;
 * everything is whole-pixel rects, no rotation or scaling (hard rule 3).
 */
import type Phaser from 'phaser';
import type { LevelSim } from '../sim/level/sim.ts';
import type { Interactable } from '../sim/level/interact.ts';
import { ropeEnd } from '../sim/platformer/rope.ts';
import { T } from '../sim/platformer/tilemap.ts';
import { MECHANICS } from '../sim/tuning.ts';
import type { TilePalette } from './placeholderArt.ts';

const TS = 16;
const hex = (s: string): number => parseInt(s.slice(1), 16);

/** Placeholder colours (UNIVERSAL ink and glint, plus the level's accent). */
const INK = 0x0d0a10;
const GLINT = 0xfff4c8;
const STONE = [0x2c2a34, 0x46434f, 0x6b6775, 0x8f8a99] as const;
const WOOD = [0x3a2418, 0x6b4426, 0x9a6a3a] as const;
const GILT = [0x8a6a2a, 0xc9a352, 0xf0d38a] as const;
const ROPE = [0x5a4630, 0xa88a5a] as const;
const WARE_GEM: Readonly<Record<string, number>> = {
  'heart-tonic': 0xd8364c, 'heart-vessel': 0x9a1f35, 'strength-draught': 0xe07a2a, 'invincibility-potion': 0xf0d38a, 'death-defiance': 0x8a4cd8,
};

export class MechanicsView {
  private readonly still: Phaser.GameObjects.Graphics;
  private readonly live: Phaser.GameObjects.Graphics;
  private readonly front: Phaser.GameObjects.Graphics;
  private stillKey = '';
  private readonly accent: number;
  private readonly water: number;

  constructor(scene: Phaser.Scene, private readonly sim: LevelSim, pal: TilePalette) {
    this.still = scene.add.graphics().setDepth(48);
    this.live = scene.add.graphics().setDepth(55);
    this.front = scene.add.graphics().setDepth(80);
    this.accent = hex(pal.accent);
    this.water = hex(pal.liquid);
  }

  update(frame: number): void {
    const { state } = this.sim;
    // Interactables and edits: redrawn only when something about them changes.
    const run = this.sim.state.interact.list.map((i) => `${i.used ? 1 : 0}${this.pedestalShown(i) ? 1 : 0}`).join('');
    const edits = state.mechanics.edits.map((e) => `${e.x},${e.y}`).join(';');
    const key = `${run}|${edits}`;
    if (key !== this.stillKey) {
      this.stillKey = key;
      this.drawStill();
    }

    const g = this.live;
    g.clear();
    // Ropes: a 2-px cord of dots from the anchor to the end, a knot at the end.
    for (const r of state.mechanics.ropes) {
      const [ex, ey] = ropeEnd(r);
      const ax = r.ax * TS;
      const ay = r.ay * TS;
      const bx = ex * TS;
      const by = ey * TS;
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
      for (let i = 0; i <= n; i++) {
        const px = Math.round(ax + ((bx - ax) * i) / n);
        const py = Math.round(ay + ((by - ay) * i) / n);
        g.fillStyle(i % 4 < 2 ? ROPE[1] : ROPE[0], 1).fillRect(px - 1, py, 2, 1);
      }
      g.fillStyle(INK, 1).fillRect(Math.round(bx) - 3, Math.round(by) - 2, 6, 5);
      g.fillStyle(ROPE[1], 1).fillRect(Math.round(bx) - 2, Math.round(by) - 1, 4, 3);
    }
    // Glowblooms: a stem and a bulb; lit = bright with a halo, blinking in the last second.
    for (const b of state.mechanics.blooms) {
      const x = b.x * TS + TS / 2;
      const y = (b.y + 1) * TS;
      const lit = b.lit > 0 && !(b.lit < MECHANICS.bloomWarn && Math.floor(b.lit / 8) % 2 === 0);
      g.fillStyle(0x1f5a50, 1).fillRect(x - 1, y - 8, 2, 8);
      g.fillStyle(INK, 1).fillRect(x - 4, y - 14, 8, 7);
      g.fillStyle(lit ? this.accent : 0x2f7a70, 1).fillRect(x - 3, y - 13, 6, 5);
      if (lit) {
        g.fillStyle(GLINT, 1).fillRect(x - 1, y - 12, 2, 2);
        g.fillStyle(this.accent, 0.18).fillRect(x - 8, y - 18, 16, 14);
      }
    }

    const f = this.front;
    f.clear();
    // Gust zones: streaks drifting with the wind; sparse and faint in the tell, dense while blowing.
    for (const z of state.mechanics.gusts) {
      if (z.now === 'calm') continue;
      const blow = z.now === 'blow';
      const count = blow ? 14 : 5;
      const w = (z.x1 - z.x0) * TS;
      const h = (z.y1 - z.y0) * TS;
      const speed = blow ? 6 : 1.5;
      for (let i = 0; i < count; i++) {
        const lane = (i * 37) % Math.max(1, h - 2);
        const len = blow ? 10 + ((i * 7) % 9) : 5 + (i % 3);
        const travel = (frame * speed + i * 53) % (w + len);
        const sx = z.dir > 0 ? z.x0 * TS + travel - len : z.x1 * TS - travel;
        const x0 = Math.max(z.x0 * TS, Math.round(sx));
        const x1 = Math.min(z.x1 * TS, Math.round(sx + len));
        if (x1 > x0) f.fillStyle(0xe8f0ff, blow ? 0.55 : 0.3).fillRect(x0, z.y0 * TS + 1 + lane, x1 - x0, 1);
      }
    }
    // The F key cap over the focused interactable.
    const p = this.sim.interactions.prompt();
    if (p) {
      const x = Math.round(p.x * TS) - 5;
      const y = Math.round(p.y * TS) - 22 - (Math.floor(frame / 30) % 2);
      f.fillStyle(GILT[1], 1).fillRect(x, y, 11, 11);
      f.fillStyle(INK, 1).fillRect(x + 1, y + 1, 9, 9);
      f.fillStyle(GLINT, 1).fillRect(x + 3, y + 2, 1, 7).fillRect(x + 4, y + 2, 4, 1).fillRect(x + 4, y + 5, 3, 1);
    }
  }

  /** A pedestal still shows its item (not sold out or taken). */
  private pedestalShown(i: Interactable): boolean {
    return i.kind === 'pedestal' && !this.sim.interactions.tooltipFor(i)?.unavailable;
  }

  private drawStill(): void {
    const g = this.still;
    g.clear();
    const map = this.sim.level.map;
    for (const e of this.sim.state.mechanics.edits) {
      const t = map.get(e.x, e.y);
      const x = e.x * TS;
      const y = e.y * TS;
      if (t === T.Spike) {
        g.fillStyle(0xff5468, 1);
        for (let k = 0; k < 4; k++) g.fillRect(x + 1 + k * 4, y + 8, 2, 8).fillRect(x + 1 + k * 4 + 0, y + 6, 1, 2);
      } else if (t === T.Solid || t === T.OneWay) g.fillStyle(STONE[2], 1).fillRect(x, y, TS, t === T.OneWay ? 3 : TS);
      else if (t !== T.Empty) g.fillStyle(this.accent, 0.6).fillRect(x + 2, y + 2, TS - 4, TS - 4);
    }
    for (const i of this.sim.state.interact.list) this.drawInteractable(g, i);
  }

  private drawInteractable(g: Phaser.GameObjects.Graphics, i: Interactable): void {
    const cx = i.x * TS + TS / 2;
    const fy = (i.y + 1) * TS; // the floor line
    const box = (x: number, y: number, w: number, h: number, fill: number, rim: number = INK): void => {
      g.fillStyle(rim, 1).fillRect(x - 1, y - 1, w + 2, h + 2);
      g.fillStyle(fill, 1).fillRect(x, y, w, h);
    };
    switch (i.kind) {
      case 'pedestal': {
        box(cx - 6, fy - 9, 12, 9, STONE[1]);
        box(cx - 7, fy - 11, 14, 2, STONE[2]);
        const sold = this.sim.interactions.tooltipFor(i)?.unavailable;
        if (sold) break;
        if (i.ware) {
          box(cx - 3, fy - 18, 6, 6, WARE_GEM[i.ware] ?? GILT[1]);
          g.fillStyle(GLINT, 1).fillRect(cx - 2, fy - 17, 1, 1);
        } else {
          // An altar boon: a gilt emblem.
          g.fillStyle(INK, 1).fillRect(cx - 4, fy - 20, 8, 8);
          g.fillStyle(GILT[1], 1).fillRect(cx - 3, fy - 19, 6, 6);
          g.fillStyle(GILT[2], 1).fillRect(cx - 1, fy - 18, 2, 4).fillRect(cx - 2, fy - 17, 4, 2);
        }
        break;
      }
      case 'fortune': {
        box(cx - 8, fy - 26, 16, 26, 0x3a1f3a);
        g.fillStyle(GILT[1], 1).fillRect(cx - 8, fy - 26, 16, 2).fillRect(cx - 8, fy - 12, 16, 1);
        for (let k = 0; k < 3; k++) g.fillStyle(i.used ? STONE[0] : 0xecdfc2, 1).fillRect(cx - 6 + k * 4, fy - 21, 3, 5);
        g.fillStyle(GILT[2], 1).fillRect(cx + 9, fy - 24, 1, 8).fillRect(cx + 8, fy - 26, 3, 3);
        break;
      }
      case 'fountain': {
        box(cx - 14, fy - 10, 28, 10, STONE[1]);
        box(cx - 3, fy - 20, 6, 10, STONE[2]);
        g.fillStyle(STONE[3], 1).fillRect(cx - 14, fy - 10, 28, 1);
        if (!i.used) {
          g.fillStyle(this.water, 1).fillRect(cx - 12, fy - 9, 24, 3);
          g.fillStyle(0x9fe8ff, 1).fillRect(cx - 1, fy - 19, 2, 10);
        }
        break;
      }
      case 'chest': {
        box(cx - 8, fy - 10, 16, 10, WOOD[1]);
        g.fillStyle(GILT[1], 1).fillRect(cx - 8, fy - 6, 16, 1).fillRect(cx - 1, fy - 8, 2, 3);
        if (i.used) {
          box(cx - 8, fy - 17, 16, 3, WOOD[2]);
          g.fillStyle(GILT[2], 1).fillRect(cx - 5, fy - 10, 10, 2);
        } else box(cx - 8, fy - 13, 16, 3, WOOD[2]);
        break;
      }
      case 'tablet': {
        box(cx - 6, fy - 18, 12, 18, STONE[1]);
        g.fillStyle(STONE[0], 1).fillRect(cx - 4, fy - 15, 8, 1).fillRect(cx - 4, fy - 12, 6, 1).fillRect(cx - 4, fy - 9, 8, 1).fillRect(cx - 4, fy - 6, 5, 1);
        break;
      }
    }
  }
}
