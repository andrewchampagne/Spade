/**
 * The contract between the framework's actor runtime and content brains (ARCHITECTURE §4.2). Types only.
 *
 * Units: positions in tiles (1 tile = 16 px, x right, y DOWN), velocities in tiles per second, time in
 * ticks (120 per second). Hitbox sizes in defs are in pixels, because they follow the art.
 */
import type { Suit } from './cards.ts';
import type { RunState } from './run.ts';

/** A box in pixels, relative to the actor's bottom-centre, for an actor facing right. */
export interface PxBox {
  /** Left edge offset (px). */
  readonly x: number;
  /** Top edge offset (px; negative is up). */
  readonly y: number;
  /** Width (px). */
  readonly w: number;
  /** Height (px). */
  readonly h: number;
}

/** One animation clip in a sprite sheet. */
export interface AnimSpec {
  /** Frame indices in the sheet, or a count meaning 0…count−1 of this clip's row. */
  readonly frames: readonly number[] | number;
  /** Frames per second. */
  readonly fps: number;
  /** Loops by default; false holds the last frame. */
  readonly loop?: boolean;
}

/**
 * How an actor looks: plain data, so the whole content file stays pure.
 * Required clips for enemies: idle, move, windup, attack, hurt, death (DESIGN_BIBLE §13).
 */
export interface ActorView {
  /** Sprite-sheet key (an atlas built by `npm run art:build`). Missing → placeholder silhouette. */
  readonly sheet: string;
  /** Clips by name. */
  readonly anims: Readonly<Record<string, AnimSpec>>;
  /** Sprite offset from the body's bottom-centre, in px. */
  readonly origin?: { readonly x: number; readonly y: number };
  /** Emissive accent drawn additively (eyes, lantern, blade); radius in px. Every enemy has this or `rim` (readability rule). */
  readonly glow?: { readonly color: string; readonly radius: number; readonly flicker?: boolean };
  /** A hole in the darkness layer that follows the actor (lanterns, glowing creatures); radius in tiles. */
  readonly light?: { readonly color: string; readonly radius: number; readonly flicker?: boolean };
  /** Rim-light colour against dark backdrops. */
  readonly rim?: string;
}

/** A hit landing on an actor. */
export interface HitInfo {
  /** Damage after Nil's multipliers (strength, Fenrir, Heracles, crit). */
  readonly damage: number;
  /** What dealt it. */
  readonly source: 'melee' | 'pogo' | 'projectile' | 'ability' | 'hazard';
  /** Swing direction for melee. */
  readonly dir?: 'side' | 'up' | 'down';
  /** The attacker's x (tiles), for knockback direction. */
  readonly fromX: number;
  /** Beowulf crit (kills non-bosses outright). */
  readonly crit: boolean;
  /** The Hammer's stagger. */
  readonly stagger: boolean;
  /** Breaks bucklers and shields (Hammer). */
  readonly breaksShield: boolean;
  /**
   * Knockback dealt (tiles/s) before the target's size and `EnemyDef.knockback` scale it; `knockbackFor()` in
   * `src/sim/level/hits.ts` applies DESIGN_BIBLE §7.1's size rule. Omitted = none.
   */
  readonly knockback?: number;
}

/** A projectile request (enemy or weapon). */
export interface ProjectileSpec {
  /** View sprite id. */
  readonly sprite: string;
  /** Start position (tiles). */
  readonly x: number;
  /** Start position (tiles). */
  readonly y: number;
  /** Velocity (tiles/s). */
  readonly vx: number;
  /** Velocity (tiles/s). */
  readonly vy: number;
  /** Damage: hearts when it hits Nil, HP when it hits an enemy. */
  readonly damage: number;
  /** Radius (px). */
  readonly radius: number;
  /** Lifetime (ticks). */
  readonly life: number;
  /** Gravity multiplier; 0 = straight line. */
  readonly gravity?: number;
  /** Passes through walls (Zeus, wraith bolts). */
  readonly ghost?: boolean;
  /** Turn rate toward the target (rad/s); 0 = no homing. */
  readonly homing?: number;
  /** Returns to its owner after this many ticks (the Scythe Acolyte's boomerang). */
  readonly returnAfter?: number;
  /** On hitting a one-way platform, that platform span burns (a hazard) for this many ticks (the Ember Wyvern). */
  readonly ignite?: number;
  /**
   * A heavy shot (boulders, boss slams) shrugs off Nil's sword. Every other hostile shot is light: any swing whose
   * active box touches it destroys it (P2-T16.2, the user's ask; `Projectiles.cut`). Omitted = light.
   */
  readonly heavy?: boolean;
  /** On impact, leaves a light pool of this radius (tiles) for `ticks` (the Lantern Monk's orb). */
  readonly impactLight?: { readonly radius: number; readonly ticks: number; readonly color: string };
}

