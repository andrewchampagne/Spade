/**
 * Run state and the profile (DESIGN_BIBLE §4, §11; ARCHITECTURE §4.6). Types only.
 */
import type { CardId, VoidCardId } from './cards.ts';
import type { BoonId, WeaponId } from './items.ts';

/** The deck during a run. Order belongs to the sim (seeded RNG); physics only animates it. */
export interface DeckState {
  /** Cards still to draw; index 0 is the top. */
  draw: CardId[];
  /** Cleared cards, oldest first. */
  discard: CardId[];
  /** The card being played, if any. */
  current: CardId | null;
  /** Cards rolled holo when the deck was built (25% of every card, `DECK.holoChance`). */
  holo: CardId[];
  /** Next Loki Joker number (JKL1, JKL2…). */
  nextLoki: number;
  /** Shuffles so far; each shuffle re-mixes the `deck` stream with this count (v1's causal shuffle). */
  shuffles: number;
}

/** Everything about the current run. Plain data: serialisable and testable in Node. */
export interface RunState {
  /** The run's seed (all RNG streams derive from it). */
  readonly seed: number;
  /** The deck. */
  deck: DeckState;
  /** Playing cards drawn so far (RULES and Void cards excluded); `tier = floor((n − 1) / 18)`. `?tier=2` starts with n = 18. */
  n: number;
  /** Current hearts. */
  hearts: number;
  /** Max hearts (starts 10, cap 14). */
  maxHearts: number;
  /** Gold. */
  gold: number;
  /** Owned boons, in purchase order. */
  boons: BoonId[];
  /**
   * Boon levels past 1 (the ♦ reward, the user 2026-12-09: Hades's Pom of Power): absent means Lv 1. The tracks
   * are `BOON_TRACKS` in src/sim/boons.ts.
   */
  boonLevels: Partial<Record<BoonId, number>>;
  /** Gems won this run (the ♣ reward; a placeholder currency, the user 2026-12-09). They bank into `Profile.gems` as they are won. */
  gems: number;
  /**
   * The Q/E slots (the user, 2026-12-05): the Q/E actives (Valkyrie, Zeus, Fūjin) fill them in claim order; a third
   * one swaps out the one held longer (`claimSlot`, boons.ts). R is always Ra.
   */
  slots: { q: BoonId | null; e: BoonId | null };
  /** Current weapon. */
  weapon: WeaponId;
  /** Invincibility potions held (max 2). */
  potions: number;
  /** Holding a Death Defiance (max 1). */
  deathDefiance: boolean;
  /** Ra has been used this run. */
  raUsed: boolean;
  /** Size Charms bought (no cap; each makes every weapon 15% larger, the user 2026-12-05). */
  charms: number;
  /** The Void hand order, rolled when the deck empties; the God is always last. */
  voidOrder: VoidCardId[];
  /** Index into `voidOrder` of the next Void card. */
  voidIndex: number;
  /** Shop state for the current Joker: the two altar boons and whether Fool's Fortune was pulled. */
  shop: { altar: BoonId[]; fortunePulled: boolean; bought: string[] } | null;
  /** Totals for the run summary. */
  stats: { kills: number; goldEarned: number; heartsLost: number; levelsCleared: number; ticks: number };
  /**
   * The courts' trophies (the user, 2026-12-11: after every face card, a permanent +10% attack speed, +10% damage,
   * special damage or special cooldown): picks of each so far (`src/sim/trophies.ts`). Absent in older runs: none.
   */
  trophies?: Partial<Record<'attackSpeed' | 'damage' | 'specialDamage' | 'specialCooldown', number>>;
  /**
   * The void bar (the user, 2026-12-11: "an adrenaline system"), 0–1: a hit taken fills 5%, each point of damage
   * dealt 0.1%; full, X unleashes it (`src/sim/level/rage.ts`). Carries between levels. Absent in older runs: 0.
   */
  rage?: number;
  /** Small one-off facts (e.g. 'ardorHealed'); avoid growing this into a system. */
  flags: Record<string, number | boolean>;
}

/** Player settings (DESIGN_BIBLE §17). */
export interface Settings {
  /** 0–1. */
  master: number;
  /** 0–1. */
  music: number;
  /** 0–1. */
  sfx: number;
  /** 0 (off) – 1 (full). */
  shake: number;
  /** Fewer flashes and particles, no camera drift. */
  reducedMotion: boolean;
  /** Fullscreen on boot (desktop build). */
  fullscreen: boolean;
  /** Nil wears long hair instead of his hood (the default). Absent in older saves: the hood. */
  hair?: boolean;
}

/** What persists between runs. Kept tiny on purpose (no meta-progression: master plan §16). */
export interface Profile {
  /** Schema version. */
  readonly version: 1;
  /** False on a fresh profile: the RULES card is dealt first. */
  seenRules: boolean;
  /** Runs started. */
  runs: number;
  /** Runs won (the God beaten). */
  wins: number;
  /** Gems banked over every run (the ♣ reward; spent on nothing yet, the user 2026-12-09). Absent in older saves: 0. */
  gems?: number;
  /** Settings. */
  settings: Settings;
}

/**
 * Where the profile lives. Default: in memory (the user's words), so a reload is a fresh profile.
 * `?save=local` swaps in localStorage; a later login swaps in a server adapter. Async for that reason.
 */
export interface SaveStore {
  /** Returns null when there is no profile yet. */
  load(): Promise<Profile | null>;
  /** Saves the whole profile. */
  save(profile: Profile): Promise<void>;
  /** Deletes the profile. */
  clear(): Promise<void>;
}
