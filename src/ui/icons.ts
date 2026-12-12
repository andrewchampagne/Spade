/**
 * The UI's pixel icons (DESIGN_BIBLE §17, §8.2, §9.2; skill `spade-pixel-art`): palette-indexed string grids,
 * painted once to a canvas at native size and shown with `image-rendering: pixelated`, so the UI root's integer
 * scale keeps them crisp (no mixels). One key maps characters to colours from `src/content/palettes.ts`
 * (UI, TABLE, UNIVERSAL; Nil's blade for the Edge). '.' is transparent.
 *
 * The grids are pure data (Node tests check their sizes); only `iconUrl` touches the DOM, lazily.
 */
import { NIL, TABLE, UI, UNIVERSAL, VOID } from '../content/palettes.ts';
import type { CardId } from '../schema/index.ts';
import { parseCard } from '../sim/cards.ts';

const r = (ramp: readonly string[], i: number): string => ramp[i]!;

/** The one colour key every grid uses. */
export const KEY: Readonly<Record<string, string>> = {
  k: r(UI.ramps.ink!, 0), // ink
  q: r(UI.ramps.ink!, 1),
  p: r(UI.ramps.ink!, 2), // plum
  m: r(UI.ramps.ink!, 3), // mauve grey
  g: r(UI.ramps.gilt!, 0), // gilt dark
  G: r(UI.ramps.gilt!, 1), // gilt
  Y: r(UI.ramps.gilt!, 2), // gilt bright
  t: r(UI.ramps.text!, 0), // parchment dim
  T: r(UI.ramps.text!, 1), // parchment
  r: r(UI.ramps.status!, 0), // heart red
  R: r(UI.ramps.status!, 1), // danger pink
  h: r(UI.ramps.status!, 2), // heal green
  c: r(UI.ramps.suits!, 0), // ♣ cyan
  b: r(UI.ramps.suits!, 1), // ♠ pale blue
  o: r(UI.ramps.suits!, 2), // ♦ rose gold
  e: r(UI.ramps.suits!, 3), // ♥ ember
  w: r(UNIVERSAL.ramps.flash!, 0),
  l: r(UNIVERSAL.ramps.glint!, 0),
  a: r(UNIVERSAL.ramps.gold!, 0),
  A: r(UNIVERSAL.ramps.gold!, 1),
  d: r(VOID.ramps.blood!, 0), // deep red (shading only)
  n: r(TABLE.ramps.brass!, 0), // brass dark
  u: r(TABLE.ramps.cardBack!, 1), // Midnight back
  U: r(TABLE.ramps.cardBack!, 2),
  s: r(NIL.ramps.blade!, 1), // the Edge's steel
  v: r(VOID.ramps.void!, 4), // violet
};

export interface IconGrid {
  readonly w: number;
  readonly h: number;
  readonly rows: readonly string[];
}

const grid = (rows: readonly string[]): IconGrid => ({ w: rows[0]!.length, h: rows.length, rows });

/** Mirrors a grid left↔right (data, not runtime: sprites are never flipped or rotated at runtime here). */
const mirror = (g: IconGrid): IconGrid => grid(g.rows.map((row) => [...row].reverse().join('')));
/** Rotates a grid 90° clockwise. */
const rotate = (g: IconGrid): IconGrid =>
  grid(Array.from({ length: g.w }, (_, x) => Array.from({ length: g.h }, (_, y) => g.rows[g.h - 1 - y]![x]).join('')));
/** Replaces every non-transparent pixel with one colour (pips, silhouettes). */
export const tint = (g: IconGrid, ch: string): IconGrid => grid(g.rows.map((row) => row.replace(/[^.]/g, ch)));

// ── Hearts (9×8 gilded suit-hearts; §17.2) ──────────────────────────────────────────────────────────────────
const HEART_FULL = grid([
  '.GGG.GGG.',
  'GRRrGrrrg',
  'GRlrrrrrg',
  'Grrrrrrdg',
  '.grrrrdg.',
  '..grrdg..',
  '...gdg...',
  '....g....',
]);
const HEART_EMPTY = grid([
  '.ggg.ggg.',
  'gpppgpppg',
  'gpppkpppg',
  'gppkppppg',
  '.gppkppg.',
  '..gpkpg..',
  '...gpg...',
  '....g....',
]);
/** The frame a heart shows as it breaks (flash, then the crack opens). */
const HEART_BREAK = grid([
  '.YYY.YYY.',
  'YwwwYwwwY',
  'YwwwkwwwY',
  'YwwkwwwwY',
  '.YwwkwwY.',
  '..YwkwY..',
  '...YwY...',
  '....Y....',
]);

