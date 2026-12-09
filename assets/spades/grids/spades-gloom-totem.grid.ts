/**
 * Gloom Totem (P3-SP-T12, ♠ sentinel S, 14×16 hurtbox; the user: "monstrous archangel type"): a totem of three weeping
 * angel faces stacked in ink-veined pearl stone, front-on: each face bowed, its eyes shut slits weeping violet ink, a
 * downturned mouth; bronze bands between them; stone wings folded at its sides, ink-tipped; a small capstone. On the top
 * face's brow a shut third eye opens violet on the wake (the glint on it last), blazes as the gloom spreads, and the ink
 * veins down the stone glow violet while the zone lasts.
 *
 * 32×28 frames; the column's centre on the frame's centre (16), its base on the bottom row. The drawn totem stands 19 px
 * (the capstone and the top face's brow rise 3 px over the 16-px hurtbox). Painted with the animation kit
 * (`assets/core/animkit.ts`): the column, the faces, the bands and the wings as shaded parts, then the outline (ink), the
 * veins, the tears, the eye. Clips: `idle` 4 (the tears drip, face by face), `move` 4 (the same: it never moves),
 * `windup` 6 (the wake: the third eye opens; the glint on it last), `attack` 3 (the eye blazes, the wings lift, the
 * veins flare), `zone` 4 (the gloom: the veins pulse), `recover` 3 (the eye closes), `hurt` 2, `death` 6 (violet cracks,
 * it crumbles). 14 colours: `SPADES` ink ×2, shadow ×3, cloud ×4, bronze ×2, violet ×2 + the glint. Drawn new.
 */
import { SPADES, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas } from '../../core/animkit.ts';

const W = 32;
const H = 28;
const BOT = 28;
const CX = 16;
const r = SPADES.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', c('ink', 0), c('ink', 2), c('shadow', 0), c('shadow', 1), c('shadow', 2), c('cloud', 1), c('cloud', 2), c('cloud', 3),
  c('cloud', 4), c('bronze', 0), c('bronze', 1), c('violet', 0), c('violet', 1), UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const K2 = 2;
const S0 = 3;
const S1 = 4;
const S2 = 5;
const C1 = 6;
const C2 = 7;
const C3 = 8;
const WH = 9;
const B0 = 10;
const B1 = 11;
const V0 = 12;
const V1 = 13;
const GL = 14;

type Pose = {
  /** The third eye: 0 shut … 0.5 half … 1 open … 1.5 blazing (with the glint when `glint`). */
  eye: number;
  glint: boolean;
  /** The wings lifted off the column (px). */
  lift: number;
  /** The veins: 0 ink, 1 violet, 2 bright violet. */
  veins: number;
  /** The drip: which face's tear runs (0–2) and how far (px); −1 none. */
  dripFace: number;
  drip: number;
  /** A flinch (px sideways) and the struck flash on the stone. */
  dx: number;
  flash: boolean;
  /** Death: cracks (0–1), the crumble (0–1). */
  crack: number;
  crumble: number;
};

const REST: Pose = { eye: 0, glint: false, lift: 0, veins: 0, dripFace: -1, drip: 0, dx: 0, flash: false, crack: 0, crumble: 0 };

/** The faces' top rows (each 4 rows: brow, shut eyes, tears, mouth), the bands between them, the capstone. */
const FACES = [BOT - 16, BOT - 11, BOT - 6] as const;
const BANDS = [BOT - 12, BOT - 7] as const;
/** One weeping face, 8×4 (C lit stone, c its shaded half, O ink, V tears, v the drops, K the mouth, s carved edge). */
const FACE = ['sCCCCCCs', 'cOOCCOOC', 'cVcCCCVC', 'svcKKCvs'];
/** The ink veins on the stone beside the faces (dx from the centre, dy up from the base). */
const VEINS: readonly (readonly [number, number])[] = [[-5, 16], [-6, 15], [-5, 14], [4, 15], [5, 14], [-6, 10], [-5, 9], [5, 10], [4, 9], [-5, 5], [-6, 4], [4, 4], [5, 3]];

