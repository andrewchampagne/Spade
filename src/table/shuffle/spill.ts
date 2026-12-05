/**
 * v1's port of the demo's wash spill (ARCHITECTURE §13: v1's has the jitter fix); SHUFFLE_SCENE §3.
 * Wash spill layout: a shallow, non-interpenetrating spread. Cards in the same layer sit on an 11 cm
 * grid (more than a card's bounding diameter, 10.8 cm, so random yaw never overlaps), and each layer is
 * offset by half a cell and lifted 0.07 cm, so overlaps are only ever between layers (≤ 3 deep).
 */
export interface SpillSpot {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export function spillLayout(n: number, rand: () => number, cx = 0, cz = 2): SpillSpot[] {
  const cols = 5;
  const rows = 4;
  const cell = 11;
  // The jitter per axis keeps two neighbours' centres at least a card's bounding diameter (10.82 cm) apart:
  // 11 − 2 × 0.08 = 10.84. The demo's ±0.3 cm could overlap two cards of a layer (v1's fix).
  const jitter = 0.16;
  const offsets: Array<[number, number]> = [
    [0, 0],
    [0.5, 0.5],
    [0.5, 0],
  ];
  const out: SpillSpot[] = [];
  for (let layer = 0; out.length < n; layer++) {
    const [ox, oz] = offsets[layer % offsets.length]!;
    const spots: SpillSpot[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        spots.push({
          x: cx + (c - (cols - 1) / 2 + ox - 0.25) * cell + (rand() - 0.5) * jitter,
          y: 0.03 + layer * 0.07 + 0.005,
          z: cz + (r - (rows - 1) / 2 + oz - 0.25) * cell + (rand() - 0.5) * jitter,
          yaw: (rand() - 0.5) * Math.PI * 2,
        });
      }
    }
    for (let i = spots.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [spots[i], spots[j]] = [spots[j]!, spots[i]!];
    }
    for (const s of spots) if (out.length < n) out.push(s);
  }
  return out;
}
