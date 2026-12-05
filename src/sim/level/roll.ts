/**
 * Rolled spawns (P2-T16.3; DESIGN_BIBLE §13.1): `mob` slots and rolled arena waves. The builder rolls them with a
 * seeded `Rng`: in a run the `spawns:<cardId>` stream of the run seed (`spawnRng`), so the same seed replays the same
 * level; without one, a default seeded from the card id (`defaultSpawnRng`) so tools and tests stay stable. Pure.
 *
 * Per slot, in order (grid reading order, then `entities`, then arenas and waves in order): skip when
 * `rng.next() >= chance`; pick a role uniformly from its '|'-list; pick an enemy uniformly from the roster rows of
 * the level's suit with that role (none, e.g. a suitless graybox: the `mob` id stays, a placeholder of that role);
 * an entity slot without `facing` faces ±1 at random.
 */
import { ENEMY_ROSTER } from '../../content/roster.ts';
import { hashString, mixSeed, Rng } from '../../core/rng.ts';
import type { Suit } from '../../schema/index.ts';

/** The rolled-slot entity id (a framework entity; the builder replaces it with the rolled enemy). */
export const MOB = 'mob';

/** The run's spawn stream for a card: `spawns:<cardId>` of the run seed (fresh each build: same seed, same roll). */
export function spawnRng(runSeed: number, cardId: string): Rng {
  return new Rng(mixSeed(runSeed >>> 0, hashString(`spawns:${cardId}`)));
}

/** The default roll when no stream is given (tools, tests, previews): seeded from the card id alone. */
export function defaultSpawnRng(cardId: string): Rng {
  return new Rng(hashString(cardId));
}

/** A slot's roles: 'crawler|flitter' → ['crawler', 'flitter'] (blank entries dropped). */
export function mobRoles(role: unknown): string[] {
  return typeof role === 'string' ? role.split('|').map((r) => r.trim()).filter(Boolean) : [];
}

/** A slot's chance (0–1, default 1). */
export function mobChance(chance: unknown): number {
  return typeof chance === 'number' && Number.isFinite(chance) ? Math.max(0, Math.min(1, chance)) : 1;
}

/** The chance roll: true when the slot appears. Always draws once, so later slots never depend on a chance's value. */
export function rollChance(rng: Rng, chance: number): boolean {
  return !(rng.next() >= chance);
}

/** Picks a role and the suit's enemy for it; `id` is `MOB` when the suit has no such enemy (a role placeholder). */
export function rollEnemy(rng: Rng, roles: readonly string[], suit: Suit | null): { id: string; role: string } {
  const role = roles.length ? rng.pick(roles) : '';
  const rows = suit ? ENEMY_ROSTER.filter((r) => r.suit === suit && r.role === role) : [];
  return { id: rows.length ? rng.pick(rows).id : MOB, role };
}
