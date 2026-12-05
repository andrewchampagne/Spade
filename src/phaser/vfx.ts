/**
 * The VFX registry (ARCHITECTURE §2.2, §7.3 depth 110): sim `vfx` events by id → a small effect in the view. Effects
 * are pixel particles (whole-pixel squares, snapped) and simple shapes, in real time (they keep moving through
 * hit-stop). Ids fall back by family (`nil.dust.big` → `nil.dust`), then to nothing. P2-T05 registers Nil's; later
 * tasks add slashes, hits and deaths with `registerVfx`. View-only: Math.random is fine here.
 */
import type Phaser from 'phaser';

const TS = 16;

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Gravity px/s². */
  g: number;
  /** Drag per second (0 = none). */
  drag: number;
  life: number;
  max: number;
  w: number;
  h: number;
  color: number;
}

interface Card {
  x: number;
  y: number;
  t: number;
  max: number;
}

export interface BurstOpts {
  n: number;
  colors: readonly number[];
  /** Speed range px/s. */
  speed: [number, number];
  /** Direction (radians) and spread; default all around. */
  angle?: number;
  spread?: number;
  life: [number, number];
  g?: number;
  drag?: number;
  /** Bit sizes to pick from: [w, h]. */
  sizes?: readonly (readonly [number, number])[];
  /** Spawn jitter radius px. */
  jitter?: number;
}

/** Pixel particles and shapes for one scene (drawn on one Graphics at depth 110). */
export class Fx {
  private bits: Bit[] = [];
  private cards: Card[] = [];
  private stars: { x: number; y: number; r: number; color: number; t: number; max: number }[] = [];
  private rings: { x: number; y: number; r0: number; r1: number; color: number; t: number; max: number }[] = [];
  /** Atlas flipbooks (the pack-made hit flash): live ones and a pool of idle sprites. */
  private flips: { s: Phaser.GameObjects.Sprite; key: string; clip: string; frames: number; t: number; fps: number }[] = [];
  private idle: Phaser.GameObjects.Sprite[] = [];
  readonly gfx: Phaser.GameObjects.Graphics;

  constructor(private readonly scene: Phaser.Scene) {
    this.gfx = scene.add.graphics().setDepth(110);
  }

  /**
   * Plays atlas frames `<clip>/0…frames−1` of `key` once at (x, y) px (centred, whole pixels), `fps` frames a second;
   * `flip` mirrors it. Does nothing when the atlas is missing (the particle effects still play).
   */
  flipbook(key: string, clip: string, frames: number, x: number, y: number, fps: number, flip = false): void {
    if (!this.scene.textures.exists(key)) return;
    const s = this.idle.pop() ?? this.scene.add.sprite(0, 0, key).setDepth(110);
    s.setTexture(key, `${clip}/0`).setPosition(Math.round(x), Math.round(y)).setFlipX(flip).setVisible(true);
    this.flips.push({ s, key, clip, frames, t: 0, fps });
  }

  burst(x: number, y: number, o: BurstOpts): void {
    for (let i = 0; i < o.n; i++) {
      const a = (o.angle ?? 0) + (o.spread ?? Math.PI * 2) * (Math.random() - 0.5);
      const s = o.speed[0] + Math.random() * (o.speed[1] - o.speed[0]);
      const life = o.life[0] + Math.random() * (o.life[1] - o.life[0]);
      const size = o.sizes ? o.sizes[Math.floor(Math.random() * o.sizes.length)]! : ([1, 1] as const);
      const j = o.jitter ?? 0;
      this.bits.push({
        x: x + (Math.random() - 0.5) * 2 * j, y: y + (Math.random() - 0.5) * 2 * j, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        g: o.g ?? 0, drag: o.drag ?? 0, life, max: life, w: size[0], h: size[1], color: o.colors[Math.floor(Math.random() * o.colors.length)]!,
      });
    }
  }

  /** A gilt card outline that grows and fades (the double jump's card-flash). */
  card(x: number, y: number): void {
    this.cards.push({ x, y, t: 0, max: 0.22 });
  }

