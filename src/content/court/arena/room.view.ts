/**
 * The King room runtime (ARENAS stream). `installRoom(scene)` is called by the `court.arena.install` beat (the stage
 * manager's, `stage.ts`): it reads the level from the scene's own start data (`scene.sys.settings.data.sim`), builds the
 * room for that card id (`kc.view.ts`, `ks.view.ts`, `kd.view.ts`), attaches the post shader, and ticks on the scene's
 * POST_UPDATE (after the camera is placed) until its SHUTDOWN. Boss beats (`beats.ts`) arrive through `roomBeat`; the
 * runtime turns them into shared reactions (ripples, a chromatic kick, the phase mood) and forwards them to the room.
 * It only reads the sim and the display list; it never writes either.
 */
import Phaser from 'phaser';
import type { LevelSim } from '../../../sim/level/sim.ts';
import { store } from '../../../ui/store.ts';
import type { BeatKind } from '../beats.ts';
import { COURT_FX } from './fx.view.ts';
import { glowTexture, Pix } from './paint.view.ts';
import { attachCourtPass, detachCourtPass, type CourtPipeline } from './pipeline.view.ts';

/** The fight's mood, eased every frame: rooms read it to dim, flare and shift colour. */
export interface Mood {
  /** 1–3 (the boss's phase, from the `roar` beat). */
  phase: number;
  /** 0 = lit as built; 1 = the room has gone dark but for the boss (phase-2 dousing). Eased. */
  dark: number;
  /** Pulses to 1 on a beat and decays: light flares. */
  energy: number;
  /** 1 once the boss has fallen (the light collapses, then blooms). */
  fallen: number;
}

/** What a room builder gets. */
export interface RoomEnv {
  readonly scene: Phaser.Scene;
  readonly sim: LevelSim;
  /** World size in px and the camera's mid-scroll (layers centre on it). */
  readonly worldW: number;
  readonly worldH: number;
  readonly mid: { x: number; y: number };
  readonly pass: CourtPipeline | null;
  readonly mood: Mood;
  /** The boss's feet position in world px and hitbox height, or null before it exists. */
  boss(): { x: number; y: number; h: number } | null;
  /** Adds a parallax layer (scroll factor `f`; 1 = locked to the terrain) from a painted Pix, behind the terrain unless `depth` says otherwise. */
  layer(key: string, pix: Pix, f: number, depth: number, blend?: Phaser.BlendModes): Phaser.GameObjects.Image;
  /** A smooth additive light at a world position. */
  light(color: number, size: number, x: number, y: number, alpha?: number, depth?: number): Phaser.GameObjects.Image;
}

/** A live room. */
export interface RoomLive {
  update(t: number, dt: number, cam: Phaser.Cameras.Scene2D.Camera): void;
  beat?(kind: BeatKind, x: number, y: number, s: number): void;
  destroy(): void;
}
export type RoomBuilder = (env: RoomEnv) => RoomLive;

const builders = new Map<string, RoomBuilder>();
/** Registers a room by its card id. */
export const registerRoom = (cardId: string, b: RoomBuilder): void => void builders.set(cardId, b);

interface Active {
  readonly scene: Phaser.Scene;
  live: RoomLive;
  readonly pass: CourtPipeline | null;
  readonly mood: Mood;
  readonly ripples: { x: number; y: number; age: number; life: number; amp: number }[];
  chroma: number;
  vigPulse: number;
  dead: boolean;
  t: number;
  readonly off: () => void;
}
let active: Active | null = null;

/** Eases `v` toward `to` at `rate` per second. */
export const ease = (v: number, to: number, rate: number, dt: number): number => v + (to - v) * (1 - Math.exp(-rate * dt));

const reduced = (): boolean => !!store.settings.value.reducedMotion;

/** The boss, read from the sim's actor list (a read-only look; feet position in world px and its hitbox height). */
function bossFinder(sim: LevelSim): RoomEnv['boss'] {
  return () => {
    const a = sim.state.actors.find((x) => x.kind === 'boss' && !x.dead);
    return a ? { x: a.x * 16, y: a.y * 16, h: a.hitbox.h } : null;
  };
}

