/**
 * The boons in the level view (DESIGN_BIBLE §8.2, P2-T10): Valkyrie's winged sword falling onto its area, Zeus's
 * crackling bolt and its trail, Ra's sun disk and gold wash, then the blast's flash. Reads `sim.boons.state` only;
 * one-shot effects are `vfx` events registered here. Everything is drawn above the light layer (the abilities glow),
 * on whole pixels; the sword is a letter-art texture (never rotated or scaled). View-only: Math.random is fine.
 */
import Phaser from 'phaser';
import type { BoonsState, SwordState } from '../sim/level/abilities.ts';
import type { WeaponState } from '../sim/level/combat.ts';
import { BOON } from '../sim/boons.ts';
import { store } from '../ui/store.ts';
import { chips, motes, puff, RAMP, registerVfx } from './vfx.ts';
import { disc, drawGodBoons, line, type GodLayers } from './godBoons.ts';
import { drawHeroBoons } from './heroBoons.ts';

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

export class BoonView {
  private readonly gfx: Phaser.GameObjects.Graphics;
  /** The god boons' layers (Poseidon's bubble, Chaos's geyser, Chronos's ring): `gfx` is the front one. */
  private readonly god: GodLayers;
  private readonly wash: Phaser.GameObjects.Rectangle;
  private readonly swords = new Map<SwordState, Phaser.GameObjects.Image>();
  private flash = 0;
  private wasRa = false;
  private t = 0;

  constructor(private readonly scene: Phaser.Scene) {
    makeSword(scene);
    this.gfx = scene.add.graphics().setDepth(111);
    this.god = {
      front: this.gfx,
      // Behind Nil and the enemies (depth 60) but over the terrain, so he stands readable inside the geyser.
      back: scene.add.graphics().setDepth(55),
      glow: scene.add.graphics().setDepth(111).setBlendMode(Phaser.BlendModes.ADD),
    };
    this.wash = scene.add.rectangle(0, 0, VIEW_W, VIEW_H, PAL.giltHi, 0).setOrigin(0).setScrollFactor(0).setDepth(112);
  }