  update(dt: number): void {
    const gfx = this.gfx;
    gfx.clear();
    this.flips = this.flips.filter((f) => {
      f.t += dt;
      const i = Math.floor(f.t * f.fps);
      if (i >= f.frames) {
        f.s.setVisible(false);
        this.idle.push(f.s);
        return false;
      }
      f.s.setFrame(`${f.clip}/${i}`);
      return true;
    });
    this.bits = this.bits.filter((b) => (b.life -= dt) > 0);
    for (const b of this.bits) {
      b.vy += b.g * dt;
      if (b.drag) {
        const k = Math.max(0, 1 - b.drag * dt);
        b.vx *= k;
        b.vy *= k;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      // Fade in whole steps (no partial alpha on the last quarter: it blinks out).
      if (b.life < b.max * 0.25 && Math.floor(b.life * 30) % 2 === 0) continue;
      gfx.fillStyle(b.color, 1);
      gfx.fillRect(Math.round(b.x), Math.round(b.y), b.w, b.h);
    }
    this.cards = this.cards.filter((c) => (c.t += dt) < c.max);
    for (const c of this.cards) {
      const k = c.t / c.max;
      const w = Math.round(8 + 10 * k);
      const h = Math.round(11 + 12 * k);
      gfx.lineStyle(1, k < 0.5 ? 0xf0d38a : 0xc9a352, 1);
      gfx.strokeRect(Math.round(c.x - w / 2) + 0.5, Math.round(c.y - h / 2) + 0.5, w - 1, h - 1);
    }
    // Impact stars: a whole-pixel cross that shrinks in two steps (a hit's "pop").
    this.stars = this.stars.filter((s) => (s.t += dt) < s.max);
    for (const s of this.stars) {
      const r = s.t < s.max / 2 ? s.r : Math.max(1, s.r - 2);
      const x = Math.round(s.x);
      const y = Math.round(s.y);
      gfx.fillStyle(s.color, 1);
      gfx.fillRect(x - r, y, 2 * r + 1, 1);
      gfx.fillRect(x, y - r, 1, 2 * r + 1);
      if (s.t < s.max / 2) {
        gfx.fillStyle(0xffffff, 1);
        gfx.fillRect(x - 1, y - 1, 3, 3);
      }
    }
    // Rings: a 1-px circle outline growing from r0 to r1 (the last seal).
    this.rings = this.rings.filter((g) => (g.t += dt) < g.max);
    for (const g of this.rings) {
      const k = g.t / g.max;
      const r = Math.round(g.r0 + (g.r1 - g.r0) * Math.sqrt(k));
      if (k > 0.7 && Math.floor(g.t * 30) % 2 === 0) continue;
      gfx.fillStyle(g.color, 1);
      const n = Math.max(12, Math.round(r * 6));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        gfx.fillRect(Math.round(g.x + Math.cos(a) * r), Math.round(g.y + Math.sin(a) * r), 1, 1);
      }
    }
  }

  /** An impact star of arm length `r` px (P2-T06 hit sparks). */
  star(x: number, y: number, r: number, color: number, max = 0.09): void {
    this.stars.push({ x, y, r, color, t: 0, max });
  }

  /** A growing 1-px ring. */
  ring(x: number, y: number, r0: number, r1: number, color: number, max: number): void {
    this.rings.push({ x, y, r0, r1, color, t: 0, max });
  }

  clear(): void {
    for (const f of this.flips) {
      f.s.setVisible(false);
      this.idle.push(f.s);
    }
    this.flips = [];
    this.bits = [];
    this.cards = [];
    this.stars = [];
    this.rings = [];
    this.gfx.clear();
  }
}

/** An effect: world px position (x, y), optional direction ±1. */
export type VfxFn = (fx: Fx, x: number, y: number, dir: number) => void;

const registry = new Map<string, VfxFn>();

export function registerVfx(id: string, fn: VfxFn): void {
  registry.set(id, fn);
}

/** Plays a sim `vfx` event (x, y in tiles). Unknown ids fall back by family, then do nothing. */
export function playVfx(fx: Fx, id: string, xTiles: number, yTiles: number, dir = 1): void {
  for (let key = id; key; key = key.includes('.') ? key.slice(0, key.lastIndexOf('.')) : '') {
    const fn = registry.get(key);
    if (fn) {
      fn(fx, xTiles * TS, yTiles * TS, dir);
      return;
    }
  }
}

// ---- Nil (DESIGN_BIBLE §2.1): dust, the card-flash, card dust, the shatter, hurt sparks.
const NIL_PAL = { ink: 0x0d0a10, cloak: 0x3e3a48, steel: 0x8f8aa8, gilt: 0xc9a352, giltHi: 0xf0d38a, mask: 0xece6dc, scarf: 0x8e3039, ember: 0xff8a3a };

