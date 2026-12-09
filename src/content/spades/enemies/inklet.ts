/**
 * Inklet (`inklet`, ♠ minion S; progress/P3-SPADES.md's roster table): what an Inkling cracks into when it dies, two
 * at a time: a winged cherub head (redrawn P3-SP-T10), a porcelain baby face between two little ink wings. It pops up out of the splash,
 * lands, then hops at Nil like its parent (the shared `hopper`): a 54-tick squash (the eye flares) → a 1-tile hop.
 * 8 HP, contact 1; no gold, no threat, no kill (a minion). Pure.
 */
import type { EnemyDef } from '../../../schema/index.ts';
import { SPADES } from '../../palettes.ts';
import { blotAnims, hopper, INKLING, type HopKit, type HopState } from './inkling.ts';

/** Starting values (P3-SP-T03). The code owns them from here on; tuning goes in the progress file. */
export const INKLET: HopKit = {
  ...INKLING, id: 'inklet', windup: 54, glintAt: 50, hop: 1, stroll: 0.5, vy: 6, vyStroll: 4.5, land: 8, rest: 6, restIdle: 60,
  patrolRange: 2, halfW: 4 / 16, spoil: 30,
};

export const INKLET_DEF: EnemyDef<HopState> = {
  id: 'inklet',
  name: 'Inklet',
  suit: 'S',
  role: 'minion',
  size: 'S',
  hp: 8,
  contactDamage: 1,
  gold: 0,
  hitbox: { x: -4, y: -7, w: 8, h: 7 },
  knockback: 1,
  threat: 0,
  brain: hopper(INKLET),
  view: {
    // `assets/spades/grids/spades-inklet.grid.ts`: 16×16 frames (the Inkling's painter at a smaller scale).
    sheet: 'spades-inklet',
    anims: blotAnims(INKLET),
    glow: { color: SPADES.ramps['crimson']![1]!, radius: 1 },
  },
};
