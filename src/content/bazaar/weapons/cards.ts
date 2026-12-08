/**
 * ♦ The Razor Deck (the user, 2026-12-08: the darts become "a card throwing weapon that is quick, but does not have
 * a special"). Each throw flicks one steel-edged card straight ahead when its 2-tick startup ends, on an 11-tick cycle
 * (under a tenth of a second: hold the attack key and it throws again as soon as the hand is ready, `autoFire`). 3 damage a
 * card, 30 tiles/s, 10 tiles of reach; it sticks in stone and spends itself on the first thing it hits. A little
 * under the Edge's damage per second, for being quick and at range. Up throws straight up; down (air) flicks a card at
 * the feet (a short box) that pogoes (12). No special. Pure data.
 */
import type { ShotDef, SwingDef, WeaponDef } from '../../../schema/index.ts';
import { secs } from '../../../sim/tuning.ts';

/** One card: fast, flat, 10 tiles. */
export const CARD: Omit<ShotDef, 'muzzle'> = {
  kind: 'card', count: 1, spreadDeg: 0, speed: 30, life: secs(0.34), radius: 0.3, damage: 3, knockback: 2.5, hitstop: 2,
};

/** startup 2 (the card leaves the fingers), active 1, recovery 8: an 11-tick cycle. */
const THROW: Omit<SwingDef, 'box'> = { damage: 3, startup: 2, active: 1, recovery: 8, knockback: 0, hitstop: 0 };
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
  view: { nilSheet: 'bazaar-nil-cards', slashSheet: 'bazaar-slash-cards', icon: 'weapon-cards' },
};
