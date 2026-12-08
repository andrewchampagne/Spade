/**
 * K♠ The Pale Throne (ARENAS stream): a storm-lit twilight sky. A colossal pale moon with a smooth halo and soft rays;
 * far off, a broken colonnade and an empty throne on a cloud island; seas of cloud drifting at three speeds; a soft,
 * rare, low-alpha glow of distant lightning (never a strobe; off under reduced motion). Phase 2: the wind rises, the sky
 * cools, an eclipse bites the moon, the lightning comes oftener. Everything here is backdrop and light.
 */
import Phaser from 'phaser';
import { SPADES } from '../../palettes.ts';
import { store } from '../../../ui/store.ts';
import { COURT_FX } from './fx.view.ts';
import { fbm, hex, Pix, rng, shaftTexture } from './paint.view.ts';
import type { RoomBuilder } from './room.view.ts';

const r = SPADES.ramps;
const S = {
  sky: r['sky']!.map(hex) as number[],
  cloud: r['cloud']!.map(hex) as number[],
  sh: r['shadow']!.map(hex) as number[],
  pearl: r['pearl']!.map(hex) as number[],
  ink: r['ink']!.map(hex) as number[],
  vio: r['violet']!.map(hex) as number[],
};
const W = 832;
const H = 448;
const MOON = { x: 596, y: 136, r: 74 };

function paintFar(): { sky: Pix; eclipse: Pix } {
  const p = new Pix(W, H);
  p.gradV(0, H, [S.ink[1]!, S.ink[2]!, S.ink[3]!, S.sh[1]!, S.sh[2]!, S.sky[0]!, S.sky[1]!]);
  const rnd = rng(7);
  p.specks(110, [0xffffff, S.cloud[3]!, S.sky[2]!], rnd, (x, y) => y < 190 && Math.hypot(x - MOON.x, y - MOON.y) > MOON.r + 70);
  // The moon's halo (dithered), then the disc, a shadow crescent on its lower right, and craters.
  p.glow(MOON.x, MOON.y, 250, [S.cloud[2]!, S.cloud[0]!, S.sh[2]!, S.ink[3]!], 1.5);
  p.disc(MOON.x, MOON.y, MOON.r, S.cloud[3]!);
  for (let y = MOON.y - MOON.r; y <= MOON.y + MOON.r; y++)
    for (let x = MOON.x - MOON.r; x <= MOON.x + MOON.r; x++)
      if (Math.hypot(x - MOON.x, y - MOON.y) <= MOON.r && Math.hypot(x - (MOON.x - 13), y - (MOON.y - 10)) > MOON.r - 4) p.set(x, y, S.cloud[1]!);
  for (const [dx, dy, cr] of [[-20, -8, 11], [18, 14, 14], [-4, 32, 8], [26, -24, 7], [-34, 20, 6]] as const) {
    p.disc(MOON.x + dx, MOON.y + dy, cr, S.cloud[2]!);
    p.disc(MOON.x + dx - 2, MOON.y + dy - 2, Math.max(2, cr - 3), S.cloud[3]!);
  }
  // The eclipse: a dark disc, offset, that a phase-2 mood fades in over the moon.
  const e = new Pix(W, H);
  e.disc(MOON.x + 16, MOON.y + 8, MOON.r + 2, S.ink[0]!);
  return { sky: p, eclipse: e };
}

/** Clouds as clusters of discs shaded from below, onto `p`. */
function puffs(p: Pix, cx: number, cy: number, w: number, rnd: () => number, ramp: number[]): void {
  const n = Math.round(w / 9);
  for (let i = 0; i < n; i++) {
    const x = cx + (rnd() - 0.5) * w;
    const y = cy + (rnd() - 0.5) * w * 0.12;
    const rr = 6 + rnd() * 11;
    p.disc(x, y + 3, rr, ramp[0]!);
    p.disc(x, y, rr - 1, ramp[1]!);
    p.disc(x - 2, y - 3, Math.max(3, rr - 6), ramp[2]!);
  }
}

function paintMid(): Pix {
  const p = new Pix(W, H);
  const n = fbm(21, 4);
  // A far cloud sea, banded.
  p.ridge(H, 330, (x) => n(x * 0.012) * 70, S.sh[2]!);
  p.ridge(H, 360, (x) => n(x * 0.02 + 9) * 60, S.cloud[0]!);
  p.ridge(H, 392, (x) => n(x * 0.03 + 4) * 44, S.cloud[1]!);
  // The cloud island with its colonnade and the empty throne (a distant silhouette, lighter toward the fog).
  const ix = 330;
  p.poly([[ix - 150, 316], [ix + 150, 316], [ix + 118, 340], [ix + 60, 356], [ix, 366], [ix - 70, 354], [ix - 126, 338]], S.sh[1]!);
  for (let i = 0; i < 6; i++) {
    const cx = ix - 120 + i * 48;
    const top = 232 + (i % 3) * 18 + (i === 4 ? 34 : 0);
    p.rect(cx - 7, top, 14, 316 - top, S.sh[1]!);
    p.rect(cx - 10, top - 4, 20, 5, S.sh[2]!);
  }
  p.poly([[ix - 124, 236], [ix - 76, 192], [ix - 28, 236]], S.sh[1]!);
  p.poly([[ix + 14, 316], [ix + 14, 244], [ix + 26, 226], [ix + 38, 212], [ix + 50, 226], [ix + 62, 244], [ix + 62, 316]], S.sh[0]!);
  p.rect(ix + 8, 292, 60, 24, S.sh[0]!);
  p.rim(S.sh[2]!, -1, 0);
  const rnd = rng(33);
  for (let i = 0; i < 14; i++) puffs(p, 60 + i * 56, 350 + rnd() * 50, 90, rnd, [S.cloud[0]!, S.cloud[1]!, S.cloud[2]!]);
  return p;
}

