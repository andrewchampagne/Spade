/**
 * The Ace sanctums in the court's look. The user (2026-12-10): "can you alter the aces room so they are truly
 * magnificent? you can use a lot of similar textures that are in some of the later cards or the cards that are the
 * king/queen/jack. make them truly beautiful."
 *
 * The CONTRACT between BAZAAR's Ace sanctum (`../bazaar/sanctum/`: the layout, the fountain, the chest, the keeper) and
 * the sanctum room (`arena/sanctum.view.ts`), by id only, as the 8–10 chambers do (`chamberSpec.ts`):
 * - the four Aces prefer the hall biome `court-sanctum-<s>` when it is registered (no backdrops: the room paints the
 *   sky, the apse and the stone);
 * - the sanctum's keeper announces the room (`court.arena.install`, the stage manager's beat), so no stage pocket is cut
 *   into the hall;
 * - the room reads the layout from the built level (the fountain, the chest and its dais, the vine chains, the start
 *   and the index gate), never from BAZAAR's files.
 * Pure.
 */
import type { Suit } from '../../schema/index.ts';

/** The cards whose rooms are sanctums (registered by these ids). */
export const SANCTUM_CARDS = ['AC', 'AS', 'AD', 'AH'] as const;

/** Each suit's hall biome id (`biomes.sanctum.ts`). */
export const SANCTUM_BIOME: Readonly<Record<Suit, string>> = { C: 'court-sanctum-c', S: 'court-sanctum-s', D: 'court-sanctum-d', H: 'court-sanctum-h' };

/** The beat the sanctum's keeper sends to raise the room (the stage manager's, `beats.ts`). */
export const SANCTUM_INSTALL = 'court.arena.install';
