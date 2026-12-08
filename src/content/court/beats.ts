/**
 * Arena beats: the one-way seam from the BOSSES stream to the ARENA stream (lighting, shaders, backdrop life). Pure.
 *
 * A boss brain calls `beat(ctx, kind, x, y, strength)` at the moments the room should react (a windup begins, a hit
 * lands, a slam shakes the floor, a decree is read, a phase begins, the king falls). It emits an ordinary `vfx` event
 * `court.arena.<kind>`; the arena stream registers a handler for each kind and decides what the light and shaders do
 * (the crown flares, the floor ripples, the sky darkens).
 * The brain never knows what the room does with it; the room never reads boss state. Positions are FULL-GRID tiles.
 *
 * Kinds (the `dir` field carries `strength`, 0–2, default 1; for `roar` it carries the NEW PHASE number instead):
 *  - `install` the ARENAS stream's own stage-manager actor announcing the room (bosses never emit it).
 *  - `init`   once, from the brain's `init`: the boss is born (x, y = its feet). The room may wake up.
 *  - `tell`   a windup begins at (x, y): light gathers on the attacker.
 *  - `strike` an attack lands or fires at (x, y): a quick hard pulse.
 *  - `slam`   a heavy ground impact at (x, y): ripples, dust light, the floor flashes under the boss.
 *  - `decree` a Royal Decree begins at (x, y) (the scepter rises, the bell tolls): the room tenses for the event.
 *  - `beam`   a sustained beam, lance or lane is live at (x, y) for about a second: a long streak of light.
 *  - `roar`   a phase change at (x, y), `dir` = the new phase (2 or 3): the room changes mood for the rest of the fight.
 *  - `armor`  armour plate breaks off at (x, y) (phase 2's unmasking, a shield shattering).
 *  - `defeat` the killing blow lands at (x, y): the light collapses and blooms.
 */
import type { ActorContext } from '../../schema/index.ts';

export type BeatKind = 'install' | 'init' | 'tell' | 'strike' | 'slam' | 'decree' | 'beam' | 'roar' | 'armor' | 'defeat';

/** The vfx ids the arena stream registers: `court.arena.<kind>`. */
export const beatId = (kind: BeatKind): string => `court.arena.${kind}`;

/** Fires a beat from a brain (position in full-grid tiles; `strength` 0–2, or the phase number for `roar`). */
export function beat(ctx: Pick<ActorContext, 'emit'>, kind: BeatKind, x: number, y: number, strength = 1): void {
  ctx.emit({ kind: 'vfx', id: beatId(kind), x, y, dir: strength });
}