/** A translucent strip of cloud puffs that tiles sideways (the drifting layers). */
function paintStrip(seed: number, h: number, ramp: number[]): Pix {
  const p = new Pix(W, h);
  const rnd = rng(seed);
  for (let i = 0; i < 9; i++) puffs(p, rnd() * W, 20 + rnd() * (h - 40), 130, rnd, ramp);
  // Wrap the seam: copy the left 100 px over the right edge's overflow.
  for (let y = 0; y < h; y++) for (let x = 0; x < 100; x++) if (!p.solid(W - 100 + x, y) && p.solid(x, y)) p.px.copyWithin((y * W + W - 100 + x) * 4, (y * W + x) * 4, (y * W + x) * 4 + 4);
  return p;
}

export const buildKS: RoomBuilder = (env) => {
  const at = (f: number, lx: number, ly: number): { x: number; y: number } => ({ x: 320 + env.mid.x * f + (lx - 416), y: 180 + env.mid.y * f + (ly - 224) });
  const far = paintFar();
  env.layer('court-ks-far', far.sky, 0.04, 8);
  const eclipse = env.layer('court-ks-eclipse', far.eclipse, 0.04, 9).setAlpha(0);
  env.layer('court-ks-mid', paintMid(), 0.14, 10);
  const strips = [
    { key: 'court-ks-strip-a', pix: paintStrip(5, 150, [S.cloud[1]!, S.cloud[2]!, S.cloud[3]!]), f: 0.2, y: 372, speed: 5, alpha: 0.32 },
    { key: 'court-ks-strip-b', pix: paintStrip(9, 130, [S.cloud[2]!, S.cloud[3]!, 0xffffff]), f: 0.32, y: 404, speed: 9, alpha: 0.4 },
  ].map((s) => {
    s.pix.texture(env.scene, s.key);
    const spr = env.scene.add.tileSprite(320 + env.mid.x * s.f, 0, 832, 150, s.key).setScrollFactor(s.f).setDepth(12).setAlpha(s.alpha);
    spr.y = 180 + env.mid.y * s.f + (s.y - 224);
    return { spr, speed: s.speed, x: 0 };
  });
  const pass = env.pass;
  if (pass) {
    pass.tint = [0.97, 0.98, 1.05];
    pass.sat = 1.0;
    pass.contrast = 1.06;
    pass.vig = 0.42;
    pass.bloom = 0.25;
  }
  const live: Phaser.GameObjects.GameObject[] = [eclipse, ...strips.map((s) => s.spr)];
  if (!COURT_FX.lights) return { update: (_t, dt) => strips.forEach((s) => (s.spr.tilePositionX = Math.round((s.x += s.speed * dt))), ), destroy: () => live.forEach((o) => o.destroy()) };

  const mp = at(0.04, MOON.x, MOON.y);
  const halo = env.light(0xb9b8d0, 460, mp.x, mp.y, 0.26).setScrollFactor(0.04);
  const core = env.light(0xf2f1f7, 200, mp.x, mp.y, 0.14).setScrollFactor(0.04);
  const rays = [-0.5, -0.2, 0.12].map((rot, i) =>
    env.scene.add.image(mp.x, mp.y, shaftTexture(env.scene, 'court-shaft')).setOrigin(0.5, 0).setDisplaySize(130 + i * 30, 520).setRotation(rot + 0.35).setTint(0xdcdbe9).setAlpha(0.05).setBlendMode(Phaser.BlendModes.ADD).setScrollFactor(0.04).setDepth(99),
  );
  const sky = env.scene.add.rectangle(320, 180, 640, 360, 0xdfe8f5, 0).setScrollFactor(0).setBlendMode(Phaser.BlendModes.ADD).setDepth(99);
  live.push(halo, core, sky, ...rays);
  let bolt = 0;
  let next = 5;
  return {
    update(t, dt) {
      const m = env.mood;
      const wind = m.phase >= 2 ? 3 : 1;
      for (const s of strips) s.spr.tilePositionX = Math.round((s.x += s.speed * wind * dt));
      eclipse.setAlpha(m.dark * 0.9);
      const dim = 1 - m.dark * 0.7;
      halo.setAlpha((0.24 + 0.03 * Math.sin(t * 0.6) + m.energy * 0.1) * dim + m.fallen * 0.3);
      core.setAlpha(0.14 * dim);
      rays.forEach((ray, i) => ray.setAlpha((0.045 + 0.02 * Math.sin(t * 0.5 + i * 1.7)) * dim));
      if (pass) {
        const k = m.dark;
        pass.tint = [0.97 - 0.14 * k, 0.98 - 0.14 * k, 1.05 - 0.04 * k];
        pass.vig = 0.42 + 0.2 * k;
      }
      // Lightning: a soft, rare glow of the whole sky (alpha ≤ 0.12), off under reduced motion.
      next -= dt;
      if (next <= 0 && !store.settings.value.reducedMotion) {
        bolt = 0.4;
        next = (m.phase >= 2 ? 3 : 6) + (Math.sin(t * 12.9) + 1) * 1.5;
      }
      bolt = Math.max(0, bolt - dt);
      sky.setFillStyle(0xdfe8f5, bolt > 0 ? 0.12 * Math.sin((bolt / 0.4) * Math.PI) : 0);
    },
    destroy: () => live.forEach((o) => o.destroy()),
  };
};
