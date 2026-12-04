/**
 * The boons in the level view (DESIGN_BIBLE §8.2, P2-T10): Valkyrie's winged sword falling onto its area, Zeus's
 * crackling bolt and its trail, Ra's sun disk and gold wash, then the blast's flash. Reads `sim.boons.state` only;
 * one-shot effects are `vfx` events registered here. Everything is drawn above the light layer (the abilities glow),
 * on whole pixels; the sword is a letter-art texture (never rotated or scaled). View-only: Math.random is fine.
 */
import Phaser from 'phaser';
import type { BoonsState, SwordState } from '../sim/level/abilities.ts';
import { BOON } from '../sim/boons.ts';
import { store } from '../ui/store.ts';
import { registerVfx } from './vfx.ts';

const TS = 16;
const VIEW_W = 640;
const VIEW_H = 360;
const SWORD = 'fx-valkyrie-sword';
const PAL = { ink: 0x0d0a10, gilt: 0xc9a352, giltHi: 0xf0d38a, white: 0xffffff, glint: 0xfff4c8, cyan: 0xa8fff0, bolt: 0x6fd8ff, ember: 0xff8a3a, violet: 0x6a4a8a };

/** The Valkyrie's sword, tip down (21×42): a gilt pommel and grip, a winged crossguard, a pale blade with a white edge. */
const ART = [
  '.........ooo.........',
  '........oGGGo........',
  '........oGgGo........',
  '.........ooo.........',
  '.........ogo.........',
  '.........oGo.........',
  '.........ogo.........',
  '.........oGo.........',
  '.oo......ogo......oo.',
  'offoo...oGgGo...ooffo',
  'offffooGGGGGGGooffffo',
  '.offFooogggggoooFffo.',
  '..oFFo..osSso..oFFo..',
  '...oo...osSwo...oo...',
  ...Array.from({ length: 24 }, () => '........osSwo........'),
  '.........oSo.........',
  '.........oSo.........',
  '.........owo.........',
  '..........o..........',
];
const ART_PAL: Record<string, string> = { o: '#0d0a10', g: '#c9a352', G: '#f0d38a', f: '#ece6dc', F: '#b7a888', s: '#8f8aa8', S: '#d8dcf0', w: '#ffffff' };
/** Rows of the blade buried in the floor once it lands. */
const BURIED = 5;

function makeSword(scene: Phaser.Scene): void {
  if (scene.textures.exists(SWORD)) return;
  const tex = scene.textures.createCanvas(SWORD, ART[0]!.length, ART.length);
  if (!tex) return;
  const g = tex.getContext();
  ART.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const c = ART_PAL[ch];
      if (!c) return;
      g.fillStyle = c;
      g.fillRect(x, y, 1, 1);
    }),
  );
  tex.refresh();
}

/** A filled whole-pixel disc. */
function disc(g: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number, color: number): void {
  g.fillStyle(color, 1);
  for (let dy = -r; dy <= r; dy++) {
    const h = Math.floor(Math.sqrt(r * r - dy * dy));
    g.fillRect(cx - h, cy + dy, 2 * h + 1, 1);
  }
}

