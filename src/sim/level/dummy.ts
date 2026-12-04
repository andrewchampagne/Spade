/**
 * The training dummy (framework entity `dummy`, `src/schema/level.ts`; the RULES card places one): a straw post that
 * takes every hit, never dies, flashes white and sways away from the blow, and counts what it took. A pogo surface.
 * `__SPADE__.dummy()` drops one beside Nil in any level. Pure.
 */
import { COMBAT } from '../tuning.ts';
import { pxBoxToTiles, type HitRegistry, type TileBox } from './hits.ts';

export interface DummyState {
  readonly uid: number;
  /** Bottom-centre (full-grid tiles). */
  readonly x: number;
  readonly y: number;
  /** White-flash ticks left. */
  flash: number;
  /** Sway ticks left and its direction (away from the last blow). */
  sway: number;
  swayDir: 1 | -1;
  /** Hits taken, and the last and total damage (the view's readout). */
  hits: number;
  last: number;
  total: number;
}

/** Places a dummy standing at (x, feet) and registers its hurtbox. */
export function addDummy(hits: HitRegistry, list: DummyState[], x: number, y: number): DummyState {
  const d: DummyState = { uid: hits.uid(), x, y, flash: 0, sway: 0, swayDir: 1, hits: 0, last: 0, total: 0 };
  const box: TileBox = pxBoxToTiles(x, y, 1, COMBAT.dummyBox);
  hits.add({
    uid: d.uid,
    box: () => box,
    pogo: true,
    surface: true,
    onHit(hit) {
      d.flash = COMBAT.flashTicks;
      d.sway = COMBAT.dummySwayTicks;
      d.swayDir = x >= hit.fromX ? 1 : -1;
      d.hits++;
      d.last = hit.damage;
      d.total += hit.damage;
      return { taken: hit.damage, killed: false };
    },
  });
  list.push(d);
  return d;
}

/** One tick of every dummy's timers. */
export function tickDummies(list: readonly DummyState[]): void {
  for (const d of list) {
    if (d.flash > 0) d.flash--;
    if (d.sway > 0) d.sway--;
  }
}
