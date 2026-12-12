/**
 * The level-exit rewards (the user, 2026-12-09: "a hades like system ... you get a reward right before leaving a
 * level"). Pressing W in the open exit gate of a number card or a court offers its suit's reward, taken before Nil
 * leaves:
 * - ♦ Diamonds: upgrade one owned boon, a choice of up to 3 (Hades's Pom of Power; the tracks are `BOON_TRACKS`).
 * - ♣ Clubs: +3 hearts, +20 gold, +10 gems (gems are a placeholder currency: nothing spends them yet).
 * - ♠ Spades: a new boon, a choice of 2 random unowned ones (the shop's eligibility: Loki and the Norns only while a
 *   card qualifies).
 * - ♥ Hearts: +1 max heart for the rest of the run, filled (at the cap: +3 hearts instead).
 * Fallbacks: ♦ with nothing to upgrade offers ♠'s new boons; ♠ with every boon owned offers ♦'s upgrades; neither: gold.
 * Aces (the fountain and its chest), Jokers (the shop), RULES, the Void and the God give none.
 * A court won (J, Q, K) first offers its trophy (the user, 2026-12-11: "after every face card wins you can permanently
 * upgrade your attack speed (by 10 percent) your damage (by 10 percent each time), special damage, or special
 * cooldown"): all four, one taken (`rollTrophy`, `trophies.ts`), then its suit's reward as above.
 * Pure; the `reward` overlay shows the offer and reports the pick. Stream `reward:<card>`.
 */
import type { RngStreams } from '../core/rng.ts';
import type { BoonId, CardId, RunState, Suit } from '../schema/index.ts';
import { boon, canUpgrade, slotPlan, upgradeBoon } from './boons.ts';
import { parseCard } from './cards.ts';
import { addMaxHeart, earnGold, heal } from './run.ts';
import { eligibleBoons, grantBoon, type GrantResult } from './shop.ts';
import { takeTrophy, TROPHY_IDS, type TrophyId } from './trophies.ts';
import { HEARTS, REWARD } from './tuning.ts';

/** upgrade: ♦ · boon: ♠ · spoils: ♣ · heart: ♥ · gold: the last fallback · trophy: a court's, before its suit's. */
export type RewardKind = 'upgrade' | 'boon' | 'spoils' | 'heart' | 'gold' | 'trophy';

/** What a gate offers. */
export interface RewardOffer {
  readonly card: CardId;
  readonly suit: Suit;
  readonly kind: RewardKind;
  /** upgrade, boon: the boons to choose between (one is taken); empty for the fixed rewards. */
  readonly boons: readonly BoonId[];
  /** spoils, heart (and gold): what is given. */
  readonly hearts: number;
  readonly gold: number;
  readonly gems: number;
  readonly maxHearts: number;
  /** The suit's own reward was not possible (♦ with nothing to upgrade, ♠ with every boon owned). */
  readonly fallback: boolean;
  /** trophy: the trophies to choose between (one is taken). */
  readonly trophies?: readonly TrophyId[];
}

/** What taking it did. */
export interface RewardResult {
  readonly kind: RewardKind;
  /** upgrade, boon: the boon taken. */
  readonly boon?: BoonId;
  /** upgrade: its new level. */
  readonly level?: number;
  /** boon: what claiming it did (a Q/E active swapped out, Loki's Joker, the Norns' cards). */
  readonly grant?: GrantResult;
  readonly healed: number;
  readonly gold: number;
  readonly gems: number;
  readonly maxHearts: number;
  /** trophy: the one taken and how many of it the run holds now. */
  readonly trophy?: TrophyId;
  readonly count?: number;
}

/** The suit whose reward a card's exit gives: number cards and courts; null for every other card. */
export function rewardSuit(card: CardId): Suit | null {
  const c = parseCard(card);
  return (c.kind === 'number' || c.kind === 'face') && c.suit ? c.suit : null;
}

/** ♦ candidates: owned boons that can still climb (on a track, under Lv 6, not a spent Ra). */
export function upgradeable(run: RunState): BoonId[] {
  return run.boons.filter((id) => canUpgrade(run, id));
}

