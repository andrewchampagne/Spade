/**
 * The Lantern Monk, ♣ look (P3-CL-T06; DESIGN_BIBLE §13.6): M 20×30 on 32×40 frames, facing right, hem on the bottom
 * row. Re-cut from core's `core-lantern-monk` sheet a shade darker: crystal robes in their mid tone (#7c4fc0) with a
 * deep back shadow (#4b2a7a) and the pale crystal only as a 2-px rim on the front edge, a dark cowl with cyan eyes,
 * a moss-green hem band carrying three ♣ sigils in biolume, a brass lantern (amber ramp) on a chain-staff.
 * 16 colours (`CLUBS` + the universal glint).
 *
 * Clips (§13.6 "anims"): idle 4, move 6, windup 2 (lantern overhead, the #fff4c8 glint on frame 1), attack 2
 * (the throw: frame 0 releases the orb at the lantern), recover 2 (lantern lowered: the punish window), hurt 1,
 * death 4 (the lantern shatters into 6 cyan motes). The body is letter art; the staff, chain and lantern are placed
 * per frame (authoring-time drawing, never runtime rotation).
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';

const W = 32;
const H = 40;
const r = CLUBS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', c('void', 1), c('crystal', 0), c('crystal', 1), c('crystal', 2), c('biolume', 1), c('biolume', 0),
  c('amber', 0), c('amber', 1), c('amber', 2), c('amber', 3), UNIVERSAL.ramps['glint']![0]!, c('root', 1), c('root', 2),
  c('stone', 1), c('moss', 1), c('void', 2),
];
/** o outline · h r R robe (shadow, mid, rim) · e E eyes / motes · d a A L lantern brass → flame · w glint · s S staff · k q chain (stone, brass) · v cowl · t hem band · T sigil stem · c sigil. */
const K: Record<string, number> = { o: 1, h: 2, r: 3, R: 4, e: 5, E: 6, d: 7, a: 8, A: 9, L: 10, w: 11, s: 12, S: 13, k: 14, q: 13, v: 16, t: 15, T: 1, c: 6 };

/** Rows 10–39, the forward sleeve (hand at about (23, 25)) included. */
const BODY = `
............oooo
..........oohhrro
.........ohhrrrrRo
........ohhrrrrRRRo
........ohrrrrRRRRRo
.......ohhrrrRRRvvvRo
.......ohrrrrRRvvvvvo
.......ohrrrRRvevvevo
.......ohrrrRRRvvvvvo
.......ohhrrrRRRvvvRo
........ohrrrrRRRRRo
.......ohhhrrrrRRRRRo
......ohhhrrrrrRRRRRRoo
......ohhrrrrrrRRRRRRRRo
......ohhrrrrrrrRRRhRRRRo
.....ohhhrrrrrrrRRohhRRRo
.....ohhrrrrrrrrRRRooooo
.....ohhrrrhrrrrrRRRo
.....ohhrrrhrrrrrRRRRo
....ohhhrrrhrrrrrRRRRo
....ohhrrrrhrrrrrrRRRo
....ohhrrrrhrrrrrrRRRRo
....ohhrrrrhrrrrrrRRRRo
...ohhhrrrrhrrrrrrrRRRo
...ohhrrrrhhrrrrrrrRRRRo
...ohhrrrrhrrrrrrrrRRRRo
..otttttcttttttcttttttcto
..ottttcccttttcccttttccco
..otttttTttttttTttttttTto
...ooooooooooooooooooooo`;

/** Rows 22–26 without the forward sleeve (other poses draw their own arm). */
const NO_ARM = `
......ohhhrrrrrRRRRRo
......ohhrrrrrrRRRRRo
......ohhrrrrrrrRRRRo
.....ohhhrrrrrrrRRRRo
.....ohhrrrrrrrrRRRo`;

const LANTERN = `
.ddd.
dALAd
dLLLd
dALAd
.ddd.`;

const lines = (s: string): string[] => s.trim().split('\n');

