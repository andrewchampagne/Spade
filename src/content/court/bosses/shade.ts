/**
 * The Shade (`limbo-shade`), the boss of every 7 (the user, 2026-12-12: "change it so that the 7 levels instead have you
 * boss fight a dude that looks like this and hes quick with menacing attacks ... make the fight scene cool, similar to a
 * queen style fight where hes fast, but the attacks can be different"; then "make him more human looking, and slightly
 * faster? he can have a little less health though. when hes doing those wall attacks make sure he flies up so you cant
 * really attack him. make him fast paced when it comes to his fighting technique as well"; then "make his character
 * design more like a shady assassin rather than the backwards legs"; then "change the shades character model so he looks
 * similar to nil, but just black and with the white eyes? same simlar attacks, but he also has an black edge similar to
 * nils edge that he will attack with as one of his attacks"). Nil's shadow: Nil's hooded, cloaked shape (1.5× his size),
 * all black, two white eyes in the dark of the hood, a black Edge in his hand, fought in limbo (`../levels/limbo.ts`, `../arena/limbo.view.ts`): a white void over a black floor,
 * inverting to black over white in phase 2, no platforms. The Queens' rules (no contact damage, phase 2 at 50%, every
 * tell ≥ 54 ticks with a glint) at a faster tempo: a short gap, a quick stalk that keeps him 2.5–6 tiles off, windups at
 * or near the floor, short recoveries. Six moves, each ending with his guard open:
 * - **Rend** (54-tick tell: a sprinter's crouch, the dagger glinting; a line on the floor locks where he will stop). He
 *   lunges low along the floor through Nil's spot and rakes upward at the end; re-aims (a new line) and goes again:
 *   3 lunges, phase 2 four. Answer: jump each lunge (he runs low); after the last rake he is spent.
 * - **Flurry** (54: a fighter's guard, the drawn hand glinting). He dashes in to arm's length and cuts: a downward slash,
 *   a thrust, a rising rake (phase 2: slash, thrust, slash, rake), stepping in with each. Answer: back off or jump over
 *   him as he dashes; punish the end.
 * - **Hands Below** (56: arms raised, glinting, then driven into the floor). A crack opens under Nil wherever he stands
 *   and a black hand bursts up out of it, three tiles tall; again and again, following him (5, phase 2 seven). Answer:
 *   keep moving off the cracks. His arms are in the floor the whole time: hit him.
 * - **Eyes in the Dark** (64): he melts into the floor (untouchable) and two eyes open in a hole in the air above Nil,
 *   following him; they flash and stop (lock) and he drops out of them feet first, a short shock either side as he lands.
 *   Answer: step out from under the eyes when they flash; jump the landing. Phase 2: he sinks and drops twice.
 * - **Limbo Lines** (his signature, 84: he rises off the floor, arms spreading, the void gathering). He hangs high over
 *   the room, out of reach and untouchable, while slabs of the void slide across it from the wall farther from Nil, LOW
 *   ones along the floor (jump them) and HIGH ones from the ceiling down to just over a standing Nil's head (stay on the
 *   ground); each lane flashes first. Low-then-high pairs are spaced for a landing. Then he drops back to the floor,
 *   spent: that is the window.
 * - **The Black Edge** (60: the Edge hoisted high behind his head, the tip glinting). He steps in and cleaves it down into
 *   the floor in front of him, and the cut runs on as a black crescent skimming the floor toward Nil; he wrenches it
 *   out, heaves it up and cleaves again: 2 cleaves, phase 2 three, re-aimed at Nil each time. Answer: stay out of the
 *   cleave and jump each crescent. The last leaves the Edge in the floor: he is spent.
 * Deterministic: `ctx.rng` only (the choice). Pure.
 */
import type { Actor, ActorContext, AttackDef, BossBrain, BossDef, CueDef, CueLayer, PxBox } from '../../../schema/index.ts';
import { canStep, faceNil } from '../../../sim/level/actorsKit.ts';
import { ARENA } from '../arenaSpec.ts';
import { beat } from '../beats.ts';
import { packTick } from './fxCodes.ts';
import { base, clampX } from './kingKit.ts';
import { flyTo, footAt, front, teleport, worldAt } from './queenKit.ts';
import { blast, bossCue, conjure, dash, defeat, gather, glint, later, mark, nick, noise, roar, semi, shatter, slam, swipe, tone, vanish, withPhase2, type BossVoice } from '../../core/bossKit.ts';

export const SHADE_ID = 'limbo-shade';
const FX = 'court.shade';

