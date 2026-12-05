/**
 * BAZAAR's icons as pure data (DESIGN_BIBLE §8.1, §9.2): a colour per pixel, '' transparent. The overlays and the
 * stall dressing paint them at their own size (never scaled at runtime; overlays may show whole multiples).
 * Letters follow the UI icon key (`src/ui/icons.ts`), rebuilt here from the palettes because pure code may not
 * import the UI. Pure.
 */
import { BOONS } from '../../sim/boons.ts';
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

// ── P3-BZ-T02: the 13 boon cards (24×32) and the 5 ware medallions (24×24), DESIGN_BIBLE §8.1, §8.2, §9.2 ─────────
// One family: dark card stock (or a dark medallion face) in a gilt frame lit from the top-left, the emblem in bright
// colours that read at 1×. Emblems are 16×16 (the reels and the stall show them bare); ware art is 14×14.

const N16 = 16;
/** Letter rows padded / cut to a square of `n` ('.' transparent). */
const sq = (rows: readonly string[], n: number): string[] => {
  const out = rows.slice(0, n).map((r) => r.padEnd(n, '.').slice(0, n));
  while (out.length < n) out.push('.'.repeat(n));
  return out;
};
/** A 16×16 letter grid painted by a function of the pixel centre (procedural emblems). */
const paint = (f: (x: number, y: number) => string): string[] =>
  Array.from({ length: N16 }, (_, y) => Array.from({ length: N16 }, (_, x) => f(x, y)).join(''));
/** `top` over `base`, letter by letter ('.' shows the base). */
const over = (base: readonly string[], top: readonly string[]): string[] =>
  base.map((row, y) => [...row].map((ch, x) => (top[y]?.[x] && top[y]![x] !== '.' ? top[y]![x]! : ch)).join(''));

const rainbow = paint((x, y) => {
  const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 13);
  if (y > 12) return y === 13 && (x < 3 || x > 12) ? 'T' : '.';
  return d < 2 ? '.' : (['v', 'c', 'h', 'Y', 'e', 'r'][Math.floor(d - 2)] ?? '.');
});
const coin = paint((x, y) => {
  const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8);
  if (d > 7.6) return '.';
  if (d > 6.6) return 'a';
  return x + y < 11 && d > 4.8 ? 'Y' : 'A';
});
const sun = paint((x, y) => {
  const dx = x + 0.5 - 8;
  const dy = y + 0.5 - 8;
  const d = Math.hypot(dx, dy);
  if (d <= 3.6) return dx + dy < -1.5 ? 'l' : 'A';
  if (d <= 4.6) return 'a';
  if (d <= 5.4) return 'e';
  const ang = Math.atan2(dy, dx) / (Math.PI / 4);
  return d <= 7.8 && Math.abs(ang - Math.round(ang)) < 0.12 ? 'Y' : '.';
});

