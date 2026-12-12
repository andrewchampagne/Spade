/**
 * The Void's room runtime (VOID stream). The stage actor's `void.arena.install` beat (`../hazards.ts`) calls
 * `installVoidRoom`: it reads the level from the scene's start data (`scene.sys.settings.data.sim`), paints the card's
 * sky (`sky.view.ts`: far, mid and near planes, light shafts), lights its eyes, candles and stars, attaches the post
 * shader (`pipeline.view.ts`; off with `?nofx`), drifts small cards through the air, keeps motes and embers rising, and
 * for GOD runs the fiery void (`inferno.view.ts`: the endless fire, its watchers, the swallowed deck) and the fight's view
 * (`god.view.ts`). It ticks on POST_UPDATE until the scene's SHUTDOWN. It reads the sim;
 * it never writes it. Influences: Hollow Knight's faint colossi, Terraria's layered starry skies, Hades' rim light.
 */
import Phaser from 'phaser';
import type { LevelSim } from '../../../sim/level/sim.ts';
import { store } from '../../../ui/store.ts';
import { motes, type Fx } from '../../../phaser/vfx.ts';
import { VOID } from '../../palettes.ts';
import type { GodState } from '../god.ts';
import { SUB } from '../../../sim/platformer/collide.ts';
import { ARENA_X0, ARENA_X1 } from '../spec.ts';
import { BishopFightView } from './bishop.view.ts';
import { Cosmos } from './cosmos.view.ts';
import { CultistFightView } from './cultist.view.ts';
import type { FightView } from './fight.view.ts';
import { GodFightView } from './god.view.ts';
import { HorrorFightView } from './horror.view.ts';
import { Inferno } from './inferno.view.ts';
import { glowTexture, hex, Pix } from './paint.view.ts';
import { unframe, type Unframed } from './frame.view.ts';
import { attachVoidPass, detachVoidPass, type VoidPipeline } from './pipeline.view.ts';
import { paintFar, paintMid, paintNear, paintRays, type Plane, type SkyKind, type SkyLight } from './sky.view.ts';

const NOFX = typeof location !== 'undefined' && new URLSearchParams(location.search).has('nofx');
const reduced = (): boolean => !!store.settings.value.reducedMotion;

const R = VOID.ramps;
const V = R['void']!.map(hex);
const GD = R['goldEdge']!.map(hex);
const F = R['voidFire']!.map(hex);
const BONE = R['bone']!.map(hex);
const BLOOD = R['blood']!.map(hex);
const WHITE = 0xffffff;

/** The card ids this runtime dresses. */
const KIND: Readonly<Record<string, SkyKind>> = { GOD: 'god', 'V-BISHOP': 'bishop', 'V-CULTIST': 'cultist', 'V-HORROR': 'horror' };

interface Look {
  readonly tint: [number, number, number];
  readonly sat: number;
  readonly contrast: number;
  readonly vig: number;
  readonly bloom: number;
  /** The view's edges waver (whole pixels). */
  readonly shimmer: number;
  /** The rising motes' ramp, hot → cold. */
  readonly motes: readonly number[];
  /** Motes per second. */
  readonly rate: number;
  /** The god-rays out of the sky's heart: strength and tint. */
  readonly rays: number;
  readonly rayTint: [number, number, number];
}

/** Each card's grade and air. */
const LOOK: Readonly<Record<SkyKind, Look>> = {
  god: { tint: [1.0, 0.97, 1.05], sat: 1.1, contrast: 1.08, vig: 0.6, bloom: 0.9, shimmer: 1, motes: [WHITE, F[2]!, F[1]!, V[4]!], rate: 16, rays: 1.1, rayTint: [1, 0.8, 0.42] },
  bishop: { tint: [1.04, 1.0, 0.95], sat: 1.0, contrast: 1.06, vig: 0.55, bloom: 0.75, shimmer: 0.6, motes: [GD[2]!, GD[1]!, GD[0]!], rate: 9, rays: 1, rayTint: [1, 0.86, 0.55] },
  cultist: { tint: [1.06, 0.95, 0.97], sat: 1.05, contrast: 1.08, vig: 0.6, bloom: 0.75, shimmer: 0.6, motes: [WHITE, BLOOD[1]!, BLOOD[0]!], rate: 10, rays: 0.9, rayTint: [1, 0.4, 0.38] },
  horror: { tint: [0.98, 0.97, 1.05], sat: 1.0, contrast: 1.1, vig: 0.65, bloom: 0.7, shimmer: 1, motes: [WHITE, F[2]!, F[1]!], rate: 9, rays: 0.9, rayTint: [0.78, 0.55, 1] },
};