/** His numbers (ticks at 120 Hz, tiles, tiles/s). The code owns them; progress/P3-COURT.md logs changes. */
export const SHADE = {
  /** Less than a Knave's (the user: "a little less health"); he fights like a Queen (× tier by the framework). Was 300. */
  hp: 240,
  /** His body: the sprite stands ≈ 44 px to the hood's crown; the Edge, the scarf and the cloak's flare are left out. */
  hitbox: { x: -8, y: -42, w: 16, h: 42 } as PxBox,
  /** Idle ticks between moves (was 34: "fast paced"). */
  gap: 16,
  halfW: 0.5,
  stalk: { run: 11.5, keep: [2.5, 6] as const, hop: { vx: 11, vy: -10 } },
  /** Lunges: the first line locks at `lock`; each lunge runs at `speed` (`min`–`max` tiles, `past` beyond Nil), rakes for `rake`, re-aims for `aim` (the line locks at `relock`). */
  rend: { windup: 54, lock: 36, legs: [3, 4] as const, speed: 34, min: 3, max: 10, past: 1.6, rake: 8, aim: 18, relock: 4, recover: [46, 40] as const, damage: 1 },
  /** The combo: the guard locks his direction at `lock`; a dash at `dash` tiles/s to `reach` tiles short of Nil (`max` at most), then `cuts` cuts of `cut` ticks (live from `hit[0]` to `hit[1]`), stepping `step` tiles in with each; the last is the rake. */
  flurry: { windup: 54, lock: 40, dash: 36, reach: 1.5, max: 8, cuts: [3, 4] as const, cut: [14, 12] as const, hit: [3, 8] as const, step: 0.35, recover: [44, 40] as const, damage: 1 },
  /** Hands: one crack every `every` ticks under Nil, bursting `warn` ticks later, up for `up`, `tall` tiles high. */
  grasp: { windup: 56, plunge: 34, count: [5, 7] as const, every: [20, 16] as const, warn: [28, 24] as const, up: 20, half: 0.55, tall: 3.2, recover: [48, 44] as const, damage: 1 },
  /** The drop: sunk at `sink`, the eyes track `above` tiles over Nil's head from `eyes`, lock at `lock`; a drop falls at `fall`, `budget` ticks to land, then `land` ticks; phase 2 re-sinks after it (`again`: sink, track, locked). */
  ambush: { windup: 64, sink: 12, eyes: 18, lock: 48, above: 4.2, fall: 36, budget: 44, land: 18, shock: 2.2, again: { sink: 12, track: 36, drop: 50 }, eyeToFeet: 2.35, recover: [50, 46] as const, damage: 1 },
  /** The slabs: launch [tick, high?] per phase, `speed`, `w` wide; a low slab is `low` tall, a high one stops `gap` over the floor; `aim` ticks of lane flash. `fly`: he rises `up` tiles over the floor at `rise` tiles/s through the windup (drifting at most `drift` tiles toward the room's middle), hangs there untouchable, and drops back at `fall` in the recover. */
  sig: {
    windup: 84,
    aim: 28,
    waves: [
      [[0, false], [40, false], [118, true], [156, false], [236, true]],
      [[0, true], [28, false], [62, false], [140, true], [166, true], [192, false], [222, false], [300, true]],
    ] as readonly (readonly (readonly [number, boolean])[])[],
    speed: [22, 26] as const,
    w: 0.8,
    low: 1.6,
    gap: 2.3,
    fly: { up: 9, rise: 16, drift: 6, fall: 36, bob: 0.25 },
    recover: [72, 66] as const,
    damage: 1,
  },
  /**
   * The Black Edge: his direction locks at `lock`; each cleave steps him `step` tiles in over `cut` ticks (the blade live
   * from `hit[0]` to `hit[1]` in `box`), launching a crescent at `hit[0]` from `from` tiles ahead; then `heft` ticks to
   * heave it up again (re-aimed at Nil). A crescent runs at `speed`, `w` wide and `tall` high (a jump clears it).
   */
  edge: {
    windup: 60, lock: 44, cleaves: [2, 3] as const, cut: 24, hit: [4, 12] as const, heft: 26, step: 0.9,
    box: { x0: -0.4, x1: 3.0, y0: -3.6, y1: 0 }, from: 2.2, speed: [19, 22] as const, w: 1.0, tall: 1.35, recover: [54, 48] as const, damage: 1,
  },
  shake: { cut: 0.08, lunge: 0.12, land: 0.22, slam: 0.16, slash: 0.06 },
} as const;

type Stage = 'windup' | 'active' | 'recover';

/** A slab of the void in flight: its centre x, travel direction, high or low, its clock. */
export interface Bar {
  x: number;
  dir: 1 | -1;
  high: boolean;
  at: number;
}
/** A crescent of the Black Edge skimming the floor: its centre x, travel direction, the feet line it runs on, its clock. */
export interface Crescent {
  x: number;
  dir: 1 | -1;
  y: number;
  at: number;
}
/** A hand: where its crack opened (x, the ground's feet line), its clock (crack → burst at `warn` → gone at warn + up + 10). */
export interface Hand {
  x: number;
  y: number;
  at: number;
}

export interface ShadeState {
  stage: 'idle' | Stage;
  attack: string;
  last: string;
  phase: 1 | 2;
  /** Melted into the floor: untouchable, unseen. */
  hidden: boolean;
  /** Risen over the room for Limbo Lines: untouchable, out of reach. */
  aloft: boolean;
  dir: 1 | -1;
  /** The locked lunge or dash end (x), or the hover's x; the rend's leg (the flurry's cut), its part and that part's clock (also the drop's landing clock). */
  tx: number;
  leg: number;
  mode: 'lunge' | 'rake' | 'aim' | 'dash' | 'cut' | 'done';
  k: number;
  hopped: boolean;
  bars: Bar[];
  hands: Hand[];
  /** The Black Edge's crescents in flight (they outlive the move: stepped every tick). */
  waves: Crescent[];
  /** The eyes in the dark (eye line, world tiles), and whether they have locked. */
  eyes: { x: number; y: number; lock: boolean } | null;
  /** The rend's line on the floor (x0 → x1 on the feet line y). */
  line: { x0: number; x1: number; y: number } | null;
  /** The next slab's lane, flashing at its wall (`t` counts up to the launch). */
  warn: { side: 1 | -1; high: boolean; t: number } | null;
}

export type Self = Actor<ShadeState>;

export const newShadeState = (): ShadeState => ({
  stage: 'idle', attack: '', last: '', phase: 1, hidden: false, aloft: false, dir: 1, tx: 0, leg: 0, mode: 'done', k: 0, hopped: false,
  bars: [], hands: [], waves: [], eyes: null, line: null, warn: null,
});

/** Active lengths (the moves' own clocks fit inside; time left over is spent, guard open). */
const R = SHADE.rend;
const legBudget = Math.ceil(((R.max + 0.5) / R.speed) * 120) + R.rake;
const rendActive = (legs: number): number => legs * legBudget + (legs - 1) * R.aim + 6;
const F = SHADE.flurry;
const dashBudget = Math.ceil((F.max / F.dash) * 120) + 2;
const flurryActive = (i: 0 | 1): number => dashBudget + F.cuts[i] * F.cut[i] + 6 + 6;
/** The flurry's cuts in order: slash and thrust by turns, the rake last. */
const cutOf = (j: number, n: number): 'slashA' | 'slashB' | 'rake' => (j >= n - 1 ? 'rake' : j % 2 === 0 ? 'slashA' : 'slashB');
const G = SHADE.grasp;
const graspActive = (i: 0 | 1): number => (G.count[i] - 1) * G.every[i] + G.warn[i] + G.up + 10;
const A = SHADE.ambush;
const dropLen = A.budget + A.land;
const AGAIN = A.again.drop;
const L = SHADE.sig;
const travel = (i: 0 | 1): number => Math.ceil((ARENA.width / L.speed[i]) * 120);
const sigActive = (i: 0 | 1): number => L.waves[i]!.at(-1)![0] + travel(i) + 6;
const D = SHADE.edge;
const edgeActive = (i: 0 | 1): number => D.cleaves[i] * (D.cut + D.heft) - D.heft + 10;