/**
 * Something the sim tells the view (sound, effects, camera, light). The view never feeds back into the sim.
 * Light is presentation only: darkness never changes gameplay, so lights travel as events and `ActorView.light`.
 */
export type SimEvent =
  | { readonly kind: 'cue'; readonly id: string; readonly x?: number; readonly y?: number }
  | { readonly kind: 'vfx'; readonly id: string; readonly x: number; readonly y: number; readonly dir?: number }
  /** Adds trauma (0–1) to the camera's trauma model (DESIGN_BIBLE §3.2). */
  | { readonly kind: 'shake'; readonly trauma: number }
  | { readonly kind: 'glint'; readonly actor: number }
  | { readonly kind: 'hitstop'; readonly ticks: number }
  /** A temporary light pool (tiles, ticks): glowbloom, Glowmite pulse. */
  | { readonly kind: 'light'; readonly x: number; readonly y: number; readonly radius: number; readonly ticks: number; readonly color: string }
  /** Every light in view goes out for `ticks` except emissive eyes (Lights Out). */
  | { readonly kind: 'lightsOut'; readonly ticks: number }
  /** Nil's self-light radius (tiles) for `ticks` (the Candlewarden's flare). */
  | { readonly kind: 'playerLight'; readonly radius: number; readonly ticks: number }
  /**
   * For the UI (P2-T08; the game routes these to `src/ui/store.ts`): open an overlay (`id` and `data` per
   * `src/ui/registry.ts`; the level pauses until it closes), a floating line over a point (tiles), a toast.
   */
  | { readonly kind: 'overlay'; readonly id: string; readonly data?: unknown }
  | { readonly kind: 'say'; readonly text: string; readonly x: number; readonly y: number; readonly tone?: 'heal' | 'gold' | 'hurt' | 'crit' }
  | { readonly kind: 'toast'; readonly text: string };

/** Read-only facts about Nil that brains may use. */
export interface PlayerView {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly onGround: boolean;
  readonly facing: 1 | -1;
  /** True while invulnerable (i-frames, potion, Achilles). */
  readonly invulnerable: boolean;
}

/** A seeded random stream (the sim's only randomness). */
export interface Rng {
  /** Uniform in [0, 1). */
  next(): number;
  /** Integer in [lo, hi] inclusive. */
  int(lo: number, hi: number): number;
  /** True with probability p. */
  chance(p: number): boolean;
  /** One element of a non-empty list. */
  pick<T>(items: readonly T[]): T;
}

/** One live actor (enemy or boss). The brain owns `state`; the framework owns the rest. */
export interface Actor<S> {
  /** Unique per level instance. */
  readonly uid: number;
  /** The def id. */
  readonly defId: string;
  /** Bottom-centre (tiles). */
  x: number;
  y: number;
  /** Velocity (tiles/s); the framework integrates and collides after the brain's tick. */
  vx: number;
  vy: number;
  /** Gravity multiplier this tick (0 for flyers). */
  gravity: number;
  /** False lets the actor pass through terrain (wraiths). */
  collides: boolean;
  facing: 1 | -1;
  hp: number;
  readonly maxHp: number;
  readonly onGround: boolean;
  /** Clip name for the view. */
  anim: string;
  /** Ticks left of stun (the brain is not ticked while > 0). */
  stun: number;
  /** Set true to remove the actor (death plays first if hp ≤ 0). */
  dead: boolean;
  /** Brain-owned state. */
  state: S;
}