/** A whole-pixel line (Bresenham), `size` px squares. */
function line(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, size: number): void {
  x0 = Math.round(x0);
  y0 = Math.round(y0);
  x1 = Math.round(x1);
  y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  const o = Math.floor(size / 2);
  for (let i = 0; i < 400; i++) {
    g.fillRect(x0 - o, y0 - o, size, size);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}

export class BoonView {
  private readonly gfx: Phaser.GameObjects.Graphics;
  private readonly wash: Phaser.GameObjects.Rectangle;
  private readonly swords = new Map<SwordState, Phaser.GameObjects.Image>();
  private flash = 0;
  private wasRa = false;
  private t = 0;

  constructor(private readonly scene: Phaser.Scene) {
    makeSword(scene);
    this.gfx = scene.add.graphics().setDepth(111);
    this.wash = scene.add.rectangle(0, 0, VIEW_W, VIEW_H, PAL.giltHi, 0).setOrigin(0).setScrollFactor(0).setDepth(112);
  }

  /** `nilX`, `feet`: Nil's snapped position (px). */
  update(s: BoonsState, nilX: number, feet: number, dt: number): void {
    this.t += dt;
    const g = this.gfx;
    g.clear();
    const reduced = store.settings.value.reducedMotion;
    this.drawSwords(s);
    // Zeus: a jagged white core in a cyan glow along the trail, re-jittered every frame (it crackles).
    for (const b of s.bolts) {
      const tr = b.trail;
      if (b.hits === 0) {
        for (const [color, size, jit] of [[PAL.bolt, 3, 3], [PAL.white, 1, 2]] as const) {
          g.fillStyle(color, 1);
          for (let i = 2; i + 1 < tr.length; i += 2) {
            const ax = tr[i - 2]! * TS;
            const ay = tr[i - 1]! * TS;
            const bx = tr[i]! * TS;
            const by = tr[i + 1]! * TS;
            const mx = (ax + bx) / 2 + (Math.random() - 0.5) * 2 * jit;
            const my = (ay + by) / 2 + (Math.random() - 0.5) * 2 * jit;
            line(g, ax, ay, mx, my, size);
            line(g, mx, my, bx, by, size);
          }
        }
      }
      const hx = Math.round(b.x * TS);
      const hy = Math.round(b.y * TS);
      disc(g, hx, hy, 3, PAL.bolt);
      disc(g, hx, hy, 1, PAL.white);
    }
    // Ra: the sun disk rises over Nil's head, its rays pulse; the screen washes gold, then the blast flashes.
    if (s.ra) {
      const k = Math.min(1, Math.max(0, s.ra.tick) / BOON.ra.windup);
      const cx = nilX;
      const cy = Math.round(feet - 36 - 8 * k);
      const r = Math.round(3 + 7 * k);
      g.fillStyle(PAL.gilt, 1);
      const rays = 8;
      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * Math.PI * 2 + (reduced ? 0 : Math.floor(this.t * 6) * (Math.PI / 16));
        const len = r + 3 + ((i + Math.floor(this.t * 12)) % 2) * 3;
        line(g, cx + Math.cos(a) * (r + 2), cy + Math.sin(a) * (r + 2), cx + Math.cos(a) * len, cy + Math.sin(a) * len, 1);
      }
      disc(g, cx, cy, r + 1, PAL.gilt);
      disc(g, cx, cy, r, PAL.giltHi);
      disc(g, cx, cy, Math.max(1, r - 3), PAL.white);
      this.wash.setFillStyle(PAL.giltHi, (reduced ? 0.08 : 0.2) * k);
    } else if (this.wasRa) this.flash = 0.4;
    this.wasRa = s.ra !== null;
    if (!s.ra) {
      this.flash = Math.max(0, this.flash - dt);
      // The blast: white-gold, fading in whole steps (dimmed under reduced motion).
      const a = this.flash > 0 ? Math.ceil((this.flash / 0.4) * 4) / 4 : 0;
      this.wash.setFillStyle(this.flash > 0.3 ? PAL.white : PAL.giltHi, a * (reduced ? 0.25 : 0.75));
    }
  }

  private drawSwords(s: BoonsState): void {
    const V = BOON.valkyrie;
    const live = new Set(s.swords);
    for (const [w, img] of this.swords) {
      if (!live.has(w)) {
        img.destroy();
        this.swords.delete(w);
      }
    }
    const end = V.first + V.gap * (V.strikes - 1);
    for (const w of s.swords) {
      let img = this.swords.get(w);
      if (!img) {
        img = this.scene.add.image(0, 0, SWORD).setOrigin(0.5, 1).setDepth(96);
        this.swords.set(w, img);
      }
      const x = Math.round(w.x * TS);
      const ground = Math.round(w.y * TS);
      const t = Math.max(0, w.tick);
      if (t < V.cast) {
        // The cast: a glint high above the area.
        img.setVisible(false);
        const gx = x;
        const gy = ground - 110 - ART.length;
        this.gfx.fillStyle(PAL.glint, 1).fillRect(gx - 3, gy, 7, 1).fillRect(gx, gy - 3, 1, 7);
        continue;
      }
      img.setVisible(true);
      if (t < V.first) {
        // The fall: from 110 px above, accelerating; the full blade shows.
        const k = (t - V.cast) / (V.first - V.cast);
        img.setCrop();
        img.setPosition(x, Math.round(ground + BURIED - 110 * (1 - k * k)));
        // Speed lines above the hilt.
        const top = img.y - ART.length;
        this.gfx.fillStyle(PAL.giltHi, 1);
        for (const dx of [-6, 0, 6]) this.gfx.fillRect(x + dx, top - 18 - (dx === 0 ? 8 : 0), 1, 14);
        continue;
      }
      // Landed: the tip buried in the floor; each strike flashes the blade; it blinks out at the end.
      img.setCrop(0, 0, ART[0]!.length, ART.length - BURIED);
      img.setPosition(x, ground + BURIED);
      const sinceStrike = (t - V.first) % V.gap;
      const striking = t <= end + 2 && sinceStrike < 3;
      if (striking) img.setTintFill(PAL.white);
      else img.clearTint();
      img.setVisible(t < end + 18 || Math.floor(t / 4) % 2 === 0);
    }
  }

  destroy(): void {
    for (const img of this.swords.values()) img.destroy();
    this.swords.clear();
  }
}

