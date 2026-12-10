/**
 * K♥ The Elder Grove's room view (the user, 2026-12-10: "use similar bold particles and lighting/shaders as the
 * others"). The biome's four Heartwood tree planes (`court-kh`, the HEARTS stream's sunset forest) are the backdrop; this
 * adds the light and life: god-rays slanting through the canopy, the low sun's glow, drifting gold leaves and fireflies,
 * a warm golden-hour grade with bloom on the post pass, a soft gold light on the King's crown. It reacts to his beats:
 * a slam shakes leaves loose, the decree's horn-call makes the rays flare, the roar (phase 2, `mood.phase >= 2`) sets
 * the canopy alight: an ember-red grade, fire-glow along the canopy, smoke drifting under it, embers rising, heat
 * shimmer; the fire dies down when he falls. Off with `?nofx` (`COURT_FX`); fewer particles under reduced motion.
 * Registers the King's VFX (`../bosses/fx.heartwood.view.ts`).
 */
import Phaser from 'phaser';
import { store } from '../../../ui/store.ts';
import '../bosses/fx.heartwood.view.ts';
import { COURT_FX } from './fx.view.ts';
import { glowTexture, shaftTexture } from './paint.view.ts';
import { ease, type RoomBuilder } from './room.view.ts';

/** The room's floor and ceiling lines (world px): full-grid rows 23 and 3. */
const FLOOR = 368;
const CEIL = 48;
const LEAF = [0xffd36e, 0xffc04a, 0xff9e5e, 0xf0645e, 0xb8406e];
const EMBER = [0xfff4c8, 0xffc04a, 0xff7a2a, 0xf0645e];