const base = (card: CardId, suit: Suit): Omit<RewardOffer, 'kind' | 'boons'> => ({
  card, suit, hearts: 0, gold: 0, gems: 0, maxHearts: 0, fallback: false,
});

/** Rolls what `card`'s gate offers (null: no reward). The choices are drawn from the run's `reward:<card>` stream. */
export function rollReward(run: RunState, streams: RngStreams, card: CardId): RewardOffer | null {
  const suit = rewardSuit(card);
  if (!suit) return null;
  const rng = streams.get(`reward:${card}`);
  const o = base(card, suit);
  if (suit === 'C') return { ...o, kind: 'spoils', boons: [], hearts: REWARD.clubs.hearts, gold: REWARD.clubs.gold, gems: REWARD.clubs.gems };
  if (suit === 'H') {
    return run.maxHearts < HEARTS.cap
      ? { ...o, kind: 'heart', boons: [], maxHearts: REWARD.hearts.maxHearts, hearts: REWARD.hearts.maxHearts }
      : { ...o, kind: 'heart', boons: [], hearts: REWARD.hearts.capHeal, fallback: true };
  }
  const fresh = (): BoonId[] => rng.shuffle(eligibleBoons(run)).slice(0, REWARD.spadesChoices);
  const ups = (): BoonId[] => rng.shuffle(upgradeable(run)).slice(0, REWARD.diamondsChoices);
  const first = suit === 'S' ? fresh() : ups();
  if (first.length) return { ...o, kind: suit === 'S' ? 'boon' : 'upgrade', boons: first };
  const second = suit === 'S' ? ups() : fresh();
  if (second.length) return { ...o, kind: suit === 'S' ? 'upgrade' : 'boon', boons: second, fallback: true };
  return { ...o, kind: 'gold', boons: [], gold: REWARD.fallbackGold, fallback: true };
}

/** A court's trophy (J, Q, K won): all four to choose from; null for every other card. */
export function rollTrophy(card: CardId): RewardOffer | null {
  const c = parseCard(card);
  if (c.kind !== 'face' || !c.suit) return null;
  return { ...base(card, c.suit), kind: 'trophy', boons: [], trophies: TROPHY_IDS };
}

/** A warning for a ♠ pick: a third Q/E active swaps out the one held longer ("Replaces Boon of Zeus"). */
export function rewardWarning(run: RunState, id: BoonId): string | undefined {
  const plan = slotPlan(run, id);
  return plan?.replaces ? `Replaces ${boon(plan.replaces).name}` : undefined;
}

/**
 * Takes the offer: `pick` indexes `offer.boons` for ♠ and ♦ (clamped), the fixed rewards ignore it. Gold counts as
 * earned; gems go on `run.gems` (the caller banks them into the profile).
 */
export function takeReward(run: RunState, streams: RngStreams, offer: RewardOffer, pick = 0): RewardResult {
  const none = { healed: 0, gold: 0, gems: 0, maxHearts: 0 };
  switch (offer.kind) {
    case 'upgrade': {
      const id = offer.boons[Math.max(0, Math.min(offer.boons.length - 1, pick))]!;
      upgradeBoon(run, id);
      return { ...none, kind: 'upgrade', boon: id, level: run.boonLevels[id] ?? 1 };
    }
    case 'boon': {
      const id = offer.boons[Math.max(0, Math.min(offer.boons.length - 1, pick))]!;
      return { ...none, kind: 'boon', boon: id, grant: grantBoon(run, streams, id) };
    }
    case 'heart': {
      const added = offer.maxHearts ? addMaxHeart(run, offer.maxHearts) : 0;
      return { ...none, kind: 'heart', maxHearts: added, healed: heal(run, added || offer.hearts) };
    }
    case 'spoils': {
      run.gems += offer.gems;
      return { kind: 'spoils', healed: heal(run, offer.hearts), gold: earnGold(run, offer.gold), gems: offer.gems, maxHearts: 0 };
    }
    case 'gold':
      return { ...none, kind: 'gold', gold: earnGold(run, offer.gold) };
    case 'trophy': {
      const list = offer.trophies ?? TROPHY_IDS;
      const id = list[Math.max(0, Math.min(list.length - 1, pick))]!;
      return { ...none, kind: 'trophy', trophy: id, count: takeTrophy(run, id) };
    }
  }
}
