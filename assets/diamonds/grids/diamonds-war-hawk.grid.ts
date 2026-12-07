/**
 * War Hawk (DESIGN_BIBLE §13.4, S 16×12; the variant table in progress/P3-DIAMONDS.md): a knight's hunting raptor, a
 * barred body with a pale breast, a hooked gold beak and gold talons, one broad near wing drawn as a feathered fan.
 * 24×20 frames, the body's bottom on the bottom row, facing right; the wing rises above the body.
 * Variants (one sheet, camelCase clips):
 *   - `hawk` (base clips): rust-brown plumage, a gold eye.
 *   - `falcon` (`…Falcon` clips): pale steel-grey plumage under an azure hood (a hooded falconer's bird), plus a
 *     `skimFalcon` clip (talons out, wings half-shut) for its low skim after the dive.
 * Clips per variant: idle 2 (gliding), move 4 (a full flap: up, level, down, level), windup 2 (it mantles, wings high,
 * talons forward; frame 1 the #fff4c8 glint on beak and talons), attack 2 (the stoop: wings shut, beak first, a speed
 * streak on frame 1), recover 2 (labouring flaps back up), hurt 1, death 4 (tumbles, feathers loosen, crumbles).
 * 14 colours: `DIAMONDS` bark, roseGold, heraldGold, steel, azure + ink and the glint. Drawn new.
 */
import { DIAMONDS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { art, crumble, line, outlined, Pix, stack, swap } from '../foekit.ts';

const W = 24;
const H = 20;
const r = DIAMONDS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', UNIVERSAL.ramps['ink']![0]!, c('bark', 0), c('bark', 2), c('bark', 3), c('roseGold', 0), c('heraldGold', 0),
  c('heraldGold', 1), c('steel', 1), c('steel', 2), c('steel', 3), c('steel', 4), c('azure', 0), c('azure', 1),
  UNIVERSAL.ramps['glint']![0]!, c('bark', 2), c('bark', 3),
];
/** o ink · k m M plumage (dark → light) · p breast · G H gold · g glint · j J head (its own indices: the falcon's hood). */
const K: Record<string, number> = { o: 1, k: 2, m: 3, M: 4, p: 5, G: 6, H: 7, b: 8, c: 9, d: 10, e: 11, A: 12, Z: 13, g: 14, j: 15, J: 16 };

/** The level body (rows 8–19), no wing: head and hooked beak right, tail fan left, talons tucked under. */
const BODY = `
................ooo.....
...............ojjJo....
..............ojjJJHoo..
.............ojjJJJJGGo.
oo.......ooooojjjjJoGo..
okoo...oommmmmjjjjpo....
.okmoooommmmMMMmpppo....
..okmmmmmmMMMMMpppo.....
...okkmmmmmMMMppppo.....
....oookkkmmmpppoo......
........oooGooGoo.......
..........oHo.oHo.......`;

/** The stoop: wings shut along the back, the body pitched beak-first down and forward. */
const STOOP = `
....oo..................
...okoo.................
...okmmoo...............
....okmmMoo.............
.....okmmMMoo...........
......okmmMMMoo.........
.......okmmMMMMoo.......
........okmmMMppoo......
.........okmmMpppJo.....
..........okmmppjJJo....
...........okmpjjJHo....
............ookjjJJGo...
..............ojjjoGGo..
..............oHo.ooGo..
.............oHHo...o...`;

/** The near wing: a fan of feather strokes from the shoulder, leading edge lit, primaries dark (angles in degrees). */
function wing(a0: number, a1: number, len: number, sx = 12, sy = 13): Pix {
  const p = new Pix(W, H);
  const n = 9;
  for (let i = n; i >= 0; i--) {
    const t = i / n;
    const a = ((a0 + (a1 - a0) * t) * Math.PI) / 180;
    const l = len * (1 - 0.4 * t);
    const col = t < 0.2 ? K.M! : t < 0.75 ? K.m! : K.k!;
    line(p, sx, sy, sx + Math.cos(a) * l, sy + Math.sin(a) * l, col);
  }
  // Dark primaries at the tip of the leading edge.
  const a = (a0 * Math.PI) / 180;
  line(p, sx + Math.cos(a) * len * 0.7, sy + Math.sin(a) * len * 0.7, sx + Math.cos(a) * len, sy + Math.sin(a) * len, K.k!);
  return p;
}

