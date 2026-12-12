/**
 * The nineteen boons (DESIGN_BIBLE §8.2). `csvCard` and `csvText` are copied verbatim from `data/boons.csv`
 * (a test checks they match); the CSV's "Boon of Yasuo" is Fūjin by the user's word (2026-12-03).
 * Prices average exactly 200. Pure data. The user (2026-12-05): the dash is now everyone's (`BASE_MODS`), and Fūjin
 * became a Q/E active, a striking wind thrust; its `csvCard`/`csvText` stay the CSV's for provenance, `rule` is live.
 * The user (2026-12-08) added three: Poseidon (a shield that negates a hit), Chaos (a Q/E void geyser, once a level) and
 * Chronos (a Q/E time stop); their CSV rows are the user's words and their card is the Joker (they are off the deck).
 * The user (2026-12-11): the double jump is everyone's (`moveModsFor`), and Iris became a wind aura on it; three more
 * Q/E actives, Joker cards too: Atlas (a falling void sphere, once a level), Athena (the next attack ×3) and Artemis
 * (ten seeking arrows). Their prices (220, 180, 200) keep the average at 200.
 * Q/E actives fill the two slots in claim order and a third swaps out the older (`claimSlot`). Effects (P2-T10): movement passives → `moveModsFor` (sim.ts), damage →
 * `damageMods` (damage.ts), Fafnir → economy.ts, Loki and Norns → `grantBoon` (shop.ts), Achilles, Poseidon and the
 * Q/E/R actives → `src/sim/level/abilities.ts`.
 */
import type { BoonDef, BoonId, RunState } from '../schema/index.ts';
import { FAFNIR, secs } from './tuning.ts';