const MOVES = ['rend', 'flurry', 'grasp', 'ambush', 'sig', 'edge'] as const;

export function shadeAttacks(): Record<string, AttackDef> {
  const one = (id: string, windup: number, active: number, recover: number, weight: number): AttackDef => ({ id, weight, windup, active, recover, damage: 1 });
  return {
    rend: one('rend', R.windup, rendActive(R.legs[0]), R.recover[0], 3),
    flurry: one('flurry', F.windup, flurryActive(0), F.recover[0], 3),
    grasp: one('grasp', G.windup, graspActive(0), G.recover[0], 2.2),
    ambush: one('ambush', A.windup, dropLen, A.recover[0], 2),
    sig: one('sig', L.windup, sigActive(0), L.recover[0], 1.3),
    edge: one('edge', D.windup, edgeActive(0), D.recover[0], 2.4),
    rend2: one('rend2', R.windup, rendActive(R.legs[1]), R.recover[1], 3),
    flurry2: one('flurry2', F.windup, flurryActive(1), F.recover[1], 3),
    grasp2: one('grasp2', G.windup, graspActive(1), G.recover[1], 2.2),
    ambush2: one('ambush2', A.windup, dropLen + AGAIN + dropLen, A.recover[1], 2),
    sig2: one('sig2', L.windup, sigActive(1), L.recover[1], 1.3),
    edge2: one('edge2', D.windup, edgeActive(1), D.recover[1], 2.4),
  };
}

function weightOf(move: string, dx: number): number {
  if (move === 'rend') return dx > 4 ? 3 : 1.2;
  if (move === 'flurry') return dx < 6 ? 3.2 : 1.6;
  if (move === 'grasp') return dx < 6 ? 2.2 : 1.6;
  if (move === 'ambush') return 2;
  if (move === 'edge') return dx > 3 ? 2.6 : 1.4;
  return 1.3;
}

