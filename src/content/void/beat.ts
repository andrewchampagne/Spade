/**
 * The chambers' room beats: the one-way seam from the three Void chamber brains (`bishop.ts`, `cultist.ts`,
 * `horror.ts`) to the arena view (`arena/room.view.ts`), after the courts' `court.arena.<kind>` beats. A brain calls
 * `beat(ctx, kind, x, y, strength)` when the room should react; the view decides what the light and sky do. Positions
 * are full-grid tiles; `dir` carries the strength (0–2), or the new phase for `roar`. Pure.
 *  - `init` the boss is born · `tell` a windup begins · `strike` an attack lands · `slam` a heavy floor impact
 *  - `begin` the trial starts · `won` the trial is won · `roar` a phase change · `defeat` the killing blow
 */
import type { ActorContext } from '../../schema/index.ts';

export type ChamberBeat = 'init' | 'tell' | 'strike' | 'slam' | 'begin' | 'won' | 'roar' | 'defeat';

export const CHAMBER_BEATS: readonly ChamberBeat[] = ['init', 'tell', 'strike', 'slam', 'begin', 'won', 'roar', 'defeat'];

/** The vfx id the view registers for a beat. */
export const beatId = (kind: ChamberBeat): string => `void.chamber.${kind}`;

export function beat(ctx: Pick<ActorContext, 'emit'>, kind: ChamberBeat, x: number, y: number, strength = 1): void {
  ctx.emit({ kind: 'vfx', id: beatId(kind), x, y, dir: strength });
}