  /**
   * `nilX`, `feet`: Nil's snapped position (px); `mapPx` the level's height (px), for Chaos's column; `empower` Athena's
   * charge on the weapon; `facing` his; `alpha` the sim's interpolation (1 in hit-stop) for Atlas's sphere and the arrows.
   */
  update(s: BoonsState, nilX: number, feet: number, dt: number, mapPx = VIEW_H, empower: WeaponState['empower'] = null, facing = 1, alpha = 1): void {
    this.t += dt;
    const g = this.gfx;
    g.clear();
    this.god.back.clear();
    this.god.glow.clear();
    const reduced = store.settings.value.reducedMotion;
    const cam = this.scene.cameras.main;
    drawGodBoons(this.god, s, nilX, feet, { top: Math.floor(cam.scrollY), bottom: Math.ceil(cam.scrollY + VIEW_H), mapH: mapPx }, this.t, reduced);
    drawHeroBoons(this.god, s, empower, nilX, feet, facing, alpha, this.t, reduced);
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

// ---- One-shot effects (sim `vfx` events, x/y in px here), re-juiced by PARTICLES (P3-PX-T05): streaking gilt, the
// Valkyrie's landing shockwave, Zeus's crackling zaps, Ra's light gathering into Nil and the blast's flash.
registerVfx('boon.valkyrie.cast', (fx, x, y, dir) => {
  fx.burst(x + dir * 6, y - 20, { n: 12, ramp: RAMP.gilt, speed: [40, 110], angle: -Math.PI / 2, spread: 1.2, life: [0.15, 0.32], drag: 3, streak: 0.02, glow: 1 });
  fx.juice.rumble(0.1, 0.35, 60);
});
registerVfx('boon.valkyrie.impact', (fx, x, y) => {
  fx.star(x, y - 8, 9, PAL.white, 0.16);
  fx.shock(x, y - 6, 60, PAL.giltHi, 0.45, 260);
  fx.ring(x, y - 6, 2, 26, PAL.white, 0.25);
  fx.lines(x, y - 6, 12, 8, 60, PAL.glint, 0.22, -Math.PI / 2, Math.PI);
  fx.burst(x, y - 2, { n: 30, ramp: RAMP.gilt, speed: [60, 190], angle: -Math.PI / 2, spread: Math.PI * 0.9, life: [0.3, 0.6], g: 380, drag: 1, bounce: 0.4, glow: 1, sizes: [[2, 1], [1, 2], [1, 1]] });
  chips(fx, x, y - 1, 10, [0x8f8aa8, 0x3e3a48, 0x2b2834], 1.1);
  for (const s of [-1, 1]) puff(fx, x + s * 6, y - 2, s * 40, -6, 2, 6, 0.4);
  fx.light(x, y - 8, 80, 0xfff4c8, 0.5);
  fx.juice.flash(0xfff4c8, 0.18, 1);
  fx.juice.kick(0, 3);
  fx.juice.rumble(0.85, 0.6, 240);
});
registerVfx('boon.valkyrie.strike', (fx, x, y) => {
  fx.star(x + (Math.random() - 0.5) * 30, y - 10 - Math.random() * 24, 6, PAL.white, 0.1);
  fx.ring(x, y - 12, 3, 24, PAL.giltHi, 0.22);
  fx.burst(x, y - 12, { n: 14, ramp: RAMP.gilt, speed: [80, 170], life: [0.1, 0.24], drag: 5, streak: 0.02, glow: 1 });
  fx.light(x, y - 12, 40, 0xfff4c8, 0.25);
  fx.juice.kick(0, 1);
  fx.juice.rumble(0.3, 0.45, 70);
});
registerVfx('boon.zeus.launch', (fx, x, y, dir) => {
  fx.burst(x, y, { n: 12, ramp: RAMP.cyan, speed: [70, 160], angle: dir > 0 ? 0 : Math.PI, spread: 1.4, life: [0.08, 0.18], drag: 6, streak: 0.02, glow: 1 });
  fx.zap(x, y, x + dir * 18, y + (Math.random() - 0.5) * 10, PAL.bolt, 0.07);
  fx.juice.rumble(0.05, 0.45, 50);
});
registerVfx('boon.zeus.hit', (fx, x, y) => {
  fx.star(x, y, 8, PAL.white, 0.12);
  fx.zap(x + (Math.random() - 0.5) * 24, y - 70, x, y, PAL.cyan, 0.08);
  for (let i = 0; i < 3; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 14 + Math.random() * 12;
    fx.zap(x, y, x + Math.cos(a) * r, y + Math.sin(a) * r, PAL.bolt, 0.09 + i * 0.02);
  }
  fx.burst(x, y, { n: 18, ramp: RAMP.cyan, speed: [90, 220], life: [0.1, 0.24], drag: 6, streak: 0.02, glow: 1 });
  fx.light(x, y, 50, 0xc8fff6, 0.4);
  fx.juice.flash(0xa8fff0, 0.14, 1);
  fx.juice.rumble(0.25, 0.7, 80);
});
registerVfx('boon.zeus.fizzle', (fx, x, y) => {
  fx.burst(x, y, { n: 10, ramp: RAMP.cyan, cool: 0.4, speed: [20, 60], life: [0.15, 0.3], drag: 4, glow: 1 });
  fx.zap(x, y, x + (Math.random() - 0.5) * 16, y + (Math.random() - 0.5) * 16, PAL.bolt, 0.06);
});
registerVfx('boon.ra.windup', (fx, x, y) => {
  // Light gathers into Nil: motes from a wide ring fly home while the hand feels it swell.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    fx.burst(x + Math.cos(a) * 40, y - 14 + Math.sin(a) * 30, { n: 1, ramp: RAMP.gilt, speed: [8, 24], angle: a + Math.PI / 2, spread: 0.5, life: [0.6, 0.8], home: 0.05 + (i % 4) * 0.03, shape: 'mote', glow: 1 });
  }
  fx.burst(x, y - 30, { n: 14, ramp: RAMP.gilt, speed: [10, 30], life: [0.4, 0.6], g: -40, jitter: 22, glow: 1 });
  fx.light(x, y - 14, 50, 0xffe0a8, 0.3);
  for (const [d, s, w] of [[0, 0.1, 0.05], [120, 0.2, 0.1], [240, 0.32, 0.16], [360, 0.45, 0.2]] as const) fx.juice.rumble(s, w, 130, d);
});
registerVfx('boon.ra.blast', (fx, x, y) => {
  fx.ring(x, y, 6, 260, PAL.giltHi, 0.6);
  fx.ring(x, y, 4, 160, PAL.white, 0.4);
  fx.shock(x, y - 20, 200, PAL.giltHi, 0.6, 360);
  fx.lines(x, y - 20, 20, 20, 160, PAL.glint, 0.35);
  fx.star(x, y - 20, 12, PAL.white, 0.25);
  fx.burst(x, y - 20, { n: 50, ramp: RAMP.heat, speed: [80, 280], life: [0.3, 0.75], drag: 2, streak: 0.025, glow: 1 });
  motes(fx, x, y - 20, 16, RAMP.gilt, 30, 30);
  fx.light(x, y - 20, 220, 0xffe0a8, 0.9);
  fx.juice.flash(0xffe0a8, 0.35, 2);
  fx.juice.split(2, 0.3);
  fx.juice.kick(0, 3);
  fx.juice.rumble(0.95, 0.85, 480);
});
registerVfx('boon.ra.burn', (fx, x, y) => {
  fx.star(x, y, 7, PAL.giltHi, 0.2);
  fx.burst(x, y, { n: 16, ramp: RAMP.ember, speed: [30, 90], angle: -Math.PI / 2, spread: Math.PI, life: [0.4, 0.8], g: -60, drag: 2, glow: 1, flicker: 9 });
  fx.light(x, y, 30, 0xff8a3a, 0.3);
});
registerVfx('boon.ra.none', (fx, x, y) => {
  fx.burst(x, y - 30, { n: 8, ramp: RAMP.gilt, cool: 0.5, speed: [6, 18], life: [0.3, 0.5], g: 40, glow: 1 });
  fx.juice.rumble(0.05, 0.15, 60);
});
registerVfx('boon.achilles', (fx, x, y) => {
  fx.card(x, y - 12);
  fx.ring(x, y - 12, 4, 34, PAL.giltHi, 0.4, 2);
  fx.burst(x, y - 12, { n: 22, ramp: RAMP.gilt, speed: [40, 110], life: [0.2, 0.45], drag: 3, streak: 0.015, glow: 1 });
  fx.light(x, y - 12, 60, 0xfff4c8, 0.4);
  fx.juice.flash(0xf0d38a, 0.2, 2);
  fx.juice.rumble(0.5, 0.7, 200);
});
registerVfx('boon.sealed', (fx, x, y) => {
  fx.ring(x, y - 16, 30, 4, PAL.violet, 0.35, 2);
  fx.burst(x, y - 16, { n: 18, colors: [PAL.violet, PAL.ink, 0x9a7ac8], speed: [20, 70], life: [0.3, 0.6], g: 60, drag: 2, jitter: 6 });
  fx.juice.split(2, 0.25);
  fx.juice.rumble(0.45, 0.1, 180);
});
