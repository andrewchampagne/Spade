/**
 * BAZAAR's icons as pure data (DESIGN_BIBLE §8.1, §9.2): a colour per pixel, '' transparent. The overlays and the
 * stall dressing paint them at their own size, 1× (never scaled: what must show big is drawn big, P3-BZ-T01c).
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

/** The mask's size (drawn at the size the Fortune shows it: no enlarging, hard rule 3). */
export const MASK_W = 30;
export const MASK_H = 26;

/**
 * Motley's two masks for the Fortune (§9.1), 30×26: comedy gold with laughing eyes, rosy cheeks and a wide grin;
 * tragedy silver with sorrowful brows, a frown and a tear. Ink outline, lit top-left rim, shaded right and chin.
 */
export function maskRows(kind: 'comedy' | 'tragedy', s = 1): string[] {
  const W = Math.round(MASK_W * s);
  const H = Math.round(MASK_H * s);
  const cx = 14.5 * s;
  const cy = 11 * s;
  const happy = kind === 'comedy';
  const [body, shade, lit] = happy ? ['Y', 'G', 'w'] : ['T', 'm', 'w'];
  const face = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    const below = Math.max(0, y + 0.5 - cy) / (14 * s);
    const dx = (x + 0.5 - cx - 0.5 * s) / (13.6 * s * (1 - 0.3 * below * below));
    const dy = (y + 0.5 - cy) / ((y + 0.5 > cy ? 14.2 : 10.6) * s);
    return dx * dx + dy * dy <= 1;
  };
  const d = (x: number, y: number, ax: number, ay: number): number => Math.hypot(x + 0.5 - ax, y + 0.5 - ay);
  const eyeXs = [cx - 5.5 * s, cx + 6.5 * s];
  const ey = cy - 1 * s;
  const feature = (x: number, y: number): string | null => {
    for (const ex of eyeXs) {
      if (happy) {
        // Laughing eyes: thick upturned arcs (closed, ^ shaped).
        const r = d(x, y, ex, ey + 2.2 * s);
        if (r >= 2.2 * s && r <= 3.7 * s && y + 0.5 <= ey + 1.6 * s) return 'k';
      } else {
        // Sorrowful eyes: almond holes under brows rising toward the middle.
        if (((x + 0.5 - ex) / (3.1 * s)) ** 2 + ((y + 0.5 - ey - 0.6 * s) / (1.7 * s)) ** 2 <= 1) return 'k';
        const side = ex < cx ? 1 : -1;
        const by = ey - 3.4 * s - side * ((x + 0.5 - ex) * 0.45);
        if (Math.abs(x + 0.5 - ex) <= 3.2 * s && Math.abs(y + 0.5 - by) <= 0.7 * s) return 'k';
      }
    }
    if (happy) {
      // A wide grin: a crescent, a row of teeth and a red tongue.
      const mx = cx + 0.5 * s;
      const inner = d(x, y, mx, cy + 1 * s) <= 8.6 * s;
      const cut = d(x, y, mx, cy - 4.5 * s) <= 11.2 * s;
      if (inner && !cut && y + 0.5 > cy + 3 * s) {
        if (d(x, y, mx, cy - 4.5 * s) <= 12.2 * s) return 'w';
        return d(x, y, mx, cy + 9.6 * s) <= 2.6 * s ? 'r' : 'k';
      }
      // Rosy cheeks.
      for (const ex of eyeXs) if (Math.abs(x + 0.5 - (ex + (ex < cx ? -1 : 1) * s)) <= 1.5 * s && Math.abs(y + 0.5 - (ey + 4.5 * s)) <= 0.6 * s) return 'e';
    } else {
      // A frown: an arch, thick in the middle.
      const r = d(x, y, cx + 0.5 * s, cy + 14.5 * s);
      if (r >= 6 * s && r <= 7.8 * s && y + 0.5 <= cy + 9.5 * s) return 'k';
      // A tear under the left eye.
      const tx = eyeXs[0]! - 1 * s;
      if (Math.abs(x + 0.5 - tx) <= 0.6 * s && y + 0.5 >= ey + 3 * s && y + 0.5 <= ey + 6 * s) return y + 0.5 <= ey + 4 * s ? 'w' : 'c';
      if (Math.abs(x + 0.5 - tx) <= 1.2 * s && Math.abs(y + 0.5 - (ey + 6.5 * s)) <= 0.8 * s) return 'c';
    }
    return null;
  };
  return Array.from({ length: H }, (_, y) =>
    Array.from({ length: W }, (_, x) => {
      if (!face(x, y)) return face(x + 1, y) || face(x - 1, y) || face(x, y + 1) || face(x, y - 1) ? 'k' : '.';
      const f = feature(x, y);
      if (f) return f;
      if (!face(x - 1, y) || !face(x, y - 1)) return lit;
      const dx = (x + 0.5 - cx) / s - 0.5;
      const dy = (y + 0.5 - cy) / s;
      if (!face(x + 1, y) || !face(x, y + 1) || !face(x + 2, y + 1)) return shade;
      // A soft shade down the right cheek and under the chin, dithered at its seam.
      const sh = dx * 0.75 + dy * 0.55;
      if (sh > 8.5) return shade;
      if (sh > 7 && (x + y) % 2 === 0) return shade;
      return body;
    }).join(''));
}