/** The brain. */
export function makeShade(): BossBrain<ShadeState> {
  const vfx = (ctx: ActorContext, id: string, x: number, y: number, dir: number): void => ctx.emit({ kind: 'vfx', id: `${FX}.${id}`, x, y, dir });
  const cue = (ctx: ActorContext, id: string, x: number, y: number): void => ctx.emit({ kind: 'cue', id: `boss.${SHADE_ID}.${id}`, x, y });
  /** A clip by name: phase 2 plays the white-outlined copy. */
  const play = (self: Self, anim: string): void => {
    self.anim = self.state.phase >= 2 ? `${anim}2` : anim;
  };
  const clear = (s: ShadeState): void => {
    s.bars = [];
    s.hands = [];
    s.waves = [];
    s.eyes = null;
    s.line = null;
    s.warn = null;
  };

  // ---------------------------------------------------------------------------------------------------------------
  // Rend.

  /** Aims the next lunge: through Nil's spot and `past` beyond, inside the room; the line shows on the floor. */
  function lockLine(self: Self, ctx: ActorContext): void {
    const s = self.state;
    faceNil(self, ctx, 0.2);
    s.dir = self.facing;
    const len = Math.max(R.min, Math.min(R.max, Math.abs(ctx.player.x - self.x) + R.past));
    s.tx = clampX(self.x + s.dir * len, 1.2);
    s.line = { x0: self.x, x1: s.tx, y: self.y };
    cue(ctx, 'mark', self.x, self.y - 1);
    beat(ctx, 'tell', self.x, self.y - 2, 1);
  }

  function rend(self: Self, stage: Stage, t: number, ctx: ActorContext, two: boolean): void {
    const s = self.state;
    self.vx = 0;
    if (stage === 'windup') {
      play(self, 'crouch');
      if (t < R.lock) faceNil(self, ctx, 0.2);
      if (t === R.lock) lockLine(self, ctx);
      return;
    }
    if (stage === 'recover') {
      s.line = null;
      play(self, 'recover');
      return;
    }
    const legs = R.legs[two ? 1 : 0];
    if (t === 0) {
      s.leg = 0;
      s.k = 0;
      s.mode = 'lunge';
    }
    if (s.mode === 'lunge') {
      // Low along the floor to the locked end.
      self.facing = s.dir;
      if (s.k === 0) {
        vfx(ctx, 'go', self.x, self.y, s.dir);
        cue(ctx, 'lunge', self.x, self.y - 1);
        ctx.emit({ kind: 'shake', trauma: SHADE.shake.lunge });
      }
      s.k++;
      const left = s.tx - self.x;
      if (left * s.dir > R.speed / 120 && canStep(self, ctx, SHADE.halfW, s.dir)) {
        self.vx = s.dir * R.speed;
        play(self, 'lunge');
        ctx.attackBox(self, front(-0.6, 1.2, -2.2, 0), R.damage);
        if (s.k % 2 === 0) vfx(ctx, 'trail', self.x, self.y, s.dir * s.phase);
        return;
      }
      // Arrived (or met a wall): the rake.
      self.vx = left * s.dir > 0 && canStep(self, ctx, SHADE.halfW, s.dir) ? left * 120 : 0;
      s.line = null;
      s.mode = 'rake';
      s.k = 0;
      vfx(ctx, 'rake', self.x, self.y, s.dir);
      cue(ctx, 'cut', self.x + s.dir, self.y - 2);
      beat(ctx, 'strike', self.x + s.dir * 1.5, self.y - 2, 0.8);
      ctx.emit({ kind: 'shake', trauma: SHADE.shake.cut });
    }
    if (s.mode === 'rake') {
      // A rising cut in front.
      play(self, 'rake');
      ctx.attackBox(self, front(-0.3, 2.6, -3.4, 0), R.damage);
      if (++s.k >= R.rake) {
        s.leg++;
        s.k = 0;
        s.mode = s.leg < legs ? 'aim' : 'done';
      }
      return;
    }
    if (s.mode === 'aim') {
      // The re-aim: crouched, a glint, the next line.
      play(self, 'crouch');
      if (s.k === 0) vfx(ctx, 'glint', self.x, self.y, self.facing);
      if (s.k === R.relock) lockLine(self, ctx);
      if (++s.k >= R.aim) {
        s.mode = 'lunge';
        s.k = 0;
      }
      return;
    }
    // Spent early: guard open for the rest of the move.
    play(self, 'recover');
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Flurry.

  /** Each cut's reach (tiles, facing-relative): the slash high to low, the thrust driven forward and down, the rake rising. */
  const CUT_BOX = {
    slashA: front(-0.2, 2.4, -3.3, 0),
    slashB: front(0.2, 2.9, -2.3, -0.4),
    rake: front(-0.3, 2.6, -3.4, 0),
  } as const;
  const CUT_FX = { slashA: 'slash', slashB: 'thrust', rake: 'rake' } as const;

  function flurry(self: Self, stage: Stage, t: number, ctx: ActorContext, two: boolean): void {
    const s = self.state;
    const i = two ? 1 : 0;
    self.vx = 0;
    if (stage === 'windup') {
      play(self, 'stance');
      if (t < F.lock) {
        faceNil(self, ctx, 0.2);
        s.dir = self.facing;
      }
      if (t === F.lock) {
        self.facing = s.dir;
        cue(ctx, 'mark', self.x + s.dir, self.y - 2);
      }
      return;
    }
    if (stage === 'recover') {
      play(self, 'recover');
      return;
    }
    self.facing = s.dir;
    if (t === 0) {
      // In to arm's length of Nil along the locked way; nothing if he has got behind.
      const ahead = (ctx.player.x - self.x) * s.dir;
      s.tx = clampX(self.x + s.dir * Math.max(0, Math.min(F.max, ahead - F.reach)), 1.2);
      s.mode = 'dash';
      s.leg = 0;
      s.k = 0;
      vfx(ctx, 'go', self.x, self.y, s.dir);
      cue(ctx, 'lunge', self.x, self.y - 1);
    }
    if (s.mode === 'dash') {
      const left = (s.tx - self.x) * s.dir;
      if (left > F.dash / 120 && s.k < dashBudget && canStep(self, ctx, SHADE.halfW, s.dir)) {
        self.vx = s.dir * F.dash;
        play(self, 'run');
        if (s.k++ % 2 === 0) vfx(ctx, 'trail', self.x, self.y, s.dir * s.phase);
        return;
      }
      self.vx = left > 0 && canStep(self, ctx, SHADE.halfW, s.dir) ? s.dir * left * 120 : 0;
      s.mode = 'cut';
      s.k = 0;
    }
    if (s.mode === 'cut') {
      const n = F.cuts[i];
      const cut = cutOf(s.leg, n);
      const last = s.leg >= n - 1;
      if (s.k === 0) {
        vfx(ctx, CUT_FX[cut], self.x, self.y, s.dir);
        cue(ctx, cut === 'slashB' ? 'thrust' : 'cut', self.x + s.dir, self.y - 2);
        beat(ctx, 'strike', self.x + s.dir * 1.5, self.y - 2, last ? 0.8 : 0.5);
        ctx.emit({ kind: 'shake', trauma: last ? SHADE.shake.cut : SHADE.shake.slash });
      }
      play(self, cut);
      // A step in with each cut.
      if (s.k < 4 && canStep(self, ctx, SHADE.halfW, s.dir)) self.vx = s.dir * (F.step / 4) * 120;
      if (s.k >= F.hit[0] && s.k < F.hit[1]) ctx.attackBox(self, CUT_BOX[cut], F.damage);
      if (++s.k >= F.cut[i] + (last ? 6 : 0)) {
        s.leg++;
        s.k = 0;
        if (s.leg >= n) s.mode = 'done';
      }
      return;
    }
    // Spent: guard open for the rest of the move.
    play(self, 'recover');
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Hands Below.

  function stepHands(self: Self, ctx: ActorContext, two: boolean): void {
    const s = self.state;
    if (s.hands.length === 0) return;
    const i = two ? 1 : 0;
    const warn = G.warn[i];
    for (const h of s.hands) {
      h.at++;
      if (h.at === warn) {
        vfx(ctx, 'hand', h.x, h.y, 1);
        cue(ctx, 'hand', h.x, h.y - 1);
        beat(ctx, 'slam', h.x, h.y, 0.6);
        ctx.emit({ kind: 'shake', trauma: SHADE.shake.slam * 0.6 });
      }
      if (h.at >= warn && h.at < warn + G.up) ctx.attackBox(self, worldAt(self, h.x - G.half, h.x + G.half, h.y - G.tall, h.y), G.damage);
    }
    s.hands = s.hands.filter((h) => h.at < warn + G.up + 12);
  }

  function grasp(self: Self, stage: Stage, t: number, ctx: ActorContext, two: boolean): void {
    const s = self.state;
    const i = two ? 1 : 0;
    self.vx = 0;
    if (stage === 'windup') {
      play(self, 'graspWindup');
      if (t < G.plunge) faceNil(self, ctx, 0.2);
      if (t === G.plunge) {
        vfx(ctx, 'plunge', self.x, self.y, self.facing);
        cue(ctx, 'plunge', self.x, self.y);
        beat(ctx, 'slam', self.x, self.y, 1);
        ctx.emit({ kind: 'shake', trauma: SHADE.shake.slam });
      }
      return;
    }
    if (stage === 'recover') {
      s.hands = [];
      play(self, 'recover');
      return;
    }
    play(self, 'grasp');
    if (t % G.every[i] === 0 && t / G.every[i] < G.count[i]) {
      const p = ctx.player;
      const x = Math.max(ARENA.minX + 0.7, Math.min(ARENA.maxX - 0.7, p.x));
      const y = footAt(ctx, x, p.y - 0.2);
      s.hands.push({ x, y, at: 0 });
      vfx(ctx, 'crack', x, y, 1);
      cue(ctx, 'mark', x, y - 0.5);
    }
    stepHands(self, ctx, two);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Eyes in the Dark.

  /** The eyes over Nil's head (their line, world tiles), clamped under the ceiling. */
  function eyesOver(ctx: ActorContext): { x: number; y: number } {
    const p = ctx.player;
    return { x: Math.max(ARENA.minX + 1, Math.min(ARENA.maxX - 1, p.x)), y: Math.max(ARENA.ceilY + 0.8, p.y - 1.3 - A.above) };
  }

  function sink(self: Self, ctx: ActorContext): void {
    self.state.hidden = true;
    vfx(ctx, 'sink', self.x, self.y, self.facing);
    cue(ctx, 'vanish', self.x, self.y - 1);
  }

  /** The track-and-lock of the eyes on a clock `u` from the sink: they open at `open`, lock at `lockAt`. */
  function eyes(self: Self, ctx: ActorContext, u: number, open: number, lockAt: number): void {
    const s = self.state;
    if (u < open) return;
    if (u < lockAt) {
      const e = eyesOver(ctx);
      s.eyes = { ...e, lock: false };
      // Unseen, he moves along the floor under them.
      teleport(self, e.x, footAt(ctx, e.x, ctx.player.y - 0.2));
      if (u === open) cue(ctx, 'eyes', e.x, e.y);
    } else if (u === lockAt && s.eyes) {
      s.eyes.lock = true;
      vfx(ctx, 'lock', s.eyes.x, s.eyes.y, 1);
      cue(ctx, 'mark', s.eyes.x, s.eyes.y);
      beat(ctx, 'tell', s.eyes.x, s.eyes.y, 1);
    }
  }

  /** One drop on its own clock `u`: out of the eyes, talons first, until he lands; then the landing. */
  function drop(self: Self, ctx: ActorContext, u: number): void {
    const s = self.state;
    if (u === 0) {
      const e = s.eyes ?? { ...eyesOver(ctx), lock: true };
      teleport(self, e.x, e.y + A.eyeToFeet);
      s.eyes = null;
      s.hidden = false;
      s.k = -1;
      faceNil(self, ctx, 0.2);
      vfx(ctx, 'appear', self.x, self.y, self.facing);
      cue(ctx, 'drop', self.x, self.y - 1);
    }
    if (s.k < 0) {
      const ground = footAt(ctx, self.x, self.y - 0.05);
      if (self.y < ground - 0.02 && u < A.budget) {
        self.gravity = 0;
        self.vy = A.fall;
        play(self, 'dive');
        ctx.attackBox(self, front(-0.9, 0.9, -3.0, 0.6), A.damage);
        return;
      }
      // Landed.
      teleport(self, self.x, ground);
      self.gravity = 1;
      s.k = 0;
      vfx(ctx, 'land', self.x, self.y, self.facing);
      cue(ctx, 'land', self.x, self.y);
      beat(ctx, 'slam', self.x, self.y, 1.4);
      ctx.emit({ kind: 'shake', trauma: SHADE.shake.land });
    }
    self.vx = 0;
    play(self, 'land');
    if (s.k < 6) ctx.attackBox(self, front(-A.shock, A.shock, -1.0, 0), A.damage);
    s.k++;
  }

  function ambush(self: Self, stage: Stage, t: number, ctx: ActorContext, two: boolean): void {
    const s = self.state;
    self.vx = 0;
    if (stage === 'windup') {
      play(self, 'sink');
      if (t < A.sink) faceNil(self, ctx, 0.2);
      if (t === A.sink) sink(self, ctx);
      if (s.hidden) eyes(self, ctx, t, A.eyes, A.lock);
      return;
    }
    if (stage === 'recover') {
      self.gravity = 1;
      play(self, 'recover');
      return;
    }
    if (t < dropLen) {
      drop(self, ctx, t);
      return;
    }
    if (!two) return;
    // Phase 2: down again, the eyes again, a second drop.
    const u = t - dropLen;
    if (u < AGAIN) {
      play(self, 'sink');
      if (u === 0) sink(self, ctx);
      eyes(self, ctx, u, A.again.sink, A.again.track);
      return;
    }
    drop(self, ctx, u - AGAIN);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Limbo Lines.

  function stepBars(self: Self, ctx: ActorContext, two: boolean): void {
    const s = self.state;
    if (s.bars.length === 0) return;
    const speed = L.speed[two ? 1 : 0] / 120;
    for (const b of s.bars) {
      b.x += b.dir * speed;
      b.at++;
      const y0 = b.high ? ARENA.ceilY : ARENA.floorY - L.low;
      const y1 = b.high ? ARENA.floorY - L.gap : ARENA.floorY;
      ctx.attackBox(self, worldAt(self, b.x - L.w / 2, b.x + L.w / 2, y0, y1), L.damage);
    }
    s.bars = s.bars.filter((b) => b.x > ARENA.minX - 1 && b.x < ARENA.maxX + 1);
  }

  /** Where he hangs through Limbo Lines (feet line), bobbing on the move's clock. */
  const hoverY = (t: number): number => ARENA.floorY - L.fly.up + Math.sin(t / 24) * L.fly.bob;

  function limbo(self: Self, stage: Stage, t: number, ctx: ActorContext, two: boolean): void {
    const s = self.state;
    const i = two ? 1 : 0;
    const waves = L.waves[i]!;
    self.vx = 0;
    if (stage === 'windup') {
      if (t === 0) {
        // He rises off the floor, out of reach, drifting toward the room's middle.
        s.aloft = true;
        s.tx = self.x + Math.max(-L.fly.drift, Math.min(L.fly.drift, ARENA.centerX - self.x));
        vfx(ctx, 'lift', self.x, self.y, self.facing);
        cue(ctx, 'lift', self.x, self.y - 1);
      }
      flyTo(self, s.tx, hoverY(t), L.fly.rise);
      play(self, t < L.windup - 6 ? 'castWindup' : 'cast');
      if (t < 48) faceNil(self, ctx, 0.2);
      if (t === 48) {
        // The slabs come from the wall farther from Nil.
        s.dir = ctx.player.x < ARENA.centerX ? 1 : -1;
        beat(ctx, 'decree', self.x, self.y - 3, 2);
        vfx(ctx, 'decree', self.x, self.y, self.facing);
      }
      if (t === L.windup - L.aim) s.warn = { side: s.dir, high: waves[0]![1], t: 0 };
      if (s.warn) s.warn.t++;
      return;
    }
    if (stage === 'recover') {
      s.bars = [];
      s.warn = null;
      // Spent, he sinks back to the floor (open to a hit from the moment he starts down: `onHit`), then stands winded.
      if (s.aloft) {
        const ground = footAt(ctx, self.x, self.y - 0.05);
        if (self.y < ground - 0.02) {
          self.gravity = 0;
          self.vy = L.fly.fall;
          play(self, 'cast');
          return;
        }
        teleport(self, self.x, ground);
        self.gravity = 1;
        s.aloft = false;
        vfx(ctx, 'touch', self.x, self.y, self.facing);
        cue(ctx, 'touch', self.x, self.y);
        ctx.emit({ kind: 'shake', trauma: SHADE.shake.slash });
      }
      play(self, 'recover');
      return;
    }
    flyTo(self, s.tx, hoverY(t + L.windup), L.fly.rise);
    play(self, 'cast');
    if (s.warn) s.warn.t++;
    waves.forEach(([at, high], j) => {
      const next = waves[j + 1];
      if (t === at) {
        s.bars.push({ x: s.dir > 0 ? ARENA.maxX + 0.5 : ARENA.minX - 0.5, dir: (-s.dir) as 1 | -1, high, at: 0 });
        cue(ctx, high ? 'barHigh' : 'bar', s.dir > 0 ? ARENA.maxX : ARENA.minX, ARENA.floorY - 2);
        ctx.emit({ kind: 'shake', trauma: 0.05 });
        s.warn = null;
      }
      if (next && t === Math.max(at + 1, next[0] - L.aim)) s.warn = { side: s.dir, high: next[1], t: 0 };
    });
    stepBars(self, ctx, two);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // The Black Edge.

  /** The crescents run on along the floor (every tick, whatever he is doing) until they reach a wall. */
  function stepWaves(self: Self, ctx: ActorContext): void {
    const s = self.state;
    if (s.waves.length === 0) return;
    const speed = D.speed[s.phase >= 2 ? 1 : 0] / 120;
    for (const w of s.waves) {
      w.x += w.dir * speed;
      w.at++;
      ctx.attackBox(self, worldAt(self, w.x - D.w / 2, w.x + D.w / 2, w.y - D.tall, w.y), D.damage);
      if (w.at % 6 === 0) vfx(ctx, 'wave', w.x, w.y, w.dir);
    }
    s.waves = s.waves.filter((w) => w.x > ARENA.minX + D.w / 2 && w.x < ARENA.maxX - D.w / 2);
  }

  const EDGE_BOX = front(D.box.x0, D.box.x1, D.box.y0, D.box.y1);

  function edge(self: Self, stage: Stage, t: number, ctx: ActorContext, two: boolean): void {
    const s = self.state;
    self.vx = 0;
    if (stage === 'windup') {
      play(self, 'edgeWindup');
      if (t < D.lock) {
        faceNil(self, ctx, 0.2);
        s.dir = self.facing;
      }
      if (t === D.lock) {
        self.facing = s.dir;
        cue(ctx, 'mark', self.x, self.y - 3);
      }
      return;
    }
    if (stage === 'recover') {
      play(self, 'recover');
      return;
    }
    const n = D.cleaves[two ? 1 : 0];
    const cycle = D.cut + D.heft;
    const j = Math.floor(t / cycle);
    const k = t % cycle;
    if (j >= n || (j === n - 1 && k >= D.cut)) {
      // The last cleave left the Edge in the floor: spent.
      play(self, 'recover');
      return;
    }
    self.facing = s.dir;
    if (k < D.cut) {
      play(self, 'cleave');
      if (k < 6 && canStep(self, ctx, SHADE.halfW, s.dir)) self.vx = s.dir * (D.step / 6) * 120;
      if (k === D.hit[0]) {
        const x = clampX(self.x + s.dir * D.from, 0.8);
        s.waves.push({ x, dir: s.dir, y: footAt(ctx, x, self.y - 0.2), at: 0 });
        vfx(ctx, 'cleave', self.x, self.y, s.dir);
        cue(ctx, 'cleave', self.x + s.dir * 2, self.y - 1);
        beat(ctx, 'slam', self.x + s.dir * 2, self.y, 1);
        ctx.emit({ kind: 'shake', trauma: SHADE.shake.slam });
      }
      if (k >= D.hit[0] && k < D.hit[1]) ctx.attackBox(self, EDGE_BOX, D.damage);
      return;
    }
    // Wrenched out and heaved up again, turning to Nil (the new way locks halfway up).
    play(self, 'heft');
    const u = k - D.cut;
    if (u === 0) vfx(ctx, 'glint', self.x, self.y - 1.5, self.facing);
    if (u < D.heft / 2) {
      faceNil(self, ctx, 0.2);
      s.dir = self.facing;
    }
    if (u === Math.floor(D.heft / 2)) cue(ctx, 'mark', self.x, self.y - 3);
  }

  // ---------------------------------------------------------------------------------------------------------------

  const grounded = (self: Self): void => {
    self.gravity = 1;
    self.collides = true;
    self.state.hidden = false;
    self.state.aloft = false;
  };

  return {
    init(self, ctx) {
      beat(ctx, 'init', self.x, self.y, 1);
      return newShadeState();
    },
    idle(self, ctx) {
      const s = self.state;
      stepWaves(self, ctx);
      grounded(self);
      s.stage = 'idle';
      s.attack = '';
      s.line = null;
      faceNil(self, ctx, 0.25);
      if (!self.onGround) {
        play(self, 'leap');
        return;
      }
      const dx = Math.abs(ctx.player.x - self.x);
      const [near, far] = SHADE.stalk.keep;
      if (dx < near && !s.hopped && canStep(self, ctx, SHADE.halfW, (-self.facing) as 1 | -1)) {
        s.hopped = true;
        self.vx = -self.facing * SHADE.stalk.hop.vx;
        self.vy = SHADE.stalk.hop.vy;
        play(self, 'leap');
        vfx(ctx, 'hop', self.x, self.y, -self.facing);
        return;
      }
      if (dx > far && canStep(self, ctx, SHADE.halfW, self.facing)) {
        self.vx = self.facing * SHADE.stalk.run;
        play(self, 'run');
        return;
      }
      self.vx = 0;
      play(self, 'idle');
    },
    choose(self, phase, ctx) {
      const s = self.state;
      const dx = Math.abs(ctx.player.x - self.x);
      const ids = MOVES.map((m) => (phase >= 2 ? `${m}2` : m));
      const w = ids.map((id) => (id === s.last ? 0 : weightOf(base(id), dx)));
      let r = ctx.rng.next() * w.reduce((a, b) => a + b, 0);
      for (let i = 0; i < ids.length; i++) {
        r -= w[i]!;
        if (r < 0) return ids[i]!;
      }
      return ids.find((id) => id !== s.last)!;
    },
    attack(self, atk, stage, t, ctx) {
      const s = self.state;
      const id = base(atk.id);
      const two = id !== atk.id;
      stepWaves(self, ctx);
      if (!s.hidden && !s.aloft) self.gravity = 1;
      self.collides = true;
      s.stage = stage;
      s.attack = atk.id;
      if (stage === 'windup' && t === 0) {
        s.last = atk.id;
        s.hopped = false;
        s.hidden = false;
        s.aloft = false;
        s.k = 0;
        beat(ctx, 'tell', self.x, self.y - 2, id === 'sig' ? 2 : 1);
      }
      if (stage === 'windup' && t % 6 === 0 && !s.hidden) vfx(ctx, `charge.${id}`, self.x, self.y, packTick(self.facing, t));
      if (id === 'rend') rend(self, stage, t, ctx, two);
      else if (id === 'flurry') flurry(self, stage, t, ctx, two);
      else if (id === 'grasp') grasp(self, stage, t, ctx, two);
      else if (id === 'ambush') ambush(self, stage, t, ctx, two);
      else if (id === 'edge') edge(self, stage, t, ctx, two);
      else limbo(self, stage, t, ctx, two);
    },
    onPhase(self, phase, ctx) {
      const s = self.state;
      s.phase = phase >= 2 ? 2 : 1;
      clear(s);
      s.stage = 'idle';
      s.attack = '';
      grounded(self);
      if (!ctx.ground(Math.floor(self.x), Math.floor(self.y))) teleport(self, self.x, footAt(ctx, self.x, self.y - 0.1));
      self.vx = 0;
      beat(ctx, 'roar', self.x, self.y - 2, phase);
      vfx(ctx, 'phase', self.x, self.y, self.facing);
    },
    onHit(self, hit, ctx) {
      const s = self.state;
      // Sunk in the floor, or risen over the room for Limbo Lines (until he starts back down).
      if (s.hidden || (s.aloft && s.stage !== 'recover')) return 0;
      if (self.hp - hit.damage <= 0) {
        beat(ctx, 'defeat', self.x, self.y - 2, 2);
        clear(s);
        grounded(self);
      }
      return hit.damage;
    },
  };
}

type Anim = { frames: number; fps: number; loop?: boolean };
/** The clips `assets/court/gen/shade.ts` draws (keep in step), each also suffixed `2` (outlined) but the roar and the death. */
const CLIPS: Readonly<Record<string, Anim>> = {
  idle: { frames: 8, fps: 8 },
  run: { frames: 8, fps: 16 },
  crouch: { frames: 6, fps: 12, loop: false },
  lunge: { frames: 2, fps: 20 },
  rake: { frames: 6, fps: 36, loop: false },
  stance: { frames: 6, fps: 12, loop: false },
  slashA: { frames: 4, fps: 36, loop: false },
  slashB: { frames: 4, fps: 36, loop: false },
  graspWindup: { frames: 7, fps: 12, loop: false },
  grasp: { frames: 4, fps: 10 },
  sink: { frames: 8, fps: 30, loop: false },
  rise: { frames: 8, fps: 30, loop: false },
  dive: { frames: 2, fps: 16 },
  land: { frames: 5, fps: 14, loop: false },
  castWindup: { frames: 8, fps: 12, loop: false },
  cast: { frames: 4, fps: 10 },
  recover: { frames: 6, fps: 8, loop: false },
  leap: { frames: 4, fps: 14, loop: false },
  edgeWindup: { frames: 8, fps: 12, loop: false },
  cleave: { frames: 6, fps: 30, loop: false },
  heft: { frames: 4, fps: 16, loop: false },
};
export const SHADE_ANIMS: Readonly<Record<string, Anim>> = {
  ...CLIPS,
  ...Object.fromEntries(Object.entries(CLIPS).map(([k, v]) => [`${k}2`, v])),
  roar: { frames: 10, fps: 14, loop: false },
  death: { frames: 10, fps: 10, loop: false },
};

// ---------------------------------------------------------------------------------------------------------------
// His voice (P4-SFX, on the boss kit `../../core/bossKit.ts`): Nil's shadow, hollow and close. A square growl, a
// diminished chord (G, B flat, D flat) and the long hall of limbo; his blade rings high and thin.

const VOICE: BossVoice = { id: SHADE_ID, root: 98, chord: [0, 3, 6], growl: 'square', grit: 0.35, hall: 0.4, air: 3000 };

function shadeCues(): CueDef[] {
  const v = VOICE;
  const c = (event: string, layers: readonly CueLayer[], o: Partial<Omit<CueDef, 'id' | 'layers'>> = {}, trim = 1): CueDef => bossCue(v, event, layers, o, trim);
  const ring = semi(v.root * 16, 6);
  /** The machine's `.attack` lands on the same tick as each move's own first sound (the lunge, the plunge, the cleave): a breath out. */
  const release = (k = 1): CueLayer[] => [noise(v.air, 0.14, 0.13 * k, { q: 0.8, freqEnd: 800 }), tone('sine', v.root, 0.14, 0.19 * k, { freqEnd: v.root / 2 })];
  return withPhase2([
    // Tells (the glint at the end): the sprinter's crouch; the guard (two flicks); the arms raised (the plunge lands at 34
    // ticks); a breath in before he sinks (the vanish at 12); the void gathering as he rises; the Edge hoisted.
    c('rend.tell', glint(v, 0.45)),
    c('flurry.tell', [...glint(v, 0.45), noise(6000, 0.05, 0.05, { at: 0.1, q: 1.6, repeat: { times: 2, every: 0.13 } })]),
    c('grasp.tell', gather(v, 0.3)),
    c('ambush.tell', [noise(v.air, 0.12, 0.06, { attack: 0.08, q: 1, freqEnd: v.air * 1.6 }), tone('sine', v.root, 0.2, 0.08, { attack: 0.06, freqEnd: v.root / 2 })], {}, 1.8),
    c('sig.tell', conjure(v, 0.7)),
    c('edge.tell', [...glint(v, 0.5), tone('saw', v.root, 0.5, 0.04, { attack: 0.35, cutoff: 900, drive: 0.5 })]),
    ...(['rend', 'flurry', 'grasp', 'ambush', 'edge'] as const).map((m) => c(`${m}.attack`, release())),
    c('sig.attack', blast(v, 0.7)),
    // Moments.
    c('lunge', dash(v)),
    c('cut', swipe(v)),
    c('thrust', nick(v, 1.2)),
    c('mark', mark(v)),
    c('lift', [noise(500, 0.7, 0.09, { attack: 0.5, q: 0.6, freqEnd: 3600 }), tone('sine', v.root / 2, 0.8, 0.12, { attack: 0.3, freqEnd: v.root })]),
    c('touch', slam(v, 0.5)),
    c('plunge', slam(v, 0.85)),
    c('hand', [
      noise(5200, 0.03, 0.12, { q: 1 }),
      noise(700, 0.2, 0.12, { q: 0.8, freqEnd: 2600 }),
      tone(v.growl, v.root / 2, 0.2, 0.05, { cutoff: 800, freqEnd: v.root, drive: 0.4 }),
      tone('sine', v.root, 0.16, 0.14, { freqEnd: v.root / 2 }),
    ], { jitter: 0.1 }, 1.8),
    c('vanish', vanish(v)),
    c('eyes', [
      tone('sine', ring, 0.5, 0.03, { attack: 0.15, vibrato: [6, 30] }),
      tone('sine', semi(ring, 1), 0.5, 0.025, { attack: 0.15 }),
      noise(v.air * 1.5, 0.35, 0.03, { attack: 0.15, q: 2 }),
    ], { jitter: 0.02 }, 2),
    c('drop', [noise(3600, 0.3, 0.12, { attack: 0.04, q: 0.7, freqEnd: 600 }), tone('sine', v.root * 2, 0.3, 0.06, { freqEnd: v.root * 0.66 }), tone('triangle', ring, 0.18, 0.02)], {}, 2),
    c('land', slam(v, 1.1), { duck: [4, 0.25] }),
    // Limbo Lines: a low slab rumbles (jump it); a high one hisses overhead (stay down).
    c('bar', [
      tone(v.growl, v.root / 2, 0.9, 0.06, { attack: 0.05, cutoff: 600, cutoffEnd: 200, drive: 0.4 }),
      noise(260, 0.8, 0.14, { attack: 0.08, filter: 'lowpass', freqEnd: 120 }),
      tone('sine', v.root / 2, 0.7, 0.16, { attack: 0.03, freqEnd: v.root / 3 }),
    ], { jitter: 0.04 }),
    c('barHigh', [
      noise(2400, 0.8, 0.09, { attack: 0.08, q: 0.9, freqEnd: 5200 }),
      tone('triangle', ring, 0.8, 0.025, { attack: 0.1, vibrato: [9, 30] }),
      tone(v.growl, v.root * 2, 0.8, 0.04, { attack: 0.05, cutoff: 1800, cutoffEnd: 700 }),
    ], { jitter: 0.04 }, 1.5),
    // The Black Edge: the chop into the floor, then the crescent hissing away along it.
    c('cleave', [...swipe(v, 1.1), ...later(slam(v, 0.6), 0.03), noise(1800, 0.5, 0.07, { at: 0.08, q: 1.2, freqEnd: 700 })], { duck: [3, 0.25] }),
    roar(v),
    defeat(v),
    shatter(v),
  ], MOVES);
}

export const SHADE_CUES: readonly CueDef[] = shadeCues();

export const SHADE_BRAIN = makeShade();

export const SHADE_DEF: BossDef<ShadeState> = {
  id: SHADE_ID,
  name: 'The Shade',
  kind: 'court',
  hp: SHADE.hp,
  bar: 'modest',
  phases: [
    { at: 1, attacks: [...MOVES] },
    { at: 0.5, attacks: MOVES.map((m) => `${m}2`) },
  ],
  attacks: shadeAttacks(),
  contactDamage: 0,
  hitbox: SHADE.hitbox,
  // A number card's own clear pays the gold; a heart back for the fight.
  gold: 0,
  heal: 1,
  gap: SHADE.gap,
  brain: SHADE_BRAIN,
  view: {
    // `assets/court/grids/court-shade.grid.ts`: 96×64 frames, feet on the bottom row, facing right (Nil's rig, 1.5×).
    sheet: 'court-shade',
    anims: SHADE_ANIMS,
  },
};
