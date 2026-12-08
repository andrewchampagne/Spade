/**
 * ♣ The Lantern Hammer (the user, 2026-12-08: replace the mace with "a hammer that has a quick windup animation and a
 * slower attack, but it does 3 times as much damage and has a small aoe blast that does 1 damage"). One heavy overhead
 * smash: a quick 6-tick windup (0.05 s: the head is up and coming down almost at once), then a slow 12-tick swing and
 * a long 72-tick recovery, a 90-tick cycle against the Edge's 34. It deals 30 (3× the Edge's 10), staggers non-bosses
 * and breaks shields from the front. Where the head lands, as the active window opens, a small blast bursts: 1 damage
 * to everything within 1.5 tiles the smash itself did not already hit, and a shove (`BlastDef`, `combat.ts`). Boxes
 * are the Edge's reach (2.75 tiles) and a little taller. Pogo 16 off enemies. Special (L, the user, 2026-12-08): a red
 * laser every 10 s for 2 damage through everything on its line (`sim/level/laser.ts`). Pure data.
 */
import type { BlastDef, SwingDef, WeaponDef } from '../../../schema/index.ts';
import { secs } from '../../../sim/tuning.ts';

/** The Edge's 10 hit, three times over; startup 6, active 12, recovery 72: a 90-tick cycle. */
export const HAMMER_DAMAGE = 30;
const SMASH: Omit<SwingDef, 'box'> = { damage: HAMMER_DAMAGE, startup: 6, active: 12, recovery: 72, knockback: 11, hitstop: 14, stagger: true, breaksShield: true };

/** The blast: 1 damage in 1.5 tiles (about a Nil and a half either side of where the head lands). */
const blast = (x: number, y: number): BlastDef => ({ x, y, radius: 1.5, damage: 1, knockback: 5 });

export const HAMMER: WeaponDef = {
  id: 'hammer',
  name: 'Lantern Hammer',
  suit: 'C',
  chain: [
    // The smash: from over the shoulder down to the floor in front (2.9 × 2.4 tiles); the head lands ~30 px ahead.
    { ...SMASH, box: { x: -2, y: -34, w: 46, h: 38 }, blast: blast(30, -3) },
  ],
  chainWindow: secs(0.45),
  // Up: the head swung over Nil's own (2.5 × 2.75 tiles); down (air): a hammer drop under the feet that pogoes.
  up: { ...SMASH, box: { x: -20, y: -64, w: 40, h: 44 }, blast: blast(4, -50) },
  down: { ...SMASH, startup: 5, recovery: 52, box: { x: -20, y: -4, w: 40, h: 38 }, knockback: 0, blast: blast(0, 24) },
  pogo: 16,
  // Special (L): the Red Laser, a beam of Crimson Weald red from the raised hammer (`sim/level/laser.ts`).
  special: 'laser',
  view: { nilSheet: 'bazaar-nil-hammer', slashSheet: 'bazaar-slash-hammer', icon: 'weapon-hammer' },
};