registerVfx('nil.dust', (fx, x, y, dir) =>
  fx.burst(x - dir * 2, y - 1, { n: 7, colors: [NIL_PAL.cloak, NIL_PAL.steel], speed: [18, 46], angle: -Math.PI / 2, spread: Math.PI * 1.1, life: [0.18, 0.34], g: 60, drag: 3, jitter: 3 }),
);
registerVfx('nil.dash', (fx, x, y, dir) =>
  fx.burst(x - dir * 6, y - 2, { n: 6, colors: [NIL_PAL.cloak, NIL_PAL.steel], speed: [30, 70], angle: dir > 0 ? Math.PI : 0, spread: 0.8, life: [0.14, 0.26], drag: 4, jitter: 2 }),
);
registerVfx('nil.cardflash', (fx, x, y) => {
  fx.card(x, y + 2);
  fx.burst(x, y, { n: 8, colors: [NIL_PAL.gilt, NIL_PAL.giltHi], speed: [30, 60], angle: Math.PI / 2, spread: Math.PI, life: [0.15, 0.3], drag: 3 });
});
registerVfx('nil.carddust', (fx, x, y) =>
  fx.burst(x, y - 14, { n: 26, colors: [NIL_PAL.gilt, NIL_PAL.giltHi, NIL_PAL.mask], speed: [4, 16], life: [0.2, 0.5], g: 20, jitter: 12 }),
);
registerVfx('nil.respawn', (fx, x, y) =>
  fx.burst(x, y - 12, { n: 18, colors: [NIL_PAL.gilt, NIL_PAL.giltHi, NIL_PAL.mask], speed: [6, 20], life: [0.2, 0.4], g: 30, jitter: 9 }),
);
registerVfx('nil.hurt', (fx, x, y) =>
  fx.burst(x, y - 12, { n: 10, colors: [NIL_PAL.mask, NIL_PAL.ember], speed: [60, 120], life: [0.08, 0.16], drag: 6 }),
);
registerVfx('nil.shatter', (fx, x, y) => {
  fx.burst(x, y - 12, {
    n: 46, colors: [NIL_PAL.mask, NIL_PAL.mask, NIL_PAL.gilt, NIL_PAL.giltHi, NIL_PAL.cloak, NIL_PAL.scarf], speed: [40, 130], angle: -Math.PI / 2,
    spread: Math.PI * 1.6, life: [0.5, 1.1], g: 260, drag: 1, sizes: [[2, 1], [1, 2], [2, 2], [1, 1]], jitter: 6,
  });
  fx.burst(x, y - 14, { n: 4, colors: [NIL_PAL.ember], speed: [10, 30], life: [0.6, 0.9], g: -10, jitter: 2 });
});
registerVfx('nil.defy', (fx, x, y) =>
  fx.burst(x, y - 12, { n: 32, colors: [NIL_PAL.gilt, NIL_PAL.giltHi], speed: [70, 110], life: [0.25, 0.4], drag: 2 }),
);

// ---- Combat (P2-T06, DESIGN_BIBLE §3.3, §1.2 rule 6): hit sparks along the swing, the clang, the crit, seal breaks.
const HIT_PAL = { white: 0xffffff, glint: 0xfff4c8, gilt: 0xf0d38a, steel: 0xb8c4e8, cyan: 0xa8fff0, bone: 0xb7a888, ember: 0xff8a3a };

/** A spark burst flying along `angle`, plus the impact flash (`core-edge-hit`, from the Ansimuz Hit pack, 2026-12-05). */
const spark = (fx: Fx, x: number, y: number, angle: number): void => {
  fx.flipbook('core-edge-hit', 'hit', 4, x, y, 30, Math.cos(angle) < -0.5);
  fx.star(x, y, 4, HIT_PAL.gilt);
  fx.burst(x, y, { n: 9, colors: [HIT_PAL.white, HIT_PAL.glint, HIT_PAL.steel], speed: [90, 190], angle, spread: 1.3, life: [0.07, 0.17], drag: 7, sizes: [[2, 1], [1, 1], [1, 2]] });
  fx.burst(x, y, { n: 4, colors: [HIT_PAL.gilt], speed: [30, 70], angle: angle + Math.PI, spread: 1.6, life: [0.08, 0.14], drag: 5 });
};
registerVfx('hit.spark', (fx, x, y, dir) => spark(fx, x, y, dir > 0 ? 0 : Math.PI));
registerVfx('hit.spark.up', (fx, x, y) => spark(fx, x, y, -Math.PI / 2));
registerVfx('hit.spark.down', (fx, x, y) => spark(fx, x, y, Math.PI / 2));
registerVfx('hit.clang', (fx, x, y, dir) => {
  fx.star(x, y, 3, HIT_PAL.ember, 0.07);
  fx.burst(x, y, { n: 12, colors: [HIT_PAL.ember, HIT_PAL.gilt, HIT_PAL.white], speed: [70, 150], angle: dir > 0 ? Math.PI : 0, spread: 2.2, life: [0.1, 0.2], g: 300, drag: 3 });
});
registerVfx('hit.crit', (fx, x, y) => {
  fx.star(x, y, 7, HIT_PAL.gilt, 0.14);
  fx.burst(x, y, { n: 18, colors: [HIT_PAL.gilt, HIT_PAL.glint], speed: [60, 140], life: [0.15, 0.3], drag: 4, sizes: [[2, 2], [1, 1]] });
});
registerVfx('seal.break', (fx, x, y) => {
  fx.star(x, y, 5, HIT_PAL.cyan, 0.12);
  fx.burst(x, y, { n: 18, colors: [HIT_PAL.cyan, HIT_PAL.bone, HIT_PAL.white], speed: [50, 130], angle: -Math.PI / 2, spread: Math.PI * 1.4, life: [0.25, 0.5], g: 320, drag: 1, sizes: [[2, 1], [1, 2], [2, 2]] });
});
registerVfx('seal.break.last', (fx, x, y) => {
  fx.star(x, y, 8, HIT_PAL.gilt, 0.2);
  fx.ring(x, y, 4, 34, HIT_PAL.gilt, 0.45);
  fx.ring(x, y, 2, 20, HIT_PAL.cyan, 0.3);
  fx.burst(x, y, { n: 34, colors: [HIT_PAL.cyan, HIT_PAL.gilt, HIT_PAL.glint, HIT_PAL.bone], speed: [60, 170], life: [0.3, 0.7], g: 200, drag: 1, sizes: [[2, 1], [1, 2], [2, 2]] });
});
