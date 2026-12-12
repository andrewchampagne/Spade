/**
 * The Razor Deck, the Joker's weapon (the user, 2026-12-08: the darts become "a card throwing weapon that is quick,
 * but does not have a special"; then "fire in a gatling gun fashion where the ammo curves a bit ... like the gatling gun
 * in terraria with luminite bullets, but slower"). Hold the attack key and it throws again as soon as the hand is ready
 * (`autoFire`), each luminous card scattered a few degrees and curving a little either way (`ShotDef.jitterDeg`,
 * `curve`). 3 damage a card (2026-12-09: "make the cards shoot slower but do slightly more damage per hit"), 26 tiles/s,
 * 11 tiles of reach; it sticks in stone and spends itself on the first thing it hits. Up throws straight up; down (air)
 * flicks a card at the feet (a short box) that pogoes (12). It had no special until the Trump Card (below).
 * 2026-12-11 (the user: "the cards start at full speed on launch"; "make it the jokers thing and it only has a 10
 * percent change to spawn"): no gatling wind-up, every throw is the full-speed 10-tick cycle from the first card (36
 * damage a second); its sigil on the Prism Reel is the Joker's mask, rolled 10% of the time (`rollPrismReel`); the ♦
 * slot is the Shotgun's now. 2026-12-11 (the user: "make the card weapon have a special where the user can hold a
 * charge of a card that becomes bigger and bigger (like 3 stages)"): its special is the Trump Card (`trump.ts`). Pure data.
 */
import type { ShotDef, SwingDef, WeaponDef } from '../../../schema/index.ts';
import { secs } from '../../../sim/tuning.ts';

/** One card: a streak of luminous steel, 11 tiles, scattered a few degrees and curving a little either way. */
export const CARD: Omit<ShotDef, 'muzzle'> = {
  kind: 'card', count: 1, spreadDeg: 0, speed: 26, life: secs(0.42), radius: 0.3, damage: 3, knockback: 1.5, hitstop: 1,
  aimCursor: true, jitterDeg: 3.5, curve: 1.3,
};

/** startup 2 (the card leaves the fingers), active 1, recovery 7: a 10-tick cycle, from the first card. */
const THROW: Omit<SwingDef, 'box'> = { damage: 3, startup: 2, active: 1, recovery: 7, knockback: 0, hitstop: 0 };
const NONE = { x: 0, y: 0, w: 0, h: 0 } as const;

export const CARDS: WeaponDef = {
  id: 'cards',
  name: 'Razor Deck',
  suit: 'joker',
  chain: [{ ...THROW, box: NONE, shot: { ...CARD, muzzle: { x: 14, y: -19 } } }],
  chainWindow: secs(0.25),
  up: { ...THROW, box: NONE, shot: { ...CARD, muzzle: { x: 3, y: -34 } } },
  // Down (air): a card flicked at the feet, 1.25 × 1.5 tiles, that pogoes.
  down: { ...THROW, startup: 2, active: 5, recovery: 10, box: { x: -10, y: -2, w: 20, h: 24 }, knockback: 0 },
  pogo: 12,
  autoFire: true,
  special: 'trump',
  view: { nilSheet: 'bazaar-nil-cards', slashSheet: 'bazaar-slash-cards', icon: 'weapon-cards' },
};
