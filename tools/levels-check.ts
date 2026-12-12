/**
 * `npm run levels:check [id…]` (ARCHITECTURE §5.4): builds and validates levels (every card when no ids are
 * given): parse, layout (card: nooks; free: S/E and the index-gate doorway, size bucket, shape tag), seals (count,
 * the spread rule), ids, setup, roles and the mob share (not for `test` levels), base-kit reachability and softlocks.
 * P2-T16.3: each non-test number level is also built with the spawn roll of seeds 1–32 (the threat budget: mean
 * ±15%, every roll ±35%), and each suit's authored number levels are checked for theme variety. Errors fail the run;
 * warnings print.
 */
import { buildLevel, FRAME } from '../src/sim/level/build.ts';
import { bucketFor, airCells } from '../src/sim/level/size.ts';
import { placesBoss, rollThreat, themeErrors, validateLevel } from '../src/sim/level/validate.ts';
import { cardId, isCardId, parseCard } from '../src/sim/cards.ts';
import type { NumberRank, Suit } from '../src/schema/index.ts';
import { ALL_CARDS, loadRegistry } from './levels-lib.ts';

const args = process.argv.slice(2).map((a) => a.toUpperCase());
const bad = args.filter((a) => !isCardId(a));
if (bad.length) {
  console.error(`levels:check: not card ids: ${bad.join(', ')}`);
  process.exit(2);
}
const reg = await loadRegistry();
const ids = args.length ? args : ALL_CARDS;
let failed = 0;
const t0 = performance.now();
const suits = new Set<Suit>();
for (const id of ids) {
  if (!isCardId(id)) continue;
  const card = parseCard(id);
  const def = reg.level(card.id);
  const t = performance.now();
  const crumble = reg.biome(card.suit ?? 'graybox')?.crumble;
  const opts = crumble ? { crumble } : {};
  const built = buildLevel(def, card, opts);
  const r = validateLevel(built, reg);
  const errors = [...r.errors];
  let threat = '';
  if (card.kind === 'number' && !def.test && !placesBoss(def, reg)) {
    const roll = rollThreat(def, card, reg, opts);
    errors.push(...roll.errors);
    threat = ` threat ${roll.mean.toFixed(1)} (${roll.min}–${roll.max})/${roll.budget}`;
    suits.add(card.suit!);
  }
  const ms = Math.round(performance.now() - t);
  const tag = def.test ? ' (graybox)' : '';
  const bucket = built.layout === 'free' ? bucketFor(card) : null;
  const size = bucket ? `${built.iw}×${built.ih} ${bucket.id} air ${airCells(def.grid)}` : `${built.iw}×${built.ih} card`;
  const ok = errors.length === 0;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${id.padEnd(9)} ${size}${tag}${def.shape ? ` ${def.shape}` : ''} seals ${built.seals.length}${threat} nodes ${r.nodes} ${ms} ms`);
  if (args.length && built.layout === 'free')
    console.log(`     start (${built.start.x + 1 - FRAME},${built.start.y + 2 - FRAME}) exit (${built.exit.x + 1 - FRAME},${built.exit.y + 3 - FRAME})`);
  for (const w of r.warnings) console.log(`     warn: ${w}`);
  for (const e of errors) console.log(`     error: ${e}`);
  if (!ok) failed++;
}
// Theme variety per suit (its authored number levels, whichever ids were checked).
let themeFails = 0;
for (const suit of suits) {
  const levels = ([2, 3, 4, 5, 6, 7, 8, 9, 10] as NumberRank[])
    .map((rank) => ({ rank, def: reg.packLevel(cardId(rank, suit)) }))
    .filter(({ def }) => def && !def.test)
    .map(({ rank, def }) => ({ rank, shape: def!.shape }));
  for (const e of themeErrors(suit, levels)) {
    console.log(`FAIL themes ${e}`);
    themeFails++;
  }
}
console.log(`levels:check: ${ids.length - failed}/${ids.length} ok in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
process.exit(failed || themeFails ? 1 : 0);