// ── Coin, Death Defiance, potion, tier pip ─────────────────────────────────────────────────────────────────
const COIN = grid([
  '..ggg..',
  '.gAAAg.',
  'gAYlYag',
  'gAYYYag',
  'gAYYYag',
  '.gaaag.',
  '..ggg..',
]);
/** A gem (the ♣ reward's placeholder currency, the user 2026-12-09): a cut ♣-cyan stone in a gilt setting, the coin's size. */
const GEM = grid([
  '..ggg..',
  '.gwbcg.',
  'gbbcccg',
  'gcccccg',
  '.gcccg.',
  '..gcg..',
  '...g...',
]);
const DEATH_DEFIANCE = grid([
  '.GGGGG.',
  'GrrrrrG',
  'GrTTTrG',
  'GTkTkTG',
  'GTTTTTG',
  'GrTkTrG',
  'GrrrrrG',
  'GrRrRrG',
  'GrrrrrG',
  '.GGGGG.',
]);
const POTION = grid([
  '..ttt..',
  '..gGg..',
  '..kAk..',
  '.kAAAk.',
  'kAYlAak',
  'kAYAAak',
  'kAAAaak',
  '.kaaak.',
]);
/** A red wax seal with a spade pressed in: a Q/E/R card sealed by the Void Bishop. */
const WAX_SEAL = grid([
  '..rrr..',
  '.rRRrr.',
  'rRrdrrd',
  'rrdddrd',
  'rrrdrrd',
  '.rrdrd.',
  '..ddd..',
]);
const TIER_ON = grid(['.Y.', 'YGg', '.g.']);
const TIER_OFF = grid(['.m.', 'mpm', '.m.']);

