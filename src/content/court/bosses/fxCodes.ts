/**
 * How a King's brain packs numbers into a `vfx` event's single `dir` field, and how `fx.view.ts` unpacks them. Pure.
 * - A stage tick: `facing × (1 + tick)` (the revenant's code).
 * - A beam: the length in tiles plus the angle ÷ 10 (the angle is within ±π/10 < ½, so rounding the sum recovers the
 *   length).
 */
export const packTick = (facing: 1 | -1, tick: number): number => facing * (1 + tick);
export const unpackTick = (dir: number): { f: 1 | -1; t: number } => ({ f: dir < 0 ? -1 : 1, t: Math.abs(dir) - 1 });

export const packBeam = (len: number, angle: number): number => Math.round(len) + angle / 10;
export const unpackBeam = (dir: number): { len: number; angle: number } => {
  const len = Math.round(dir);
  return { len, angle: (dir - len) * 10 };
};