export const BOONS: readonly BoonDef[] = [
  { id: 'hermes', name: 'Boon of Hermes', csvCard: '2', csvText: 'Faster movement speed', price: 100, kind: 'passive',
    rule: '+20% run speed, +15% acceleration.', icon: 'boon-hermes' },
  { id: 'iris', name: 'Boon of Iris', csvCard: '3', csvText: 'Double jump (one extra mid-air jump)', price: 140, kind: 'passive',
    rule: 'Your double jump bursts a wispy wind aura: 5 damage to everything within 2.75 tiles, shoved outward.', icon: 'boon-iris' },
  { id: 'fujin', name: 'Boon of Fūjin', csvCard: '4', csvText: 'Dash (short burst of speed, on a cooldown)', price: 160, kind: 'active',
    key: 'Q', cooldown: secs(4),
    rule: 'Q/E: a wind thrust; lunge 5 tiles, piercing everything in the way for 20, untouchable mid-lunge. 4 s recharge.',
    icon: 'boon-fujin' },
  { id: 'fafnir', name: 'Boon of Fafnir', csvCard: '5', csvText: 'Earn extra gold on level complete', price: 120, kind: 'passive',
    rule: 'Level-clear gold ×1.4, then +5.', icon: 'boon-fafnir' },
  { id: 'beowulf', name: 'Boon of Beowulf', csvCard: '6',
    csvText: '10% chance on hit to critically hit: a crit instantly kills a normal enemy or deals 2x damage to a boss', price: 220, kind: 'passive',
    rule: '10% per hit to crit: kills any non-boss outright, ×2 on bosses.', icon: 'boon-beowulf' },
  { id: 'fenrir', name: 'Boon of Fenrir', csvCard: '7', csvText: 'Increased attack speed and damage', price: 240, kind: 'passive',
    rule: 'Swing cycles ÷1.25 (min 8 ticks), +20% damage.', icon: 'boon-fenrir' },
  { id: 'loki', name: 'Boon of Loki', csvCard: '8', csvText: 'Replaces one card in the deck with a Joker', price: 150, kind: 'onBuy',
    rule: "On buy: a random remaining number or court card becomes Loki's Joker.", icon: 'boon-loki' },
  { id: 'norns', name: 'Boon of the Norns', csvCard: '9',
    csvText: 'Cheat the Cards: the next 3 levels you play are automatically the 3 lowest-valued cards left in the deck (2-10 then Jack, Queen, King)',
    price: 130, kind: 'onBuy', rule: 'On buy: the 3 lowest remaining cards move to the top, ascending.', icon: 'boon-norns' },
  { id: 'achilles', name: 'Boon of Achilles', csvCard: '10', csvText: 'Brief invulnerability when health drops below 20%', price: 180, kind: 'passive',
    rule: 'Below 20% of max hearts: 3 s invulnerable, once per level.', icon: 'boon-achilles' },
  { id: 'heracles', name: 'Boon of Heracles', csvCard: 'Jack', csvText: 'Damage bonus that grows stronger over the course of a level', price: 230,
    kind: 'passive', rule: '+1% damage per second in a level, up to +50%; resets each level.', icon: 'boon-heracles' },
  { id: 'valkyrie', name: 'Boon of the Valkyrie', csvCard: 'Queen',
    csvText: 'Active ability bound to Q with a 20 second recharge: an angelic sword drops from the sky onto an impact area slightly in front of the player and hits 5 times in that area. It can hit multiple enemies.',
    price: 300, kind: 'active', key: 'Q', cooldown: secs(20), rule: 'Q/E: a sword falls 3 tiles ahead; 5 strikes of 15 in a 4×3 area. 20 s recharge.',
    icon: 'boon-valkyrie' },
  { id: 'zeus', name: 'Boon of Zeus', csvCard: 'King',
    csvText: 'Active ability bound to E with a 5 second recharge: fires a homing lightning bolt that deals 2 hits of damage. It phases through walls and can strike any target, prioritizing the enemy closest to the cursor.',
    price: 280, kind: 'active', key: 'E', cooldown: secs(5), rule: 'Q/E: a homing bolt through walls, 2 hits of 12, at the enemy nearest the cursor. 5 s recharge.',
    icon: 'boon-zeus' },
  { id: 'ra', name: 'Boon of Ra', csvCard: 'Ace',
    csvText: 'Active ability bound to R, one use only (no recharge): a massive sun blast destroys every enemy in the level', price: 350,
    kind: 'active', key: 'R', usesPerRun: 1,
    rule: 'R, once per run: every living non-boss dies; courts lose 35% max HP, Void and the God 20%.', icon: 'boon-ra' },
  { id: 'poseidon', name: 'Boon of Poseidon', csvCard: 'Joker',
    csvText: 'A semi-translucent shield bubble around the character that negates one hit and refreshes every 20 seconds',
    price: 220, kind: 'passive', rule: 'A water bubble negates the next hit (spikes too), then re-forms 20 s later. Every level opens with it up.',
    icon: 'boon-poseidon' },
  { id: 'chaos', name: 'Boon of Chaos', csvCard: 'Joker',
    csvText: 'Active ability, one use per level: stand still for a 2 second channel, then a wide voidish purple geyser erupts from the bottom of the map to the top where you stand and deals 10 damage',
    price: 160, kind: 'active', key: 'Q', usesPerLevel: 1,
    rule: 'Q/E, once per level: channel 2 s standing still, then a void-fire geyser erupts under you, floor to ceiling, 3 tiles wide, 10 damage to everything in it.',
    icon: 'boon-chaos' },
  { id: 'chronos', name: 'Boon of Chronos', csvCard: 'Joker',
    csvText: 'Active ability with a 20 second recharge: freezes time for 3 seconds, the screen goes black and white and every enemy projectile is destroyed; you cannot attack but you are invincible and can phase through enemies',
    price: 220, kind: 'active', key: 'E', cooldown: secs(20),
    rule: 'Q/E: stop time 3 s. The screen goes grey, every enemy shot is destroyed, enemies freeze; you cannot attack but are untouchable. 20 s recharge.',
    icon: 'boon-chronos' },
  { id: 'atlas', name: 'Boon of Atlas', csvCard: 'Joker',
    csvText: 'Active ability, one use per level: drops a huge crumbly void sphere onto the battlefield that does massive damage (two thirds of the Boon of Chaos) in a wider area',
    price: 220, kind: 'active', key: 'Q', usesPerLevel: 1,
    rule: 'Q/E, once per level: a huge crumbling void sphere drops from above onto the cursor and bursts: 7 damage to everything within 4 tiles.',
    icon: 'boon-atlas' },
  { id: 'athena', name: 'Boon of Athena', csvCard: 'Joker',
    csvText: 'Active ability with a 10 second recharge: empowers your next attack for 3 seconds, making it deal triple damage with a cool impact frame',
    price: 180, kind: 'active', key: 'E', cooldown: secs(10),
    rule: 'Q/E: for 3 s your next attack that lands deals triple damage, with an impact frame. 10 s recharge.',
    icon: 'boon-athena' },
  { id: 'artemis', name: 'Boon of Artemis', csvCard: 'Joker',
    csvText: 'Active ability with a 10 second recharge: shoots out 10 seeking arrows that each do 2 damage; the arrows go away after a short while if nothing happens',
    price: 200, kind: 'active', key: 'Q', cooldown: secs(10),
    rule: 'Q/E: 10 moonlit arrows fan out and seek the nearest enemies, 2 damage each; unspent arrows fade after 1.6 s. 10 s recharge.',
    icon: 'boon-artemis' },
];