/** The §8.2 emblems (16×16), in CSV order. */
export const EMBLEMS16: Readonly<Record<string, readonly string[]>> = {
  hermes: sq([ // winged sandal
    '................', '................', '................', '..ww............', '.wTTw...........', '..wTTw..........',
    '...wTTwoTTo.....', '.....wwoTTo.....', '.......oTTo.....', '.......oooo.....', '.......oTTo.....', '......oTTTTooo..',
    '......ooooTTTTo.', '.....oTTTTTTTTTo', '....nnnnnnnnnnnn', '.....nnnnnnnnnn.',
  ], N16),
  iris: rainbow, // rainbow arc
  fujin: sq([ // wind bag
    '................', '.......GG.......', '......GYYG......', '.......GG.......', '......tTTt......', '....ttTTTTtt....',
    '...tTTTTTTTTt...', '..tTTTbbbbTTTt..', '..tTTbTTTTbTTt..', '..tTTbTbbTbTTt..', '..tTTTbTTbTTTt..', '...tTTTbbTTTt...',
    '....tttttttt....', '.c............c.', 'cc.cc......cc.cc', '.....c....c.....',
  ], N16),
  fafnir: over(coin, [ // dragon on a coin
    '................', '................', '................', '.........dd.....', '........dkdd....', '.......ddddR....',
    '......dd..d.....', '.....dd.........', '.....dd.........', '......ddd.......', '........dd......', '.........dd.....',
    '........dd......', '....ddddd.......', '...d............', '................',
  ]),
  beowulf: sq([ // cleaving claw: three talon rakes
    '................', '...........w....', '.........ww..w..', '........wT..wT..', '.......wT..wT..w',
    '......wT..wT..wT', '.....wT..wT..wT.', '....wT..wT..wT..', '...wT..wT..wT...', '..wT..wT..wT....',
    '.RT..wT..wT.....', '.R..RT..wT......', '...R...RT.......', '.......R........', '................', '................',
  ], N16),
  fenrir: sq([ // wolf head
    '................', '..mb........bm..', '..mmb......bmm..', '..mmmmmmmmmmmm..', '.mmmbbmmmmbbmmm.', '.mmbbbbmmbbbbmm.',
    '.mmRkbbmmbbkRmm.', '..mbbbbmmbbbbm..', '..mmbbbbbbbbmm..', '...mbbbbbbbbm...', '...mmbbkkbbmm...', '....mbwkkwbm....',
    '....mkwkkwkm....', '.....mbbbbm.....', '......mmmm......', '................',
  ], N16),
  loki: sq([ // serpent mask: a horned domino mask over a coiled snake
    '................', '.h............h.', '.hh..........hh.', '..hhhhhhhhhhhh..', '.hhhhhhhhhhhhhh.', 'hhkkkkhhhhkkkkhh',
    'hhkYkkhhhhkkYkhh', '.hhkkhhhhhhkkhh.', '..hhhhh..hhhhh..', '....hh....hh....', '..........ccc...', '.........c.kc...',
    '...cccc..c......', '..c....cc.......', '.c..............', '................',
  ], N16),
  norns: sq([ // three threads of fate from a spindle, one cut short
    '................', '..nGGGGGGGGGGn..', '...nnnnnnnnnn...', '....Y...b...R...', '....Y...b...R...', '.....Y..b..R....',
    '.....Y.b...R....', '....Y..b....R...', '....Y...b...R...', '.....Y..b..R....', '.....Y..b.......', '....Y...b.......',
    '....Y..b........', '.....Y.b........', '.....Y..........', '....Y...........',
  ], N16),
  achilles: sq([ // armoured heel, an arrow at it
    '................', '......sssb......', '......sssb......', '......GGGG......', '......sssb......', '......sssb......',
    '......GGGG......', '......sssb......', 'R.....ssssb.....', '.Rnnwsssssssb...', 'R...ssssssssssb.', '....GGGGGGGGGGG.',
    '................', '................', '................', '................',
  ], N16),
  heracles: sq([ // lion pelt
    '................', '.....nAnnAn.....', '...nAAnAAnAAn...', '..nAAYYYYYYAAn..', '.nAAYYYYYYYYAAn.', '.nAYkYYYYYYkYAn.',
    'nAAYYYYYYYYYYAAn', 'nAAYYYYnnYYYYAAn', '.nAYYYYnnYYYYAn.', '.nAAYYkYYkYYAAn.', '..nAAYYkkYYAAn..', '...nAAYYYYAAn...',
    '....nAAAAAAn....', '.....nnAAnn.....', '......n..n......', '................',
  ], N16),
  valkyrie: sq([ // winged sword
    '.......ww.......', '.......wb.......', '.......wb.......', '.......wb.......', 'TT.....wb.....TT', '.TTT...wb...TTT.',
    '..TTTT.wb.TTTT..', '...TTTTwbTTTT...', '....tTTwbTTt....', '.....ttwbtt.....', '....GGGGGGGG....', '.......gg.......',
    '.......gg.......', '.......GG.......', '......GYYG......', '.......GG.......',
  ], N16),
  zeus: sq([ // thunderbolt
    '.........YYYY...', '........YYlY....', '.......YYlY.....', '......YYlY......', '.....YYlY.......', '....YYlYYYYYY...',
    '...YYllllllY....', '...YYYYYYlYY....', '........YlY.....', '.......YlY......', '......YlY.......', '.....YlY........',
    '....YlY.........', '...YlY..........', '..YY............', '..Y.............',
  ], N16),
  ra: sun, // sun disk
};