// ── Suit pips (7×7 for titles and the badge, 5×5 inline with 8 px caps) ─────────────────────────────────────
const PIP7: Readonly<Record<string, IconGrid>> = {
  S: grid(['...x...', '..xxx..', '.xxxxx.', 'xxxxxxx', 'xx.x.xx', '...x...', '..xxx..']),
  H: grid(['.xx.xx.', 'xxxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...', '.......']),
  D: grid(['...x...', '..xxx..', '.xxxxx.', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...']),
  C: grid(['..xxx..', '..xxx..', 'xx.x.xx', 'xxxxxxx', 'xx.x.xx', '...x...', '..xxx..']),
};
const PIP5: Readonly<Record<string, IconGrid>> = {
  S: grid(['..x..', '.xxx.', 'xxxxx', '..x..', '.xxx.']),
  H: grid(['xx.xx', 'xxxxx', 'xxxxx', '.xxx.', '..x..']),
  D: grid(['..x..', '.xxx.', 'xxxxx', '.xxx.', '..x..']),
  C: grid(['.xxx.', '.xxx.', 'xxxxx', 'xx.xx', '..x..']),
};

// ── Roman numerals and court letters for the 16×22 card badge (3×5 glyphs) ─────────────────────────────────
export const BADGE_GLYPHS: Readonly<Record<string, IconGrid>> = {
  I: grid(['x', 'x', 'x', 'x', 'x']),
  V: grid(['x.x', 'x.x', 'x.x', 'x.x', '.x.']),
  X: grid(['x.x', 'x.x', '.x.', 'x.x', 'x.x']),
  J: grid(['..x', '..x', '..x', 'x.x', '.x.']),
  Q: grid(['.x.', 'x.x', 'x.x', 'x.x', '.xx']),
  K: grid(['x.x', 'x.x', 'xx.', 'x.x', 'x.x']),
  A: grid(['.x.', 'x.x', 'xxx', 'x.x', 'x.x']),
  R: grid(['xx.', 'x.x', 'xx.', 'x.x', 'x.x']),
};

/** Jester hat (Jokers) and the Void's eye, as 7×7 badge pips. */
const PIP_JESTER = grid(['x.....x', 'xx...xx', '.xx.xx.', '.xxxxx.', '..xxx..', '.xxxxx.', '.......']);
const PIP_EYE = grid(['.......', '..xxx..', '.xx.xx.', 'xx.x.xx', '.xx.xx.', '..xxx..', '.......']);

// ── Seal arrow (8 directions from two drawn ones; generated as data) ────────────────────────────────────────
const ARROW_E = grid([
  '...Y...',
  '...YY..',
  'GGGGYY.',
  'GGGGYYY',
  'gggggY.',
  '...gg..',
  '...g...',
]);
const ARROW_NE = grid([
  '..YYYYY',
  '...YYYY',
  '....YYY',
  '...GGYY',
  '..GGg.Y',
  '.GGg...',
  'GGg....',
]);
/** Index 0 = east, then counter-clockwise in 45° steps (screen y points down, so 2 = up). */
export const ARROWS: readonly IconGrid[] = (() => {
  const e = ARROW_E;
  const ne = ARROW_NE;
  const s = rotate(e);
  const se = rotate(ne);
  const w = rotate(s);
  const sw = rotate(se);
  const n = rotate(w);
  const nw = rotate(sw);
  return [e, ne, n, nw, w, sw, s, se];
})();

// ── Boon emblems: 12×16 mini cards (frame generated) with a 10×12 emblem (§8.2 emblems) ─────────────────────
const EMBLEMS: Readonly<Record<string, readonly string[]>> = {
  hermes: [ // winged sandal
    '..........',
    '.Y........',
    '.YY.......',
    '..YYoT....',
    '.YYYoT....',
    '..YYoT....',
    '.Y..oT....',
    '....oT....',
    '....oTTTT.',
    '...ooTTTTT',
    '...ggggggg',
    '..........',
  ],
  iris: [ // rainbow arc
    '..........',
    '...rrrr...',
    '..rRRRRr..',
    '.rRaaaaRr.',
    '.Raa..aaR.',
    'rRa.cc.aRr',
    'Ra.c..c.aR',
    'Ra.c..c.aR',
    'Ra.c..c.aR',
    '..........',
    '.l......l.',
    '..........',
  ],
  fujin: [ // wind bag
    '..........',
    '....gg....',
    '...gYYg...',
    '....gg....',
    '..tTTTTt..',
    '.tTTTTTTt.',
    '.TTbbbTTt.',
    '.TTTTTbTt.',
    '.tTTbbbTt.',
    '..tTTTTt..',
    '...tttt...',
    '..........',
  ],
  fafnir: [ // dragon on a coin
    '..........',
    '...gggg...',
    '..gAAAAg..',
    '.gAYYhhAg.',
    '.gAYhAYag.',
    '.gAYYhAag.',
    '.gAYhYYag.',
    '.gAhhYAag.',
    '.gAAYYaag.',
    '..gaaaag..',
    '...gggg...',
    '..........',
  ],
  beowulf: [ // cleaving claw
    '..........',
    '.T...T...T',
    '.Tw..Tw..T',
    '..Tw..Tw.T',
    '..Tr..Tr.r',
    '...r...r.r',
    '...rr..rrr',
    '....r...r.',
    '....rr..r.',
    '.....r..r.',
    '......r...',
    '..........',
  ],
  fenrir: [ // wolf head
    '..........',
    '.m......m.',
    '.mt....tm.',
    '.mtm..mtm.',
    '.mmmmmmmm.',
    'mmcmmmmcmm',
    'mmmmmmmmmm',
    '.mmmttmmm.',
    '..mtTTtm..',
    '...tkkt...',
    '....tt....',
    '..........',
  ],
  loki: [ // serpent mask
    '..........',
    '.h......h.',
    'hRh....hRh',
    '.hh....hh.',
    '..h....h..',
    '.GhhhhhhG.',
    'hhkkhhkkhh',
    'hhkkhhkkhh',
    '.hhh..hhh.',
    '..h....h..',
    '..........',
    '..........',
  ],
  norns: [ // three threads
    '..........',
    '.G..T..r..',
    '..G..T..r.',
    '..G..T..r.',
    '.G..T..r..',
    '.G..T..r..',
    '..G..T..r.',
    '..G..T..r.',
    '.G..T..r..',
    '.G..T..r..',
    '..G..T..r.',
    '..........',
  ],
  achilles: [ // armoured heel
    '..........',
    '...tTTt...',
    '...tTbt...',
    '...tTbt...',
    '...tTbt...',
    '...tTbt...',
    '...tTTbt..',
    '...tTTTbt.',
    '..rtTTTTtt',
    '.rr.tttttt',
    'rr........',
    '..........',
  ],
  heracles: [ // lion pelt
    '..........',
    '..aaaaaa..',
    '.aaeeeeaa.',
    'aaeAAAAeaa',
    'aeAkAAkAea',
    'aeAAAAAAea',
    'aeeAAAAeea',
    '.aeAddAea.',
    '.aaeAAeaa.',
    '..aaeeaa..',
    '...aaaa...',
    '..........',
  ],
  valkyrie: [ // winged sword
    '....l.....',
    '....T.....',
    '....Tt....',
    '....Tt....',
    '....Tt....',
    '.T..Tt..t.',
    'TTT.Tt.ttt',
    '.TTTTttt..',
    '..GGGGGG..',
    '....gg....',
    '....gg....',
    '....YY....',
  ],
  zeus: [ // thunderbolt
    '......YY..',
    '.....YY...',
    '....Yl....',
    '...YlY....',
    '..YlYYYY..',
    '...YYlY...',
    '.....lY...',
    '....YY....',
    '...Yl.....',
    '..YY......',
    '..Y.......',
    '..........',
  ],
  poseidon: [ // trident
    'c...cc...c',
    'c...cc...c',
    'c...cl...c',
    'cc..cc..cc',
    '.cc.cc.cc.',
    '..cccccc..',
    '....bb....',
    '....bl....',
    '....bb....',
    '....bb....',
    '....GG....',
    '....gg....',
  ],
  chaos: [ // a void-fire geyser
    '....vv....',
    '...vvbv...',
    '...vbbv...',
    '..vvbwvv..',
    '..vbbwbv..',
    '.vvbwwbvv.',
    '.vbbwwbbv.',
    '.vvbwwbvv.',
    'vvvvbwvvvv',
    'pvvvvvvvvp',
    '.pvvvvvvp.',
    '..pppppp..',
  ],
  chronos: [ // a pocket watch
    '..........',
    '....GG....',
    '...gYYg...',
    '..ssbbss..',
    '.sTTkTTTs.',
    'sTTTkTTTTs',
    'sTTTkkkkTs',
    'sTTTTTTTTs',
    'sTTTTTTTTs',
    '.sTTTTTTs.',
    '..ssssss..',
    '..........',
  ],
  ra: [ // sun disk
    '....YY....',
    '.Y..YY..Y.',
    '..Y....Y..',
    '....aa....',
    '..aAAYAa..',
    'YYaAYlAaYY',
    'YYaAAYAaYY',
    '..aaAAaa..',
    '....aa....',
    '..Y....Y..',
    '.Y..YY..Y.',
    '....YY....',
  ],
  atlas: [ // a crumbling void sphere, crumbs falling (2026-12-11)
    '..........',
    '...vvvv...',
    '..vbwvvv..',
    '.vbwvvkvp.',
    '.vbvvkvvp.',
    '.vvvkvvvp.',
    '.vvkvvvpp.',
    '..vkvvpp..',
    '...vppp...',
    '..........',
    '.p...p..p.',
    '...p...p..',
  ],
  athena: [ // Athena's owl
    '..........',
    '.G......G.',
    '.GGGGGGGG.',
    'GYYYGGYYYG',
    'GYwkGGYwkG',
    'GYkkGGYkkG',
    'gGYYooYYGg',
    '.gGGooGGg.',
    '.gTGTTGTg.',
    '..gGTTGg..',
    '...gGGg...',
    '..Y.YY.Y..',
  ],
  artemis: [ // a silver bow, an arrow nocked
    '....bb....',
    '....t.b...',
    '....t..b..',
    '....t...b.',
    'c.c.t...b.',
    '.cTTTTTTGw',
    'c.c.t...b.',
    '....t...b.',
    '....t..b..',
    '....t.b...',
    '....bb....',
    '..........',
  ],
};

/** A small card frame (w×h) with an emblem centred inside; `face` colours the card stock. */
function cardWith(emblem: readonly string[], w: number, h: number, edge = 'G', shade = 'g', face = 'p'): IconGrid {
  const rows: string[] = [];
  for (let y = 0; y < h; y++) {
    let row = '';
    for (let x = 0; x < w; x++) {
      const cornerOut = (x === 0 || x === w - 1) && (y === 0 || y === h - 1);
      if (cornerOut) row += '.';
      else if (y === 0 || x === 0) row += edge;
      else if (y === h - 1 || x === w - 1) row += shade;
      else row += face;
    }
    rows.push(row);
  }
  const ew = emblem[0]?.length ?? 0;
  const eh = emblem.length;
  const ox = Math.floor((w - ew) / 2);
  const oy = Math.floor((h - eh) / 2);
  return grid(rows.map((row, y) => {
    const e = emblem[y - oy];
    if (!e) return row;
    return [...row].map((ch, x) => {
      const c = e[x - ox];
      return c && c !== '.' ? c : ch;
    }).join('');
  }));
}

// ── Weapons (16×16; §7.2) ────────────────────────────────────────────────────────────────────────────────────
const WEAPONS: Readonly<Record<string, IconGrid>> = {
  edge: grid([
    '..............Tl',
    '.............Tsl',
    '............Tsk.',
    '...........Tsk..',
    '..........Tsk...',
    '.........Tsk....',
    '........Tsk.....',
    '.......Tsk......',
    '..g...Tsk.......',
    '..Gg.Tsk........',
    '...GgTk.........',
    '....GG..........',
    '...gYGg.........',
    '..gr..Gg........',
    '.grr...g........',
    '.rr.............',
  ]),
  hammer: grid([
    '................',
    '..kkkkkkkkkkkk..',
    '.kssmmmmmmmmssk.',
    '.ksmAAlllAAAmsk.',
    '.ksmAAAAAAAAmsk.',
    '.kssmAAaaAAmssk.',
    '..kkkkkkkkkkkk..',
    '.......kGgk.....',
    '.......kGgk.....',
    '.......kGgk.....',
    '.......kGgk.....',
    '.......kGgk.....',
    '.......kGgk.....',
    '......kYGGgk....',
    '.......kgGk.....',
    '........kk......',
  ]),
  cards: grid([
    '................',
    '................',
    '................',
    '....kkkkkkkk....',
    '..kkGGGGGGGGkk..',
    '.kGGuGTTTTGUGGk.',
    'kGUuUGTTTTGuUuGk',
    'kGuUuGTTrTGUuUGk',
    '.kGuUGTrrrGuUGk.',
    '.kGUuGTTrTGUuGk.',
    '..kGUGTTTTGuGk..',
    '..kGuGTTTTGUGk..',
    '...kGGGGGGGGk...',
    '...kGGkkkkGGk...',
    '....kk....kk....',
    '................',
  ]),
  // ♦ The Diamondback Shotgun: a steel barrel with a glint and a gilt muzzle band, a gilt receiver set with a
  // crimson diamond, a ridged crimson pump, a crimson stock with a gilt butt plate.
  shotgun: grid([
    '................',
    '................',
    '................',
    '................',
    '.....kkkkkkkkkk.',
    '....kYYYsssbbsYk',
    '...kgGrGUUUUUUGk',
    '.kkRrrRruRrRruk.',
    'kYRrdgrgkddddk..',
    'kGrdkkgk.kkkk...',
    'kGdk..k.........',
    'kgk.............',
    '.k..............',
    '................',
    '................',
    '................',
  ]),
  staff: grid([
    '.........kkkk...',
    '........khhhhk..',
    '.......khhllhhk.',
    '.......khlllhhk.',
    '.......khhlhhck.',
    '........khhhck..',
    '.........kkkk...',
    '........kgGk....',
    '.......kgGk.....',
    '......kgGk......',
    '.....kgGk.......',
    '....kgGk........',
    '...kgGk.........',
    '..kgGk..........',
    '..kYk...........',
    '..kk............',
  ]),
};

// ── Wares (12×12 flasks and tokens for tooltips and the status panel; the 24×24 medallions are BAZAAR's) ──
const WARES: Readonly<Record<string, IconGrid>> = {
  'heart-tonic': grid([
    '....ttt.....',
    '....gGg.....',
    '....kRk.....',
    '...kRRRk....',
    '..kRlRRrk...',
    '.kRlRRRrrk..',
    '.kRRRRRrrk..',
    '.kRRrrrrdk..',
    '.krrrrrrdk..',
    '..krrrrdk...',
    '...kkkkk....',
    '............',
  ]),
  'heart-vessel': grid([
    '............',
    '..GGG.GGG...',
    '.GTTTGTTTg..',
    '.GTrrTrrTg..',
    '.GTrRrrrTg..',
    '.GTrrrrrTg..',
    '..gTrrrTg...',
    '...gTrTg....',
    '....gTg.....',
    '.....g......',
    '............',
    '............',
  ]),
  // The Size Charm (the user, 2026-12-05): a gilt amulet with the Edge inside, on its cord.
  'size-charm': grid([
    '....g..g....',
    '.....gg.....',
    '....gYYg....',
    '..gGGGGGGg..',
    '.gGkkklkkGg.',
    '.gYkkksbkGg.',
    '.gGkkksbkGg.',
    '.gGkkGYGkGg.',
    '.gGkkkgkkGg.',
    '..gGkkkkGg..',
    '...gGGGGg...',
    '............',
  ]),
  'invincibility-potion': grid([
    '....ttt.....',
    '....gGg.....',
    '....kAk.....',
    '...kAAAk....',
    '..kAYlAak...',
    '.kAYlAAaak..',
    '.kAYAAAaak..',
    '.kAAAAAaak..',
    '.kaAAaaaak..',
    '..kaaaaak...',
    '...kkkkk....',
    '............',
  ]),
  'death-defiance': grid([
    '...GGGGG....',
    '..GrrrrrG...',
    '..GrTTTrG...',
    '..GTkTkTG...',
    '..GTTTTTG...',
    '..GrTkTrG...',
    '..GrrrrrG...',
    '..GrRrRrG...',
    '..GrrrrrG...',
    '...GGGGG....',
    '............',
    '............',
  ]),
};

/** The 7-pixel key glyph used on empty card backs (the Midnight back's diamond). */
const BACK_DIAMOND = ['..U..', '.UGU.', 'UGYGU', '.UGU.', '..U..'];

/** A face-down 16×22 card (an unclaimed Q/E/R slot). */
const CARD_BACK = cardWith(BACK_DIAMOND, 16, 22, 'g', 'g', 'u');

/** The Edge's special on its HUD card (L): a spinning blade, steel rim round a violet core (10×12 emblem). */
const WHIRL_EMBLEM = [
  '..........',
  '...bbbb...',
  '..bwwwwb..',
  '.bwb..bws.',
  'bwb.vv.bws',
  'bw.vvvv.sb',
  'sb.vvvv.wb',
  'sbw.vv.bwb',
  '.swb..bwb.',
  '..sbwwbs..',
  '...ssss...',
  '..........',
];

/** The Staff's special on its HUD card (L): a green stun canister with its pin, sparks of cyan round it (10×12 emblem). */
const GRENADE_EMBLEM = [
  '....bb....',
  '...b..b...',
  '...ssss...',
  '..shhhhs..',
  '.chhllhhs.',
  '.chhlhhhs.',
  '.chhhhhhs.',
  '.chhhhhhs.',
  '..chhhhs..',
  '..ssssss..',
  '.c.c..c.c.',
  '..........',
];

/** The Hammer's special on its HUD card (L): a steel emitter and a red beam with a white core (10×12 emblem). */
const LASER_EMBLEM = [
  '..........',
  '..........',
  '..........',
  '.ss.....R.',
  'ssddrrrrr.',
  'sslwwwwwwR',
  'ssddrrrrr.',
  '.ss.....R.',
  '..........',
  '..........',
  '..........',
  '..........',
];

/** The Shotgun's special on its HUD card (L): an iron cannonball, lit top-left, its fuse burning (10×12 emblem). */
const CANNON_EMBLEM = [
  '.......Y.l',
  '......eYe.',
  '.......g..',
  '...kkkkg..',
  '..ksssmmk.',
  '.ksbbsmmpk',
  '.ksbsmmmpk',
  '.ksmmmmmpk',
  '.kmmmmmppk',
  '..kmmpppk.',
  '...kkkkk..',
  '..........',
];

/** The Razor Deck's special on its HUD card (L): the Trump Card, a gilt-framed card swelling with light (10×12 emblem). */
const TRUMP_EMBLEM = [
  'l...Y....l',
  '.GGGGGGGG.',
  '.GTTTTTTg.',
  '.GTTYYTTg.',
  'YGTYYYYTgY',
  '.GYYwwYYg.',
  '.GTYYYYTg.',
  'YGTTYYTTgY',
  '.GTTTTTTg.',
  '.gggggggg.',
  'l....Y...l',
  '..........',
];

/**
 * The courts' trophies (the user, 2026-12-11; `src/sim/trophies.ts`) on their reward cards: attack speed (two gilt
 * chevrons), damage (an upright blade), special damage (a starburst), special cooldown (an hourglass). 10×12 emblems.
 */
const TROPHY_EMBLEMS: Readonly<Record<string, readonly string[]>> = {
  attackSpeed: [
    '..........',
    'GG..YY....',
    '.GG..YY...',
    '..GG..YY..',
    '...GG..YY.',
    '....GG..YY',
    '...GG..YY.',
    '..GG..YY..',
    '.GG..YY...',
    'GG..YY....',
    '..........',
    '..........',
  ],
  damage: [
    '....l.....',
    '....sw....',
    '....sw....',
    '....sw....',
    '....sw....',
    '....sw....',
    '....sw....',
    '..GGGGGG..',
    '...gnng...',
    '....ng....',
    '....ng....',
    '...gYYg...',
  ],
  specialDamage: [
    '....G.....',
    '....Y.....',
    '.G..Y..G..',
    '..Y.Y.Y...',
    '...YYY....',
    'GYYYwYYYG.',
    '...YYY....',
    '..Y.Y.Y...',
    '.G..Y..G..',
    '....Y.....',
    '....G.....',
    '..........',
  ],
  specialCooldown: [
    '..........',
    '.GGGGGGGG.',
    '..gTTTTg..',
    '..gaaaag..',
    '...gaag...',
    '....ag....',
    '....ga....',
    '...gTag...',
    '..gTTaTg..',
    '..gaaaag..',
    '.GGGGGGGG.',
    '..........',
  ],
};

/** The void bar's mark (rage.ts): the demon's horned head, eyes lit (9×8). */
const VOID_HORNS = grid([
  'v.......v',
  'vv.....vv',
  '.vvvvvvv.',
  '.vvwvwvv.',
  '..vvvvv..',
  '..vdddv..',
  '...vvv...',
  '.........',
]);

/** Boon ids (§8.2) in CSV order: also the order the HUD shows owned boons. */
export const BOON_ICON_IDS = [
  'hermes', 'iris', 'fujin', 'fafnir', 'beowulf', 'fenrir', 'loki', 'norns', 'achilles', 'heracles', 'valkyrie', 'zeus', 'ra', 'poseidon',
  'chaos', 'chronos', 'atlas', 'athena', 'artemis',
] as const;

/** Every icon by id. Boons come twice: `boon-<id>` (12×16 mini card) and `slot-<id>` (16×22 Q/E/R card). */
export const ICONS: Readonly<Record<string, IconGrid>> = (() => {
  const out: Record<string, IconGrid> = {
    'heart-full': HEART_FULL,
    'heart-empty': HEART_EMPTY,
    'heart-break': HEART_BREAK,
    coin: COIN,
    gem: GEM,
    'death-defiance': DEATH_DEFIANCE,
    potion: POTION,
    'wax-seal': WAX_SEAL,
    'tier-on': TIER_ON,
    'tier-off': TIER_OFF,
    'card-back': CARD_BACK,
    'slot-whirl': cardWith(WHIRL_EMBLEM, 16, 22),
    'slot-grenade': cardWith(GRENADE_EMBLEM, 16, 22),
    'slot-laser': cardWith(LASER_EMBLEM, 16, 22),
    'slot-cannon': cardWith(CANNON_EMBLEM, 16, 22),
    'slot-trump': cardWith(TRUMP_EMBLEM, 16, 22),
    'void-horns': VOID_HORNS,
  };
  // A trophy's card: gilt-edged ink stock, so it reads apart from the boons' plum cards.
  for (const [id, e] of Object.entries(TROPHY_EMBLEMS)) out[`trophy-${id}`] = cardWith(e, 16, 22, 'Y', 'G', 'k');
  for (const id of BOON_ICON_IDS) {
    out[`boon-${id}`] = cardWith(EMBLEMS[id]!, 12, 16);
    out[`slot-${id}`] = cardWith(EMBLEMS[id]!, 16, 22);
    out[`emblem-${id}`] = grid(EMBLEMS[id]!);
  }
  for (const [id, g] of Object.entries(WEAPONS)) out[`weapon-${id}`] = g;
  for (const [id, g] of Object.entries(WARES)) out[`ware-${id}`] = g;
  ARROWS.forEach((g, i) => (out[`arrow-${i}`] = g));
  for (const [s, g] of Object.entries(PIP7)) {
    out[`pip7-${s}`] = tint(g, s === 'H' || s === 'D' ? 'r' : 'T');
    out[`pip7-${s}-dark`] = tint(g, s === 'H' || s === 'D' ? 'r' : 'p');
    out[`pip7-${s}-gilt`] = tint(g, 'G');
  }
  for (const [s, g] of Object.entries(PIP5)) {
    out[`pip5-${s}`] = tint(g, s === 'H' || s === 'D' ? 'R' : 'T');
    out[`pip5-${s}-gilt`] = tint(g, 'G');
  }
  return out;
})();

/** Mirror helper kept for streams' icon grids (data-time only). */
export { mirror };

const ROMAN = ['', '', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

/** Stamps a grid onto rows (in place) at (x, y), tinted with `ch`. */
function stamp(rows: string[][], g: IconGrid, x: number, y: number, ch: string): void {
  g.rows.forEach((row, dy) => [...row].forEach((c, dx) => {
    if (c !== '.' && rows[y + dy]?.[x + dx] !== undefined) rows[y + dy]![x + dx] = ch;
  }));
}

/**
 * The 16×22 card badge (DESIGN_BIBLE §17.2): parchment stock, the rank in 3×5 glyphs, the suit pip below.
 * Jokers wear a jester hat, the Void an eye, the God a gilt spade on ink; RULES an "R" and a gilt diamond.
 */
export function badgeGrid(id: CardId, voidIndex: number | null = null): IconGrid {
  const c = parseCard(id);
  const dark = c.kind === 'void' || c.kind === 'god';
  const base = cardWith([], 16, 22, dark ? 'G' : 'g', dark ? 'g' : 'g', dark ? 'k' : 'T');
  const rows = base.rows.map((row) => [...row]);
  const ink = c.suit === 'H' || c.suit === 'D' ? 'r' : 'p';
  let rank = '';
  let pip: IconGrid | null = null;
  let pipCh = ink;
  switch (c.kind) {
    case 'number':
      rank = ROMAN[c.rank as number]!;
      pip = PIP7[c.suit!]!;
      break;
    case 'face':
    case 'ace':
      rank = String(c.rank);
      pip = PIP7[c.suit!]!;
      break;
    case 'joker': {
      rank = 'JK';
      pip = PIP_JESTER;
      pipCh = id === 'JK1' ? 'r' : id === 'JK2' ? 'p' : 'h';
      break;
    }
    case 'rules':
      rank = 'R';
      pip = PIP7.D!;
      pipCh = 'G';
      break;
    case 'void':
      rank = ROMAN[(voidIndex ?? 0) + 1] || 'I';
      if (rank === '') rank = 'I';
      pip = PIP_EYE;
      pipCh = 'v';
      break;
    case 'god':
      rank = '';
      pip = PIP7.S!;
      pipCh = 'G';
      break;
  }
  const glyphs = [...rank].map((ch) => BADGE_GLYPHS[ch]!).filter(Boolean);
  const tw = glyphs.reduce((s, g) => s + g.w, 0) + Math.max(0, glyphs.length - 1);
  let x = Math.floor((16 - tw) / 2);
  for (const g of glyphs) {
    stamp(rows, g, x, 4, dark ? 'G' : ink);
    x += g.w + 1;
  }
  if (pip) stamp(rows, pip, 4, rank ? 12 : 8, pipCh);
  return grid(rows.map((r) => r.join('')));
}

/** The badge as a data URL (browser only; cached). */
export function badgeUrl(id: CardId, voidIndex: number | null = null): string {
  const key = `badge:${id}:${voidIndex ?? ''}`;
  const hit = urlCache.get(key);
  if (hit) return hit;
  const url = paintGrid(badgeGrid(id, voidIndex));
  urlCache.set(key, url);
  return url;
}

const urlCache = new Map<string, string>();

/** Paints a grid to a canvas once and returns its data URL (browser only). Unknown ids give a magenta "?" box. */
export function iconUrl(id: string): string {
  const hit = urlCache.get(id);
  if (hit) return hit;
  const g = ICONS[id] ?? grid(['RRRRR', 'R...R', 'R.R.R', 'R...R', 'RRRRR']);
  if (!ICONS[id]) console.warn(`[ui] unknown icon '${id}'`);
  const url = paintGrid(g);
  urlCache.set(id, url);
  return url;
}

/** Paints any grid (also custom ones) to a data URL. */
export function paintGrid(g: IconGrid): string {
  const c = document.createElement('canvas');
  c.width = g.w;
  c.height = g.h;
  const ctx = c.getContext('2d')!;
  g.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = KEY[row[x]!];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
  });
  return c.toDataURL();
}
