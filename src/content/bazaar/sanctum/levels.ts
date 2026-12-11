/**
 * The Ace sanctum levels (DESIGN_BIBLE §10; P3-BZ-T08): one layout (`layout.ts`) registered as `AC`, `AD`, `AH`
 * and `AS`, each with its suit's keeper.
 *
 * **Biome by suit**, the first one registered of: the court's hall `court-sanctum-<s>` (COURT paints the hall in the
 * trials' and the courts' look by card id, the user's 2026-12-10 ask: `../../court/sanctumSpec.ts`), the suit
 * stream's Ace skin `sanctum-<S>` (`docs/BIOME_KIT.md` §7), else the suit's own biome. The registry falls back to
 * `graybox`, not the suit, and a pure pack cannot see what the other packs registered, so `biome` is a getter asking a
 * probe that BAZAAR's view pack installs from the game's registry (`index.view.tsx`); with no probe (Node tools,
 * tests) it is the suit biome. Request #12 asks the framework to do this fallback itself. Pure.
 */
import type { LevelDef, Suit } from '../../../schema/index.ts';
import { SANCTUM_GRID } from './layout.ts';

let probe: ((biomeId: string) => boolean) | null = null;

/** Installs the "is this biome registered?" probe (view side, once). */
export function setSanctumBiomeProbe(fn: (biomeId: string) => boolean): void {
  probe = fn;
}

/** The sanctum's biome for a suit: the court's hall, else `sanctum-<S>`, else the suit biome (each if registered). */
export function sanctumBiome(suit: Suit): string {
  for (const skin of [`court-sanctum-${suit.toLowerCase()}`, `sanctum-${suit}`]) if (probe?.(skin)) return skin;
  return suit;
}

const SUIT_NAME: Readonly<Record<Suit, string>> = { C: 'Clubs', D: 'Diamonds', H: 'Hearts', S: 'Spades' };

export function sanctumLevel(suit: Suit): LevelDef {
  return {
    id: `A${suit}`,
    name: `The Sanctum of the Ace of ${SUIT_NAME[suit]}`,
    layout: 'free',
    get biome(): string {
      return sanctumBiome(suit);
    },
    grid: SANCTUM_GRID,
    legend: {
      f: 'fountain',
      c: 'chest',
      k: `bazaar-keeper-${suit}`,
      l: 'lantern',
    },
    notes:
      'The Ace sanctum (BIBLE §10): a domed hall, symmetric. Drop in on the left balcony, walk the terraced steps down ' +
      'to the fountain (centre-bottom, two statues pouring light-water into a gilt basin shaped like the Ace pip), ' +
      'hop onto the chain-hung dais above it for the chest, climb the right steps to the index gate (open from the ' +
      'start). Landmark: the rose window and its god-rays over the dais. No enemies, no seals, no secret (a rest).',
  };
}

export const SANCTUM_LEVELS: readonly LevelDef[] = (['C', 'D', 'H', 'S'] as const).map(sanctumLevel);
