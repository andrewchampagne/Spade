/**
 * Bosses: courts, the Void three and the God (DESIGN_BIBLE §14–§15, the `boss-design` skill). Types only.
 *
 * The framework runs the shared state machine: intro → weighted attack choice (never the same twice in a row)
 * → windup (≥ 54 ticks, with a glint) → active → recover (the punish window) → idle gap → choose…
 * A phase change roars; defeat shatters the boss into cards. The brain fills in each stage.
 */
import type { FaceRank, Suit } from './cards.ts';
import type { Actor, ActorContext, ActorView, HitInfo, PxBox } from './actor.ts';

/** One attack in a boss's table. */
export interface AttackDef {
  /** Unique within the boss. */
  readonly id: string;
  /** Relative chance when chosen. */
  readonly weight: number;
  /** Telegraph length (ticks, ≥ 54). */
  readonly windup: number;
  /** Damage window (ticks). */
  readonly active: number;
  /** Punish window after the attack (ticks). Lengthen this before raising HP. */
  readonly recover: number;
  /** Hearts per hit. */
  readonly damage: number;
  /** The earliest phase (1-based) that may use it. Default 1. */
  readonly minPhase?: number;
}

/** A phase starts when HP falls to `at` × max HP (phase 1 has at = 1). */
export interface BossPhase {
  /** HP fraction where this phase begins. */
  readonly at: number;
  /** Attack ids available in this phase. */
  readonly attacks: readonly string[];
}

/** Boss behaviour. */
export interface BossBrain<S> {
  /** Initial brain state. */
  init(self: Actor<S>, ctx: ActorContext): S;
  /** Runs each tick of an attack stage. */
  attack(self: Actor<S>, attack: AttackDef, stage: 'windup' | 'active' | 'recover', stageTick: number, ctx: ActorContext): void;
  /** Movement between attacks (and during intro). */
  idle?(self: Actor<S>, ctx: ActorContext): void;
  /** Optional custom choice (the God's Deal draws a card). Return an attack id. */
  choose?(self: Actor<S>, phase: number, ctx: ActorContext): string;
  /** On entering a phase (2, 3…). */
  onPhase?(self: Actor<S>, phase: number, ctx: ActorContext): void;
  /** Adjust an incoming hit (wards, weak points); return the damage taken. */
  onHit?(self: Actor<S>, hit: HitInfo, ctx: ActorContext): number;
}

/**
 * One boss. Courts: **one def per face** (`knave`, `matriarch`, `sovereign`) with 4 suit `variants`
 * (`lamplit-knave` …, DESIGN_BIBLE §14.6). Void: `v-bishop`, `v-cultist`, `v-horror`; the God: `god`.
 * Cues: `boss.<variantId>.*` falls back to `boss.<id>.*`. Elites are not bosses: they are `EnemyDef`s.
 */
export interface BossDef<S = unknown> {
  /** Global id: 'knave', 'matriarch', 'sovereign', 'v-bishop', 'v-cultist', 'v-horror', 'god'. */
  readonly id: string;
  /** Display name, e.g. "The Knave". */
  readonly name: string;
  /** Which kind of encounter. */
  readonly kind: 'court' | 'void' | 'god';
  /** For courts: the face. */
  readonly face?: FaceRank;
  /** Base HP (courts ×tier; Void and God fixed). */
  readonly hp: number;
  /** Bar look: 'modest' 160×5, 'wide' with phase notches (the God). */
  readonly bar: 'modest' | 'wide';
  /** Phases in order. */
  readonly phases: readonly BossPhase[];
  /** The attack table. */
  readonly attacks: Readonly<Record<string, AttackDef>>;
  /** Hearts lost on body contact. */
  readonly contactDamage: number;
  /** Hurtbox (px). */
  readonly hitbox: PxBox;
  /** Gold on defeat (courts: J 35, Q 40, K 45). */
  readonly gold: number;
  /** Hearts restored on defeat (courts 1, Void 3). */
  readonly heal: number;
  /** Idle ticks between attacks (default `BOSS.gapTicks`, 0.6 s). Too short a fight? Lengthen this first (§14.1). */
  readonly gap?: number;
  /** Behaviour. */
  readonly brain: BossBrain<S>;
  /** Look. */
  readonly view: ActorView;
  /** Courts: the suit's cosmetic variant and its one twist (DESIGN_BIBLE §14.6). */
  readonly variants?: Readonly<Partial<Record<Suit, BossVariant>>>;
}

/** A court's suit variant: mostly cosmetic, plus one signature twist the brain reads. */
export interface BossVariant {
  /** Per-card id, e.g. 'lamplit-knave' (cues, title card, faces). */
  readonly id: string;
  /** e.g. "The Lamplit Knave". */
  readonly name: string;
  /** View override (sheet, glow). */
  readonly view: ActorView;
  /** The signature id the brain switches on. */
  readonly signature: string;
}
