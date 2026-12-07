/**
 * Ballista (DESIGN_BIBLE §13.4, M 32×24; the variant table in progress/P3-DIAMONDS.md): a siege crossbow on a
 * two-wheeled carriage, a windlass at the rear, a great bow at the front, a bolt in the groove. 48×36 frames, feet on
 * the bottom row, facing right, the body's centre on the frame's centre column. The lower rack's bolt rides 12 px over
 * the feet; the repeater's upper rack 28 px (the brain's `BALLISTA.variants`).
 * Variants (one sheet, camelCase clips):
 *   - `ballista` (base clips): an oak frame with iron bands, a gold lozenge on the carriage, a crimson-vaned oak bolt.
 *   - `repeater` (`…Repeater` clips): the frame in black iron with bright rims, and a twin rack: a second stock and bow
 *     on two iron posts above the first, both loaded with iron bolts.
 * Clips per variant: idle 2 (string slack, groove empty; the windlass handle ticks round), move 2 (= idle: it only
 * swivels), windup 2 (the crank: half drawn, then fully drawn with the bolt loaded and the #fff4c8 glint on its head),
 * attack 2 (the loose: string snapped forward, a streak at the mouth; the repeater's upper rack, then its lower),
 * recover 1, hurt 1, death 4 (the bow snaps, the carriage slumps, it crumbles). 13 colours: `DIAMONDS` bark, steel,
 * foliage, heraldGold + ink and the glint. Drawn new.
 */
import { DIAMONDS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { crumble, disc, line, Pix, stack, swap } from '../foekit.ts';
import { BALLISTA_BOLT, REPEATER_BOLT } from '../projkit.ts';

const W = 48;
const H = 36;
const r = DIAMONDS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', UNIVERSAL.ramps['ink']![0]!, c('bark', 0), c('bark', 1), c('bark', 2), c('bark', 3), c('steel', 0),
  c('steel', 1), c('steel', 2), c('steel', 3), c('steel', 4), c('foliage', 2), UNIVERSAL.ramps['glint']![0]!,
  // Role duplicates (same colours, own indices) the repeater keeps or recolours on its own: the rope, the bolt shaft.
  c('bark', 3), c('bark', 3), c('heraldGold', 1),
];
/** o ink · k w m W frame (dark → lit) · n b c d e steel · F vanes · g glint · r rope · a bolt shaft · G gold. */
const K = { o: 1, k: 2, w: 3, m: 4, W: 5, n: 6, b: 7, c: 8, d: 9, e: 10, F: 11, g: 12, r: 13, a: 14, G: 15 } as const;
/** The shot art's letters (`../projkit.ts`) on this sheet's palette. */
const BOLT_KEY: Record<string, number> = { o: K.o, F: K.F, W: K.a, b: K.b, c: K.c, d: K.d, e: K.e };

/** A rack: the bolt's row (the stock lies under it), the stock's span, the bow's tips column and arm lengths. */
interface RackGeo {
  readonly y: number;
  readonly x0: number;
  readonly x1: number;
  readonly bowX: number;
  readonly up: number;
  readonly down: number;
  /** The claw's column when fully drawn. */
  readonly clawX: number;
}

const LOW: RackGeo = { y: H - 13, x0: 8, x1: 36, bowX: 33, up: 12, down: 11, clawX: 19 };
/** The repeater's lower bow is shorter above, under the upper rack. */
const LOW_TWIN: RackGeo = { ...LOW, up: 8 };
const HIGH: RackGeo = { y: H - 29, x0: 12, x1: 35, bowX: 32, up: 6, down: 6, clawX: 20 };

/** The wheeled bed, the post under the stock and the gold lozenge. */
function carriage(p: Pix): void {
  p.r(9, H - 8, 25, 2, K.m).r(9, H - 8, 25, 1, K.W);
  p.r(19, H - 10, 6, 2, K.w).r(19, H - 10, 6, 1, K.m);
  for (const wx of [13, 29]) {
    disc(p, wx, H - 4, 3.3, K.w);
    disc(p, wx, H - 4, 2, K.k);
    p.p(wx, H - 4, K.d).p(wx - 1, H - 4, K.m).p(wx + 1, H - 4, K.m).p(wx, H - 5, K.m).p(wx, H - 3, K.m);
    p.p(wx - 2, H - 7, K.W).p(wx - 1, H - 7, K.W).p(wx, H - 7, K.W);
  }
}

