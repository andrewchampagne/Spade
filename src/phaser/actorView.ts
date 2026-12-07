/**
 * Actors and projectiles in the level view (P2-T07, ARCHITECTURE §4.2, §7.3): one sprite per `uid`, created and
 * destroyed by diffing `sim.state.actors`; position = lerp(prev, cur, alpha), then snapped to whole pixels; the clip
 * is `actor.anim`, its frame from `animTick` and the clip's fps (frames `<clip>/<n>`, as `art:build` names them).
 * A sheet whose key exists (a built atlas, e.g. `lantern-monk`) is used as is; otherwise the generated placeholder
 * (`actorArt.ts`) stands in. White flash on hits, a #fff4c8 glint star on every windup, additive glows, and the
 * lights: `ActorView.light` per actor, orbs in flight, and `light` pools from events (presentation only).
 * Reads the sim only.
 */
import Phaser from 'phaser';
import type { ActorRecord } from '../sim/level/actors.ts';
import type { Projectile } from '../sim/level/projectiles.ts';
import type { SimEvent } from '../schema/index.ts';
import { ACTORS, TICK_HZ } from '../sim/tuning.ts';
import { glowTexture, placeholderSheet, projectileTexture } from './actorArt.ts';
import { chips, coins, confetti, motes, puff, RAMP, registerVfx, type Fx } from './vfx.ts';
import { SHOT_TRAILS } from './enemyVfx.ts';

const TS = 16;

interface ActorSprite {
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly glow: Phaser.GameObjects.Image | null;
  readonly real: boolean;
  readonly key: string;
}

/** A light to stamp into the darkness layer: world px centre, radius px, tint. */
export interface ViewLight {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly tint: number;
}

const hex = (c: string): number => parseInt(c.slice(1), 16);
/** Lightens a colour halfway to white: lights tint the dark without going muddy where they overlap. */
const soft = (c: string): number => {
  const n = hex(c);
  const m = (v: number): number => Math.round(v + (255 - v) * 0.5);
  return (m((n >> 16) & 255) << 16) | (m((n >> 8) & 255) << 8) | m(n & 255);
};

export class ActorView {
  private readonly sprites = new Map<number, ActorSprite>();
  private readonly shots = new Map<number, Phaser.GameObjects.Image>();
  /** Shot trails (`SHOT_TRAILS`): seconds banked toward the next emission, and the emission count, per shot. */
  private readonly trails = new Map<number, { t: number; k: number }>();
  private pools: { x: number; y: number; r: number; tint: number; life: number; max: number }[] = [];
  private dark = 0;
  private t = 0;
  readonly lights: ViewLight[] = [];

  constructor(private readonly scene: Phaser.Scene, private readonly fx: Fx) {}

  /** Consumes the events the view cares about (glints, light pools, lights out). Call before `update`. */
  event(ev: SimEvent, actors: readonly ActorRecord[]): void {
    if (ev.kind === 'glint') {
      const a = actors.find((x) => x.uid === ev.actor);
      if (!a) return;
      const top = a.y * TS - a.hitbox.h;
      this.fx.star(Math.round(a.x * TS + a.facing * a.hitbox.w * 0.3), Math.round(top - 2), 5, 0xfff4c8, 0.22);
    } else if (ev.kind === 'light') {
      const max = ev.ticks / TICK_HZ;
      this.pools.push({ x: ev.x * TS, y: ev.y * TS, r: ev.radius * TS, tint: soft(ev.color), life: max, max });
    } else if (ev.kind === 'lightsOut') this.dark = ev.ticks / TICK_HZ;
  }

  private make(a: ActorRecord): ActorSprite {
    const sheetKey = a.view.sheet;
    const real = this.scene.textures.exists(sheetKey);
    const key = real ? sheetKey : placeholderSheet(this.scene, a.defId, sheetKey, Object.keys(a.view.anims));
    const sprite = this.scene.add.sprite(0, 0, key, 'idle/0').setOrigin(0.5, 1).setDepth(a.kind === 'boss' ? 61 : 60);
    const g = a.view.glow;
    const glow = g ? this.scene.add.image(0, 0, glowTexture(this.scene, Math.max(1, Math.round(g.radius)))).setTint(hex(g.color)).setBlendMode(Phaser.BlendModes.ADD).setDepth(100) : null;
    return { sprite, glow, real, key };
  }

