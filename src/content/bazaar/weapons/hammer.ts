/**
 * ♣ The Lantern Hammer (the user, 2026-12-08: replace the mace with "a hammer that has a quick windup animation and a
 * slower attack, but it does 3 times as much damage and has a small aoe blast that does 1 damage"). One heavy overhead
 * smash: a quick 6-tick windup (0.05 s: the head is up and coming down almost at once), then a slow 12-tick swing and
 * a long 72-tick recovery, a 90-tick cycle against the Edge's 34. It deals 30 (3× the Edge's 10), staggers non-bosses
 * and breaks shields from the front. Where the head lands, as the active window opens, a small blast bursts: 1 damage
 * to everything within 1.5 tiles the smash itself did not already hit, and a shove (`BlastDef`, `combat.ts`). Boxes
 * are the Edge's reach (2.75 tiles) and a little taller. Pogo 16 off enemies. Special (L, the user, 2026-12-08): a red
 * laser every 10 s through everything on its line (`sim/level/laser.ts`). 2026-12-09 (the user: "make the hammer a
 * smoother animation and bigger as well", "make the hammer special do as much as 80 percent of the attack"): every box
 * and blast is `HAMMER_SIZE` (1.3×) the old, the blast 2 tiles; the head in his hand is bigger and the swing has eight
 * frames (`assets/bazaar/nilkit.ts`, `weapons.view.ts`); the laser hits for 24 (`LASER.damage`, 80% of 30). 2026-12-10 (the
 * user: "the hammer lags sometimes right as you are about to swing it"): the hit-stop is 6 ticks, the Edge's (14 froze
 * the game for 0.12 s on the swing's first active tick, the head barely past its windup, whenever the smash connected);
 * the weight is in the blast's thud, rumble and camera drop. Pure data.
 */
import type { BlastDef, SwingDef, WeaponDef } from '../../../schema/index.ts';
import { secs } from '../../../sim/tuning.ts';

/** The Edge's 10 hit, three times over; startup 6, active 12, recovery 72: a 90-tick cycle. */
export const HAMMER_DAMAGE = 30;
const SMASH: Omit<SwingDef, 'box'> = { damage: HAMMER_DAMAGE, startup: 6, active: 12, recovery: 72, knockback: 11, hitstop: 6, stagger: true, breaksShield: true };

/** The Hammer's size against its first cut (the user, 2026-12-09: "bigger"): the boxes, the blast and the slash arcs. */
export const HAMMER_SIZE = 1.3;
/** The blast: 1 damage in 2 tiles (1.5 × `HAMMER_SIZE`, about two Nils either side of where the head lands). */
const blast = (x: number, y: number): BlastDef => ({ x, y, radius: 2, damage: 1, knockback: 5 });

export const HAMMER: WeaponDef = {
  id: 'hammer',
  name: 'Lantern Hammer',
  suit: 'C',
  chain: [
    // The smash: from over the shoulder down to the floor in front (3.75 × 3 tiles); the head lands ~39 px ahead.
    { ...SMASH, box: { x: -3, y: -41, w: 60, h: 49 }, blast: blast(39, -3) },
  ],
  chainWindow: secs(0.45),
  // Up: the head swung over Nil's own (3.25 × 3.5 tiles); down (air): a hammer drop under the feet that pogoes.
  up: { ...SMASH, box: { x: -26, y: -80, w: 52, h: 57 }, blast: blast(5, -61) },
  down: { ...SMASH, startup: 5, recovery: 52, box: { x: -26, y: -2, w: 52, h: 49 }, knockback: 0, blast: blast(0, 35) },
  pogo: 16,
  // Special (L): the Red Laser, a beam of Crimson Weald red from the raised hammer (`sim/level/laser.ts`).
  special: 'laser',
  view: { nilSheet: 'bazaar-nil-hammer', slashSheet: 'bazaar-slash-hammer', icon: 'weapon-hammer' },
};