/** The sky's planes: size (px), scroll factor and depth (all behind the backwall, 30). */
const PLANES: readonly { readonly paint: (k: SkyKind, w: number, h: number) => Plane; readonly w: number; readonly h: number; readonly f: number; readonly depth: number }[] = [
  { paint: paintFar, w: 704, h: 416, f: 0.04, depth: 2 },
  { paint: paintMid, w: 736, h: 448, f: 0.12, depth: 8 },
  { paint: paintNear, w: 832, h: 528, f: 0.32, depth: 14 },
];

/** Eases `v` toward `to` at `rate` per second. */
const ease = (v: number, to: number, rate: number, dt: number): number => v + (to - v) * (1 - Math.exp(-rate * dt));

// ---- drifting cards ------------------------------------------------------------------------------------------------

/** Three frames of a small card turning over: face, edge, back (5×7, 1×7, 5×7). */
function driftFrames(scene: Phaser.Scene, kind: SkyKind): readonly [string, string, string] {
  const face = new Pix(5, 7);
  face.rect(0, 0, 5, 7, GD[0]!);
  face.rect(1, 1, 3, 5, BONE[2]!);
  const pip = kind === 'cultist' ? BLOOD[1]! : V[0]!;
  face.set(2, 2, pip);
  face.rect(1, 3, 3, 1, pip);
  face.set(2, 4, pip);
  const edge = new Pix(1, 7);
  edge.rect(0, 0, 1, 7, GD[1]!);
  const back = new Pix(5, 7);
  back.rect(0, 0, 5, 7, GD[0]!);
  back.rect(1, 1, 3, 5, V[3]!);
  back.set(2, 3, GD[1]!);
  return [face.texture(scene, 'void-drift-face'), edge.texture(scene, 'void-drift-edge'), back.texture(scene, 'void-drift-back')];
}

interface Drift {
  readonly img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  readonly vx: number;
  readonly vy: number;
  readonly f: number;
  readonly spin: number;
  phase: number;
}

// ---- the room ------------------------------------------------------------------------------------------------------

interface Glow {
  readonly img: Phaser.GameObjects.Image;
  readonly light: SkyLight;
  readonly base: number;
  readonly seed: number;
}

class VoidRoom {
  readonly kind: SkyKind;
  readonly look: Look;
  private readonly objs: Phaser.GameObjects.GameObject[] = [];
  private readonly glows: Glow[] = [];
  private readonly drifts: Drift[] = [];
  private readonly rays: Phaser.GameObjects.Image;
  private readonly ripples: { x: number; y: number; age: number; life: number; amp: number }[] = [];
  readonly fight: FightView | null;
  /** GOD: the fiery void behind everything (replaces the far plane and the shafts while its shader runs). */
  private readonly inferno: Inferno | null;
  /** The chambers: the cosmos (galaxy, eclipse, black hole) behind everything (replaces the far plane and the shafts). */
  private readonly cosmos: Cosmos | null;
  /** The chamber boss's casts brighten the sky's heart (eased 0…1). */
  private cast = 0;
  /** The card border, gone (the user, 2026-12-12): the frame hidden, the slab band drawn. */
  private readonly unframed: Unframed;
  private lastStage = '';
  private t = 0;
  private moteDebt = 0;
  private chroma = 0;
  private flash = 0;
  private flashColor: [number, number, number] = [1, 1, 1];
  /** Eased: the eyes flare while he casts; 1 once he has fallen. */
  private flare = 0;
  private fallen = 0;
  private blinkAt = 3;
  dead = false;

