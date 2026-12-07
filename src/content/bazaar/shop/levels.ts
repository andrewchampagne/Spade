/**
 * The Joker shop levels (P3-BZ-T01): one tent layout (`layout.ts`) registered three times, so each Joker gets its own
 * palette variant (DESIGN_BIBLE §9.1, §12.6) and its own Motley: `JK1` the Red Joker, `JK2` the Black Joker, and the
 * template `JK*` for Loki's Jokers (`JKL1`…; the registry tries the card's own id first, then `JK*`). Pure.
 */
import type { LevelDef } from '../../../schema/index.ts';
import { TENT_GRID, WARE_ORDER } from './layout.ts';

export type ShopVariant = 'red' | 'black' | 'loki';

/** One Joker's tent: the shared grid with its variant's biome and Motley. */
export function tentLevel(id: 'JK1' | 'JK2' | 'JK*', variant: ShopVariant, name: string): LevelDef {
  return {
    id,
    name,
    layout: 'card',
    biome: `bazaar-${variant}`,
    music: 'shop',
    grid: TENT_GRID,
    legend: {
      a: { id: 'pedestal', props: { ware: WARE_ORDER[0]! } },
      b: { id: 'pedestal', props: { ware: WARE_ORDER[1]! } },
      c: { id: 'pedestal', props: { ware: WARE_ORDER[2]! } },
      d: { id: 'pedestal', props: { ware: WARE_ORDER[3]! } },
      e: { id: 'pedestal', props: { ware: WARE_ORDER[4]! } },
      x: { id: 'pedestal', props: { altar: 1 } },
      y: { id: 'pedestal', props: { altar: 2 } },
      f: 'fortune',
      m: { id: `motley-${variant}`, props: { facing: -1 } },
      l: 'lantern',
    },
    notes:
      'Motley\'s carnival tent (BIBLE §9.1). Drop in top-left onto the wares boardwalk (5 pedestals), take the stairs ' +
      'onto the wagon stage where Motley swivels between his masks, drop to the midway: boon altar, Fool\'s Fortune, ' +
      'boon altar; the exit flap is the pit in the bottom-right nook. Harlequin canvas backwall, a stepped big-top ' +
      'roof hung with lanterns and card bunting. No enemies, no seals, no secret (a shop).',
  };
}

export const SHOP_LEVELS: readonly LevelDef[] = [
  tentLevel('JK1', 'red', "The Red Joker's Tent"),
  tentLevel('JK2', 'black', "The Black Joker's Tent"),
  tentLevel('JK*', 'loki', "Loki's Tent"),
];
