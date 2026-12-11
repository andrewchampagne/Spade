/**
 * Motley's shop logic (DESIGN_BIBLE §4.5, §7.3, §9): the boon altar, eligibility, ware stock, buying,
 * Fool's Fortune (the result is drawn first) and the Prism Reel's result. Pure; overlays only show results.
 * Streams: `shop` (altar, Fortune), `deck` (Norns ties, Loki's pick), `reel` (Prism Reel).
 */
import type { RngStreams } from '../core/rng.ts';
import type { BoonId, CardId, RunState, WareId, WeaponId } from '../schema/index.ts';
import { AVERAGE_BOON_PRICE, BOONS, boon, claimBoon } from './boons.ts';
import { applyLoki, applyNorns, lokiAvailable, nornsAvailable } from './deck/deck.ts';
import { addMaxHeart, heal, spendGold } from './run.ts';
import { HEARTS, WARES } from './tuning.ts';
import { WARE_STOCK, ware } from './wares.ts';

/** Fool's Fortune costs the average boon price (200). */
export const FORTUNE_PRICE = AVERAGE_BOON_PRICE;

/** Boons the shop may offer: unowned; Norns and Loki only while a card qualifies (§4.5 "Shop rolls"). */
export function eligibleBoons(run: RunState): BoonId[] {
  return BOONS.map((b) => b.id).filter((id) => {
    if (run.boons.includes(id)) return false;
    if (id === 'norns') return nornsAvailable(run.deck);
    if (id === 'loki') return lokiAvailable(run.deck);
    return true;
  });
}

/** Entering a Joker: roll the altar's two boons. */
export function openShop(run: RunState, streams: RngStreams): void {
  const pool = streams.get('shop').shuffle(eligibleBoons(run));
  run.shop = { altar: pool.slice(0, 2), fortunePulled: false, bought: [] };
}

export type WareStatus = 'ok' | 'sold-out' | 'too-poor';

/** Sold out = this shop's stock is gone or a cap is reached; otherwise too poor or ok. */
export function wareStatus(run: RunState, id: WareId): WareStatus {
  const bought = run.shop?.bought.filter((b) => b === id).length ?? 0;
  if (bought >= WARE_STOCK[id]) return 'sold-out';
  if (id === 'invincibility-potion' && run.potions >= WARES.maxPotions) return 'sold-out';
  if (id === 'death-defiance' && run.deathDefiance) return 'sold-out';
  if (id === 'heart-vessel' && run.maxHearts >= HEARTS.cap) return 'sold-out';
  return run.gold >= ware(id).price ? 'ok' : 'too-poor';
}

/** Applies a ware's effect (shop or chest). */
export function applyWare(run: RunState, id: WareId): void {
  switch (id) {
    case 'heart-tonic':
      heal(run, WARES.tonicHeal);
      break;
    case 'heart-vessel':
      if (addMaxHeart(run, 1) > 0) heal(run, 1);
      break;
    case 'size-charm':
      run.charms++;
      break;
    case 'invincibility-potion':
      run.potions = Math.min(WARES.maxPotions, run.potions + 1);
      break;
    case 'death-defiance':
      run.deathDefiance = true;
      break;
  }
}

export function buyWare(run: RunState, id: WareId): WareStatus {
  const status = wareStatus(run, id);
  if (status !== 'ok') return status;
  spendGold(run, ware(id).price);
  run.shop?.bought.push(id);
  applyWare(run, id);
  return 'ok';
}

/** What an on-buy boon did. */
export interface GrantResult {
  /** Norns: the cards moved to the top ("Fate woven" lists them). */
  readonly norns?: readonly CardId[];
  /** Loki: the card replaced and the joker that took its place. */
  readonly loki?: readonly [CardId, CardId];
  /** A third Q/E active: the boon it swapped out of its slot (lost). */
  readonly replaced?: BoonId;
}

/**
 * Gives a boon (shop, Fortune or `?boons=`) and runs its on-buy effect. Owning twice is a no-op. A Q/E active takes a
 * slot; with both full it swaps out the one held longer (the user, 2026-12-05).
 */
export function grantBoon(run: RunState, streams: RngStreams, id: BoonId): GrantResult {
  if (run.boons.includes(id)) return {};
  const replaced = claimBoon(run, id);
  if (replaced) return { replaced };
  if (id === 'norns') return { norns: applyNorns(run.deck, streams.get('deck')) };
  if (id === 'loki') {
    const r = applyLoki(run.deck, streams.get('deck'));
    return r ? { loki: r } : {};
  }
  return {};
}

export type BoonBuy = { ok: true; grant: GrantResult } | { ok: false; reason: 'not-offered' | 'owned' | 'too-poor' };

/** Buys one of the two altar boons. */
export function buyBoon(run: RunState, streams: RngStreams, id: BoonId): BoonBuy {
  if (!run.shop?.altar.includes(id)) return { ok: false, reason: 'not-offered' };
  if (run.boons.includes(id)) return { ok: false, reason: 'owned' };
  if (!spendGold(run, boon(id).price)) return { ok: false, reason: 'too-poor' };
  run.shop.bought.push(id);
  return { ok: true, grant: grantBoon(run, streams, id) };
}

export type FortunePull =
  | { ok: true; boon: BoonId; jackpot: boolean; tease: BoonId; grant: GrantResult }
  | { ok: false; reason: 'pulled' | 'too-poor' | 'empty' | 'closed' };

/**
 * Fool's Fortune (§9.3): one pull per shop at the average boon price. The result is drawn first, uniform among
 * eligible unowned boons (the two on display included). `jackpot` when it is worth at least the price; `tease`
 * is the priciest eligible boon (reel 3 slips past it on a dud).
 */
export function pullFortune(run: RunState, streams: RngStreams): FortunePull {
  if (!run.shop) return { ok: false, reason: 'closed' };
  if (run.shop.fortunePulled) return { ok: false, reason: 'pulled' };
  const pool = eligibleBoons(run);
  if (pool.length === 0) return { ok: false, reason: 'empty' };
  if (!spendGold(run, FORTUNE_PRICE)) return { ok: false, reason: 'too-poor' };
  const result = streams.get('shop').pick(pool);
  const tease = pool.reduce((a, b) => (boon(b).price > boon(a).price ? b : a));
  run.shop.fortunePulled = true;
  const grant = grantBoon(run, streams, result);
  return { ok: true, boon: result, jackpot: boon(result).price >= FORTUNE_PRICE, tease, grant };
}

const WEAPONS: readonly WeaponId[] = ['edge', 'hammer', 'shotgun', 'staff', 'cards'];

/** The Razor Deck is the Joker's weapon: the Prism Reel lands on it this often (the user, 2026-12-11: "10 percent"). */
export const JOKER_WEAPON_CHANCE = 0.1;

/**
 * The Prism Reel (§7.3): always one of the other weapons (`reel` stream). The Joker's Razor Deck comes up 10% of the
 * time and the other three split the 90% evenly (30% each); holding the Deck, the four suit weapons are 25% each.
 */
export function rollPrismReel(current: WeaponId, streams: RngStreams): WeaponId {
  const rng = streams.get('reel');
  const suits = WEAPONS.filter((w) => w !== current && w !== 'cards');
  if (current !== 'cards' && rng.chance(JOKER_WEAPON_CHANCE)) return 'cards';
  return rng.pick(suits);
}
