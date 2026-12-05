/**
 * Pip seals' spread rule (DESIGN_BIBLE §5; P2-T16.3 replaced the printed-pip-spot rule): in a free level every pair
 * of seals sits at least 5 tiles apart and none within 6 tiles of the start 'S' (Euclidean, cell to cell). Pure.
 */
export const SEAL_SPREAD = {
  /** Minimum distance between any two seals (tiles). */
  apart: 5,
  /** Minimum distance from the start cell (tiles). */
  fromStart: 6,
} as const;

/** The spread rule's problems for seal cells and the start cell (any one coordinate system), or [] when it holds. */
export function sealSpreadErrors(seals: readonly (readonly [number, number])[], start: readonly [number, number] | null): string[] {
  const out: string[] = [];
  const at = ([x, y]: readonly [number, number]): string => `(${x},${y})`;
  for (let i = 0; i < seals.length; i++) {
    const a = seals[i]!;
    if (start && Math.hypot(a[0] - start[0], a[1] - start[1]) < SEAL_SPREAD.fromStart)
      out.push(`seal ${i + 1} at ${at(a)} is within ${SEAL_SPREAD.fromStart} tiles of the start`);
    for (let j = i + 1; j < seals.length; j++) {
      const b = seals[j]!;
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (d < SEAL_SPREAD.apart) out.push(`seals ${i + 1} ${at(a)} and ${j + 1} ${at(b)} are ${d.toFixed(1)} tiles apart (min ${SEAL_SPREAD.apart})`);
    }
  }
  return out;
}