/**
 * The boons' numbers (DESIGN_BIBLE §8.2, timings and edge rules under the table). Fafnir's are `FAFNIR` in tuning.ts;
 * the cooldowns are the defs' `cooldown` above. Distances in tiles, times in ticks.
 */
export const BOON = {
  /** Hermes: +20% run speed, +15% acceleration. */
  hermesSpeed: 1.2,
  hermesAccel: 1.15,
  /** Beowulf: 10% per hit to crit (§7.1 step 3). */
  beowulfCrit: 0.1,
  /** Fenrir: swing cycles ÷ 1.25 (the 8-tick floor is `scaleSwing`'s), +20% damage. */
  fenrirSpeed: 1.25,
  fenrirBonus: 0.2,
  /** Heracles: +1% per whole second in the level, capped at +50%. */
  heraclesPerSec: 0.01,
  heraclesCap: 0.5,
  /** Achilles: below 20% of current max hearts (10 max → 1 heart), 3 s invulnerable, once per level. */
  achillesFrac: 0.2,
  achillesTicks: secs(3),
  /** Valkyrie (Q): a sword falls 3 tiles ahead onto a 4×3 area; cast 0.15 s, first strike at 0.4 s, then 0.12 s apart. */
  valkyrie: { ahead: 3, w: 4, h: 3, strikes: 5, damage: 15, cast: secs(0.15), first: secs(0.4), gap: secs(0.12), drop: 8 },
  /** Zeus (E): a homing bolt 30 tiles/s turning 720°/s, 2 hits of 12 (0.1 s apart), at the enemy nearest the cursor within 20 tiles. */
  zeus: { speed: 30, turn: (720 * Math.PI) / 180, hits: 2, damage: 12, cast: secs(0.1), gap: secs(0.1), range: 20, blind: 12, reach: 0.6, life: secs(2) },
  /**
   * Fūjin (Q/E, the user 2026-12-05): a lunge of `distance` tiles over `ticks` (gravity off, like the dash) toward the
   * held direction (else facing); the spear tip reaches `reach` tiles past Nil's centre and pierces each target once for
   * `damage` (knockback `knockback`); Nil is invulnerable for the lunge plus `grace` ticks.
   */
  fujin: { distance: 5, ticks: secs(0.15), reach: 1.6, back: 0.4, top: 1.9, bottom: 0.25, damage: 20, knockback: 10, grace: secs(0.1), hitstop: 5 },
  /**
   * Poseidon (passive, the user 2026-12-08): a water bubble that negates one hit (enemy, shot or hazard), then re-forms
   * `reform` ticks later; Nil is untouchable `grace` ticks after it pops (a multi-hit does not eat his health).
   */
  poseidon: { reform: secs(20), grace: secs(0.6) },
  /**
   * Chaos (Q/E, the user 2026-12-08): Nil channels `channel` ticks rooted (a jump, a dash or a knock-back breaks it and
   * spends nothing), then a void-fire geyser `halfWidth` × 2 tiles wide erupts under him: its front rises through the
   * whole map in `rise` ticks, hitting everything once for `damage` through the §7.1 pipeline, and burns on for
   * `hold` + `fade` ticks. Once per level (no recharge).
   */
  chaos: { channel: secs(2), rise: secs(0.3), hold: secs(0.5), fade: secs(0.4), halfWidth: 1.5, damage: 10, knockback: 3 },
  /**
   * Chronos (Q/E, the user 2026-12-08): time stops for `ticks`: enemies, bosses, their shots and the level's threat
   * freeze, every hostile shot is destroyed, Nil is untouchable and still swings and shoots (the user, 2026-12-10: his
   * new shots fly through the stopped world); `grace` more ticks of i-frames after it lifts. Recharge 20 s from the cast (the def's `cooldown`).
   */
  chronos: { ticks: secs(2), grace: secs(0.4) },
  /** Ra (R): once per run; a 0.6 s windup, then non-bosses die, courts lose 35% max HP, the Void and the God 20%. */
  ra: { windup: secs(0.6), court: 0.35, void: 0.2 },
  /**
   * Iris (passive, the user 2026-12-11: the double jump is everyone's now, and Iris "explodes an aura around you (like a
   * whistful, windy circular aura)" with "mild damage (like 5)"): every air jump bursts a ring of wind `radius` tiles
   * round Nil's chest: `damage` to each target in it once, a shove outward; the ring lives `life` ticks on screen.
   */
  iris: { damage: 5, radius: 2.75, knockback: 9, life: secs(0.5), hitstop: 3 },
  /**
   * Atlas (Q/E, once per level; the user 2026-12-11: "drops a huge crumbly void sphere onto the battlefield ... like
   * whatever the [Chaos] boon does but like 67 percent as much as that, but hits in a wider area"): a short cast, then
   * a sphere `radius` tiles round forms `height` tiles over the floor under the cursor (no cursor: `ahead` tiles in
   * front) and falls under `gravity` (tiles/s²), shedding rubble. It bursts on the floor (or the first stone or body it
   * meets): `share` × the Chaos damage at Atlas's level to everything within `blast` tiles, once, and a shove.
   */
  atlas: { cast: secs(0.3), height: 13, gravity: 120, radius: 2.1, blast: 4, share: 0.67, knockback: 14, ahead: 6, maxDrop: 30, crater: secs(0.9) },
  /**
   * Athena (Q/E; the user 2026-12-11: "empowers your next attack for 3 seconds making it deal triple damage, and giving
   * it a cool impact frame. this has a 10 second cooldown"): for `ticks` the weapon is empowered; the first swing or
   * shot of it that lands deals × the track's multiplier (Lv 1: 3) on every target it hits, with an impact frame and a
   * long `hitstop`. Unused, it fades. The recharge is the def's `cooldown`, from the cast.
   */
  athena: { ticks: secs(3), mult: 3, hitstop: 16 },
  /**
   * Artemis (Q/E; the user 2026-12-11: "shoots out 10 seaking arrows that each do 2 damage, and has a 10 second
   * cooldown. the arrows go away after a short while if nothing happens"): the arrows fan out over `fan` degrees round
   * the cursor's heading, leave at `speed` tiles/s and home on the enemies nearest Nil within `range` (shared round),
   * turning `turn` rad/s (tightening over time); they pass through stone (moonlight). Each strikes once for `damage`;
   * an arrow with nothing to seek slows and fades after `life` ticks.
   */
  artemis: { damage: 2, fan: 150, speed: 21, turn: 7, range: 16, life: secs(1.6), reach: 0.55, cast: secs(0.12), stagger: 2 },
  /** Excommunicate (the Void Bishop): 8 s. */
  excommunicateTicks: secs(8),
} as const;