const h01 = (a: number, b: number): number => {
  let x = (a * 374761393 + b * 668265263) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

const NL = String.fromCharCode(10);

/** The column's tone across its width (light from above-front, the right). */
const colTone = (dx: number): number => (dx <= -6 ? S1 : dx === -5 || dx === 4 ? S2 : dx === 5 ? C1 : dx < 0 ? C1 : C2);

function paint(p: Pose): string[] {
  const cv = new Canvas(W, H);
  const x0 = CX + p.dx;
  // The folded wings at its sides: stone feathers hanging down, ink-tipped, lifted off the column in the gloom.
  for (const side of [-1, 1]) {
    for (let y = BOT - 15; y < BOT - 1; y++) {
      const k = (y - (BOT - 15)) / 13;
      const w = k < 0.15 ? 1 : k < 0.8 ? 3 : 2;
      const lift = Math.round(p.lift * k);
      for (let i = 0; i < w; i++) {
        const x = side < 0 ? x0 - 7 - i - lift : x0 + 6 + i + lift;
        const tip = y >= BOT - 3 || (y - (BOT - 15)) % 4 === 3;
        cv.set(x, y, tip ? K2 : i === 0 ? C1 : i === 1 ? S2 : S1);
      }
    }
  }
  // The column, its base and its capstone.
  for (let y = BOT - 17; y < BOT; y++)
    for (let dx = -6; dx < 6; dx++) if (!(y === BOT - 17 && (dx === -6 || dx === 5))) cv.set(x0 + dx, y, colTone(dx));
  for (let dx = -7; dx < 7; dx++) cv.set(x0 + dx, BOT - 1, dx < -5 ? S0 : dx < -3 ? S1 : dx < 2 ? S2 : C1);
  for (let dx = -3; dx < 3; dx++) cv.set(x0 + dx, BOT - 18, dx < -1 ? S2 : dx < 2 ? C2 : C3);
  for (let dx = -1; dx < 1; dx++) cv.set(x0 + dx, BOT - 19, dx < 0 ? C1 : C3);
  // The bronze bands.
  for (const y of BANDS) for (let dx = -6; dx < 6; dx++) cv.set(x0 + dx, y, dx < -3 ? B0 : B1);
  // The faces.
  const key = { C: C3, c: C2, O, V: V1, v: V0, K: K2, s: S2 };
  FACES.forEach((fy) => cv.stamp(x0 - 4, fy, FACE.join(NL), key));
  // The tears' drip: one face's drop runs down into the band below it.
  if (p.dripFace >= 0 && p.drip > 0) for (const tx of [-3, 2]) cv.set(x0 + tx, FACES[p.dripFace]! + 3 + p.drip, V1);
  // The veins: ink, or violet in the gloom.
  const vein = p.veins >= 2 ? V1 : p.veins >= 1 ? V0 : K2;
  for (const [dx, dy] of VEINS) cv.set(x0 + dx, BOT - 1 - dy, vein);
  // The third eye on the top face's brow.
  const ey = BOT - 17;
  if (p.eye < 0.3) cv.set(x0 - 1, ey, O).set(x0, ey, O);
  else if (p.eye < 0.75) cv.stamp(x0 - 2, ey - 1, ['.OO.', 'OVVO', '.OO.'].join(NL), { O, V: V0 });
  else if (p.eye < 1.25) cv.stamp(x0 - 2, ey - 1, ['.OO.', 'OVWO', '.OO.'].join(NL), { O, V: V1, W: WH });
  else cv.stamp(x0 - 2, ey - 1, ['VOOV', 'OVWO', 'VOOV'].join(NL), { O, V: V1, W: WH });
  // Death: violet cracks, then it crumbles from the capstone down.
  if (p.crack > 0)
    for (let i = 0; i < Math.round(p.crack * 5); i++) {
      const ax = x0 - 4 + h01(i, 1) * 8;
      const ay = BOT - 17 + h01(i, 2) * 15;
      const bx = ax + (h01(i, 3) - 0.5) * 6;
      const by = ay + 2 + h01(i, 4) * 3;
      cv.line(ax, ay, bx, by, (t) => (cv.get(Math.round(ax + (bx - ax) * t), Math.round(ay + (by - ay) * t)) ? V1 : 0));
    }
  const chunks: [number, number, number][] = [];
  if (p.crumble > 0)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const v = h01(x >> 1, y >> 1) * 0.4 + ((y - (BOT - 20)) / 20) * 0.6;
        if (cv.get(x, y) && v < p.crumble * 1.1) {
          if (h01(x, y + 3) < 0.12) chunks.push([x, y, cv.get(x, y)]);
          cv.set(x, y, 0);
        }
      }
  if (p.flash) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if ([C1, C2, S2].includes(cv.get(x, y))) cv.set(x, y, C3);
  cv.tidy({ spurs: false, notches: false });
  cv.outline(O);
  if (p.glint) {
    cv.set(x0 - 1, ey, GL).set(x0, ey, GL).set(x0 - 1, ey - 2, WH).set(x0, ey + 2 > BOT ? ey : ey - 2, WH);
    cv.set(x0 - 3, ey, WH).set(x0 + 2, ey, WH);
  }
  for (const [x, y, col] of chunks) {
    const fy = Math.min(BOT - 1, y + Math.round(p.crumble * p.crumble * 12 + h01(x, y) * 3));
    cv.set(x, fy, col === O ? S1 : col);
  }
  return cv.rows();
}

type Clip = string[][];

function clips(): Record<string, Clip> {
  const idle = [0, 1, 2, 3].map((i) => paint({ ...REST, dripFace: i % 3, drip: i === 3 ? 0 : 1 + (i % 2) }));
  const move = idle.map((f) => f.slice());
  const windup = [0, 0.2, 0.5, 0.8, 1, 1.5].map((eye, i) => paint({ ...REST, eye, veins: i >= 3 ? 1 : 0, lift: i >= 4 ? 0.5 : 0, glint: i === 5 }));
  const attack = [0, 1, 2].map((i) => paint({ ...REST, eye: 1.5, veins: 2, lift: i === 0 ? 1.5 : 1, dripFace: i, drip: 2 }));
  const zone = [0, 1, 2, 3].map((i) => paint({ ...REST, eye: i % 2 ? 1 : 1.5, veins: i % 2 ? 1 : 2, lift: 1, dripFace: i % 3, drip: 1 + (i % 2) }));
  const recover = [1, 0.5, 0].map((eye, i) => paint({ ...REST, eye, veins: i === 0 ? 1 : 0, lift: i === 0 ? 0.5 : 0 }));
  const hurt = [paint({ ...REST, dx: -1, flash: true }), paint({ ...REST })];
  const death = [0.5, 1, 1, 1, 1, 1].map((crack, i) => paint({ ...REST, crack, eye: i < 2 ? 1.5 : 1, veins: 2, crumble: [0, 0, 0.3, 0.55, 0.8, 1][i]! }));
  return { idle, move, windup, attack, zone, recover, hurt, death };
}

const sheet: GridSheet = { id: 'spades-gloom-totem', palette, frameW: W, frameH: H, clips: clips() };

export default sheet;