interface Mote {
  o: Phaser.GameObjects.Rectangle;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 0 a leaf, 1 an ember. */
  kind: 0 | 1;
  ph: number;
  life: number;
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const buildKH: RoomBuilder = (env) => {
  const scene = env.scene;
  const pass = env.pass;
  const reduced = (): boolean => !!store.settings.value.reducedMotion;
  const WARM = { tint: [1.05, 0.99, 0.92], sat: 1.1, contrast: 1.05, vig: 0.42, bloom: 0.5, heat: 0 } as const;
  const FIRE = { tint: [1.14, 0.86, 0.72], sat: 1.2, contrast: 1.1, vig: 0.58, bloom: 0.95, heat: 0.9 } as const;
  const grade = (k: number): void => {
    if (!pass) return;
    pass.tint = [lerp(WARM.tint[0], FIRE.tint[0], k), lerp(WARM.tint[1], FIRE.tint[1], k), lerp(WARM.tint[2], FIRE.tint[2], k)];
    pass.sat = lerp(WARM.sat, FIRE.sat, k);
    pass.contrast = lerp(WARM.contrast, FIRE.contrast, k);
    pass.vig = lerp(WARM.vig, FIRE.vig, k);
    pass.bloom = lerp(WARM.bloom, FIRE.bloom, k);
    pass.heat = reduced() ? 0 : lerp(WARM.heat, FIRE.heat, k);
    pass.heatY = 0.96;
  };
  grade(0);
  if (!COURT_FX.lights) return { update() {}, destroy() {} };

  const live: Phaser.GameObjects.GameObject[] = [];
  // The low sun behind the trees (the far plane's, at the screen's centre) and its rays fanning down through the canopy.
  const sun = env.light(0xffd36e, 520, 320 + env.mid.x * 0.08, 196 + env.mid.y * 0.08, 0.08, 99).setScrollFactor(0.08);
  const shafts = [-0.42, -0.16, 0.12, 0.38].map((rot, i) =>
    scene.add.image(320 + env.mid.x * 0.3 + (i - 1.5) * 150, 180 + env.mid.y * 0.3 - 200, shaftTexture(scene, 'court-shaft')).setOrigin(0.5, 0).setDisplaySize(130 + (i % 2) * 40, 600).setRotation(rot).setTint(i % 2 ? 0xffc04a : 0xffd36e).setAlpha(0.1).setBlendMode(Phaser.BlendModes.ADD).setScrollFactor(0.3).setDepth(99),
  );
  // Phase 2: the canopy's fire-glow along the top, smoke under it, an ember-red wash on the floor.
  const fires = [0.1, 0.3, 0.5, 0.7, 0.9].map((f) => env.light(0xff5a2a, 300, env.worldW * f, CEIL + 6, 0, 100));
  const smoke = Array.from({ length: 7 }, (_, i) =>
    scene.add.image(env.worldW * (i + 0.5) / 7, CEIL + 24, glowTexture(scene, 'court-glow')).setDisplaySize(220, 90).setTint(0x2a1a2e).setAlpha(0).setDepth(98),
  );
  const floorGlow = env.light(0xff7a2a, 700, env.worldW / 2, FLOOR, 0, 98).setDisplaySize(900, 120);
  const crown = env.light(0xffd36e, 200, 0, 0, 0, 100);
  // Fireflies: soft halos bobbing over the floor and the perches.
  const flies = Array.from({ length: reduced() ? 5 : 10 }, (_, i) => ({
    x: 60 + ((i * 271) % (env.worldW - 120)), y: 200 + ((i * 97) % 150), ph: i * 1.7,
    dot: scene.add.rectangle(0, 0, 1, 1, 0xfff4c8).setDepth(98),
    halo: env.light(0xffd36e, 16, 0, 0, 0.5, 100),
  }));
  live.push(sun, ...shafts, ...fires, ...smoke, floorGlow, crown, ...flies.flatMap((f) => [f.dot, f.halo]));

  // Drifting motes: gold leaves falling from the canopy, embers rising (phase 2); pixel-sized, snapped to the grid.
  const motes: Mote[] = [];
  const MAX = reduced() ? 36 : 90;
  const spawn = (kind: 0 | 1, x: number, y: number, vx = 0, vy = 0): void => {
    if (motes.length >= MAX) return;
    const col = kind === 0 ? LEAF[Math.floor(Math.random() * LEAF.length)]! : EMBER[Math.floor(Math.random() * EMBER.length)]!;
    const o = scene.add.rectangle(x, y, kind === 0 && Math.random() < 0.6 ? 2 : 1, 1, col).setOrigin(0, 0).setDepth(kind === 0 ? 34 : 98);
    if (kind === 1) o.setBlendMode(Phaser.BlendModes.ADD);
    motes.push({ o, x, y, vx, vy, kind, ph: Math.random() * 6.28, life: kind === 0 ? 9 : 2.5 + Math.random() * 2 });
  };
  for (let i = 0; i < (reduced() ? 10 : 24); i++) spawn(0, Math.random() * env.worldW, CEIL + Math.random() * (FLOOR - CEIL));
  let leafAcc = 0;
  let emberAcc = 0;
  let fire = 0;
  let flare = 0;
  let bright = 0;

  return {
    update(t, dt) {
      const m = env.mood;
      const red = reduced();
      fire = ease(fire, m.phase >= 2 && m.fallen === 0 ? 1 : 0, 1.4, dt);
      flare = Math.max(0, flare - dt * 1.2);
      bright = ease(bright, m.fallen > 0 ? 1 : 0, 1.5, dt);
      grade(fire * (1 - bright * 0.8));
      // Rays and the sun: breathing slowly, flaring on the horn-call, dimmed by the smoke in phase 2, bright at the end.
      shafts.forEach((s, i) => s.setAlpha(Math.max(0, (0.085 + 0.03 * Math.sin(t * 0.7 + i * 1.9)) * (1 - fire * 0.45) + flare * 0.08 + bright * 0.06 + m.energy * 0.015)));
      sun.setAlpha(0.07 + 0.02 * Math.sin(t * 0.5) + bright * 0.1 - fire * 0.03);
      const flick = (i: number): number => 0.75 + 0.25 * Math.sin(t * 9 + i * 2.3) * Math.sin(t * 5.7 + i);
      fires.forEach((f, i) => f.setAlpha(fire * 0.42 * flick(i)));
      smoke.forEach((s, i) => {
        s.setAlpha(fire * 0.32);
        s.x = ((env.worldW * (i + 0.5)) / 7 + t * 9 + Math.sin(t * 0.3 + i) * 20) % (env.worldW + 110) - 55;
      });
      floorGlow.setAlpha(fire * 0.16 * flick(7) + m.energy * 0.04);
      flies.forEach((f, i) => {
        const x = Math.round(f.x + Math.sin(t * 0.6 + f.ph) * 28);
        const y = Math.round(f.y + Math.sin(t * 1.3 + f.ph * 2) * 12);
        const on = 0.5 + 0.5 * Math.sin(t * 2.2 + f.ph * 3);
        f.dot.setPosition(x, y).setAlpha((0.4 + 0.6 * on) * (1 - fire * 0.7));
        f.halo.setPosition(x + 0.5, y + 0.5).setAlpha((0.25 + 0.35 * on) * (1 - fire * 0.7) * (i % 2 ? 1 : 0.8));
      });
      // Leaves drift down all fight; embers rise in phase 2.
      leafAcc += dt * (red ? 2 : 5) * (1 - fire * 0.4);
      emberAcc += dt * (red ? 5 : 14) * fire;
      while (leafAcc >= 1) {
        leafAcc -= 1;
        spawn(0, Math.random() * env.worldW, CEIL - 4);
      }
      while (emberAcc >= 1) {
        emberAcc -= 1;
        spawn(1, Math.random() * env.worldW, FLOOR - 2, 0, -(18 + Math.random() * 26));
      }
      for (let i = motes.length - 1; i >= 0; i--) {
        const p = motes[i]!;
        p.life -= dt;
        if (p.kind === 0) {
          p.vy = ease(p.vy, 16, 1.5, dt);
          p.x += (p.vx + Math.sin(t * 1.6 + p.ph) * 14) * dt;
          p.vx = ease(p.vx, 0, 1, dt);
        } else {
          p.x += (p.vx + Math.sin(t * 3 + p.ph) * 10) * dt;
        }
        p.y += p.vy * dt;
        if (p.life <= 0 || p.y > FLOOR + 2 || p.y < CEIL - 8) {
          p.o.destroy();
          motes.splice(i, 1);
          continue;
        }
        p.o.setPosition(Math.round(p.x), Math.round(p.y));
        if (p.kind === 1) p.o.setAlpha(Math.min(1, p.life));
      }
      const b = env.boss();
      if (b) crown.setPosition(b.x, b.y - b.h * 0.95).setAlpha(Math.min(1, 0.14 + m.energy * 0.3 + fire * 0.12));
      else crown.setAlpha(0);
    },
    beat(kind, x) {
      // A slam shakes leaves loose from the canopy above it; the horn-call flares the rays; the roar showers embers.
      if (kind === 'slam') for (let i = 0; i < (reduced() ? 5 : 14); i++) spawn(0, x + (Math.random() - 0.5) * 220, CEIL + Math.random() * 30, (Math.random() - 0.5) * 30, 10);
      if (kind === 'decree') flare = 1;
      if (kind === 'roar') for (let i = 0; i < (reduced() ? 10 : 30); i++) spawn(1, Math.random() * env.worldW, FLOOR - 2 - Math.random() * 80, 0, -(30 + Math.random() * 40));
    },
    destroy() {
      live.forEach((o) => o.destroy());
      motes.forEach((p) => p.o.destroy());
      motes.length = 0;
    },
  };
};