  /** `alpha` is the render interpolation (pass 1 during hit-stop: the sim is frozen). */
  update(actors: readonly ActorRecord[], shots: readonly Projectile[], alpha: number, dt: number): void {
    this.t += dt;
    this.dark = Math.max(0, this.dark - dt);
    this.lights.length = 0;
    const seen = new Set<number>();
    for (const a of actors) {
      seen.add(a.uid);
      let s = this.sprites.get(a.uid);
      if (!s) {
        s = this.make(a);
        this.sprites.set(a.uid, s);
      }
      const x = Math.round((a.prevX + (a.x - a.prevX) * alpha) * TS);
      const feet = Math.round((a.prevY + (a.y - a.prevY) * alpha) * TS);
      const o = a.view.origin ?? { x: 0, y: 0 };
      s.sprite.setPosition(x + o.x * a.facing, feet + o.y).setFlipX(a.facing < 0);
      // The clip's frame: animTick × fps, looped or held on the last frame.
      const clip = a.view.anims[a.anim] ? a.anim : 'idle';
      const spec = a.view.anims[clip];
      const n = spec ? (typeof spec.frames === 'number' ? spec.frames : spec.frames.length) : 1;
      let f = spec ? Math.floor((a.animTick * spec.fps) / TICK_HZ) : 0;
      f = spec?.loop === false ? Math.min(f, n - 1) : f % Math.max(1, n);
      const name = `${clip}/${f}`;
      const tex = this.scene.textures.get(s.key);
      s.sprite.setFrame(tex.has(name) ? name : tex.has(`${clip}/0`) ? `${clip}/0` : 'idle/0');
      if (a.flash > 0) s.sprite.setTintFill(0xffffff);
      else s.sprite.clearTint();
      // The body fades out over the end of the death clip.
      s.sprite.setAlpha(a.dying > 0 ? Math.min(1, Math.ceil((a.dying / ACTORS.deathTicks) * 4) / 4 + 0.25) : 1);
      const top = feet - a.hitbox.h;
      if (s.glow) {
        const on = a.dying === 0;
        s.glow.setVisible(on).setPosition(x + Math.round(a.facing * a.hitbox.w * 0.2), Math.round(top + a.hitbox.h * 0.22));
      }
      const l = a.view.light;
      if (l && a.dying === 0 && this.dark <= 0) {
        const flick = l.flicker ? Math.floor(this.t * 9 + a.uid) % 3 - 1 : 0;
        this.lights.push({ x, y: Math.round(top + a.hitbox.h * 0.35), r: Math.round(l.radius * TS) + flick, tint: soft(l.color) });
      }
    }
    for (const [uid, s] of this.sprites) {
      if (seen.has(uid)) continue;
      s.sprite.destroy();
      s.glow?.destroy();
      this.sprites.delete(uid);
    }
    // Projectiles.
    const live = new Set<number>();
    for (const p of shots) {
      live.add(p.uid);
      let img = this.shots.get(p.uid);
      const atlas = SHOT_ATLAS[p.spec.sprite];
      const real = !!atlas && this.scene.textures.exists(atlas);
      if (!img) {
        img = (real ? this.scene.add.image(0, 0, atlas, 'fly/0') : this.scene.add.image(0, 0, projectileTexture(this.scene, p.spec.sprite))).setDepth(70);
        this.shots.set(p.uid, img);
      }
      if (real) img.setFrame(`fly/${Math.floor(this.t * 10) % 3}`);
      const x = Math.round((p.prevX + (p.x - p.prevX) * alpha) * TS);
      const y = Math.round((p.prevY + (p.y - p.prevY) * alpha) * TS);
      img.setPosition(x, y);
      const trail = SHOT_TRAILS[p.spec.sprite];
      if (trail && dt > 0) {
        const tr = this.trails.get(p.uid) ?? { t: trail.every, k: 0 };
        for (tr.t += dt; tr.t >= trail.every; tr.t -= trail.every) trail.fn(this.fx, x, y, (p.x - p.prevX) * TICK_HZ * TS, (p.y - p.prevY) * TICK_HZ * TS, tr.k++);
        this.trails.set(p.uid, tr);
      }
      if (p.spec.impactLight && this.dark <= 0) this.lights.push({ x, y, r: Math.round(TS * 1.75), tint: soft(p.spec.impactLight.color) });
    }
    for (const [uid, img] of this.shots) {
      if (live.has(uid)) continue;
      img.destroy();
      this.shots.delete(uid);
      this.trails.delete(uid);
    }
    // Light pools: full for most of their life, then shrinking in 2-px steps.
    this.pools = this.pools.filter((p) => (p.life -= dt) > 0);
    if (this.dark <= 0)
      for (const p of this.pools) {
        const k = Math.min(1, p.life / (p.max * 0.3));
        this.lights.push({ x: Math.round(p.x), y: Math.round(p.y), r: Math.max(2, Math.round((p.r * k) / 2) * 2), tint: p.tint });
      }
  }

  /** Stamps the lights into the darkness layer (screen space). `disc(r)` returns a light-disc texture key. */
  drawLights(rt: Phaser.GameObjects.RenderTexture, cam: Phaser.Cameras.Scene2D.Camera, disc: (r: number) => string): void {
    for (const l of this.lights) rt.draw(disc(l.r), Math.round(l.x - cam.scrollX - l.r), Math.round(l.y - cam.scrollY - l.r), 1, l.tint);
  }
}

