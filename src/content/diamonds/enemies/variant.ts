/**
 * Per-spawn variants for the ♦ roster (the user, 2026-12-06: "make sure the enemies have slight differences in both
 * appearance and functionality (like changing the projectiles)"). Each ♦ enemy def carries two or three variants: the
 * same role, size, hitbox, HP and threat, but its own look (a palette swap plus its own gear, drawn as extra clips in
 * the same sheet) and its own twist on the attack (reach, timing, the projectile it looses).
 *
 * The variant is fixed at spawn: a level may force one with the placement prop `variant` (set pieces); otherwise it is
 * a hash of the run seed, the spawn cell and the def id, so the same seed gives the same level (mob slots, waves and
 * variants alike) whatever the player does. Pure.
 */
import { hashString, mixSeed } from '../../../core/rng.ts';
import type { Actor, ActorContext, AnimSpec } from '../../../schema/index.ts';

/** A spawned actor carries its entity props (`ActorRecord.props`); brains see them through this narrow view. */
export const propsOf = (self: object): Readonly<Record<string, unknown>> =>
  'props' in self ? ((self as { props?: Record<string, unknown> }).props ?? {}) : {};

/**
 * The variant for a newly spawned actor (call it in `init`): `props.variant` when it names one of `list`, else a hash
 * of (run seed, spawn cell, def id). `list[0]` is the bible's own look (the default clips).
 */
export function variantOf<V extends string>(self: Actor<unknown>, ctx: ActorContext, list: readonly V[]): V {
  const forced = propsOf(self)['variant'];
  if (typeof forced === 'string' && (list as readonly string[]).includes(forced)) return forced as V;
  // FNV-1a's low bits barely move between nearby cells (its multiplier is odd), so a short list would repeat one
  // variant across a whole level: mix the hash before taking the index.
  const h = mixSeed(hashString(`${self.defId}|${Math.round(self.x * 16)}|${Math.round(self.y * 16)}`, ctx.run.seed >>> 0), ctx.run.seed >>> 0);
  return list[(h >>> 0) % list.length]!;
}

/**
 * A variant's clip name: the base variant (`list[0]`) plays the plain clips (`idle`, `move` …), the others a camelCase
 * suffix (`idleSpear`, `moveSpear` …), since `art:build` clip names are camelCase letters and digits.
 */
export function clipOf(variant: string, base: string, clip: string): string {
  return variant === base ? clip : `${clip}${variant.charAt(0).toUpperCase()}${variant.slice(1)}`;
}

/**
 * The `ActorView.anims` record for every variant: the base clips as given, each other variant's clips under their
 * suffixed names (same specs unless `override` gives a variant its own).
 */
export function variantAnims(
  base: string,
  variants: readonly string[],
  clips: Readonly<Record<string, AnimSpec>>,
  override: Readonly<Record<string, Readonly<Record<string, AnimSpec>>>> = {},
): Readonly<Record<string, AnimSpec>> {
  const out: Record<string, AnimSpec> = {};
  for (const v of variants)
    for (const [name, spec] of Object.entries(clips)) out[clipOf(v, base, name)] = override[v]?.[name] ?? spec;
  return out;
}