/** Builds and attaches the room for the scene's level (once per scene). */
export function installRoom(scene: Phaser.Scene): void {
  if (active && active.scene === scene && !active.dead) return;
  const sim = (scene.sys.settings.data as { sim?: LevelSim } | undefined)?.sim;
  const build = sim ? builders.get(sim.level.card.id) : undefined;
  if (!sim || !build) return;
  const cam = scene.cameras.main;
  const pass = COURT_FX.shaders ? attachCourtPass(scene, cam) : null;
  const worldW = sim.level.w * 16;
  const worldH = sim.level.h * 16;
  const mid = { x: (worldW - 640) / 2, y: (worldH - 360) / 2 };
  const mood: Mood = { phase: 1, dark: 0, energy: 0, fallen: 0 };
  const env: RoomEnv = {
    scene, sim, worldW, worldH, mid, pass, mood,
    boss: bossFinder(sim),
    layer(key, pix, f, depth, blend) {
      pix.texture(scene, key);
      const img = scene.add.image(320 + mid.x * f, 180 + mid.y * f, key).setOrigin(0.5).setScrollFactor(f).setDepth(depth);
      if (blend !== undefined) img.setBlendMode(blend);
      return img;
    },
    light(color, size, x, y, alpha = 1, depth = 100) {
      return scene.add.image(x, y, glowTexture(scene, 'court-glow')).setDisplaySize(size, size).setTint(color).setAlpha(alpha).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth);
    },
  };
  let live: RoomLive;
  try {
    live = build(env);
  } catch (e) {
    console.warn('[court] room failed to build; playing without it:', e);
    detachCourtPass(cam);
    return;
  }
  const a: Active = {
    scene, live, pass, mood, ripples: [], chroma: 0, vigPulse: 0, dead: false, t: 0,
    off: () => {
      scene.events.off(Phaser.Scenes.Events.POST_UPDATE, tick);
    },
  };
  const tick = (_time: number, delta: number): void => {
    const dt = Math.min(0.1, delta / 1000);
    a.t += dt;
    const m = a.mood;
    m.energy = Math.max(0, m.energy - dt * 1.6);
    m.dark = ease(m.dark, m.phase >= 2 && m.fallen === 0 ? 1 : 0, 2.2, dt);
    m.fallen = m.fallen > 0 ? Math.min(1, m.fallen + dt * 0.5) : 0;
    if (a.pass) {
      const p = a.pass;
      p.time = a.t;
      a.chroma = Math.max(0, a.chroma - dt * 14);
      a.vigPulse = Math.max(0, a.vigPulse - dt * 1.4);
      p.chroma = reduced() ? 0 : Math.round(a.chroma);
      a.ripples.forEach((r) => (r.age += dt));
      for (let i = a.ripples.length - 1; i >= 0; i--) if (a.ripples[i]!.age >= a.ripples[i]!.life) a.ripples.splice(i, 1);
      const c = scene.cameras.main;
      for (let i = 0; i < 3; i++) {
        const r = a.ripples[a.ripples.length - 1 - i];
        p.ripples[i] = r ? [(r.x - c.scrollX) / 640, (r.y - c.scrollY) / 360, (r.age / r.life) * 1.45, r.amp * (1 - r.age / r.life) * (reduced() ? 0.4 : 1)] : [0, 0, 0, 0];
      }
    }
    a.live.update(a.t, dt, scene.cameras.main);
  };
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, tick);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    a.dead = true;
    a.off();
    try {
      a.live.destroy();
    } catch {
      /* already torn down with the scene */
    }
    detachCourtPass(cam);
    if (active === a) active = null;
  });
  active = a;
}

/** A boss beat (`beats.ts`) at world px (x, y): shared reactions, then the room's own. */
export function roomBeat(scene: Phaser.Scene, kind: BeatKind, x: number, y: number, s: number): void {
  if (kind === 'install') {
    installRoom(scene);
    return;
  }
  const a = active;
  if (!a || a.dead || a.scene !== scene) return;
  const m = a.mood;
  if (kind === 'slam') a.ripples.push({ x, y, age: 0, life: 1.1, amp: 3.2 * Math.min(2, s) });
  if (kind === 'roar') {
    m.phase = Math.max(2, Math.round(s));
    a.ripples.push({ x, y: y - 40, age: 0, life: 1.5, amp: 5 });
    a.chroma = 3;
  }
  if (kind === 'strike') a.chroma = Math.max(a.chroma, 1.5 * Math.min(2, s));
  if (kind === 'armor') a.chroma = Math.max(a.chroma, 2);
  if (kind === 'decree') a.vigPulse = 1;
  if (kind === 'defeat') {
    m.fallen = 0.001;
    a.ripples.push({ x, y: y - 40, age: 0, life: 2, amp: 6 });
  }
  m.energy = Math.min(1, m.energy + (kind === 'tell' ? 0.35 : 0.8));
  a.live.beat?.(kind, x, y, s);
}

/** Pass access for rooms (the grade is theirs to set once at build; ripples, chroma and time are the runtime's). */
export const activePass = (): CourtPipeline | null => active?.pass ?? null;
export const activeVigPulse = (): number => active?.vigPulse ?? 0;