interface Pose {
  /** Upper body (rows 10–27) down by 1 (breath, step). */
  readonly bob?: number;
  /** Upper body sideways (lean back < 0, forward > 0). */
  readonly lean?: number;
  /** Hem sway (rows 33–39). */
  readonly sway?: number;
  /** Arm: the drawn forward sleeve, or a sleeve from the shoulder to this hand position. */
  readonly hand?: readonly [number, number];
  /** Staff from the hand toward this end (the lantern hangs from it); none when dropped. */
  readonly staff?: readonly [number, number, number, number];
  /** Lantern centre; none = shattered. */
  readonly lantern?: readonly [number, number];
  readonly glint?: boolean;
  /** Eyes wide (hurt). */
  readonly wide?: boolean;
}

function line(p: Pix, x0: number, y0: number, x1: number, y1: number, col: (i: number) => number): void {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) p.p(Math.round(x0 + ((x1 - x0) * i) / (n || 1)), Math.round(y0 + ((y1 - y0) * i) / (n || 1)), col(i));
}

function monk(o: Pose): Pix {
  const p = new Pix(W, H);
  const body = lines(BODY);
  const noArm = lines(NO_ARM);
  const rowArt = (i: number): string => (o.hand && i >= 12 && i <= 16 ? noArm[i - 12]! : body[i]!);
  // Lower robe first, then the upper body over it (so a bob overlaps cleanly).
  for (let i = 18; i < body.length; i++) p.art((i >= 23 ? (o.sway ?? 0) : 0), 10 + i, rowArt(i), K);
  for (let i = 0; i < 18; i++) p.art(o.lean ?? 0, 10 + i + (o.bob ?? 0), rowArt(i), K);
  if (o.wide) [[22, 17], [25, 17]].forEach(([x, y]) => p.p(x! + (o.lean ?? 0), y! + (o.bob ?? 0), K.E!));
  // A raised or lowered sleeve: a 3-px band from the shoulder to the hand, outlined.
  if (o.hand) {
    const [hx, hy] = o.hand;
    const sx = 18 + (o.lean ?? 0);
    const sy = 22 + (o.bob ?? 0);
    const arm = new Pix(W, H);
    for (let d = -1; d <= 1; d++) line(arm, sx, sy + d, hx, hy + d, () => (d < 0 ? K.R! : K.r!));
    arm.outline(K.o!);
    // Over the robe the sleeve's outline becomes the hood shadow, so the arm reads against the body.
    arm.px.forEach((v, i) => v && (p.px[i] = v === K.o && p.px[i] !== 0 ? K.h! : v));
  }
  if (o.staff) {
    const [x0, y0, x1, y1] = o.staff;
    line(p, x0, y0, x1, y1, (i) => (i % 3 === 1 ? K.S! : K.s!));
    if (o.lantern) {
      const [lx, ly] = o.lantern;
      line(p, x1, y1, lx, ly - 3, (i) => (i % 2 ? K.q! : K.k!));
      p.art(lx - 2, ly - 2, LANTERN, K);
      if (o.glint) {
        p.p(lx, ly, K.w!);
        for (const [dx, dy] of [[0, -4], [0, 4], [-4, 0], [4, 0], [0, -5], [-5, 0], [5, 0]]) p.p(lx + dx!, ly + dy!, K.w!);
      }
    }
  }
  return p;
}

