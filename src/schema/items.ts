/**
 * Weapons, boons and shop wares (DESIGN_BIBLE §7–§9). Types only.
 */
import type { PxBox, ProjectileSpec, SimEvent } from './actor.ts';
import type { Suit } from './cards.ts';
import type { RunState } from './run.ts';

/** The five weapons. The Edge is the starting weapon; the Razor Deck is the Joker's (a rare Prism Reel roll). */
export type WeaponId = 'edge' | 'hammer' | 'staff' | 'shotgun' | 'cards';

/** A small area blast a swing sets off where its head lands (the Hammer's): `damage` to everything in `radius` it did not already hit. */
export interface BlastDef {
  /** Where it goes off (px from Nil's bottom-centre, facing right; mirrored when facing left). */
  readonly x: number;
  readonly y: number;
  /** Radius in tiles (grown by Size Charms). */
  readonly radius: number;
  /** HP damage (§7.1 pipeline). */
  readonly damage: number;
  /** Shove away from the centre (tiles/s). */
  readonly knockback: number;
}

/**
 * What a swing looses when its startup ends: the Cards' thrown cards, the Staff's magic missiles and the Shotgun's
 * pellets (`sim/level/shots.ts`). Aimed along the swing (side: the way he faces; up: straight up), `count` shots fanned
 * `spreadDeg` apart.
 */
export interface ShotDef {
  readonly kind: 'card' | 'bolt' | 'pellet';
  readonly count: number;
  readonly spreadDeg: number;
  /** Where it leaves (px from Nil's bottom-centre, facing right): forward, then up (negative y). */
  readonly muzzle: { readonly x: number; readonly y: number };
  /** Tiles/s at full speed; a shot may start at `launch` × that and gather it over `gather` ticks (a missile's pull-away). */
  readonly speed: number;
  readonly launch?: number;
  readonly gather?: number;
  /** Ticks it flies before it fizzles. */
  readonly life: number;
  /** Hit radius (tiles). */
  readonly radius: number;
  readonly damage: number;
  readonly knockback: number;
  readonly hitstop: number;
  /** A little scatter (±degrees, a fixed pattern, never random) and a gentle curve (rad/s, either way) on every shot: the gatling's stream. */
  /** The shot leaves toward the cursor (when there is one), not just the way he faces (the Cards). */
  readonly aimCursor?: boolean;
  readonly jitterDeg?: number;
  readonly curve?: number;
  /** A semi-homing shot bends toward the nearest enemy inside a cone ahead of it: turn rate rad/s, reach in tiles, cone half-angle in degrees; with `cursor` it bends toward the cursor instead (the nearest enemy only when there is no cursor). */
  readonly homing?: { readonly turn: number; readonly range: number; readonly cone: number; readonly cursor?: boolean };
  /** A small explosion where it ends (on a hit, in stone or at the end of its flight): `damage` to everything in `radius` tiles it did not strike itself (the Staff's). */
  readonly blast?: { readonly radius: number; readonly damage: number; readonly knockback: number };
  /** Recoil: firing pushes Nil back (away from a sideways shot) for this many ticks (the Shotgun's kick). */
  readonly kick?: number;
}

/** One swing (or throw) of a weapon. */
export interface SwingDef {
  /** HP damage per hit. */
  readonly damage: number;
  /** Ticks before the hitbox appears. */
  readonly startup: number;
  /** Ticks the hitbox is live. */
  readonly active: number;
  /** Ticks before the next action (the chain can buffer during it). */
  readonly recovery: number;
  /** Hitbox (px), facing right; mirrored when facing left. Up/down swings give theirs directly. */
  readonly box: PxBox;
  /** Knockback dealt (tiles/s). */
  readonly knockback: number;
  /** Hit-stop on connect (ticks). */
  readonly hitstop: number;
  /** Forward step during the swing (px). */
  readonly lunge?: number;
  /** Staggers (interrupts windups of non-bosses). */
  readonly stagger?: boolean;
  /** Breaks bucklers and shields. */
  readonly breaksShield?: boolean;
  /** Thrown projectiles instead of (or as well as) the box. */
  readonly projectiles?: { readonly count: number; readonly spreadDeg: number; readonly spec: Omit<ProjectileSpec, 'x' | 'y' | 'vx' | 'vy'>; readonly speed: number };
  /** Cards or missiles loosed when the startup ends (`sim/level/shots.ts`). */
  readonly shot?: ShotDef;
  /** A small blast where the head lands, as the active window opens. */
  readonly blast?: BlastDef;
}

/** What a weapon hook may do (pure). */
export interface WeaponHookContext {
  /** Heals Nil (capped at max hearts). */
  heal(hearts: number): void;
  /** Per-level counters the hook owns (reset when a level starts). */
  readonly counters: Record<string, number>;
  /** Sound and effects. */
  emit(event: SimEvent): void;
  /** The run (a counter that carries between levels lives per run). */
  readonly run?: RunState;
  /** Nil's centre x and feet (tiles), for a heal burst. */
  at?(): { x: number; y: number };
}