// ---- VFX (DESIGN_BIBLE §13.6, §14.2), re-juiced by PARTICLES (P3-PX-T05): a kill pops, flings gibs that bounce and
// settle and lets a soul rise; the Monk's lantern shatters into six cyan motes; orbs burst into skipping embers; gold
// pops out as spinning coins that fly into Nil; a boss shatters into cards on an impact frame.
const PAL = { ink: 0x0d0a10, white: 0xffffff, glint: 0xfff4c8, cyan: 0xa8fff0, teal: 0x5fe3d2, amber: 0xf0a33a, amberHi: 0xffd98a, brass: 0xc26a1e, gilt: 0xe6c27a, violet: 0xb48cf0 };
/** Gibs: an enemy's dark body catching the light, and a pale puff of its passing. */
const GIBS = [0x8f8aa8, 0x3e3a48, 0x2b2834] as const;
const POOF = [0xb9b1a8, 0x8f8aa8, 0x3e3a48] as const;

registerVfx('enemy', (fx, x, y) => {
  fx.star(x, y, 6, PAL.white, 0.1);
  fx.ring(x, y, 3, 18, PAL.glint, 0.2);
  chips(fx, x, y, 10, GIBS, 1.1);
  fx.burst(x, y, { n: 10, ramp: RAMP.steel, speed: [90, 210], life: [0.12, 0.26], drag: 6, streak: 0.022, glow: 1 });
  puff(fx, x, y + 2, 0, -10, 2, 6, 0.5, POOF);
  motes(fx, x, y - 4, 5, RAMP.bone, 34, 5);
  fx.light(x, y, 40, 0xfff4c8, 0.22);
  fx.juice.rumble(0.35, 0.45, 90);
});
registerVfx('enemy.lantern-monk', (fx, x, y) => {
  // The lantern shatters into 6 cyan motes that drift up; brass and crystal chips fall, bounce and settle.
  fx.burst(x, y - 6, { n: 6, ramp: RAMP.cyan, speed: [10, 26], angle: -Math.PI / 2, spread: Math.PI * 0.9, life: [1.1, 1.6], g: -14, drag: 1.5, shape: 'mote', glow: 1, flicker: 5, jitter: 4 });
  chips(fx, x, y, 12, [PAL.amberHi, PAL.brass, 0x6a3a14], 1);
  chips(fx, x, y - 6, 6, RAMP.cyan, 0.8, -Math.PI / 2, Math.PI * 1.3, false);
  fx.star(x, y - 6, 6, PAL.amberHi, 0.12);
  fx.ring(x, y - 6, 3, 20, PAL.cyan, 0.25);
  fx.light(x, y - 6, 56, 0xc8fff6, 0.4);
  fx.juice.rumble(0.4, 0.5, 110);
});
/** Built projectile atlases by `ProjectileSpec.sprite` (frames `fly/0..2`); others use the generated texture. */
const SHOT_ATLAS: Record<string, string> = { 'lantern-monk-orb': 'core-lantern-orb', 'clubs-mossback-shell': 'proj-clubs-mossback-shell' };

registerVfx('proj', (fx, x, y) => {
  fx.burst(x, y, { n: 8, ramp: RAMP.heat, cool: 0.3, speed: [30, 90], life: [0.15, 0.35], drag: 3, glow: 1 });
  fx.light(x, y, 24, 0xffe0a8, 0.15);
});
registerVfx('proj.lantern-monk-orb', (fx, x, y) => {
  fx.ring(x, y, 2, 14, PAL.amberHi, 0.25);
  fx.burst(x, y, { n: 14, ramp: RAMP.ember, speed: [30, 100], angle: -Math.PI / 2, spread: Math.PI * 1.4, life: [0.3, 0.6], g: 300, drag: 1.5, bounce: 0.35, glow: 1, flicker: 8, sizes: [[1, 1], [2, 1]] });
  fx.light(x, y, 36, 0xffd98a, 0.3);
});
registerVfx('gold.pop', (fx, x, y, n) => coins(fx, x, y, Math.max(1, Math.min(12, Math.round(n)))));
registerVfx('boss', (fx, x, y) => {
  for (let i = 0; i < 5; i++) fx.card(x + (i - 2) * 9, y + ((i * 7) % 5) - 4);
  fx.shock(x, y, 130, PAL.gilt, 0.6, 340);
  fx.ring(x, y, 4, 70, PAL.glint, 0.5, 2);
  fx.lines(x, y, 18, 12, 110, PAL.glint, 0.32);
  confetti(fx, x, y, 44, 1.3);
  chips(fx, x, y, 16, GIBS, 1.4);
  motes(fx, x, y, 20, RAMP.gilt, 40, 20);
  fx.burst(x, y, { n: 30, ramp: RAMP.gilt, speed: [90, 240], life: [0.3, 0.7], drag: 2.5, streak: 0.025, glow: 1 });
  fx.light(x, y, 170, 0xfff4c8, 0.8);
  fx.juice.impact(3);
  fx.juice.flash(0xfff4c8, 0.35, 3);
  fx.juice.kick(0, 4);
  fx.juice.rumble(1, 1, 650);
  fx.juice.rumble(0.45, 0.3, 500, 650);
});
