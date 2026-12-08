/**
 * How a King's brain packs numbers into a `vfx` event's single `dir` field, and how `fx.view.ts` unpacks them. Pure.
 * - A stage tick: `facing × (1 + tick)` (the revenant's code).
 */
export const packTick = (facing: 1 | -1, tick: number): number => facing * (1 + tick);
export const unpackTick = (dir: number): { f: 1 | -1; t: number } => ({ f: dir < 0 ? -1 : 1, t: Math.abs(dir) - 1 });