  constructor(readonly scene: Phaser.Scene, readonly sim: LevelSim, readonly fx: Fx, kind: SkyKind, readonly pass: VoidPipeline | null) {
    this.kind = kind;
    this.look = LOOK[kind];
    const worldW = sim.level.w * 16;
    const worldH = sim.level.h * 16;
    const mid = { x: (worldW - 640) / 2, y: (worldH - 360) / 2 };
    const glowKey = glowTexture(scene);
    this.unframed = unframe(scene, sim, 'void-tiles', kind === 'god', glowKey, { glow: V[4]!, gold: GD[0]!, goldLit: GD[1]!, marble: BONE[1]!, shade: BONE[0]!, gem: F[2]!, ink: V[0]! });
    this.inferno = kind === 'god' ? new Inferno(scene, !NOFX, reduced, { w: worldW, h: worldH }) : null;
    const fire = !!this.inferno?.pipe;
    this.cosmos = kind !== 'god' ? new Cosmos(scene, kind, !NOFX, reduced, { w: worldW, h: worldH }, { x0: ARENA_X0 * 16, x1: ARENA_X1 * 16 }) : null;
    const cosmos = !!this.cosmos?.pipe;
    PLANES.forEach((pl, i) => {
      // The fire (GOD) or the cosmos (the chambers) takes the far plane's place.
      if ((fire || cosmos) && i === 0) return;
      const plane = pl.paint(kind, pl.w, pl.h);
      const key = `void-sky-${i}`;
      plane.pix.texture(scene, key);
      const cx = 320 + mid.x * pl.f;
      const cy = 180 + mid.y * pl.f;
      this.objs.push(scene.add.image(Math.round(cx), Math.round(cy), key).setOrigin(0.5).setScrollFactor(pl.f).setDepth(pl.depth));
      for (const l of plane.lights) {
        const x = Math.round(cx - pl.w / 2 + l.x);
        const y = Math.round(cy - pl.h / 2 + l.y);
        // Faint, and just above its own plane (behind the backwall, the actors and Nil): the colossus watches; the
        // fight in front stays the brightest thing on screen, and dark bodies (the Cultist) never wash out under it.
        const base = l.kind === 'eye' ? 0.3 : l.kind === 'candle' ? 0.45 : 0.3;
        const size = Math.round(l.size * (l.kind === 'eye' ? 1.3 : 2));
        const img = scene.add.image(x, y, glowKey).setDisplaySize(size, size).setTint(l.color).setAlpha(base).setBlendMode(Phaser.BlendModes.ADD).setScrollFactor(pl.f).setDepth(pl.depth + 1);
        this.objs.push(img);
        this.glows.push({ img, light: l, base, seed: (x * 31 + y * 17) % 97 });
      }
    });
    const rays = paintRays(kind, 736, 448);
    rays.texture(scene, 'void-sky-rays');
    this.rays = scene.add.image(Math.round(320 + mid.x * 0.08), Math.round(180 + mid.y * 0.08), 'void-sky-rays').setOrigin(0.5).setScrollFactor(0.08).setDepth(5).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.5).setVisible(!fire && !cosmos);
    this.objs.push(this.rays);
    // Small cards drifting down through the air between the sky and the terrain, turning over as they fall.
    const frames = driftFrames(scene, kind);
    for (let i = 0; i < 16; i++) {
      const f = i < 10 ? 0.55 : 0.8;
      const img = scene.add.image(0, 0, frames[0]).setScrollFactor(0).setDepth(i < 10 ? 18 : 24).setAlpha(i < 10 ? 0.55 : 0.85);
      this.objs.push(img);
      this.drifts.push({ img, x: Math.random() * 680 - 20, y: Math.random() * 400 - 20, vx: 3 + Math.random() * 6, vy: 6 + Math.random() * 9 * f, f, spin: 0.25 + Math.random() * 0.5, phase: Math.random() * 6.28 });
    }
    const p = pass;
    if (p) {
      p.tint = [...this.look.tint];
      p.sat = this.look.sat;
      p.contrast = this.look.contrast;
      p.vig = this.look.vig;
      p.vigColor = [0.02, 0.008, 0.04];
      p.bloom = this.look.bloom;
    }
    const live = (): Fx | null => (this.dead ? null : this.fx);
    this.fight =
      kind === 'god' ? new GodFightView(scene, sim, live, reduced, !NOFX)
      : kind === 'bishop' ? new BishopFightView(scene, sim, live, reduced, !NOFX)
      : kind === 'cultist' ? new CultistFightView(scene, sim, live, reduced, !NOFX)
      : kind === 'horror' ? new HorrorFightView(scene, sim, live, reduced, !NOFX)
      : null;
  }

  /** The God, if he is here. */
  private god(): { a: LevelSim['state']['actors'][number]; s: GodState } | null {
    const a = this.sim.state.actors.find((x) => x.defId === 'god' && !x.dead);
    return a ? { a, s: a.state as GodState } : null;
  }

  update(dt: number, cam: Phaser.Cameras.Scene2D.Camera): void {
    this.t += dt;
    const calm = reduced();
    const god = this.god();
    // The colossus's eyes flare while he winds up; they close for good once he has fallen.
    const casting = !!god && (god.a.stage === 'windup' || god.s.open);
    this.flare = ease(this.flare, casting ? 1 : 0, 4, dt);
    if (this.fallen > 0) this.fallen = Math.min(1, this.fallen + dt * 0.4);
    this.blinkAt -= dt;
    if (this.blinkAt < -0.14) this.blinkAt = 4 + Math.random() * 5;
    const shut = this.blinkAt < 0 && !calm;
    for (const g of this.glows) {
      let a = g.base;
      if (g.light.kind === 'eye') a = shut ? 0.03 : g.base * (1 + this.flare * 0.6) * (1 - this.fallen);
      else if (g.light.kind === 'candle') a = g.base * (0.78 + 0.22 * Math.sin(this.t * (7 + (g.seed % 5)) + g.seed) * (calm ? 0 : 1));
      else a = g.base * (0.55 + 0.45 * Math.sin(this.t * (0.8 + (g.seed % 7) * 0.2) + g.seed));
      g.img.setAlpha(Math.max(0, Math.min(1, a)));
    }
    this.rays.setAlpha(0.42 + 0.12 * Math.sin(this.t * 0.35) + this.flare * 0.15);
    // Drifting cards: screen-space with their own parallax, wrapping round the view; three frames fake the turn.
    for (const d of this.drifts) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.phase += d.spin * dt * Math.PI * 2;
      const sx = ((((d.x - cam.scrollX * d.f) % 680) + 680) % 680) - 20;
      const sy = ((((d.y - cam.scrollY * d.f) % 400) + 400) % 400) - 20;
      const c = Math.cos(d.phase);
      d.img.setTexture(c > 0.4 ? 'void-drift-face' : c < -0.4 ? 'void-drift-back' : 'void-drift-edge');
      d.img.setPosition(Math.round(sx), Math.round(sy));
    }
    // Motes rising through the view; for GOD, embers lifting from the abyss under the table too.
    this.moteDebt += dt * this.look.rate * (calm ? 0.5 : 1);
    while (this.moteDebt >= 1) {
      this.moteDebt -= 1;
      const x = cam.scrollX + Math.random() * 640;
      const y = cam.scrollY + 40 + Math.random() * 330;
      motes(this.fx, x, y, 1, this.look.motes, 12 + Math.random() * 16, 2);
    }
    if (this.kind === 'god' && Math.random() < dt * 10) {
      this.fx.burst(cam.scrollX + Math.random() * 640, cam.scrollY + 366, { n: 1, ramp: [WHITE, F[2]!, F[1]!, V[4]!], speed: [20, 50], angle: -Math.PI / 2, spread: 0.5, life: [1.6, 2.6], g: -10, drag: 0.4, shape: 'mote', glow: 1, flicker: 5, wobble: 2 });
    }
    // The post pass: breathing vignette, shimmer, ripples, chroma, flash.
    const p = this.pass;
    if (p) {
      p.time = this.t;
      this.chroma = Math.max(0, this.chroma - dt * 10);
      this.flash = Math.max(0, this.flash - dt * 2.2);
      p.chroma = calm ? 0 : Math.round(this.chroma);
      p.shimmer = calm ? 0 : this.look.shimmer;
      const warn = god && god.s.warn > 0 ? 1 : 0;
      p.vig = this.look.vig + Math.sin(this.t * 0.6) * 0.05 + warn * 0.12 * (0.5 + 0.5 * Math.sin(this.t * 14)) - this.fallen * 0.25;
      p.bloom = this.look.bloom + this.flare * 0.35 + this.fallen * 0.4;
      p.flash = [...this.flashColor, Math.min(0.5, this.flash)];
      // The heavier pass: rays out of the sky's heart (brighter while the boss casts), sparkle, the edge fringe, and for
      // the black hole its lens.
      const heart = this.cosmos?.heart(cam) ?? this.inferno?.heart() ?? null;
      if (heart) {
        p.light = [heart[0] / 640, heart[1] / 360];
        p.rays = this.look.rays * (1 + this.cast * 0.5 + this.flare * 0.5);
        p.rayTint = [...this.look.rayTint];
      } else p.rays = 0;
      p.sparkle = calm ? 0.3 : 0.55 + 0.15 * Math.sin(this.t * 2.3);
      p.edge = calm ? 0 : 0.9;
      p.lens = this.kind === 'horror' && heart ? [heart[0] / 640, heart[1] / 360, calm ? 0 : 2] : [0, 0, 0];
      for (const r of this.ripples) r.age += dt;
      for (let i = this.ripples.length - 1; i >= 0; i--) if (this.ripples[i]!.age >= this.ripples[i]!.life) this.ripples.splice(i, 1);
      for (let i = 0; i < 3; i++) {
        const r = this.ripples[this.ripples.length - 1 - i];
        p.ripples[i] = r ? [(r.x - cam.scrollX) / 640, (r.y - cam.scrollY) / 360, (r.age / r.life) * 1.4, r.amp * (1 - r.age / r.life) * (calm ? 0.4 : 1)] : [0, 0, 0, 0];
      }
    }
    if (this.inferno) {
      const p = this.sim.state.player;
      const roarNow = god?.a.stage === 'roar';
      if (roarNow && this.lastStage !== 'roar') this.inferno.beat('roar');
      this.lastStage = god?.a.stage ?? '';
      const erupting = this.sim.state.actors.some((x) => (x.defId === 'god-hellfire' || x.defId === 'god-hellfire-down') && !x.dead);
      this.inferno.update(dt, cam, {
        casting: !!god && god.a.stage === 'windup',
        roaring: erupting || !!god?.s.open,
        struck: !!god && god.a.flash > 0,
        phase: god?.s.phase ?? 1,
        fallen: this.fallen,
        nilX: ((p.x + p.w / 2) / SUB) * 16 - cam.scrollX,
        nilY: ((p.y + p.h / 2) / SUB) * 16 - cam.scrollY,
      });
    }
    if (this.cosmos) {
      const boss = this.sim.state.actors.find((x) => (x.defId === 'v-bishop' || x.defId === 'v-cultist' || x.defId === 'v-horror') && !x.dead);
      this.cast = ease(this.cast, boss?.stage === 'windup' ? 1 : 0, 3, dt);
      this.cosmos.update(dt, cam, this.cast);
    }
    this.fight?.update(this.t, dt, cam);
  }

  /** A beat from the God (`void.god.*`) at world px. */
  beat(kind: string, x: number, y: number): void {
    if (kind === 'flip') {
      this.ripples.push({ x, y: y - 60, age: 0, life: 1.3, amp: 5 });
      this.chroma = 3;
      this.flashColor = [1, 0.94, 0.8];
      this.flash = 0.22;
      this.fx.juice.trauma(0.35);
    } else if (kind === 'deal') {
      this.ripples.push({ x, y: y - 60, age: 0, life: 1.6, amp: 6 });
      this.chroma = 2;
      this.flashColor = [0.75, 0.45, 1];
      this.flash = 0.18;
    } else if (kind === 'ward') this.chroma = Math.max(this.chroma, 1.5);
    else if (kind === 'blink') {
      this.ripples.push({ x, y: y - 80, age: 0, life: 0.6, amp: 3 });
      this.chroma = Math.max(this.chroma, 1.2);
    }
    else if (kind === 'fall') {
      this.ripples.push({ x, y: y - 60, age: 0, life: 2.2, amp: 7 });
      this.chroma = 4;
      this.flashColor = [1, 0.97, 0.9];
      this.flash = 0.5;
      this.fallen = 0.001;
    }
    else if (kind.startsWith('chamber.')) this.chamberBeat(kind.slice(8), x, y);
    this.inferno?.beat(kind);
    this.fight?.beat(kind, x, y);
  }

  /** A chamber boss's beat (`void.chamber.*`, `../beat.ts`): the room's light answers it. */
  private chamberBeat(kind: string, x: number, y: number): void {
    if (kind === 'tell') this.chroma = Math.max(this.chroma, 0.8);
    else if (kind === 'strike') {
      this.chroma = Math.max(this.chroma, 1.4);
      this.flashColor = [1, 0.95, 0.85];
      this.flash = Math.max(this.flash, 0.08);
    } else if (kind === 'slam') {
      this.ripples.push({ x, y, age: 0, life: 1.1, amp: 4 });
      this.chroma = Math.max(this.chroma, 2);
    } else if (kind === 'begin' || kind === 'won') {
      this.ripples.push({ x, y, age: 0, life: 1.5, amp: 5 });
      this.chroma = 2.5;
      this.flashColor = kind === 'won' ? [1, 0.96, 0.85] : [0.85, 0.6, 1];
      this.flash = 0.22;
    } else if (kind === 'roar') {
      this.ripples.push({ x, y, age: 0, life: 1.4, amp: 6 });
      this.chroma = 3;
      this.flashColor = [1, 0.5, 0.6];
      this.flash = 0.2;
    } else if (kind === 'defeat') {
      this.ripples.push({ x, y, age: 0, life: 2, amp: 7 });
      this.chroma = 4;
      this.flashColor = [1, 0.97, 0.9];
      this.flash = 0.45;
    }
  }

  /** A one-shot from the chamber boss's brain (`void.<boss>.<id>`) for its fight view. */
  event(id: string, x: number, y: number, dir: number): void {
    this.fight?.event?.(id, x, y, dir);
  }

  destroy(): void {
    this.dead = true;
    this.fight?.destroy();
    this.inferno?.destroy();
    this.cosmos?.destroy();
    this.unframed.destroy();
    for (const o of this.objs) o.destroy();
  }
}

