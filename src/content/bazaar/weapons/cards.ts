/**
 * ♦ The Razor Deck (the user, 2026-12-08: the darts become "a card throwing weapon that is quick, but does not have
 * a special"; then "fire in a gatling gun fashion where the ammo curves a bit ... like the gatling gun in terraria with
 * luminite bullets, but slower"). Hold the attack key and it throws again as soon as the hand is ready (`autoFire`),
 * winding up like a gatling (`spinUp`: a 16-tick cycle down to 7), each luminous card scattered a few degrees and curving
 * a little either way (`ShotDef.jitterDeg`, `curve`). 2 damage a card (3 since 2026-12-09), 26 tiles/s, 11 tiles of reach; it sticks in stone and spends itself on the first thing it hits. A little
 * under the Edge's damage per second, for being quick and at range. Up throws straight up; down (air) flicks a card at
 * the feet (a short box) that pogoes (12). No special. 2026-12-09 (the user: "make the cards shoot slower but do slightly
 * more damage per hit"): 3 a card, the gatling winding from 22 ticks down to 10 (was 16 to 7): about the same damage
 * per second at full spin (36 against 34). Pure data.
 */
import type { ShotDef, SwingDef, WeaponDef } from '../../../schema/index.ts';
import { secs } from '../../../sim/tuning.ts';

/** One card: a streak of luminous steel, 11 tiles, scattered a few degrees and curving a little either way. */
export const CARD: Omit<ShotDef, 'muzzle'> = {
  kind: 'card', count: 1, spreadDeg: 0, speed: 26, life: secs(0.42), radius: 0.3, damage: 3, knockback: 1.5, hitstop: 1,
  aimCursor: true, jitterDeg: 3.5, curve: 1.3,
};

/** startup 2 (the card leaves the fingers), active 1, recovery 7: a 10-tick cycle at full spin (the swing's own). */
const THROW: Omit<SwingDef, 'box'> = { damage: 3, startup: 2, active: 1, recovery: 7, knockback: 0, hitstop: 0 };
const NONE = { x: 0, y: 0, w: 0, h: 0 } as const;

export const CARDS: WeaponDef = {
  id: 'cards',
  name: 'Razor Deck',
  suit: 'D',
  chain: [{ ...THROW, box: NONE, shot: { ...CARD, muzzle: { x: 14, y: -19 } } }],
  chainWindow: secs(0.25),
  up: { ...THROW, box: NONE, shot: { ...CARD, muzzle: { x: 3, y: -34 } } },
  // Down (air): a card flicked at the feet, 1.25 × 1.5 tiles, that pogoes.
  down: { ...THROW, startup: 2, active: 5, recovery: 10, box: { x: -10, y: -2, w: 20, h: 24 }, knockback: 0 },
  pogo: 12,
  autoFire: true,
  // The gatling: the first card is a slow 22 ticks, and the cycle winds down to 10 over 16 cards (about 2 s).
  spinUp: { from: 22, to: 10, swings: 16 },
  view: { nilSheet: 'bazaar-nil-cards', slashSheet: 'bazaar-slash-cards', icon: 'weapon-cards' },
};