/** A stock under the bolt row: 2 px, a lit top, iron bands. */
function stock(p: Pix, g: RackGeo): void {
  const w = g.x1 - g.x0 + 1;
  p.r(g.x0, g.y + 1, w, 1, K.W).r(g.x0, g.y + 2, w, 1, K.w);
  for (const bx of [g.x0 + 6, g.x1 - 9]) p.r(bx, g.y + 1, 2, 2, K.c).p(bx, g.y + 1, K.d);
}

/** The bow: two thick arms from an iron grip, tips swept back; `bend` deepens the curve (drawn) or flattens it. */
function bow(p: Pix, g: RackGeo, bend: number): void {
  const arm = (len: number, dir: 1 | -1): void => {
    for (let i = 0; i <= len; i++) {
      const t = i / len;
      const x = Math.round(g.bowX + bend * (1 - t * t));
      const y = g.y + 1 + dir * i;
      const tip = t > 0.82;
      p.p(x, y, tip ? K.c : K.m).p(x + 1, y, tip ? K.d : K.W);
      if (!tip) p.p(x - 1, y, K.w);
    }
  };
  arm(g.up, -1);
  arm(g.down, 1);
  p.r(g.bowX + bend - 1, g.y - 1, 3, 5, K.c).r(g.bowX + bend - 1, g.y - 1, 3, 1, K.d);
}

/** The windlass at the rear of the lower stock: a spoked drum, its handle at `turn` (quarter turns). */
function windlass(p: Pix, turn: number): void {
  const cx = 7;
  const cy = LOW.y + 2;
  disc(p, cx, cy, 3.3, K.w);
  disc(p, cx, cy, 1.6, K.m);
  const a0 = (turn * Math.PI) / 4;
  for (const a of [a0, a0 + Math.PI / 2]) line(p, Math.round(cx - Math.cos(a) * 3), Math.round(cy - Math.sin(a) * 3), Math.round(cx + Math.cos(a) * 3), Math.round(cy + Math.sin(a) * 3), K.c);
  p.p(cx, cy, K.d);
}

/** The twin rack's posts, braces and the upper stock (the repeater). */
function upper(p: Pix): void {
  for (const px of [16, 27]) p.r(px, HIGH.y + 3, 2, LOW.y - HIGH.y - 2, K.w).r(px, HIGH.y + 3, 1, LOW.y - HIGH.y - 2, K.W);
  for (const py of [HIGH.y + 6, HIGH.y + 11]) p.r(16, py, 13, 1, K.c);
  stock(p, HIGH);
}

/** The string: slack (tip to tip, close behind the grip) or drawn back to the claw. */
function string(p: Pix, g: RackGeo, drawn: number): void {
  const top = g.y + 1 - g.up;
  const bot = g.y + 1 + g.down;
  const nx = Math.round(g.bowX - (g.bowX - g.clawX) * drawn);
  line(p, g.bowX, top, nx, g.y, K.r);
  line(p, nx, g.y, g.bowX, bot, K.r);
  if (drawn > 0) p.r(nx - 1, g.y - 1, 2, 3, K.b);
}

/** A loaded bolt (the projectile's own art, its head at the stock's mouth). */
function bolt(p: Pix, g: RackGeo, glint: boolean, iron: boolean): void {
  const art = iron ? REPEATER_BOLT : BALLISTA_BOLT;
  const bw = art.trim().split(/\s+/)[0]!.length;
  const head = g.x1 + 6;
  p.art(head - bw + 1, g.y - 2, art, BOLT_KEY);
  if (glint) p.p(head - 1, g.y, K.g).p(head, g.y, K.g).p(head - 1, g.y - 1, K.g).p(head - 1, g.y + 1, K.g).p(head + 1, g.y, K.g);
}

/** The windlass rope wound to the claw. */
function rope(p: Pix, g: RackGeo): void {
  line(p, 9, LOW.y + 1, g.clawX - 2, LOW.y + 1, K.r);
}

