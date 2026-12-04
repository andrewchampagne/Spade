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
import { registerVfx, type Fx } from './vfx.ts';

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
      if (p.spec.impactLight && this.dark <= 0) this.lights.push({ x, y, r: Math.round(TS * 1.75), tint: soft(p.spec.impactLight.color) });
    }
    for (const [uid, img] of this.shots) {
      if (live.has(uid)) continue;
      img.destroy();
      this.shots.delete(uid);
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

// ---- VFX (DESIGN_BIBLE §13.6, §14.2): enemy deaths, the Monk's six cyan motes, orb impacts, gold, the boss shatter.
const PAL = { ink: 0x0d0a10, white: 0xffffff, glint: 0xfff4c8, cyan: 0xa8fff0, teal: 0x5fe3d2, amber: 0xf0a33a, amberHi: 0xffd98a, brass: 0xc26a1e, gilt: 0xe6c27a, violet: 0xb48cf0 };

registerVfx('enemy', (fx, x, y) => {
  fx.star(x, y, 4, PAL.white, 0.1);
  fx.burst(x, y, { n: 16, colors: [PAL.ink, PAL.white, PAL.glint], speed: [40, 120], life: [0.25, 0.5], g: 220, drag: 1, sizes: [[2, 2], [1, 1], [2, 1]] });
});
registerVfx('enemy.lantern-monk', (fx, x, y) => {
  // The lantern shatters into 6 cyan motes that drift up; brass and crystal chips fall.
  fx.burst(x, y - 6, { n: 6, colors: [PAL.cyan, PAL.teal], speed: [10, 26], angle: -Math.PI / 2, spread: Math.PI * 0.9, life: [0.9, 1.4], g: -14, drag: 1.5, sizes: [[2, 2]], jitter: 4 });
  fx.burst(x, y, { n: 14, colors: [PAL.brass, PAL.amber, PAL.violet], speed: [40, 110], angle: -Math.PI / 2, spread: Math.PI * 1.2, life: [0.3, 0.6], g: 300, drag: 1, sizes: [[2, 1], [1, 1]] });
  fx.star(x, y - 6, 5, PAL.amberHi, 0.12);
});
/** Built projectile atlases by `ProjectileSpec.sprite` (frames `fly/0..2`); others use the generated texture. */
const SHOT_ATLAS: Record<string, string> = { 'lantern-monk-orb': 'core-lantern-orb' };

registerVfx('proj', (fx, x, y) => fx.burst(x, y, { n: 8, colors: [PAL.glint, PAL.amber], speed: [30, 80], life: [0.1, 0.25], drag: 3 }));
registerVfx('proj.lantern-monk-orb', (fx, x, y) => {
  fx.ring(x, y, 2, 14, PAL.amberHi, 0.25);
  fx.burst(x, y, { n: 14, colors: [PAL.amberHi, PAL.amber, PAL.white], speed: [30, 90], angle: -Math.PI / 2, spread: Math.PI * 1.4, life: [0.2, 0.45], g: 160, drag: 2, sizes: [[1, 1], [2, 1]] });
});
registerVfx('gold.pop', (fx, x, y, n) =>
  fx.burst(x, y, { n: 3 + Math.min(6, n), colors: [PAL.gilt, PAL.amberHi], speed: [40, 80], angle: -Math.PI / 2, spread: 1.2, life: [0.3, 0.5], g: 260, sizes: [[2, 2]] }),
);
registerVfx('boss', (fx, x, y) => {
  for (let i = 0; i < 5; i++) fx.card(x + (i - 2) * 9, y + ((i * 7) % 5) - 4);
  fx.ring(x, y, 4, 40, PAL.gilt, 0.5);
  fx.burst(x, y, { n: 40, colors: [PAL.gilt, PAL.glint, PAL.ink, PAL.white], speed: [60, 180], life: [0.4, 0.9], g: 180, drag: 1, sizes: [[2, 2], [2, 1], [1, 2]] });
});
