/**
 * Weapons, boons and shop wares (DESIGN_BIBLE §7–§9). Types only.
 */
import type { PxBox, ProjectileSpec, SimEvent } from './actor.ts';
import type { Suit } from './cards.ts';

/** The four weapons. The Edge is the starting weapon. */
export type WeaponId = 'edge' | 'maul' | 'darts' | 'rapier';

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
}

/** What a weapon hook may do (pure). */
export interface WeaponHookContext {
  /** Heals Nil (capped at max hearts). */
  heal(hearts: number): void;
  /** Per-level counters the hook owns (reset when a level starts). */
  readonly counters: Record<string, number>;
  /** Sound and effects. */
  emit(event: SimEvent): void;
}

/** Optional pure hooks, so new weapon behaviour needs no combat-sim edits (ARCHITECTURE §4.5). */
export interface WeaponHooks {
  /** After each hit lands (the Rapier's Ardor counts hits here). */
  onHit?(damage: number, ctx: WeaponHookContext): void;
}

/** One weapon. */
export interface WeaponDef {
  /** Id. */
  readonly id: WeaponId;
  /** Display name, e.g. "The Edge". */
  readonly name: string;
  /** The suit sigil on the Prism Reel. */
  readonly suit: Suit;
  /** The side-attack chain, in order (Edge 3 hits, Rapier 4). */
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
  /** Hold-to-charge attack (the Maul's slam): ticks to charge and the released swing. */
  readonly charge?: { readonly ticks: number; readonly swing: SwingDef };
  /** Behaviour hooks. */
  readonly hooks?: WeaponHooks;
  /** The weapon's special on its own key (L): 'whirl' is the Edge's Whirling Blade (`sim/level/whirl.ts`). */
  readonly special?: 'whirl';
  /**
   * Look: `nilSheet` holds Nil's attack clips for this weapon (side1–3/4, up, down, charge), drawn by the
   * weapon's owner (core for the Edge, BAZAAR for the others); `slashSheet` the slash VFX; `icon` 16×16.
   * A missing weapon id falls back to the Edge's data and sheets, tinted by the weapon's suit.
   */
  readonly view: { readonly nilSheet: string; readonly slashSheet: string; readonly icon: string };
}

/** The 13 boons (data/boons.csv; Yasuo renamed Fūjin by the user, 2026-12-03). */
export type BoonId =
  | 'hermes' | 'iris' | 'fujin' | 'fafnir' | 'beowulf' | 'fenrir' | 'loki'
  | 'norns' | 'achilles' | 'heracles' | 'valkyrie' | 'zeus' | 'ra';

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
