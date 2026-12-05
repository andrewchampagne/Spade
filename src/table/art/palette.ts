/**
 * The table's colours by role (DESIGN_BIBLE §12.6), named views onto `TABLE` and `UI` in src/content/palettes.ts,
 * which stays the source of truth. The table post's soft quantize pulls toward `TABLE_POST_PALETTE`.
 */
import { TABLE, UI } from '../../content/palettes.ts';

const t = TABLE.ramps;
const u = UI.ramps;
const at = (ramp: readonly string[] | undefined, i: number): string => {
  const c = ramp?.[i];
  if (!c) throw new Error(`palette ramp too short (index ${i})`);
  return c;
};

export const TABLE_COLORS = {
  felt: { shadow: at(t['felt'], 0), felt: at(t['felt'], 1), sheen: at(t['felt'], 2) },
  room: { background: at(t['room'], 0), window: at(t['room'], 1), stars: at(t['room'], 2) },
  walnut: [at(t['walnut'], 0), at(t['walnut'], 1), at(t['walnut'], 2), at(t['walnut'], 3)],
  brass: [at(t['brass'], 0), at(t['brass'], 1), at(t['brass'], 2)],
  candle: {
    /** Outer flame, mid flame, white-gold core. */
    flame: [at(t['candle'], 0), at(t['candle'], 2), at(t['candle'], 3)],
    keyLight: at(t['candle'], 1),
    wax: at(t['candle'], 4),
  },
  fill: { ground: at(t['fill'], 0), sky: at(t['fill'], 1) },
  dealer: { silhouette: at(t['dealer'], 0), eyes: at(t['dealer'], 1) },
  /** The Midnight back: deep base, base, lattice accent, foil. */
  back: { deep: at(t['cardBack'], 0), base: at(t['cardBack'], 1), accent: at(t['cardBack'], 2), foil: at(t['cardBack'], 3) },
} as const;

/** Faces (BIBLE §12.6): parchment stock with a gilt-dark frame; ♥ ♦ in heart red, ♠ ♣ in panel plum. */
export const FACE_COLORS = {
  stock: at(u['text'], 1),
  rim: at(u['text'], 0),
  frame: at(u['gilt'], 0),
  gilt: at(u['gilt'], 1),
  bright: at(u['gilt'], 2),
  red: at(u['status'], 0),
  black: at(u['ink'], 2),
  ink: at(u['ink'], 0),
  loki: at(u['status'], 2),
} as const;

/**
 * The soft quantize's targets: every table colour, the face colours and the UI's ink-plum ramp (the room's
 * shadows read plum, as in the demo, instead of sliding toward the walnut browns).
 */
export const TABLE_POST_PALETTE: readonly string[] = [
  ...new Set([...Object.values(TABLE.ramps).flat(), ...Object.values(FACE_COLORS), ...(u['ink'] ?? [])]),
];
