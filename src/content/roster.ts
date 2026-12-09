/**
 * Every enemy, hazard and boss id in the game, with its role and size (DESIGN_BIBLE §13–§15). Pure data,
 * framework-owned. The registry uses it so an id no stream has registered yet still gets the right
 * placeholder, threat cost and size (ARCHITECTURE §4.3), and `levels:check` can budget any level.
 */
import type { EnemyRole, SizeClass, Suit } from '../schema/index.ts';

/** One roster row. */
export interface RosterEntry {
  readonly id: string;
  readonly name: string;
  readonly suit: Suit | 'void';
  readonly role: EnemyRole;
  readonly size: SizeClass;
}

const row = (suit: Suit | 'void', role: EnemyRole, size: SizeClass, id: string, name: string): RosterEntry => ({ id, name, suit, role, size });

/**
 * The suit enemies (the bible's 28, plus the Sporeling, P3-AN-T08; the Tallow Pilgrim, ♣ Request #20; the Brigand, ♦ Request
 * #16; the Gravedigger and the Mourning Angel, ♠ Requests #1–#2, the user: "mostly heavy hitters"; the Archangel, ♠ Request
 * #3, the user: "one of them should have an archangel style feel"; the ♥ Heartwood beasts, ♥ Request #1) plus summons, splits and hazard actors.
 */
export const ENEMY_ROSTER: readonly RosterEntry[] = [
  row('C', 'crawler', 'S', 'glowmite', 'Glowmite'),
  row('C', 'crawler', 'S', 'sporeling', 'Sporeling'),
  row('C', 'crawler', 'M', 'tallow-pilgrim', 'Tallow Pilgrim'),
  row('C', 'flitter', 'S', 'wisp', 'Wisp'),
  row('C', 'ranged', 'M', 'lantern-monk', 'Lantern Monk'),
  row('C', 'sentinel', 'L', 'mossback', 'Mossback'),
  row('C', 'warden', 'M', 'candlewarden', 'Candlewarden'),
  row('C', 'brute', 'L', 'quartz-hulk', 'Quartz Hulk'),
  row('C', 'elite', 'L', 'lantern-revenant', 'Lantern Revenant'),
  row('S', 'crawler', 'S', 'inkling', 'Inkling'),
  row('S', 'crawler', 'M', 'gravedigger', 'Gravedigger'),
  row('S', 'flitter', 'S', 'wraith', 'Wraith'),
  row('S', 'flitter', 'M', 'archangel', 'Archangel'),
  row('S', 'ranged', 'M', 'scythe-acolyte', 'Scythe Acolyte'),
  row('S', 'sentinel', 'S', 'gloom-totem', 'Gloom Totem'),
  row('S', 'sentinel', 'L', 'mourning-angel', 'Mourning Angel'),
  row('S', 'warden', 'M', 'bell-warden', 'Bell Warden'),
  row('S', 'brute', 'L', 'scythebearer', 'Scythebearer'),
  row('S', 'elite', 'L', 'hollow-reaper', 'Hollow Reaper'),
  row('D', 'crawler', 'S', 'squire', 'Squire'),
  row('D', 'crawler', 'M', 'brigand', 'Brigand'),
  row('D', 'flitter', 'S', 'war-hawk', 'War Hawk'),
  row('D', 'ranged', 'M', 'longbow-archer', 'Longbow Archer'),
  row('D', 'sentinel', 'M', 'ballista', 'Ballista'),
  row('D', 'warden', 'M', 'shieldbearer', 'Shieldbearer'),
  row('D', 'brute', 'L', 'lancer-knight', 'Lancer Knight'),
  row('D', 'elite', 'L', 'knight-errant', 'Knight-Errant'),
  // ♥ The Heartwood's beasts (P3-HE-T01, the user, 2026-12-09: "mostly beast focused ... they move quick and are large,
  // and not many flyers"): they replace Ember Peaks' flyers; one flyer, the Hornowl.
  row('H', 'crawler', 'M', 'duskwolf', 'Duskwolf'),
  row('H', 'crawler', 'L', 'tuskboar', 'Tuskboar'),
  row('H', 'flitter', 'L', 'hornowl', 'Hornowl'),
  row('H', 'ranged', 'L', 'cinderback', 'Cinderback'),
  row('H', 'sentinel', 'L', 'bellows-toad', 'Bellows Toad'),
  row('H', 'warden', 'L', 'ironhorn-ram', 'Ironhorn Ram'),
  row('H', 'brute', 'L', 'ember-bear', 'Ember Bear'),
  row('H', 'elite', 'XL', 'elder-hart', 'The Elder Hart'),
  // Summons and splits (no gold, no threat).
  row('S', 'minion', 'S', 'inklet', 'Inklet'),
  row('void', 'minion', 'S', 'choir-wisp', 'Choir Wisp'),
  row('void', 'minion', 'M', 'void-spawn', 'Void Spawn'),
  // Hazard actors (threat 0; streams write their brains).
  row('C', 'hazard', 'S', 'stalactite', 'Stalactite'),
  row('S', 'hazard', 'S', 'bell', 'Pogo Bell'),
  row('D', 'hazard', 'M', 'pendulum', 'Pendulum Axe'),
  row('H', 'hazard', 'S', 'rockfall', 'Rockfall'),
];

/** Threat cost by role (DESIGN_BIBLE §13.1). */
export const THREAT_COST: Readonly<Record<EnemyRole, number>> = {
  crawler: 1, flitter: 1.5, ranged: 2, sentinel: 2.5, warden: 3, brute: 4, elite: 8, minion: 0, hazard: 0,
};

/** Boss ids: one def per court face (variants per suit), the Void three, the God (DESIGN_BIBLE §14–§15). */
export const BOSS_IDS = ['knave', 'matriarch', 'sovereign', 'v-bishop', 'v-cultist', 'v-horror', 'god'] as const;

/** Court variant ids by face and suit (DESIGN_BIBLE §14.6). */
export const COURT_VARIANTS: Readonly<Record<'knave' | 'matriarch' | 'sovereign', Readonly<Record<Suit, string>>>> = {
  knave: { C: 'lamplit-knave', S: 'pale-knave', D: 'crimson-knave', H: 'ember-knave' },
  matriarch: { C: 'queen-of-lanterns', S: 'queen-of-mourning', D: 'queen-of-thorns', H: 'queen-of-skies' },
  sovereign: { C: 'king-beneath', S: 'king-of-the-pale-throne', D: 'iron-oak-king', H: 'summit-king' },
};