const BY_ID = new Map<string, BoonDef>(BOONS.map((b) => [b.id, b]));

export function boon(id: BoonId): BoonDef {
  return BY_ID.get(id)!;
}

export function isBoonId(id: string): id is BoonId {
  return BY_ID.has(id);
}

/** The Q/E slots (the user, 2026-12-05). */
export type SlotKey = 'q' | 'e';
/** The boons that live in a Q/E slot. */
export const SLOT_BOONS: readonly BoonId[] = ['valkyrie', 'zeus', 'fujin', 'chaos', 'chronos', 'atlas', 'athena', 'artemis'];

export function isSlotBoon(id: BoonId): boolean {
  return SLOT_BOONS.includes(id);
}

/**
 * Where a not-yet-owned Q/E active would go: its preferred slot if free, else the other free one, else the slot of the
 * one held longer (earlier in `run.boons`), which it replaces. Null for boons that take no slot or are owned already.
 */
export function slotPlan(run: Pick<RunState, 'boons' | 'slots'>, id: BoonId): { key: SlotKey; replaces: BoonId | null } | null {
  if (!isSlotBoon(id) || run.boons.includes(id)) return null;
  const home: SlotKey = boon(id).key === 'E' ? 'e' : 'q';
  const other: SlotKey = home === 'q' ? 'e' : 'q';
  if (!run.slots[home]) return { key: home, replaces: null };
  if (!run.slots[other]) return { key: other, replaces: null };
  const older: SlotKey = run.boons.indexOf(run.slots.q!) <= run.boons.indexOf(run.slots.e!) ? 'q' : 'e';
  return { key: older, replaces: run.slots[older] };
}

