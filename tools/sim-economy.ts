/**
 * `npm run sim:economy [-- --runs 1000] [--seed 1]` (ARCHITECTURE §11; DESIGN_BIBLE §11.1 targets): seeded runs through
 * the deck over the pure `src/sim/*` economy helpers, then gold earned and spent per card (by rank) and per run.
 *
 * PHASE 2 STUB (P2-T15). Phase 4 completes it (P4-T04, `docs/phases/PHASE_4.md`): 10,000 decks; seal, urn and kill
 * income from each level's authored counts; damage and healing; the Void hand; the full buy policy. Today it models
 * only clear gold (`applyClear`), the Ace chest and fountain, and a naive Joker buyer, so its numbers run LOW.
 */
import type { RngStreams } from '../src/core/rng.ts';
import type { CardId, RunState } from '../src/schema/index.ts';
import { boon } from '../src/sim/boons.ts';
import { parseCard } from '../src/sim/cards.ts';
import { discardCurrent } from '../src/sim/deck/deck.ts';
import { applyClear, drinkFountain, openChest } from '../src/sim/economy.ts';
import { drawNext, newRun, runStreams } from '../src/sim/run.ts';
import { buyBoon, buyWare, openShop } from '../src/sim/shop.ts';

const USAGE = 'usage: npm run sim:economy [-- --runs N] [--seed S]';
let runs = 1000;
let seed0 = 1;
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i]!;
  const v = Number(argv[i + 1]);
  if (a === '--runs' && Number.isInteger(v) && v > 0) (runs = v), i++;
  else if (a === '--seed' && Number.isInteger(v)) (seed0 = v), i++;
  else {
    console.error(`sim:economy: bad argument ${a}\n${USAGE}`);
    process.exit(2);
  }
}

const NOTICE = 'sim:economy: PHASE 2 STUB: Phase 4 completes this (P4-T04). Modelled: clear gold, Ace chests, a naive Joker buyer. ' +
  'Not yet: seals, urns, kills, damage, the Void hand, the real buy policy. Numbers run low.';

/** Per-card income (Phase 4 adds seals, urns and kills from the level's authored counts here). */
function playCard(run: RunState, streams: RngStreams, id: CardId): void {
  switch (parseCard(id).kind) {
    case 'number':
    case 'face':
      applyClear(run, id);
      break;
    case 'ace':
      openChest(run, streams);
      drinkFountain(run);
      break;
    case 'joker':
      shop(run, streams);
      break;
    default:
      break; // RULES, Void and God: Phase 4
  }
}

/** The naive buyer (Phase 4 replaces it: boons first, then Tonics when below half hearts). */
function shop(run: RunState, streams: RngStreams): void {
  openShop(run, streams);
  const altar = [...(run.shop?.altar ?? [])].sort((a, b) => boon(a).price - boon(b).price);
  for (const id of altar) buyBoon(run, streams, id);
  if (run.hearts * 2 < run.maxHearts) buyWare(run, 'heart-tonic');
}

interface Row { cards: number; earned: number; spent: number }
const rowKey = (id: CardId): string => {
  const c = parseCard(id);
  return c.kind === 'joker' ? 'JK' : c.rank !== null ? String(c.rank) : c.kind;
};
const ORDER = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', 'JK'];
const rows = new Map<string, Row>(ORDER.map((k) => [k, { cards: 0, earned: 0, spent: 0 }]));
const perRun: { earned: number; spent: number; final: number; atFirstJoker: number | null; boons: number }[] = [];

for (let r = 0; r < runs; r++) {
  const seed = (seed0 + r) >>> 0;
  const streams = runStreams(seed);
  const run = newRun(seed, streams);
  let spent = 0;
  let atFirstJoker: number | null = null;
  for (let id = drawNext(run); id; id = drawNext(run)) {
    if (atFirstJoker === null && parseCard(id).kind === 'joker') atFirstJoker = run.gold;
    const gold0 = run.gold;
    const earned0 = run.stats.goldEarned;
    playCard(run, streams, id);
    const earned = run.stats.goldEarned - earned0;
    const s = gold0 + earned - run.gold;
    spent += s;
    const row = rows.get(rowKey(id)) ?? { cards: 0, earned: 0, spent: 0 };
    row.cards++;
    row.earned += earned;
    row.spent += s;
    rows.set(rowKey(id), row);
    discardCurrent(run.deck);
  }
  perRun.push({ earned: run.stats.goldEarned, spent, final: run.gold, atFirstJoker, boons: run.boons.length });
}

// ---- report ----
const avg = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const pct = (xs: number[], p: number): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))]! : 0;
};
const f = (x: number, w = 8): string => x.toFixed(1).padStart(w);

console.log(NOTICE);
console.log(`\n${runs} seeded runs (seeds ${seed0}…${seed0 + runs - 1}); gold per card, by rank:`);
console.log(`  ${'rank'.padEnd(5)}${'cards'.padStart(8)}${'earned'.padStart(9)}${'spent'.padStart(9)}`);
for (const [k, r] of rows) {
  if (!r.cards) continue;
  console.log(`  ${k.padEnd(5)}${String(r.cards).padStart(8)}${f(r.earned / r.cards, 9)}${f(r.spent / r.cards, 9)}`);
}
const jokers = perRun.map((r) => r.atFirstJoker).filter((x): x is number => x !== null);
const earned = perRun.map((r) => r.earned);
console.log('\nper run (BIBLE §11.1 targets in brackets):');
console.log(`  gold at the first Joker ${f(avg(jokers), 7)}  (p10 ${pct(jokers, 0.1)}, p90 ${pct(jokers, 0.9)})   [≈ 600; middle 80% 450–750]`);
console.log(`  gold earned             ${f(avg(earned), 7)}  (p10 ${pct(earned, 0.1)}, p90 ${pct(earned, 0.9)})   [1,600–1,900]`);
console.log(`  gold spent              ${f(avg(perRun.map((r) => r.spent)), 7)}`);
console.log(`  gold left at the end    ${f(avg(perRun.map((r) => r.final)), 7)}`);
console.log(`  boons bought            ${f(avg(perRun.map((r) => r.boons)), 7)}   [5–6]`);
console.log(`\n${NOTICE}`);