let active: VoidRoom | null = null;

/** Builds the room for the scene's level (once per scene; later install beats are no-ops). */
export function installVoidRoom(scene: Phaser.Scene, fx: Fx): void {
  if (active && active.scene === scene && !active.dead) return;
  const sim = (scene.sys.settings.data as { sim?: LevelSim } | undefined)?.sim;
  const kind = sim ? KIND[sim.level.card.id] : undefined;
  if (!sim || !kind) return;
  const cam = scene.cameras.main;
  const pass = NOFX ? null : attachVoidPass(scene, cam);
  let room: VoidRoom;
  try {
    room = new VoidRoom(scene, sim, fx, kind, pass);
  } catch (e) {
    console.warn('[void] room failed to build; playing without it:', e);
    detachVoidPass(cam);
    return;
  }
  const tick = (_time: number, delta: number): void => room.update(Math.min(0.1, delta / 1000), scene.cameras.main);
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, tick);
  // Dev only: the console reaches the live sim and room (`__VOID__.sim.state.actors`) to step the fight to a beat.
  if (import.meta.env.DEV) (globalThis as Record<string, unknown>)['__VOID__'] = { sim, room };
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.POST_UPDATE, tick);
    try {
      room.destroy();
    } catch {
      /* already torn down with the scene */
    }
    detachVoidPass(cam);
    if (active === room) active = null;
  });
  active = room;
}

/** A chamber boss's one-shot (`void.<boss>.<id>`) at world px, for the scene's room (ignored before it is installed). */
export function voidEvent(scene: Phaser.Scene, id: string, x: number, y: number, dir: number): void {
  if (active && active.scene === scene && !active.dead) active.event(id, x, y, dir);
}

/** A God beat at world px, for the scene's room (ignored before it is installed). */
export function voidBeat(scene: Phaser.Scene, kind: string, x: number, y: number): void {
  if (active && active.scene === scene && !active.dead) active.beat(kind, x, y);
}