// ---- One-shot effects (sim `vfx` events, x/y in px here).
registerVfx('boon.valkyrie.cast', (fx, x, y, dir) =>
  fx.burst(x + dir * 6, y - 20, { n: 10, colors: [PAL.gilt, PAL.giltHi, PAL.white], speed: [40, 90], angle: -Math.PI / 2, spread: 1.2, life: [0.15, 0.3], drag: 3 }),
);
registerVfx('boon.valkyrie.impact', (fx, x, y) => {
  fx.star(x, y - 8, 9, PAL.white, 0.16);
  fx.ring(x, y - 6, 4, 44, PAL.giltHi, 0.4);
  fx.ring(x, y - 6, 2, 26, PAL.white, 0.25);
  fx.burst(x, y - 2, { n: 34, colors: [PAL.gilt, PAL.giltHi, PAL.glint], speed: [60, 180], angle: -Math.PI / 2, spread: Math.PI * 0.9, life: [0.25, 0.55], g: 380, drag: 1, sizes: [[2, 1], [1, 2], [2, 2]] });
  fx.burst(x, y - 1, { n: 16, colors: [0x3e3a48, 0x8f8aa8], speed: [40, 110], angle: -Math.PI / 2, spread: Math.PI * 1.2, life: [0.2, 0.45], g: 300, drag: 2, sizes: [[2, 2], [1, 1]] });
});
registerVfx('boon.valkyrie.strike', (fx, x, y) => {
  fx.star(x + (Math.random() - 0.5) * 30, y - 10 - Math.random() * 24, 6, PAL.white, 0.1);
  fx.ring(x, y - 12, 3, 24, PAL.giltHi, 0.22);
  fx.burst(x, y - 12, { n: 14, colors: [PAL.gilt, PAL.giltHi, PAL.white], speed: [80, 160], life: [0.1, 0.24], drag: 5, sizes: [[2, 1], [1, 2]] });
});
registerVfx('boon.zeus.launch', (fx, x, y) =>
  fx.burst(x, y, { n: 12, colors: [PAL.cyan, PAL.white, PAL.bolt], speed: [60, 140], life: [0.08, 0.18], drag: 6 }),
);
registerVfx('boon.zeus.hit', (fx, x, y) => {
  fx.star(x, y, 8, PAL.white, 0.12);
  fx.ring(x, y, 2, 18, PAL.cyan, 0.2);
  fx.burst(x, y, { n: 18, colors: [PAL.cyan, PAL.white, PAL.bolt], speed: [90, 200], life: [0.08, 0.2], drag: 6, sizes: [[2, 1], [1, 2], [1, 1]] });
});
registerVfx('boon.zeus.fizzle', (fx, x, y) =>
  fx.burst(x, y, { n: 10, colors: [PAL.cyan, PAL.bolt], speed: [20, 60], life: [0.15, 0.3], drag: 4 }),
);
registerVfx('boon.ra.windup', (fx, x, y) =>
  fx.burst(x, y - 30, { n: 20, colors: [PAL.gilt, PAL.giltHi], speed: [10, 30], life: [0.4, 0.6], g: -40, jitter: 22 }),
);
registerVfx('boon.ra.blast', (fx, x, y) => {
  fx.ring(x, y, 6, 260, PAL.giltHi, 0.6);
  fx.ring(x, y, 4, 160, PAL.white, 0.4);
  fx.star(x, y - 20, 12, PAL.white, 0.25);
  fx.burst(x, y - 20, { n: 60, colors: [PAL.gilt, PAL.giltHi, PAL.white, PAL.ember], speed: [80, 260], life: [0.3, 0.7], drag: 2, sizes: [[2, 2], [2, 1], [1, 2]] });
});
registerVfx('boon.ra.burn', (fx, x, y) => {
  fx.star(x, y, 7, PAL.giltHi, 0.2);
  fx.burst(x, y, { n: 16, colors: [PAL.gilt, PAL.giltHi, PAL.ember], speed: [30, 90], angle: -Math.PI / 2, spread: Math.PI, life: [0.3, 0.6], g: -60, drag: 2 });
});
registerVfx('boon.ra.none', (fx, x, y) =>
  fx.burst(x, y - 30, { n: 6, colors: [PAL.gilt], speed: [6, 18], life: [0.3, 0.5], g: 40 }),
);
registerVfx('boon.achilles', (fx, x, y) => {
  fx.card(x, y - 12);
  fx.burst(x, y - 12, { n: 22, colors: [PAL.gilt, PAL.giltHi, PAL.white], speed: [40, 100], life: [0.2, 0.4], drag: 3 });
});
registerVfx('boon.sealed', (fx, x, y) =>
  fx.burst(x, y - 16, { n: 18, colors: [PAL.violet, PAL.ink, 0x9a7ac8], speed: [20, 70], life: [0.3, 0.6], g: 60, drag: 2, jitter: 6 }),
);