/**
 * Gives `id` (not owned yet) its place in `run.boons` and, for a Q/E active, a slot; returns the boon it swapped out
 * (its level goes with it: won back later, it starts again at Lv 1).
 */
export function claimBoon(run: Pick<RunState, 'boons' | 'slots'> & { boonLevels?: RunState['boonLevels'] }, id: BoonId): BoonId | null {
  if (run.boons.includes(id)) return null;
  const plan = slotPlan(run, id);
  if (plan?.replaces) {
    run.boons.splice(run.boons.indexOf(plan.replaces), 1);
    if (run.boonLevels) delete run.boonLevels[plan.replaces];
  }
  run.boons.push(id);
  if (plan) run.slots[plan.key] = id;
  return plan?.replaces ?? null;
}

// ── Upgrades (the ♦ reward) ─────────────────────────────────────────────────────────────────────────────────

/**
 * One boon's upgrade track (the user, 2026-12-09: "do what hades does", its Pom of Power). `values[0]` is the boon
 * as bought (Lv 1, the numbers above); each ♦ upgrade climbs one level, and every step is smaller than the last
 * (diminishing returns), up to Lv 6. Values are in the code's units; `show` writes one for the reward card.
 */
export interface BoonTrack {
  /** What grows, as the card names it ("Damage per strike"). */
  readonly stat: string;
  /** Lv 1 … Lv 6. */
  readonly values: readonly number[];
  readonly show: (v: number) => string;
}

/** Chaos's geyser damage, Lv 1 … Lv 6 (Atlas deals two thirds of it at the same level). */
const CHAOS_DAMAGE: readonly number[] = [BOON.chaos.damage, 15, 19, 22, 24, 25];

const pct = (v: number): string => `${Math.round(v * 100)}%`;
const plusPct = (v: number): string => `+${Math.round(v * 100)}%`;
const plain = (v: number): string => String(v);
const sec = (v: number): string => `${v} s`;

/**
 * The tracks (steps in brackets: each one smaller). Loki and the Norns act once, on the buy, so they have none
 * (Hades has boons a Pom cannot touch too); a spent Ra cannot be upgraded (`canUpgrade`).
 */
