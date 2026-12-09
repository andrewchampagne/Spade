/**
 * ♥ The Heartwood Staff (the user, 2026-12-08: the rapier becomes "a greenish glowing staff that shoots semi magic
 * missile style projectile", with "a greenish stun grenade that stuns all nearby enemies for 1 second" as its
 * special; then "fires way too fast ... 3x slower and do 3x damage"). A cast looses one green missile from the orb when its
 * 4-tick startup ends, on a 66-tick cycle (0.55 s): it leaves the staff slowly, gathers speed over 0.22 s, and homes on the cursor (the user: "it should home on the cursor"; a turn
 * rate of 6.5 rad/s, so it sweeps round to where you point; with no cursor it seeks the nearest enemy in a 38° cone;
 * `ShotDef.homing`, `shots.ts`). 18 damage a missile, so a little under
 * the Edge's damage per second: it is a ranged, forgiving weapon. Up casts straight up; down (air) pokes the butt of the
 * staff under the feet and pogoes (16). **Heartwood** (the rapier's Ardor): every 40 hits heal 1 heart, at most 2 per
 * level, the count carrying over (`ardor.ts`). Special (L): the Stun Grenade (`sim/level/grenade.ts`). 2026-12-09
 * (the user: "make the staff shoot faster and not curve, just make it a straight glaring light towards the enemy", "the
 * projectiles slightly larger with a small explosion at the end"): the missile is now a lance of light that leaves at
 * full speed (34 tiles/s, no pull-away, no homing) straight at the cursor (no cursor: the way he faces), a third
 * larger, and bursts where it ends (a hit, stone, or the end of its 18 tiles): 6 damage to everything else within
 * 1.25 tiles (`ShotDef.blast`, `shots.ts`). Cadence and the 18 a hit are unchanged. Pure data.
 */
import type { ShotDef, SwingDef, WeaponDef } from '../../../schema/index.ts';
import { secs } from '../../../sim/tuning.ts';
import { ardorOnHit } from './ardor.ts';

/** The lance of light: full speed off the orb, dead straight at the cursor, bursting where it ends. */
export const BOLT: Omit<ShotDef, 'muzzle'> = {
  kind: 'bolt', count: 1, spreadDeg: 0, speed: 34, life: secs(0.55), radius: 0.45,
  damage: 18, knockback: 5, hitstop: 4, aimCursor: true,
  blast: { radius: 1.25, damage: 6, knockback: 4 },
};

/** startup 4 (the orb flares, then it leaves), active 2, recovery 60: a 66-tick cycle (3x the old 22). */
const CAST: Omit<SwingDef, 'box'> = { damage: 18, startup: 4, active: 2, recovery: 60, knockback: 0, hitstop: 0 };
/** No melee box: all of its damage rides on the missile. */
const NONE = { x: 0, y: 0, w: 0, h: 0 } as const;

export const STAFF: WeaponDef = {
  id: 'staff',
  name: 'Heartwood Staff',
  suit: 'H',
  chain: [{ ...CAST, box: NONE, shot: { ...BOLT, muzzle: { x: 22, y: -30 } } }],
  chainWindow: secs(0.3),
  up: { ...CAST, box: NONE, shot: { ...BOLT, muzzle: { x: 6, y: -42 } } },
  // Down (air): the staff's butt-end under the feet, 1.25 × 2 tiles, that pogoes.
  down: { ...CAST, damage: 6, startup: 3, active: 6, recovery: 20, box: { x: -10, y: -2, w: 20, h: 34 } },
  pogo: 16,
  special: 'grenade',
  hooks: { onHit: ardorOnHit },
  view: { nilSheet: 'bazaar-nil-staff', slashSheet: 'bazaar-slash-staff', icon: 'weapon-staff' },
};