// Idle: breath (bob) and a lantern sway. Staff upright in the front hand; the lantern hangs from its crook.
const idle = [0, 0, 1, 1].map((bob, f) =>
  monk({ bob, staff: [24, 39, 25, 12 + bob], lantern: [27 + (f === 1 ? 1 : f === 3 ? -1 : 0), 18 + bob] }),
);
// Move: 6 steps, hem sway and a 1-px bob; the lantern swings against the step.
const move = [0, 1, 1, 0, -1, -1].map((sway, f) =>
  monk({ sway, bob: f % 3 === 1 ? 1 : 0, staff: [24 + sway, 39, 25, 12 + (f % 3 === 1 ? 1 : 0)], lantern: [27 - sway, 18 + (f % 3 === 1 ? 1 : 0)] }),
);
// Windup (72 ticks): the lantern rises overhead; frame 1 holds it with the glint.
const windup = [
  monk({ lean: -1, hand: [23, 17], staff: [24, 31, 24, 4], lantern: [26, 8] }),
  monk({ lean: -1, hand: [22, 13], staff: [24, 27, 20, 1], lantern: [17, 5], glint: true }),
];
// Attack: the swing forward, the orb leaves the lantern (frame 0), then the follow-through.
const attack = [
  monk({ lean: 1, hand: [25, 20], staff: [21, 30, 29, 10], lantern: [29, 15], glint: true }),
  monk({ lean: 1, hand: [25, 23], staff: [20, 30, 30, 18], lantern: [29, 23] }),
];
// Recover (punish): the lantern lowered to the floor in front, then lifting.
const recover = [
  monk({ bob: 1, hand: [23, 27], staff: [21, 25, 29, 33], lantern: [29, 37] }),
  monk({ bob: 1, hand: [23, 26], staff: [22, 24, 28, 30], lantern: [28, 35] }),
];
// Hurt: recoil, eyes flare.
const hurt = [monk({ lean: -2, wide: true, staff: [23, 39, 22, 13], lantern: [24, 20] })];
// Death: stagger, kneel, the lantern shatters into 6 cyan motes, an empty robe.
function death(f: number): Pix {
  if (f === 0) return monk({ bob: 1, lean: 1, wide: true, hand: [24, 28], staff: [22, 39, 27, 20], lantern: [28, 27] });
  const p = new Pix(W, H);
  const body = lines(BODY);
  const drop = f === 1 ? 4 : 9;
  // The robe sinks: the upper body slides down into the hem (rows hidden under the lower ones).
  for (let i = 0; i < body.length; i++) {
    const y = 10 + i + (i < 23 ? drop : Math.round((drop * (body.length - i)) / 10));
    if (y <= 39) p.art(f === 3 ? 1 : 0, Math.min(39, y), body[i]!, K);
  }
  for (let i = 26; i < body.length; i++) p.art(0, 10 + i, body[i]!, K);
  if (f >= 2) {
    // Shards of brass and 6 motes.
    const motes = f === 2 ? [[24, 22], [28, 18], [21, 16], [30, 26], [26, 13], [19, 24]] : [[25, 15], [30, 11], [20, 9], [31, 22], [27, 6], [17, 18]];
    motes.forEach(([x, y]) => p.p(x!, y!, K.E!).p(x!, y! + 1, f === 2 ? K.e! : K.E!));
    if (f === 2) p.p(26, 34, K.a!).p(28, 35, K.d!).p(24, 36, K.A!);
    // The cowl's eyes go dark.
    p.px.forEach((v, i) => v === K.e && (p.px[i] = K.v!));
  } else p.p(28, 39, K.d!).art(26, 33, LANTERN, K);
  return p;
}

/**
 * The ♣ shading pass: the pale crystal (R) stays only as a rim, within 2 px of the front edge or 1 px under the top
 * edge (light from above-front); the rest of the light side drops to the mid tone. Bodies read darker and the rim pops.
 */
function rim(p: Pix): Pix {
  const q = p.clone();
  const edge = (x: number, y: number): boolean => {
    const v = p.get(x, y);
    return v === 0 || v === K.o;
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (p.get(x, y) === K.R && !edge(x + 1, y) && !edge(x + 2, y) && !edge(x, y - 1)) q.p(x, y, K.r!);
  return q;
}

const rows = (ps: Pix[]): string[][] => ps.map((p) => rim(p).rows());

const sheet: GridSheet = {
  id: 'clubs-lantern-monk',
  palette,
  frameW: W,
  frameH: H,
  clips: {
    idle: rows(idle),
    move: rows(move),
    windup: rows(windup),
    attack: rows(attack),
    recover: rows(recover),
    hurt: rows(hurt),
    death: rows([0, 1, 2, 3].map(death)),
  },
};

export default sheet;