const WINGS = {
  glide: () => wing(-160, -192, 12),
  lift: () => wing(-140, -175, 11),
  up: () => wing(-112, -150, 11),
  down: () => wing(160, 118, 10, 12, 14),
  mantle: () => wing(-100, -135, 12, 11, 13),
  half: () => wing(-170, -186, 9),
  ruffle: () => wing(150, 100, 8, 12, 14),
} as const;

/** A frame: the body (shifted), its wing over it (outlined in ink), optional extras on top. */
function bird(w: Pix | null, opt: { dx?: number; dy?: number; body?: string; extra?: (p: Pix) => void } = {}): Pix {
  const body = art(W, H, 0, opt.body === STOOP ? 3 : 8, opt.body ?? BODY, K);
  const parts = stack(W, H, body, w ? outlined(w, K.o!) : null);
  const out = parts.shift(opt.dx ?? 0, opt.dy ?? 0);
  opt.extra?.(out);
  return out;
}

const glint = (p: Pix): void => {
  p.p(22, 10, K.g!).p(23, 11, K.g!).p(22, 12, K.g!).p(21, 11, K.g!);
  p.p(15, 19, K.g!).p(11, 19, K.g!);
};
/** Talons swung forward (the strike, the skim). */
const talons = (p: Pix): void => {
  p.p(16, 18, K.o!).p(17, 18, K.H!).p(18, 18, K.o!).p(17, 19, K.H!).p(18, 19, K.H!).p(19, 19, K.o!);
};
const streak = (p: Pix): void => {
  for (const [x, y] of [[2, 2], [4, 1], [6, 6], [8, 5]] as const) line(p, x - 2, y - 2, x, y, K.d!);
};
const shutEye = (p: Pix): void => void p.p(19, 10, K.o!);

function variant(skim: boolean): Record<string, Pix[]> {
  const out: Record<string, Pix[]> = {
    idle: [bird(WINGS.glide()), bird(WINGS.lift(), { dy: -1 })],
    move: [bird(WINGS.up(), { dy: 1 }), bird(WINGS.glide()), bird(WINGS.down(), { dy: -1 }), bird(WINGS.glide())],
    windup: [bird(WINGS.mantle(), { dy: 1, extra: talons }), bird(WINGS.mantle(), { dy: 1, extra: (p) => (talons(p), glint(p)) })],
    attack: [bird(null, { body: STOOP }), bird(null, { body: STOOP, extra: streak })],
    recover: [bird(WINGS.down(), { dy: 0 }), bird(WINGS.up(), { dy: 1 })],
    hurt: [bird(WINGS.ruffle(), { dx: -1, extra: shutEye })],
    death: [
      bird(WINGS.ruffle(), { dx: -1, extra: shutEye }),
      bird(WINGS.down(), { dy: 2, extra: shutEye }),
      crumble(bird(WINGS.ruffle(), { dy: 4, extra: shutEye }), 0.6, 1),
      crumble(bird(null, { dy: 6 }), 0.3, 2),
    ],
  };
  if (skim) out['skim'] = [bird(WINGS.half(), { extra: talons }), bird(WINGS.glide(), { dy: -1, extra: talons })];
  return out;
}

/** The falcon: steel-grey plumage, pale breast, an azure hood over the head. */
const FALCON = { [K.k!]: K.b!, [K.m!]: K.c!, [K.M!]: K.d!, [K.p!]: K.e!, [K.j!]: K.A!, [K.J!]: K.Z! };

const clips: Record<string, string[][]> = {};
for (const [k, v] of Object.entries(variant(false))) clips[k] = v.map((p) => p.rows());
for (const [k, v] of Object.entries(variant(true))) clips[`${k}Falcon`] = v.map((p) => swap(p, FALCON).rows());

const sheet: GridSheet = { id: 'diamonds-war-hawk', palette, frameW: W, frameH: H, clips };

export default sheet;