export const BOON_TRACKS: Readonly<Partial<Record<BoonId, BoonTrack>>> = {
  /** Run speed (+6, +5, +4, +3, +2 points); acceleration keeps 3/4 of the speed bonus (Lv 1: +15%). */
  hermes: { stat: 'Run speed', values: [BOON.hermesSpeed, 1.26, 1.31, 1.35, 1.38, 1.4], show: (v) => plusPct(v - 1) },
  /** The wind aura's damage (+5, +4, +3, +2, +1); the double jump itself is everyone's (2026-12-11). */
  iris: { stat: 'Aura damage', values: [BOON.iris.damage, 10, 14, 17, 19, 20], show: plain },
  /** The thrust's damage (+6, +5, +4, +3, +2). */
  fujin: { stat: 'Thrust damage', values: [BOON.fujin.damage, 26, 31, 35, 38, 40], show: plain },
  /** The clear-gold multiplier, before the +5 (+0.15, +0.13, +0.10, +0.08, +0.06). */
  fafnir: { stat: 'Clear gold', values: [FAFNIR.mult, 1.55, 1.68, 1.78, 1.86, 1.92], show: (v) => `×${v}` },
  /** Crit chance (+5, +4, +3, +2, +1 points). */
  beowulf: { stat: 'Crit chance', values: [BOON.beowulfCrit, 0.15, 0.19, 0.22, 0.24, 0.25], show: pct },
  /** The damage bonus (+8, +6, +5, +4, +3 points); the swing speed stays ÷1.25. */
  fenrir: { stat: 'Damage bonus', values: [BOON.fenrirBonus, 0.28, 0.34, 0.39, 0.43, 0.46], show: plusPct },
  /** Seconds untouchable (+0.8, +0.6, +0.5, +0.4, +0.3). */
  achilles: { stat: 'Invulnerability', values: [3, 3.8, 4.4, 4.9, 5.3, 5.6], show: sec },
  /** The cap (+12, +10, +8, +6, +4 points); the climb per second grows with it, so it still tops out at 50 s. */
  heracles: { stat: 'Damage cap', values: [BOON.heraclesCap, 0.62, 0.72, 0.8, 0.86, 0.9], show: plusPct },
  /** Each of the five strikes (+5, +4, +3, +2, +1). */
  valkyrie: { stat: 'Damage per strike', values: [BOON.valkyrie.damage, 20, 24, 27, 29, 30], show: plain },
  /** Each of the bolt's two hits (+5, +4, +3, +2, +1). */
  zeus: { stat: 'Damage per hit', values: [BOON.zeus.damage, 17, 21, 24, 26, 27], show: plain },
  /** A court's share of max HP (+7, +5, +4, +3, +2 points); the Void and the God lose 4/7 of it (Lv 1: 20%). */
  ra: { stat: 'Court damage', values: [BOON.ra.court, 0.42, 0.47, 0.51, 0.54, 0.56], show: pct },
  /** Seconds for the bubble to re-form (−3, −2.5, −2, −1.5, −1). */
  poseidon: { stat: 'Bubble re-forms in', values: [20, 17, 14.5, 12.5, 11, 10], show: sec },
  /** The geyser's damage (+5, +4, +3, +2, +1). */
  chaos: { stat: 'Geyser damage', values: CHAOS_DAMAGE, show: plain },
  /** Seconds of stopped time, from 2 s (the user, 2026-12-10) (+0.6, +0.5, +0.4, +0.3, +0.2). */
  chronos: { stat: 'Time stop', values: [2, 2.6, 3.1, 3.5, 3.8, 4], show: sec },
  /** Two thirds of the geyser's at the same level (the user's "67 percent"), to a tenth; shown whole. */
  atlas: { stat: 'Sphere damage', values: CHAOS_DAMAGE.map((v) => Math.round(v * BOON.atlas.share * 10) / 10), show: (v) => String(Math.round(v)) },
  /** The empowered hit's multiplier (+0.4, +0.3, +0.2, +0.15, +0.1). */
  athena: { stat: 'Empowered hit', values: [BOON.athena.mult, 3.4, 3.7, 3.9, 4.05, 4.15], show: (v) => `×${v}` },
  /** Arrows a volley (+5, +4, +3, +2, +1). */
  artemis: { stat: 'Arrows', values: [10, 15, 19, 22, 24, 25], show: plain },
};

