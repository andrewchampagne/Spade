/**
 * Sim → UI for the exit gate's reward (src/sim/rewards.ts): the `reward` overlay's cards from an offer, and the
 * line the "Cleared" banner gives what was taken. Pure (tests call it).
 */
import type { BoonId, RunState } from '../schema/index.ts';
import { boon, boonLevel, isSlotBoon, MAX_BOON_LEVEL, upgradePreview } from '../sim/boons.ts';
import { rewardWarning, type RewardOffer, type RewardResult } from '../sim/rewards.ts';
import { trophyCount, trophyPreview, TROPHY_IDS, type TrophyId } from '../sim/trophies.ts';
import type { RewardChoiceData, RewardData } from '../ui/registry.ts';

/** '+1 heart', '+3 hearts'. */
const hearts = (n: number): string => `+${n} heart${n === 1 ? '' : 's'}`;

/** What kind of boon it is, for a ♠ card's tag. */
function boonTag(id: BoonId): string {
  const def = boon(id);
  if (def.kind === 'onBuy') return 'New boon · on take';
  if (def.key === 'R') return 'New boon · R, once a run';
  if (isSlotBoon(id)) return 'New boon · Q/E';
  return 'New boon · passive';
}

function newBoonCard(run: RunState, id: BoonId): RewardChoiceData {
  const def = boon(id);
  const warn = rewardWarning(run, id);
  // The shop's 'On buy:' reads 'On take:' here (Loki, the Norns).
  const rule = def.rule.replace(/^On buy:/, 'On take:');
  return { boon: id, name: def.name, tag: boonTag(id), lines: [{ text: rule }], ...(warn ? { warn } : {}) };
}

function upgradeCard(run: RunState, id: BoonId): RewardChoiceData {
  const def = boon(id);
  const p = upgradePreview(run, id)!;
  return {
    boon: id,
    name: def.name,
    tag: `Lv ${p.level} to Lv ${p.level + 1}`,
    pips: { level: boonLevel(run, id), max: MAX_BOON_LEVEL },
    lines: [{ text: p.stat }, { text: `${p.from}  to  ${p.to}`, hot: true }],
  };
}

/** A court trophy's card: its emblem, what one more gives, and the run's total before and after. */
function trophyCard(run: RunState, id: TrophyId): RewardChoiceData {
  const t = trophyPreview(run, id);
  const n = trophyCount(run, id);
  return {
    name: t.name,
    art: `trophy-${id}`,
    tag: n ? `Held ${n}, for good` : 'Permanent',
    lines: [{ text: t.gain }, { text: `${t.from}  to  ${t.to}`, hot: true }],
  };
}

/** The overlay's data for an offer. */
export function rewardData(run: RunState, offer: RewardOffer): RewardData {
  switch (offer.kind) {
    case 'boon':
      return {
        suit: offer.suit,
        title: 'A New Boon',
        sub: offer.fallback ? 'Nothing left to upgrade: a new boon instead' : 'Choose one',
        choices: offer.boons.map((id) => newBoonCard(run, id)),
      };
    case 'upgrade':
      return {
        suit: offer.suit,
        title: 'Upgrade a Boon',
        sub: offer.fallback ? 'Every boon is yours: upgrade one instead' : 'Each level gives a little less than the last',
        choices: offer.boons.map((id) => upgradeCard(run, id)),
      };
    case 'spoils':
      return {
        suit: offer.suit,
        title: 'Spoils',
        sub: 'Hearts, gold and gems',
        choices: [{
          name: 'Spoils of the Hollows',
          tag: 'Take all three',
          lines: [
            { icon: 'heart-full', text: `+${offer.hearts} hearts` },
            { icon: 'coin', text: `+${offer.gold} gold` },
            { icon: 'gem', text: `+${offer.gems} gems` },
          ],
        }],
      };
    case 'heart':
      return {
        suit: offer.suit,
        title: 'A Kept Heart',
        sub: offer.fallback ? 'Your hearts are at their most: a heal instead' : 'One more heart, for the rest of the run',
        choices: [{
          name: offer.maxHearts ? 'Heart Kept' : 'Heart Mended',
          tag: offer.maxHearts ? 'Max hearts' : 'Heal',
          lines: offer.maxHearts
            ? [{ icon: 'heart-full', text: `+${offer.maxHearts} max heart` }, { text: 'It comes full.' }]
            : [{ icon: 'heart-full', text: `+${offer.hearts} hearts` }],
        }],
      };
    case 'gold':
      return {
        suit: offer.suit,
        title: 'Gold',
        sub: 'Every boon is yours, and each at its height',
        choices: [{ name: 'A Purse', tag: 'Gold', lines: [{ icon: 'coin', text: `+${offer.gold} gold` }] }],
      };
    case 'trophy':
      return {
        suit: offer.suit,
        title: 'A Court Trophy',
        sub: 'The court is won: grow stronger for the rest of the run',
        choices: (offer.trophies ?? TROPHY_IDS).map((id) => trophyCard(run, id)),
      };
  }
}

/** The banner's line for what was taken ("Boon of Zeus Lv 3", "+1 max heart", "+3 hearts  +20 gold  +10 gems"). */
export function rewardLine(r: RewardResult): string {
  switch (r.kind) {
    case 'upgrade':
      return `${boon(r.boon!).name} Lv ${r.level}`;
    case 'boon':
      return r.grant?.replaced ? `${boon(r.boon!).name} (for ${boon(r.grant.replaced).name})` : boon(r.boon!).name;
    case 'heart':
      return r.maxHearts ? `+${r.maxHearts} max heart` : hearts(r.healed);
    case 'spoils':
      return [r.healed ? hearts(r.healed) : '', `+${r.gold} gold`, `+${r.gems} gems`].filter(Boolean).join('  ');
    case 'gold':
      return `+${r.gold} gold`;
    case 'trophy':
      return `${trophyPreview({}, r.trophy!).name}${r.count && r.count > 1 ? ` ×${r.count}` : ''}`;
  }
}

/**
 * The "Cleared" banner's line: the boon taken (by name), then the reward's gold, hearts and gems summed with the
 * clear's own (one "+33 gold", never "+20 gold … +13 gold"). A max heart's fill is not counted again as a heal.
 */
export function clearLine(r: RewardResult | null, tally: { readonly gold: number; readonly healed: number }, trophy?: RewardResult | null): string {
  const named = r && (r.kind === 'upgrade' || r.kind === 'boon') ? rewardLine(r) : '';
  const won = trophy?.kind === 'trophy' ? rewardLine(trophy) : '';
  const gold = tally.gold + (r?.gold ?? 0);
  const healed = tally.healed + (r && !r.maxHearts ? r.healed : 0);
  return [
    won,
    named,
    r?.maxHearts ? `+${r.maxHearts} max heart` : '',
    gold ? `+${gold} gold` : '',
    r?.gems ? `+${r.gems} gems` : '',
    healed ? hearts(healed) : '',
  ].filter(Boolean).join('  ');
}
