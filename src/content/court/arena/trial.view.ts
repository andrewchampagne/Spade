/**
 * The Jacks' trial rooms (J♣ J♠ J♦ J♥): one open platform high in a painted world, the user's "very open, epic platform,
 * with almost a genshin impact type feel ... similar bold particles and lighting/shaders as the others" (2026-12-10).
 *
 * One builder, four themes. Each paints, far to near: a sky with its great light (a crystal moon, a dawn sun, a setting
 * sun, the golden hour); a ring of distant floating islands with ruined spires and waterfalls falling into the haze; a
 * sea of cloud (or lights, or fields, or canopy) at the platform's feet; two near islands with broken arches; drifting
 * cloud strips; ruined rune pillars at the platform's ends; and the trial floor itself, carved stone with a band of
 * runes (painted over the terrain's top rows, covering the sealed watch gate and stage pocket).
 * Live: god rays, the great light's halo, wind streaks and the suit's motes (♣ sky-lanterns rising, ♠ feathers of light,
 * ♦ embers and gilt leaves, ♥ petals and fireflies), a summoning circle under every spawn before it lands (read from
 * the arena's own wave clock), the runes flaring when the trial begins and blazing once it is won, a beam from the sky
 * onto the Seal. Everything here is backdrop and light; the sim is only read.
 */
import Phaser from 'phaser';
import { FRAME } from '../arenaSpec.ts';
import { TRIAL } from '../trialSpec.ts';
import { COURT_FX } from './fx.view.ts';
import { Pix, shaftTexture } from './paint.view.ts';
import type { RoomBuilder, RoomEnv } from './room.view.ts';
import { addCircles, addMotes, addSky, addSkyLights, arenaRuns, paintPillar, paintSlab, skyFactors, THEMES, type Suit, type Theme } from './sky.view.ts';

/** The trial floor: the interior floor's 64 × 3 tiles as carved stone, a lit lip, a band of runes (and its glow layer). */
function paintFloor(t: Theme): { stone: Pix; runes: Pix } {
  const w = TRIAL.w * 16;
  const h = (TRIAL.h - TRIAL.floorRow) * 16;
  const p = new Pix(w, h);
  const g = new Pix(w, h);
  const [o, dark, mid, light, lip] = t.stone as [number, number, number, number, number];
  p.rect(0, 0, w, h, dark);
  // Blocks: two courses of ashlar, offset, with a shaded lower edge and a lit upper edge.
  for (let row = 0; row < 2; row++) {
    const y0 = 6 + row * 21;
    const bw = 48;
    for (let x0 = row ? -bw / 2 : 0; x0 < w; x0 += bw) {
      p.rect(x0 + 1, y0 + 1, bw - 2, 19, mid);
      p.rect(x0 + 1, y0 + 1, bw - 2, 1, light);
      p.rect(x0 + 1, y0 + 19, bw - 2, 1, dark);
      p.rect(x0, y0, 1, 21, o);
    }
    p.rect(0, y0, w, 1, o);
  }
  // The lip: the walking surface.
  p.rect(0, 0, w, 2, lip);
  p.rect(0, 2, w, 1, light);
  p.rect(0, 5, w, 1, o);
  // The rune band along the upper course: a glyph every 24 px (a diamond, bars, a ring), joined by a thin line.
  const ry = 16;
  for (let x = 4; x < w - 4; x++) if (x % 3 !== 0) g.set(x, ry, t.rune);
  for (let i = 0; i < w / 24; i++) {
    const x = 12 + i * 24;
    const k = i % 4;
    if (k === 0) g.poly([[x, ry - 5], [x + 4, ry], [x, ry + 5], [x - 4, ry]], t.rune);
    else if (k === 1) for (const dx of [-3, 0, 3]) g.rect(x + dx, ry - 4 + Math.abs(dx), 1, 9 - Math.abs(dx) * 2, t.rune);
    else if (k === 2) {
      for (let a = 0; a < 16; a++) g.set(Math.round(x + Math.cos((a / 16) * Math.PI * 2) * 4), Math.round(ry + Math.sin((a / 16) * Math.PI * 2) * 4), t.rune);
      g.set(x, ry, t.runeHot);
    } else for (const dy of [-3, 3]) g.rect(x - 3, ry + dy, 7, 1, t.rune);
  }
  // Carve the runes into the stone (dark grooves) too, so they read when unlit.
  for (let i = 0; i < g.px.length; i += 4) if (g.px[i + 3]) p.px.set([(o >> 16) & 255, (o >> 8) & 255, o & 255, 255], i);
  return { stone: p, runes: g };
}