/** Optional pure hooks, so new weapon behaviour needs no combat-sim edits (ARCHITECTURE §4.5). */
export interface WeaponHooks {
  /** After each hit lands (the Staff's Heartwood counts hits here). */
  onHit?(damage: number, ctx: WeaponHookContext): void;
}

/** One weapon. */
export interface WeaponDef {
  /** Id. */
  readonly id: WeaponId;
  /** Display name, e.g. "The Edge". */
  readonly name: string;
  /** The sigil on the Prism Reel: a suit, or the Joker's mask (the Razor Deck). */
  readonly suit: Suit | 'joker';
  /** The side-attack chain, in order (Edge 3 hits, the bazaar weapons 1). */
  readonly chain: readonly SwingDef[];
  /** Ticks after a swing's recovery in which the next attack continues the chain. */
  readonly chainWindow: number;
  /** Up attack. */
  readonly up: SwingDef;
  /** Down attack in the air; it pogoes on any hit (enemy, hazard, pogo-able prop). */
  readonly down: SwingDef;
  /**
   * Pogo speed (tiles/s up) off enemies; default the base 18 (DESIGN_BIBLE §3.1). Off pogo surfaces (spikes, seals,
   * bells, bulbs) every weapon bounces at least the base (§3.4), whatever this says.
   */
  readonly pogo?: number;
  /** Holding the attack key throws again as soon as the weapon is ready (the Cards). */
  readonly autoFire?: boolean;
  /** Behaviour hooks. */
  readonly hooks?: WeaponHooks;
  /**
   * The weapon's special on its own key (L): the Edge's Whirling Blade (`sim/level/whirl.ts`), the Staff's Stun
   * Grenade (`grenade.ts`), the Hammer's Red Laser (`laser.ts`), the Shotgun's Cannonball (`cannon.ts`), the Razor
   * Deck's Trump Card (`trump.ts`: hold L to grow it through three stages, let go to throw it).
   */
  readonly special?: 'whirl' | 'grenade' | 'laser' | 'cannon' | 'trump';
  /**
   * Look: `nilSheet` holds Nil's attack clips for this weapon (side1–3/4, up, down, charge), drawn by the
   * weapon's owner (core for the Edge, BAZAAR for the others); `slashSheet` the slash VFX; `icon` 16×16.
   * A missing weapon id falls back to the Edge's data and sheets, tinted by the weapon's suit.
   */
  readonly view: { readonly nilSheet: string; readonly slashSheet: string; readonly icon: string };
}

/**
 * The 19 boons (data/boons.csv; Yasuo renamed Fūjin by the user, 2026-12-03; Poseidon, Chaos and Chronos added
 * 2026-12-08; Atlas, Athena and Artemis 2026-12-11).
 */
export type BoonId =
  | 'hermes' | 'iris' | 'fujin' | 'fafnir' | 'beowulf' | 'fenrir' | 'loki'
  | 'norns' | 'achilles' | 'heracles' | 'valkyrie' | 'zeus' | 'ra'
  | 'poseidon' | 'chaos' | 'chronos' | 'atlas' | 'athena' | 'artemis';

/** passive: always on · onBuy: acts once on purchase (Loki, Norns) · active: bound to Q, E or R. */
export type BoonKind = 'passive' | 'onBuy' | 'active';

/** One boon. */
export interface BoonDef {
  /** Id. */
  readonly id: BoonId;
  /** Display name, e.g. "Boon of Fūjin". */
  readonly name: string;
  /** The CSV's `card` column ('2'…'10', 'Jack', 'Queen', 'King', 'Ace'), shown on the icon. */
  readonly csvCard: string;
  /** The CSV's `possible_buff` text. */
  readonly csvText: string;
  /** Gold price (the 13 average exactly 200). */
  readonly price: number;
  /** Kind. */
  readonly kind: BoonKind;
  /** Key for actives: R for Ra; for a Q/E active, the slot it prefers when both are free. */
  readonly key?: 'Q' | 'E' | 'R';
  /** Recharge (ticks) for actives; Ra has none. */
  readonly cooldown?: number;
  /** Uses per run (Ra: 1). */
  readonly usesPerRun?: number;
  /** Uses per level, no recharge (Chaos: 1; every level opens with it ready). */
  readonly usesPerLevel?: number;
  /** The exact rule, one line (DESIGN_BIBLE §8). */
  readonly rule: string;
  /** 24×32 icon id. */
  readonly icon: string;
}

/** The five shop wares. */
export type WareId = 'heart-tonic' | 'heart-vessel' | 'size-charm' | 'invincibility-potion' | 'death-defiance';

/** One shop ware. */
export interface WareDef {
  /** Id. */
  readonly id: WareId;
  /** Display name. */
  readonly name: string;
  /** Gold price. */
  readonly price: number;
  /** The exact rule, one line. */
  readonly rule: string;
  /** Most you can hold at once (potions 2, Death Defiance 1). */
  readonly maxHeld?: number;
  /** Most you can buy per run (none cap one now). */
  readonly maxPerRun?: number;
  /** 24×24 icon id. */
  readonly icon: string;
}