/** The CSV ranks (§8.1) as 3×5 glyphs ('10' is 5 wide). */
const GLYPHS: Readonly<Record<string, readonly string[]>> = {
  '2': ['YYY', '..Y', 'YYY', 'Y..', 'YYY'], '3': ['YYY', '..Y', '.YY', '..Y', 'YYY'], '4': ['Y.Y', 'Y.Y', 'YYY', '..Y', '..Y'],
  '5': ['YYY', 'Y..', 'YYY', '..Y', 'YYY'], '6': ['YYY', 'Y..', 'YYY', 'Y.Y', 'YYY'], '7': ['YYY', '..Y', '.Y.', '.Y.', '.Y.'],
  '8': ['YYY', 'Y.Y', 'YYY', 'Y.Y', 'YYY'], '9': ['YYY', 'Y.Y', 'YYY', '..Y', 'YYY'], '10': ['Y.YYY', 'Y.Y.Y', 'Y.Y.Y', 'Y.Y.Y', 'Y.YYY'],
  J: ['..Y', '..Y', '..Y', 'Y.Y', 'YYY'], Q: ['YYY', 'Y.Y', 'Y.Y', 'YYY', '..Y'], K: ['Y.Y', 'YY.', 'Y..', 'YY.', 'Y.Y'],
  A: ['.Y.', 'Y.Y', 'YYY', 'Y.Y', 'Y.Y'],
};
/** The CSV card column → its glyph key. */
const rankKey = (csv: string): string => ({ Jack: 'J', Queen: 'Q', King: 'K', Ace: 'A' } as Record<string, string>)[csv] ?? csv;

/**
 * A boon card (24×32): ink outline with cut corners, a gilt frame lit top-left, dark card stock with a thin plum
 * inner rule, the rank top-left and upside down bottom-right, the emblem centred.
 */
export function boonCardRows(emblem: readonly string[], csvRank: string): string[] {
  const W = 24;
  const H = 32;
  const g: string[][] = Array.from({ length: H }, () => Array<string>(W).fill('.'));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const e = Math.min(x, y, W - 1 - x, H - 1 - y);
      if ((x === 0 || x === W - 1) && (y === 0 || y === H - 1)) continue;
      g[y]![x] = e === 0 ? 'k' : e === 1 ? (x === 1 || y === 1 ? 'Y' : x === W - 2 || y === H - 2 ? 'g' : 'G') : e === 2 ? 'k' : e === 3 ? 'p' : 'q';
    }
  // Cut corners of the gilt frame (ink), so the card reads rounded.
  for (const [x, y] of [[1, 1], [W - 2, 1], [1, H - 2], [W - 2, H - 2]] as const) g[y]![x] = 'k';
  const glyph = GLYPHS[rankKey(csvRank)] ?? GLYPHS['A']!;
  const put = (rows: readonly string[], ox: number, oy: number): void =>
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch !== '.') g[oy + y]![ox + x] = ch;
    }));
  put(glyph, 4, 4);
  put([...glyph].reverse().map((r) => [...r].reverse().join('')), W - 4 - glyph[0]!.length, H - 4 - glyph.length);
  put(emblem, 4, 9);
  return g.map((r) => r.join(''));
}

