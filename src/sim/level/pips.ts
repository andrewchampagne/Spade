/**
 * Printed pip spots (DESIGN_BIBLE §5.4), ported from the demo's `pipLayout.ts`. Normalised over the card
 * interior: columns L .25, C .5, R .75; y from the top. Number cards are portrait. Pure.
 */
const L = 0.25;
const C = 0.5;
const R = 0.75;

export const PIP_LAYOUT: Readonly<Record<number, readonly (readonly [number, number])[]>> = {
  2: [[C, 0.15], [C, 0.85]],
  3: [[C, 0.15], [C, 0.5], [C, 0.85]],
  4: [[L, 0.15], [R, 0.15], [L, 0.85], [R, 0.85]],
  5: [[L, 0.15], [R, 0.15], [C, 0.5], [L, 0.85], [R, 0.85]],
  6: [[L, 0.15], [R, 0.15], [L, 0.5], [R, 0.5], [L, 0.85], [R, 0.85]],
  7: [[L, 0.15], [R, 0.15], [C, 0.325], [L, 0.5], [R, 0.5], [L, 0.85], [R, 0.85]],
  8: [[L, 0.15], [R, 0.15], [C, 0.325], [L, 0.5], [R, 0.5], [C, 0.675], [L, 0.85], [R, 0.85]],
  9: [[L, 0.15], [R, 0.15], [L, 0.383], [R, 0.383], [C, 0.5], [L, 0.617], [R, 0.617], [L, 0.85], [R, 0.85]],
  10: [[L, 0.15], [R, 0.15], [C, 0.267], [L, 0.383], [R, 0.383], [L, 0.617], [R, 0.617], [C, 0.733], [L, 0.85], [R, 0.85]],
};

/** How far (tiles) a seal may sit from its matched spot: `max(3, 0.2 × interior width)`. */
export function pipTolerance(interiorW: number): number {
  return Math.max(3, 0.2 * interiorW);
}

/** Pip spots for a rank in interior tile coordinates (continuous; a cell's centre is x + 0.5). */
export function pipSpots(rank: number, interiorW: number, interiorH: number): [number, number][] {
  return (PIP_LAYOUT[rank] ?? []).map(([x, y]) => [x * interiorW, y * interiorH]);
}

/**
 * Matches seals to spots one-to-one (greedy nearest, distinct). Returns each seal's distance to its spot, or
 * null when the counts differ.
 */
export function matchPips(seals: readonly (readonly [number, number])[], spots: readonly (readonly [number, number])[]): number[] | null {
  if (seals.length !== spots.length) return null;
  const pairs: [number, number, number][] = [];
  seals.forEach((p, i) => spots.forEach((s, j) => pairs.push([Math.hypot(p[0] - s[0], p[1] - s[1]), i, j])));
  pairs.sort((a, b) => a[0] - b[0]);
  const usedP = new Set<number>();
  const usedS = new Set<number>();
  const dist = new Array<number>(seals.length).fill(Infinity);
  for (const [d, i, j] of pairs) {
    if (usedP.has(i) || usedS.has(j)) continue;
    usedP.add(i);
    usedS.add(j);
    dist[i] = d;
  }
  return dist;
}