/** A speed streak leaving the mouth. */
function streak(p: Pix, g: RackGeo): void {
  line(p, g.x1 + 3, g.y, W - 1, g.y, K.e);
  line(p, g.x1 + 6, g.y - 2, W - 3, g.y - 2, K.c);
  line(p, g.x1 + 6, g.y + 2, W - 3, g.y + 2, K.c);
}

type RackPose = 'slack' | 'half' | 'drawn' | 'loosed';

interface Pose {
  readonly low: RackPose;
  readonly high?: RackPose;
  readonly turn: number;
  readonly glint?: boolean;
  readonly dx?: number;
  readonly dy?: number;
  /** The bow snapped (death). */
  readonly broken?: boolean;
}

const BEND: Record<RackPose, number> = { slack: 4, half: 3, drawn: 2, loosed: 5 };
const DRAW: Record<RackPose, number> = { slack: 0, half: 0.5, drawn: 1, loosed: 0 };

/** A frame: the frame parts outlined in ink, then the strings, bolts and streaks on top. */
function engine(twin: boolean, pose: Pose): Pix {
  const low = twin ? LOW_TWIN : LOW;
  const body = new Pix(W, H);
  carriage(body);
  if (twin) upper(body);
  stock(body, low);
  windlass(body, pose.turn);
  const racks: [RackGeo, RackPose][] = [[low, pose.low]];
  if (twin) racks.push([HIGH, pose.high ?? pose.low]);
  for (const [g, rp] of racks) if (!(pose.broken && g === low)) bow(body, g, BEND[rp]);
  const out = body.outline(K.o);
  for (const [g, rp] of racks) {
    if (!(pose.broken && g === low)) string(out, g, DRAW[rp]);
    if (rp === 'half' || rp === 'drawn') {
      if (g === low) rope(out, g);
      if (rp === 'drawn') bolt(out, g, pose.glint === true, twin);
    }
    if (rp === 'loosed') streak(out, g);
  }
  if (pose.broken) {
    // The lower bow snapped: two splintered stubs hang from the grip.
    line(out, low.bowX + 2, low.y, low.bowX + 6, low.y - 4, K.m);
    line(out, low.bowX + 2, low.y + 2, low.bowX + 4, low.y + 6, K.m);
    out.p(low.bowX + 6, low.y - 5, K.W).p(low.bowX + 4, low.y + 7, K.W);
  }
  return out.shift(pose.dx ?? 0, pose.dy ?? 0);
}

function clipsFor(twin: boolean): Record<string, Pix[]> {
  const f = (pose: Pose): Pix => engine(twin, pose);
  const idle = [f({ low: 'slack', turn: 0 }), f({ low: 'slack', turn: 1 })];
  return {
    idle,
    move: idle,
    windup: [f({ low: 'half', turn: 2 }), f({ low: 'drawn', turn: 3, glint: true })],
    attack: twin
      ? [f({ low: 'drawn', high: 'loosed', turn: 3 }), f({ low: 'loosed', high: 'slack', turn: 3, dx: -1 })]
      : [f({ low: 'loosed', turn: 3 }), f({ low: 'slack', turn: 3, dx: -1 })],
    recover: [f({ low: 'slack', turn: 3 })],
    hurt: [f({ low: 'slack', turn: 1, dx: -1 })],
    death: [
      f({ low: 'slack', turn: 1, dx: -1 }),
      f({ low: 'slack', turn: 1, dy: 1, broken: true }),
      crumble(f({ low: 'slack', turn: 2, dy: 2, broken: true }), 0.6, 1),
      crumble(f({ low: 'slack', turn: 2, dy: 3, broken: true }), 0.3, 2),
    ],
  };
}

/** The repeater: black iron for oak (lit edges in bright steel), iron vanes and shafts; the gold lozenge stays. */
const REPEATER = { [K.k]: K.o, [K.w]: K.n, [K.m]: K.b, [K.W]: K.d, [K.a]: K.c, [K.F]: K.n };

const clips: Record<string, string[][]> = {};
for (const [k, v] of Object.entries(clipsFor(false))) clips[k] = v.map((p) => p.rows());
for (const [k, v] of Object.entries(clipsFor(true))) clips[`${k}Repeater`] = v.map((p) => swap(stack(W, H, p), REPEATER).rows());

const sheet: GridSheet = { id: 'diamonds-ballista', palette, frameW: W, frameH: H, clips };

export default sheet;