/** Motley's two masks (see `maskRows`). */
export const MASKS: Readonly<Record<'comedy' | 'tragedy', IconPix>> = {
  comedy: fromRows(maskRows('comedy')),
  tragedy: fromRows(maskRows('tragedy')),
};

// ── P3-BZ-T02: the 16 boon cards (24×32) and the 5 ware medallions (24×24), DESIGN_BIBLE §8.1, §8.2, §9.2 ─────────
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
/** Atlas (2026-12-11): a sphere of void stone lit from the top left, two fissures of void light, its rim crumbling. */
const voidSphere = paint((x, y) => {
  if (y >= 14) return (x === 5 && y === 14) || (x === 10 && y === 15) || (x === 12 && y === 14) ? 'p' : '.';
  const dx = x + 0.5 - 8;
  const dy = y + 0.5 - 7;
  const d = Math.hypot(dx, dy);
  if (d > 6.9) return '.';
  if ((x === 13 && (y === 9 || y === 10)) || (x === 2 && y === 9) || (x === 12 && y === 12)) return '.';
  if (d > 6) return 'k';
  const crack = (x === 8 && y >= 5 && y <= 8) || (x === 9 && (y === 9 || y === 10)) || (x === 10 && y === 11) || (y === 7 && x >= 9 && x <= 11) ||
    (x === 6 && (y === 9 || y === 10)) || (x === 5 && y === 11);
  if (crack) return y <= 8 ? 'w' : 'v';
  const lit = dx + dy;
  return lit < -6 ? 'b' : lit < -3 ? 'v' : lit < 2 ? 'm' : 'p';
});
/** Artemis (2026-12-11): a pale crescent moon, an arrow across it. */
const moonArrow = paint((x, y) => {
  const px = x + 0.5;
  const py = y + 0.5;
  if ((y === 1 && x >= 12 && x <= 14) || (x === 14 && (y === 2 || y === 3)) || (x === 13 && y === 2)) return 'w';
  if ((x === 2 && (y === 13 || y === 14)) || (x === 1 && y === 13) || (x === 3 && y === 14)) return 'c';
  if (x + y === 16 && x >= 3 && x <= 13) return 's';
  const inMoon = Math.hypot(px - 7, py - 8) <= 6.4;
  const inBite = Math.hypot(px - 10, py - 6.6) <= 5.3;
  if (inMoon && !inBite) return Math.hypot(px - 10, py - 6.6) <= 6.3 ? 'w' : 'b';
  return '.';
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
  poseidon: sq([ // trident
    '..c....cc....c..', '..c....cc....c..', '..c....cl....c..', '..cc...cc...cc..', '...cc..cc..cc...', '....cccccccc....',
    '......cccc......', '.......bb.......', '.......bl.......', '.......bb.......', '.......bb.......', '.......bb.......',
    '.......bb.......', '......GGGG......', '.......gg.......', '................',
  ], N16),
  chaos: sq([ // a void-fire geyser
    '.......vv.......', '......vvvv......', '......vbbv......', '.....vvbbvv.....', '.....vbbwbv.....', '....vvbwwbvv....',
    '....vbbwwwbv....', '...vvbwwwwbvv...', '...vbbwwwwbbv...', '..vvbbwwwwbbvv..', '..vvvbbwwbbvvv..', '.vvvvvbwwbvvvvv.',
    'pvvvvvvbbvvvvvvp', '.pvvvvvvvvvvvvp.', '..ppvvvvvvvvpp..', '....pppppppp....',
  ], N16),
  chronos: sq([ // a pocket watch
    '................', '......GYYG......', '.......gg.......', '.....ssssss.....', '...ssbbbbbbss...', '..sbTTTTTTTTbs..',
    '.sbTTTTkTTTTTbs.', '.sTTTTTkTTTTTTs.', '.sTTTTTkTTTTTTs.', '.sTTTTTkkkkkTTs.', '.sTTTTTTTTTTTTs.', '.sbTTTTTTTTTTbs.',
    '..sbTTTTTTTTbs..', '...ssbbbbbbss...', '.....ssssss.....', '................',
  ], N16),
  ra: sun, // sun disk
  atlas: voidSphere, // a crumbling sphere of void stone
  athena: sq([ // a gilt owl
    '................', '..G..........G..', '..GG........GG..', '..GGGGGGGGGGGG..', '.GGYYYGGGGYYYGG.', '.GYwwwYGGYwwwYG.',
    '.GYwkwYGGYwkwYG.', '.GYwwwYggYwwwYG.', '.GGYYYGooGYYYGG.', '..GGGGGooGGGGG..', '..GgGgGGGGgGgG..', '...GgGgGGgGgG...',
    '....GGgGGgGG....', '.....GGGGGG.....', '......n..n......', '................',
  ], N16),
  artemis: moonArrow, // a crescent moon and an arrow
};

/** The CSV ranks (§8.1) as 3×5 glyphs ('10' is 5 wide). */
const GLYPHS: Readonly<Record<string, readonly string[]>> = {
  '2': ['YYY', '..Y', 'YYY', 'Y..', 'YYY'], '3': ['YYY', '..Y', '.YY', '..Y', 'YYY'], '4': ['Y.Y', 'Y.Y', 'YYY', '..Y', '..Y'],
  '5': ['YYY', 'Y..', 'YYY', '..Y', 'YYY'], '6': ['YYY', 'Y..', 'YYY', 'Y.Y', 'YYY'], '7': ['YYY', '..Y', '.Y.', '.Y.', '.Y.'],
  '8': ['YYY', 'Y.Y', 'YYY', 'Y.Y', 'YYY'], '9': ['YYY', 'Y.Y', 'YYY', '..Y', 'YYY'], '10': ['Y.YYY', 'Y.Y.Y', 'Y.Y.Y', 'Y.Y.Y', 'Y.YYY'],
  J: ['..Y', '..Y', '..Y', 'Y.Y', 'YYY'], Q: ['YYY', 'Y.Y', 'Y.Y', 'YYY', '..Y'], K: ['Y.Y', 'YY.', 'Y..', 'YY.', 'Y.Y'],
  A: ['.Y.', 'Y.Y', 'YYY', 'Y.Y', 'Y.Y'],
  // The three god boons (2026-12-08) are off the deck: they wear the Joker's J and K side by side (7 wide).
  JK: ['..Y.Y.Y', '..Y.YY.', '..Y.Y..', 'Y.Y.YY.', 'YYY.Y.Y'],
};
/** The CSV card column → its glyph key. */
const rankKey = (csv: string): string => ({ Jack: 'J', Queen: 'Q', King: 'K', Ace: 'A', Joker: 'JK' } as Record<string, string>)[csv] ?? csv;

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
  'size-charm': sq([ // the Size Charm (2026-12-05, replaced the Strength Draught): a gilt amulet with the Edge inside
    '.....n..n.....', '......nn......', '.....GYYG.....', '...gGGGGGGg...', '..gGkkkkkkGg..', '.gGkkkklkkkGg.',
    '.gYkkkksbkkGg.', '.gYkkkksbkkGg.', '.gGkkkksbkkGg.', '.gGkkGGYGGkGg.', '..gGkkkgkkGg..', '...gGkkkkGg...',
    '....gGGGGg....', '..............',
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

// ── P3-BZ-T03: the Prism Reel's art ─────────────────────────────────────────────────────────────────────────────

/** Inside tests on [-1, 1]² (y down) for the four suit shapes. */
export const SHAPES: Readonly<Record<string, (x: number, y: number) => boolean>> = {
  heart: (x, y) => {
    const X = x * 1.15;
    const Y = -(y * 1.15) + 0.25;
    return (X * X + Y * Y - 1) ** 3 - X * X * Y ** 3 <= 0;
  },
  spade: (x, y) => {
    const X = x * 1.15;
    const Y = y * 1.15 + 0.35;
    const blade = (X * X + Y * Y - 1) ** 3 - X * X * Y ** 3 <= 0 && y < 0.55;
    const stem = y >= 0.35 && Math.abs(x) <= 0.12 + (y - 0.35) * 0.9 && y <= 0.95;
    return blade || stem;
  },
  diamond: (x, y) => Math.abs(x) / 0.72 + Math.abs(y) / 0.98 <= 1,
  club: (x, y) => {
    const c = (cx: number, cy: number, r: number): boolean => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
    const stem = y >= 0.2 && Math.abs(x) <= 0.1 + (y - 0.2) * 0.75 && y <= 0.95;
    return c(0, -0.48, 0.42) || c(-0.46, 0.12, 0.42) || c(0.46, 0.12, 0.42) || c(0, 0, 0.25) || stem;
  },
};
/** Each sigil's body letter (UI suit colours) and its shade. */
const SIGIL_INK: Readonly<Record<string, [string, string]>> = { spade: ['b', 'm'], club: ['c', 'U'], diamond: ['o', 'd'], heart: ['e', 'r'] };

/** The sigil's size in the Prism Reel (drawn at its display size, hard rule 3). */
export const SIGIL = 32;

/**
 * A suit sigil (32×32): an ink outline, a lit top-left rim, a two-step shade down the lower right and a small glint
 * on the upper left lobe.
 */
export function sigilRows(suit: string, n = SIGIL): string[] {
  const inside = SHAPES[suit]!;
  const [body, shade] = SIGIL_INK[suit]!;
  const r = (n / 2) * (7 / 8);
  const at = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < n && y < n && inside((x + 0.5 - n / 2) / r, (y + 0.5 - n / 2) / r);
  const lit = suit === 'spade' ? 'T' : 'w';
  return Array.from({ length: n }, (_, y) =>
    Array.from({ length: n }, (_, x) => {
      if (!at(x, y)) return at(x + 1, y) || at(x - 1, y) || at(x, y + 1) || at(x, y - 1) ? 'k' : '.';
      if (!at(x - 1, y) || !at(x, y - 1)) return lit;
      if (!at(x + 1, y + 1) || !at(x + 1, y) || !at(x, y + 1)) return shade;
      if (!at(x + 2, y + 2) || !at(x + 2, y) || !at(x, y + 2)) return (x + y) % 2 ? shade : body;
      // A glint: a short diagonal on the upper-left lobe.
      const gx = x + 0.5 - n * 0.36;
      const gy = y + 0.5 - n * (suit === 'heart' || suit === 'club' ? 0.3 : 0.36);
      if (Math.abs(gx + gy) <= 0.6 && Math.abs(gx - gy) <= 2.2 && n >= 24) return lit;
      return body;
    }).join(''));
}

/** The prism's size and window (where the reel shows through), in its own pixels (shown at 1×). */
export const PRISM_W = 96;
export const PRISM_H = 176;
export const PRISM_WINDOW = { x: 24, y: 48, w: 48, h: 80 } as const;

/**
 * The floating prism (96×176): a long hexagonal crystal, pointed top and bottom, faceted in midnight, violet, cyan
 * and pale steel, a rainbow seam down its left facet, glints, and a clear window (transparent) for the reel with a
 * lit bevel.
 */
export function prismRows(): string[] {
  const W = PRISM_W;
  const H = PRISM_H;
  const CAP = 40;
  const half = (y: number): number => (y < CAP ? (y / CAP) * 47.5 : y > H - 1 - CAP ? ((H - 1 - y) / CAP) * 47.5 : 47.5);
  const RAINBOW = ['r', 'e', 'Y', 'h', 'c', 'v'];
  const win = PRISM_WINDOW;
  const inWin = (x: number, y: number): boolean => x >= win.x && x < win.x + win.w && y >= win.y && y < win.y + win.h;
  const fill = (x: number, y: number): boolean => Math.abs(x + 0.5 - W / 2) <= half(y) + 0.01;
  const near = (x: number, y: number, f: (x: number, y: number) => boolean): boolean => f(x + 1, y) || f(x - 1, y) || f(x, y + 1) || f(x, y - 1);
  return Array.from({ length: H }, (_, y) =>
    Array.from({ length: W }, (_, x) => {
      if (!fill(x, y)) return near(x, y, fill) ? 'k' : '.';
      if (inWin(x, y)) return '.';
      // The window's bevel: ink inside, then a lit top-left and a shaded bottom-right frame.
      if (near(x, y, inWin)) return 'k';
      const bx = x >= win.x - 3 && x < win.x + win.w + 3 && y >= win.y - 3 && y < win.y + win.h + 3;
      if (bx) return x < win.x || y < win.y ? (x < win.x && y >= win.y + win.h ? 'p' : 'l') : 'p';
      // The outer rim: a lit edge on the left, a dark one on the right.
      const dx = x + 0.5 - W / 2;
      if (!fill(x - 1, y) || (!fill(x, y - 1) && dx < 0)) return 'l';
      if (!fill(x + 1, y) || (!fill(x, y + 1) && dx > 0)) return 'p';
      // Glints: two thin diagonal streaks of light across the glass (not on the rainbow seam), a sparkle on each.
      const streak = (((x - Math.floor(y * 0.6)) % 52) + 52) % 52;
      const seam = x === 10 || x === 11;
      if (!seam && streak === 0 && (y < CAP || y > H - 1 - CAP || Math.abs(dx) > 36)) return y % 13 === 6 ? 'w' : 'l';
      // Facet seams: the cap ridges, the centre ridge of each cap, a diagonal facet in each cap half.
      if (y === CAP || y === H - 1 - CAP) return 'b';
      if (Math.abs(dx) < 1 && (y < CAP || y > H - 1 - CAP)) return y < CAP ? 'w' : 'l';
      if (seam) return RAINBOW[Math.floor(y / 5) % 6]!;
      const capY = y < CAP ? y : y > H - 1 - CAP ? H - 1 - y : -1;
      if (capY >= 0) {
        const inner = Math.abs(dx) < capY * 0.55;
        const top = y < CAP;
        if (Math.abs(Math.abs(dx) - capY * 0.55) < 0.6) return top ? 'l' : 'p';
        if (dx < 0) return inner ? (top ? (Math.abs(dx) < capY * 0.2 ? 'w' : 'c') : 'v') : top ? 'b' : 'p';
        return inner ? (top ? 'c' : 'U') : top ? 'U' : 'u';
      }
      // The long facets, dithered at their seams: midnight, violet, steel-blue, cyan, deep.
      const band = (v: number): string => (v < -36 ? 'U' : v < -24 ? 'v' : v > 36 ? 'u' : v > 24 ? 'c' : y < win.y ? 'b' : 'U');
      const here = band(dx);
      const left = band(dx - 2);
      return here !== left && (x + y) % 2 === 0 ? left : here;
    }).join(''));
}

/** A card shard (10×14): a jagged sliver of parchment with a gilt edge and a corner of a pip, for the shatter. */
export const SHARD = art(`
  .kkkkk....
  kGGGGGk...
  kGTTTTTk..
  kGTttTTTk.
  kGTtTTTTk.
  kGTTTeTTTk
  kGTTeeeTTk
  kGTTTeTTk.
  kGTTTTTTk.
  kGTTTTTk..
  kGTTTTk...
  kGTTTk....
  kGGTk.....
  .kkk......`);

/** The Joker's sigil (the Razor Deck's): Motley's laughing mask (30×26), centred on the 32×32 cell. */
export function jokerSigilRows(): string[] {
  const m = maskRows('comedy');
  const top = Math.floor((SIGIL - m.length) / 2);
  const left = Math.floor((SIGIL - m[0]!.length) / 2);
  const pad = '.'.repeat(SIGIL);
  return Array.from({ length: SIGIL }, (_, y) => {
    const row = m[y - top];
    return row ? `${'.'.repeat(left)}${row}${'.'.repeat(SIGIL - left - row.length)}` : pad;
  });
}

/** The Prism Reel's icons: `sigil-<suit>` 32×32 (and `sigil-joker`), `prism` 96×176, `shard` 10×14. */
export const PRISM_ICONS: Readonly<Record<string, IconPix>> = {
  ...Object.fromEntries(['spade', 'club', 'diamond', 'heart'].map((s) => [`sigil-${s}`, fromRows(sigilRows(s))])),
  'sigil-joker': fromRows(jokerSigilRows()),
  prism: fromRows(prismRows()),
  shard: SHARD,
};