/** What a brain may do each tick. */
export interface ActorContext {
  /** Ticks since the level started. */
  readonly tick: number;
  /** The level's seeded stream for actors. */
  readonly rng: Rng;
  /** Nil, read-only (centre x, feet y: the same full-grid tile space as `Actor.x/y`). */
  readonly player: PlayerView;
  /**
   * Is this tile solid right now? Tile coordinates are **full-grid** (frame included), the space `Actor.x/y`,
   * `player` and `spawn` use, so `ctx.solid(Math.floor(self.x), Math.floor(self.y))` is the tile under the feet.
   * Out of bounds = solid.
   */
  solid(tx: number, ty: number): boolean;
  /** Can an actor stand on this tile: solid, or a one-way top (ledge checks for patrols). Full-grid tiles. */
  ground(tx: number, ty: number): boolean;
  /** Clear line of sight between two points (tiles)? */
  sightClear(x0: number, y0: number, x1: number, y1: number): boolean;
  /** Deals damage to Nil this tick if `box` (relative to the actor) overlaps Nil's hurtbox. */
  attackBox(self: Actor<unknown>, box: PxBox, hearts: number): void;
  /** Fires a projectile. */
  shoot(spec: ProjectileSpec): void;
  /**
   * Pushes Nil without damage: adds (vx, vy) tiles/s to Nil's velocity for `ticks` (wind blasts, shield shoves).
   * "Pushes N tiles" in the bible means vx = N / (ticks / 120). Nil keeps control.
   */
  push(vx: number, vy: number, ticks: number): void;
  /** The gust acceleration (tiles/s², signed x) at a point right now; 0 when calm (Harpy dives with the wind). */
  windAt(x: number, y: number): number;
  /** Spawns another enemy by id (summons, nests). */
  spawn(enemyId: string, x: number, y: number): void;
  /** Tells the view something happened. A windup must emit a 'glint' (readability rule). */
  emit(event: SimEvent): void;
  /**
   * Changes one interior tile to a terrain glyph, restoring it after `ticks` (omit = for the rest of the level).
   * Ballista bolts as ledges, burning rope bridges, thorn vines, the God's shrinking arena.
   */
  setTile(tx: number, ty: number, glyph: string, ticks?: number): void;
  /** Inverts (or restores) gravity for Nil and every grounded actor: the God's Flip. */
  flipGravity(inverted: boolean): void;
  /** The run, read-only (gold for Motley, owned boons for Excommunicate). */
  readonly run: Readonly<RunState>;
}

/** Enemy behaviour: pure functions on plain state. */
export interface EnemyBrain<S> {
  /** Initial brain state. */
  init(self: Actor<S>, ctx: ActorContext): S;
  /** One 120 Hz tick: set velocity, anim, attacks. */
  tick(self: Actor<S>, ctx: ActorContext): void;
  /** Optional: adjust an incoming hit; return the damage actually taken (shields return 0). */
  onHit?(self: Actor<S>, hit: HitInfo, ctx: ActorContext): number;
  /** Optional: on death (drops, splits). */
  onDeath?(self: Actor<S>, ctx: ActorContext): void;
}

/**
 * Enemy roles (DESIGN_BIBLE §13). 'minion': summons, splits, hatchlings (no gold, no threat).
 * 'hazard': a biome trap built on the actor API (stalactite, pendulum, rockfall, bell); threat 0, never counts as a kill.
 */
export type EnemyRole = 'crawler' | 'flitter' | 'ranged' | 'warden' | 'brute' | 'sentinel' | 'elite' | 'minion' | 'hazard';

/** By the body's largest dimension: S ≤ 16 px, M 24–40, L 48–80, XL ≥ 96 (DESIGN_BIBLE §12.7). */
export type SizeClass = 'S' | 'M' | 'L' | 'XL';

/** One enemy type. One file per enemy, e.g. `src/content/clubs/enemies/glowmite.ts`. */
export interface EnemyDef<S = unknown> {
  /** Global kebab-case id, e.g. 'lantern-monk'. */
  readonly id: string;
  /** Display name. */
  readonly name: string;
  /** Home suit, or 'void'. */
  readonly suit: Suit | 'void';
  /** Role. */
  readonly role: EnemyRole;
  /** Size class. */
  readonly size: SizeClass;
  /** Base HP at tier 0 (the tier multiplier applies on spawn). */
  readonly hp: number;
  /** Hearts lost on body contact (0 = harmless body). */
  readonly contactDamage: number;
  /** Gold dropped on death. */
  readonly gold: number;
  /** Hurtbox (px). */
  readonly hitbox: PxBox;
  /** Knockback taken, 0 (immovable) … 1 (full). */
  readonly knockback: number;
  /** A down attack on it pogoes Nil (default true; bells and seals are pogo-only hazards that never die). */
  readonly pogo?: boolean;
  /** Threat-budget cost when placed in a level (DESIGN_BIBLE §6). */
  readonly threat: number;
  /** Behaviour. */
  readonly brain: EnemyBrain<S>;
  /** Look. */
  readonly view: ActorView;
}
