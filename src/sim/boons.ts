/**
 * The thirteen boons (DESIGN_BIBLE §8.2). `csvCard` and `csvText` are copied verbatim from `data/boons.csv`
 * (a test checks they match); the CSV's "Boon of Yasuo" is Fūjin by the user's word (2026-12-03).
 * Prices average exactly 200. Pure data. The user (2026-12-05): the dash is now everyone's (`BASE_MODS`), and Fūjin
 * became a Q/E active, a striking wind thrust; its `csvCard`/`csvText` stay the CSV's for provenance, `rule` is live.
 * Q/E actives fill the two slots in claim order and a third swaps out the older (`claimSlot`). Effects (P2-T10): movement passives → `moveModsFor` (sim.ts), damage →
 * `damageMods` (damage.ts), Fafnir → economy.ts, Loki and Norns → `grantBoon` (shop.ts), Achilles and the Q/E/R
 * actives → `src/sim/level/abilities.ts`.
 */
import type { BoonDef, BoonId, RunState } from '../schema/index.ts';
import { secs } from './tuning.ts';

export const BOONS: readonly BoonDef[] = [
  { id: 'hermes', name: 'Boon of Hermes', csvCard: '2', csvText: 'Faster movement speed', price: 100, kind: 'passive',
    rule: '+20% run speed, +15% acceleration.', icon: 'boon-hermes' },
  { id: 'iris', name: 'Boon of Iris', csvCard: '3', csvText: 'Double jump (one extra mid-air jump)', price: 140, kind: 'passive',
    rule: 'One double jump per airtime at 85% height; refreshed on landing and pogo.', icon: 'boon-iris' },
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
  /** Ra (R): once per run; a 0.6 s windup, then non-bosses die, courts lose 35% max HP, the Void and the God 20%. */
  ra: { windup: secs(0.6), court: 0.35, void: 0.2 },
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
export const SLOT_BOONS: readonly BoonId[] = ['valkyrie', 'zeus', 'fujin'];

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

/** Gives `id` (not owned yet) its place in `run.boons` and, for a Q/E active, a slot; returns the boon it swapped out. */
export function claimBoon(run: Pick<RunState, 'boons' | 'slots'>, id: BoonId): BoonId | null {
  if (run.boons.includes(id)) return null;
  const plan = slotPlan(run, id);
  if (plan?.replaces) run.boons.splice(run.boons.indexOf(plan.replaces), 1);
  run.boons.push(id);
  if (plan) run.slots[plan.key] = id;
  return plan?.replaces ?? null;
}

/** The average boon price: Fool's Fortune's price is computed from the data (§8.1, §9.3). */
export const AVERAGE_BOON_PRICE = Math.round(BOONS.reduce((s, b) => s + b.price, 0) / BOONS.length);