/** The 14×14 ware art (§9.2) inside its medallion. */
export const WARE_ART: Readonly<Record<string, readonly string[]>> = {
  'heart-tonic': sq([ // a round red tonic
    '......nn......', '......tt......', '.....tTTt.....', '......TT......', '.....kTTk.....', '....krRRrk....',
    '...krRwRRrk...', '..krRwRRRRrk..', '..krRRRRRRrk..', '..krrRRRRrrk..', '..kdrrrrrrdk..', '...kddrrddk...',
    '....kkkkkk....', '..............',
  ], 14),
  'heart-vessel': sq([ // a gilt-rimmed heart container
    '..............', '..GGG....GGG..', '.GRRRG..GRRRG.', 'GRwRRRGGRRRRrG', 'GRwRRRRRRRRRrG', 'GRRRRRRRRRRRrG',
    'GRRRRRRRRRRrrG', '.GRRRRRRRRrrG.', '..GRRRRRRrrG..', '...GRRRRrrG...', '....GRRrrG....', '.....GrrG.....',
    '......GG......', '..............',
  ], 14),
  'strength-draught': sq([ // a conical ember draught
    '.....nnnn.....', '.....tTTt.....', '......TT......', '......TT......', '.....kTTk.....', '.....keek.....',
    '....keweek....', '...keweeeek...', '..keeweeeeok..', '..keeeeeeeok..', '..koeeeeeook..', '..kooeeeoook..',
    '...kkkkkkkk...', '..............',
  ], 14),
  'invincibility-potion': sq([ // a gold star
    '......YY......', '......YY......', '.....YlYA.....', '.....YYAA.....', 'YYYYYYYAAAAAAA', '.YYlYYYYAAAAA.',
    '..YYYYYYAAAA..', '...YYYYYAAA...', '...YYYYAAAA...', '..YYYYA.AAAA..', '..YYYA...AAA..', '.YYA......AAA.',
    '.YA........AA.', '..............',
  ], 14),
  'death-defiance': sq([ // a skull in a laurel
    '..............', '....TTTTTT....', '...TTTTTTTT...', '..TTTTTTTTTT..', '..TkkTTTTkkT..', '..TkkkTTkkkT..',
    '..TTkTTTTkTT..', '...TTTkkTTT...', '....TTTTTT....', '....TkTkTk....', 'G...TTTTTT...G', 'GG...tttt...GG',
    '.GGG......GGG.', '...GGGGGGGG...',
  ], 14),
};

/** A ware medallion (24×24): an ink-ringed gilt coin lit top-left around a dark face, the ware art centred. */
export function medallionRows(art: readonly string[]): string[] {
  const rows = Array.from({ length: 24 }, (_, y) =>
    Array.from({ length: 24 }, (_, x) => {
      const dx = x + 0.5 - 12;
      const dy = y + 0.5 - 12;
      const d = Math.hypot(dx, dy);
      if (d > 12) return '.';
      if (d > 11) return 'k';
      if (d > 9.6) return dx + dy < -5 ? 'Y' : dx + dy > 5 ? 'g' : 'G';
      if (d > 8.8) return 'k';
      return d > 7.6 ? 'p' : 'q';
    }).join(''));
  return over(rows, Array.from({ length: 24 }, (_, y) => (y >= 5 && y < 19 ? `.....${art[y - 5]}.....` : '.'.repeat(24))));
}

/** The icons by id, as `IconPix`: `card-<boon>` 24×32, `emblem-<boon>` 16×16, `medal-<ware>` 24×24, `ware-<ware>` 14×14. */
export function bazaarIcons(csvRanks: Readonly<Record<string, string>>): Record<string, IconPix> {
  const out: Record<string, IconPix> = {};
  for (const [id, e] of Object.entries(EMBLEMS16)) {
    out[`emblem-${id}`] = fromRows(e);
    out[`card-${id}`] = fromRows(boonCardRows(e, csvRanks[id] ?? 'A'));
  }
  for (const [id, a] of Object.entries(WARE_ART)) {
    out[`ware-${id}`] = fromRows(a);
    out[`medal-${id}`] = fromRows(medallionRows(a));
  }
  return out;
}

/** Every BAZAAR icon, built once (the ranks from the boon table's CSV column). */
export const BAZAAR_ICONS: Readonly<Record<string, IconPix>> = bazaarIcons(Object.fromEntries(BOONS.map((b) => [b.id, b.csvCard])));