/** The highest level any boon reaches. */
export const MAX_BOON_LEVEL = 6;

type LevelRun = Pick<RunState, 'boons'> & { readonly boonLevels?: RunState['boonLevels'] };

/** A boon's level: 0 when not owned, else 1 + its upgrades. */
export function boonLevel(run: LevelRun, id: BoonId): number {
  if (!run.boons.includes(id)) return 0;
  return Math.max(1, Math.min(MAX_BOON_LEVEL, run.boonLevels?.[id] ?? 1));
}

/** The boon's growing number at its level (Lv 1 when not owned or it has no track: then 0). */
export function boonValue(run: LevelRun, id: BoonId): number {
  const t = BOON_TRACKS[id];
  if (!t) return 0;
  return t.values[Math.max(1, boonLevel(run, id)) - 1]!;
}

/** True when a ♦ upgrade can raise this boon: owned, on a track, under Lv 6, and not a spent Ra. */
export function canUpgrade(run: LevelRun & Pick<RunState, 'raUsed'>, id: BoonId): boolean {
  if (!BOON_TRACKS[id] || !run.boons.includes(id)) return false;
  if (id === 'ra' && run.raUsed) return false;
  return boonLevel(run, id) < MAX_BOON_LEVEL;
}

/** Raises a boon one level (the ♦ reward); false when it cannot. */
export function upgradeBoon(run: Pick<RunState, 'boons' | 'boonLevels' | 'raUsed'>, id: BoonId): boolean {
  if (!canUpgrade(run, id)) return false;
  run.boonLevels[id] = boonLevel(run, id) + 1;
  return true;
}

/** What an upgrade does, for the reward card: "Damage per strike", "15" → "20", Lv 1 → Lv 2. */
export function upgradePreview(run: LevelRun, id: BoonId): { stat: string; from: string; to: string; level: number } | null {
  const t = BOON_TRACKS[id];
  const lv = boonLevel(run, id);
  if (!t || lv < 1 || lv >= MAX_BOON_LEVEL) return null;
  return { stat: t.stat, from: t.show(t.values[lv - 1]!), to: t.show(t.values[lv]!), level: lv };
}

// The live numbers the sim reads (the boon's level picks them; Lv 1 is the table up top).
/** Hermes: run speed and acceleration multipliers. */
export const hermesMods = (run: LevelRun): { speed: number; accel: number } => {
  const v = boonValue(run, 'hermes');
  return { speed: v, accel: 1 + ((v - 1) * (BOON.hermesAccel - 1)) / (BOON.hermesSpeed - 1) };
};
/** Heracles: the cap and the climb per whole second (it tops out after the same 50 s at every level). */
export const heraclesRate = (run: LevelRun): { cap: number; perSec: number } => {
  const cap = run.boons.includes('heracles') ? boonValue(run, 'heracles') : BOON.heraclesCap;
  return { cap, perSec: (BOON.heraclesPerSec * cap) / BOON.heraclesCap };
};
/** Ra: the share of max HP a court loses, and the Void's and the God's (4/7 of it). */
export const raShare = (run: LevelRun, card: 'court' | 'void'): number => {
  const court = run.boons.includes('ra') ? boonValue(run, 'ra') : BOON.ra.court;
  return card === 'court' ? court : (court * BOON.ra.void) / BOON.ra.court;
};

/** The average boon price: Fool's Fortune's price is computed from the data (§8.1, §9.3). */
export const AVERAGE_BOON_PRICE = Math.round(BOONS.reduce((s, b) => s + b.price, 0) / BOONS.length);
