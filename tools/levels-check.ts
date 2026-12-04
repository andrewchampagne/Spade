/**
 * `npm run levels:check [id…]` (ARCHITECTURE §5.4): builds and validates levels (every card when no ids are
 * given): parse, shape, seals and pip spots, ids, setup and budget (not for `test` levels), base-kit
 * reachability and softlocks. Errors fail the run; warnings print. Prints each number card's pip spots.
 */
import { buildLevel } from '../src/sim/level/build.ts';
import { pipTolerance } from '../src/sim/level/pips.ts';
import { validateLevel } from '../src/sim/level/validate.ts';
import { isCardId, parseCard } from '../src/sim/cards.ts';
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
for (const id of ids) {
  if (!isCardId(id)) continue;
  const card = parseCard(id);
  const def = reg.level(card.id);
  const t = performance.now();
  const built = buildLevel(def, card, { ...(reg.biome(card.suit ?? 'graybox')?.crumble ? { crumble: reg.biome(card.suit ?? 'graybox')!.crumble! } : {}) });
  const r = validateLevel(built, reg);
  const ms = Math.round(performance.now() - t);
  const tag = def.test ? ' (graybox)' : '';
  const threat = r.threat ? ` threat ${r.threat.total}/${r.threat.budget}` : '';
  console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${id.padEnd(9)} ${built.iw}×${built.ih}${tag} seals ${built.seals.length}${threat} nodes ${r.nodes} ${ms} ms`);
  if (args.length && built.pipSpots.length)
    console.log(`     pip spots (interior, ±${pipTolerance(built.iw).toFixed(1)}): ${built.pipSpots.map(([x, y]) => `(${x.toFixed(1)},${y.toFixed(1)})`).join(' ')}`);
  for (const w of r.warnings) console.log(`     warn: ${w}`);
  for (const e of r.errors) console.log(`     error: ${e}`);
  if (!r.ok) failed++;
}
console.log(`levels:check: ${ids.length - failed}/${ids.length} ok in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
process.exit(failed ? 1 : 0);