export function buildTrial(suit: Suit): RoomBuilder {
  return (env: RoomEnv) => {
    const t = THEMES[suit];
    const scene = env.scene;
    const live: Phaser.GameObjects.GameObject[] = [];
    const f = skyFactors(env, false);
    const sky = addSky(env, THEMES[suit], f);
    live.push(...sky.live);
    // The trial floor over the terrain's floor rows, and the pillars at the ring's ends.
    const fx0 = FRAME * 16;
    const fy0 = (FRAME + TRIAL.floorRow) * 16;
    const floor = paintFloor(t);
    floor.stone.texture(scene, `court-${t.key}-floor`);
    floor.runes.texture(scene, `court-${t.key}-floor-runes`);
    live.push(scene.add.image(fx0, fy0, `court-${t.key}-floor`).setOrigin(0).setDepth(41.5));
    const runeGlow = scene.add.image(fx0, fy0, `court-${t.key}-floor-runes`).setOrigin(0).setDepth(41.6).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.35);
    live.push(runeGlow);
    const pillarGlows: Phaser.GameObjects.Image[] = [];
    TRIAL.perches.forEach(([row, x0, x1], i) => {
      const sl = paintSlab(t, x1 - x0 + 1);
      const k = `court-${t.key}-slab-${i}`;
      sl.stone.texture(scene, k);
      sl.runes.texture(scene, `${k}-runes`);
      const x = (FRAME + x0) * 16;
      const y = (FRAME + row) * 16;
      live.push(scene.add.image(x, y, k).setOrigin(0).setDepth(41.5));
      const gl = scene.add.image(x, y, `${k}-runes`).setOrigin(0).setDepth(41.6).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.4);
      pillarGlows.push(gl);
      live.push(gl);
    });
    [[TRIAL.ring.x + 1, 0], [TRIAL.ring.x + 13, 30], [TRIAL.w - 12, 18], [TRIAL.w - 7, 4]].forEach(([tx, broken], i) => {
      const pl = paintPillar(t, broken!);
      const k = `court-${t.key}-pillar-${i}`;
      pl.stone.texture(scene, k);
      pl.runes.texture(scene, `${k}-runes`);
      const x = (FRAME + tx!) * 16 + 8;
      live.push(scene.add.image(x, fy0 + 4, k).setOrigin(0.5, 1).setDepth(35));
      const gl = scene.add.image(x, fy0 + 4, `${k}-runes`).setOrigin(0.5, 1).setDepth(35.1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.4);
      pillarGlows.push(gl);
      live.push(gl);
    });
    const pass = env.pass;
    if (pass) {
      pass.tint = [...t.grade.tint];
      pass.sat = t.grade.sat;
      pass.contrast = t.grade.contrast;
      pass.vig = t.grade.vig;
      pass.bloom = t.grade.bloom;
    }
    if (!COURT_FX.lights) return { update: (_t2, dt) => sky.scroll(dt, 1), destroy: () => live.forEach((o) => o.destroy()) };

    // ---- Lights: the great light's halo and rays, the floor's glow, the Seal's halo and its beam.
    const sun = addSkyLights(env, t, f.sky);
    const mid = { x: (FRAME + TRIAL.w / 2) * 16, y: fy0 };
    const floorLight = env.light(t.rune, 520, mid.x, mid.y + 4, 0.12).setDisplaySize(900, 90).setDepth(99);
    const sealHalo = env.light(t.runeHot, 150, mid.x, mid.y - 200, 0).setDepth(99);
    const beam = scene.add.image(mid.x, 0, shaftTexture(scene, 'court-shaft')).setOrigin(0.5, 0).setDisplaySize(90, 300).setTint(t.runeHot).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD).setDepth(98);
    live.push(...sun.live, floorLight, sealHalo, beam);

    // ---- Motes and wind streaks; summoning circles under every spawn of the running wave.
    const motes = addMotes(env, t);
    live.push(...motes.live);
    const circles = addCircles(env, t);

    let runeBoost = 0;
    let won = false;
    let beamT = 0;
    let started = false;
    return {
      update(time, dt, cam) {
        const m = env.mood;
        sky.scroll(dt, won ? 0.6 : 1);
        // The great light breathes; the rays sway.
        sun.update(time, m);
        // The runes: a slow pulse; a flare when the trial begins; blazing once it is won.
        runeBoost = Math.max(0, runeBoost - dt * 0.8);
        const base = won ? 0.85 : started ? 0.5 : 0.3;
        const rune = Math.min(1, base + 0.12 * Math.sin(time * 2.2) + runeBoost);
        runeGlow.setAlpha(rune);
        pillarGlows.forEach((g, i) => g.setAlpha(Math.min(1, base + 0.15 * Math.sin(time * 1.7 + i) + runeBoost)));
        floorLight.setAlpha(0.08 + rune * 0.14);
        // The Seal's halo follows it; the beam once won.
        const b = env.boss();
        if (b) {
          sealHalo.setPosition(b.x, b.y - 30).setAlpha((won ? 0.5 : 0.28) + 0.06 * Math.sin(time * 3) + m.energy * 0.2);
          beam.setPosition(b.x, cam.scrollY - 20).setDisplaySize(won ? 70 + 10 * Math.sin(time * 4) : 60, Math.max(40, b.y - cam.scrollY));
        } else sealHalo.setAlpha(Math.max(0, sealHalo.alpha - dt));
        beamT = Math.max(0, beamT - dt * 0.35);
        beam.setAlpha(won && b ? 0.1 + 0.25 * beamT : 0);
        // Motes.
        motes.update(time, dt, cam, (won ? 0.5 : 1) * (1 + m.energy * 0.5));
        // Summoning circles from the arena's wave clock.
        circles.update(time);
        const a = arenaRuns(env)[0];
        if (a && a.stage === 'locked') started = true;
        if (a && a.stage === 'done' && !won) runeBoost = Math.max(runeBoost, 0.3);
        if (pass) {
          const k = m.fallen;
          pass.bloom = t.grade.bloom + 0.12 * m.energy + 0.2 * k;
          pass.sat = t.grade.sat + 0.06 * k;
        }
      },
      beat(kind) {
        if (kind === 'decree') {
          started = true;
          runeBoost = 1;
        }
        if (kind === 'beam') {
          won = true;
          beamT = 1;
          runeBoost = 1;
        }
        if (kind === 'tell') runeBoost = Math.max(runeBoost, 0.25);
        if (kind === 'defeat') {
          runeBoost = 1;
          beamT = 1;
        }
      },
      destroy() {
        live.forEach((o) => o.destroy());
        circles.destroy();
      },
    };
  };
}
