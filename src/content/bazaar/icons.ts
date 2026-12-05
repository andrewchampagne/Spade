/**
 * BAZAAR's icons as pure data (DESIGN_BIBLE §8.1, §9.2): a colour per pixel, '' transparent. The overlays and the
 * stall dressing paint them at their own size (never scaled at runtime; overlays may show whole multiples).
 * Letters follow the UI icon key (`src/ui/icons.ts`), rebuilt here from the palettes because pure code may not
 * import the UI. Pure.
 */
import { NIL, TABLE, UI, UNIVERSAL, VOID } from '../palettes.ts';

const c = (ramp: readonly string[] | undefined, i: number): string => ramp![i]!;

/** The UI icon key (same letters as `src/ui/icons.ts`). */
export const KEY: Readonly<Record<string, string>> = {
  k: c(UI.ramps['ink'], 0), q: c(UI.ramps['ink'], 1), p: c(UI.ramps['ink'], 2), m: c(UI.ramps['ink'], 3),
  g: c(UI.ramps['gilt'], 0), G: c(UI.ramps['gilt'], 1), Y: c(UI.ramps['gilt'], 2),
  t: c(UI.ramps['text'], 0), T: c(UI.ramps['text'], 1),
  r: c(UI.ramps['status'], 0), R: c(UI.ramps['status'], 1), h: c(UI.ramps['status'], 2),
  c: c(UI.ramps['suits'], 0), b: c(UI.ramps['suits'], 1), o: c(UI.ramps['suits'], 2), e: c(UI.ramps['suits'], 3),
  w: c(UNIVERSAL.ramps['flash'], 0), l: c(UNIVERSAL.ramps['glint'], 0), a: c(UNIVERSAL.ramps['gold'], 0), A: c(UNIVERSAL.ramps['gold'], 1),
  d: c(VOID.ramps['blood'], 0), n: c(TABLE.ramps['brass'], 0), u: c(TABLE.ramps['cardBack'], 1), U: c(TABLE.ramps['cardBack'], 2),
  s: c(NIL.ramps['blade'], 1), v: c(VOID.ramps['void'], 4),
};

/** A painted icon: `px[y * w + x]` is '#rrggbb' or '' (transparent). */
export interface IconPix {
  readonly w: number;
  readonly h: number;
  readonly px: readonly string[];
}

/** Rows of key letters → an icon ('.' transparent). */
export function fromRows(rows: readonly string[]): IconPix {
  const px: string[] = [];
  for (const row of rows) for (const ch of row) px.push(KEY[ch] ?? '');
  return { w: rows[0]!.length, h: rows.length, px };
}

/** Letter art in the UI key (`src/ui/icons.ts` KEY) → an icon. */
export function art(s: string): IconPix {
  const rows = s.split('\n').map((l) => l.trim()).filter((l) => l.length);
  return fromRows(rows);
}

/** Motley's two masks for the overlays (§9.1): comedy gold with a grin, tragedy silver with a frown and a tear. */
export const MASKS: Readonly<Record<'comedy' | 'tragedy', IconPix>> = {
  comedy: art(`
    ...kkkkkk...
    ..kYYYYYYk..
    .kYYYYYYYGk.
    kYkkYYYkkYGk
    kYYYYYYYYYGk
    kYYkYYYYkYGk
    kYYYkkkkYYGk
    .kYYYkkYYGk.
    ..kYYYYYGk..
    ...kkkkkk...`),
  tragedy: art(`
    ...kkkkkk...
    ..kbbbbbbk..
    .kbbbbbbbmk.
    kbbbkbbkbbmk
    kbbkbbbbkbmk
    kbbbbbbbbbmk
    kbbbkkkkbbmk
    .kbbkbbkbmk.
    ..kbcbbbmk..
    ...kkkkkk...`),
};
