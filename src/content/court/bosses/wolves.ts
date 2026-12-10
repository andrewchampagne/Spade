/**
 * The Queen of Wolves (`queen-of-wolves`, Q♥; the user, 2026-12-10: "all must be human or humanoid"): a humanoid wolf
 * huntress of the Heartwood (warm world, cool creatures): teal fur, a snow-white mane, ember eyes and ember markings, a
 * bone crown between her wolf ears, a tail, a curved claw-blade strapped along each forearm. The assassin DNA is
 * `queenKit.ts` (Dash Slash, Blade Flurry, Shadow Step); her signature:
 * - **Moonlit Pounce** (96-tick tell: she throws her head back and howls). She springs high beside Nil, hangs coiled in
 *   the air, an ember line locks from her to the ground where he stands, and she pounces down it, claws first, and rakes
 *   the ground where she lands; three times (phase 2: four, quicker), alternating sides. Answer: when the line locks, run
 *   out of its end; hit her as she lands (she stays low on all fours for a beat).
 * Pure: `ctx.rng` only (she uses none).
 */
import type { ActorContext, BossDef } from '../../../schema/index.ts';
import { faceNil } from '../../../sim/level/actorsKit.ts';
import { HEARTS } from '../../palettes.ts';
import { ARENA } from '../arenaSpec.ts';
import { beat } from '../beats.ts';
import { clampX } from './kingKit.ts';
import { flyTo, footAt, makeQueen, QUEEN, QUEEN_ANIMS, queenAttacks, queenDef, teleport, worldAt, type QueenSpec, type Self, type Stage } from './queenKit.ts';

const ember = HEARTS.ramps['ember']!;
const teal = HEARTS.ramps['teal']!;

/** Her numbers (ticks at 120 Hz, tiles). The code owns them. */
export const WOLVES = {
  /** The windup's howl (a decree beat) at this tick. */
  howl: 30,
  /**
   * One pounce on its own clock (phase 1 / phase 2): she springs for `up` ticks to a point `high` tiles above the floor
   * and `side` tiles beside Nil (alternating sides), the line locks and holds `aim` ticks, the pounce takes `fall` ticks
   * to the locked spot, then she stays low for `land` ticks. `count` pounces.
   */
  up: [26, 24] as const,
  aim: [32, 26] as const,
  fall: [20, 18] as const,
  land: [14, 12] as const,
  count: [3, 4] as const,
  high: 7,
  side: 6,
  /** The pounce's body box (half width, height) and the landing rake (half width, height, ticks). */
  body: [0.9, 1.8] as const,
  rake: [1.5, 1.6, 6] as const,
  damage: 1,
} as const;

const cycle = (i: 0 | 1): number => WOLVES.up[i] + WOLVES.aim[i] + WOLVES.fall[i] + WOLVES.land[i];
const SIG = { active: cycle(0) * WOLVES.count[0], active2: cycle(1) * WOLVES.count[1] };

const FX = 'court.queen.h';
const ID = 'queen-of-wolves';

/** The ember line from her to the landing spot: a dot every ~1.2 tiles. */
function aimLine(self: Self, ctx: ActorContext): void {
  const s = self.state;
  const n = Math.max(2, Math.ceil(Math.hypot(s.tx - self.x, s.ty - self.y) / 1.2));
  for (let j = 1; j <= n; j++) {
    const f = j / n;
    ctx.emit({ kind: 'vfx', id: `${FX}.aim`, x: self.x + (s.tx - self.x) * f, y: self.y - 0.8 + (s.ty - self.y + 0.8) * f, dir: j === n ? 2 : 1 });
  }
}

function moonlitPounce(self: Self, stage: Stage, t: number, ctx: ActorContext, two: boolean): void {
  const W = WOLVES;
  const s = self.state;
  const i = two ? 1 : 0;
  if (stage === 'windup') {
    self.vx = 0;
    faceNil(self, ctx, 0.3);
    self.anim = t < 64 ? 'castWindup' : 'cast';
    if (t === W.howl) {
      ctx.emit({ kind: 'vfx', id: `${FX}.howl`, x: self.x, y: self.y, dir: self.facing });
      ctx.emit({ kind: 'cue', id: `boss.${ID}.howl`, x: self.x, y: self.y - 2 });
      beat(ctx, 'decree', self.x, self.y - 3, 2);
    }
    return;
  }
  if (stage === 'recover') {
    self.vx = 0;
    self.anim = 'recover';
    return;
  }
  const up = W.up[i];
  const aim = W.aim[i];
  const fall = W.fall[i];
  const k = Math.floor(t / cycle(i));
  const u = t % cycle(i);
  if (k >= W.count[i]) {
    self.vx = 0;
    self.anim = 'land';
    return;
  }
  if (u === 0) {
    // The spring: high beside Nil, the first toward the room's wider side, then alternating.
    const wide: 1 | -1 = ctx.player.x < ARENA.centerX ? 1 : -1;
    s.tx = clampX(ctx.player.x + (k % 2 === 0 ? wide : -wide) * W.side, 1.5);
    s.ty = ARENA.floorY - W.high;
    ctx.emit({ kind: 'vfx', id: `${FX}.hop`, x: self.x, y: self.y, dir: s.tx >= self.x ? 1 : -1 });
  }
  if (u < up) {
    const left = up - u;
    flyTo(self, s.tx, s.ty, (Math.hypot(s.tx - self.x, s.ty - self.y) / left) * 120);
    self.facing = ctx.player.x >= self.x ? 1 : -1;
    self.anim = 'leap';
    return;
  }
  if (u < up + aim) {
    // Coiled in the air; the line locks on her first tick here.
    self.gravity = 0;
    self.vx = 0;
    self.vy = 0;
    self.anim = 'dashWindup';
    if (u === up) {
      s.tx = clampX(ctx.player.x, 1.2);
      s.ty = footAt(ctx, s.tx, ctx.player.y);
      self.facing = s.tx >= self.x ? 1 : -1;
      ctx.emit({ kind: 'cue', id: `boss.${ID}.mark`, x: s.tx, y: s.ty - 1 });
      beat(ctx, 'tell', self.x, self.y - 2, 1);
    }
    if ((u - up) % 10 === 0) aimLine(self, ctx);
    if ((u - up) % 4 === 0) ctx.emit({ kind: 'vfx', id: `${FX}.mark`, x: s.tx, y: s.ty, dir: 1 });
    return;
  }
  if (u < up + aim + fall) {
    const v = u - up - aim;
    flyTo(self, s.tx, s.ty, (Math.hypot(s.tx - self.x, s.ty - self.y) / (fall - v)) * 120);
    self.anim = 'dive';
    if (v === 0) {
      ctx.emit({ kind: 'vfx', id: `${FX}.go`, x: self.x, y: self.y, dir: self.facing });
      ctx.emit({ kind: 'cue', id: `boss.${ID}.pounce`, x: self.x, y: self.y - 1 });
    }
    ctx.attackBox(self, worldAt(self, self.x - W.body[0], self.x + W.body[0], self.y - W.body[1], self.y), W.damage);
    if (v % 2 === 0) ctx.emit({ kind: 'vfx', id: `${FX}.trail`, x: self.x, y: self.y, dir: self.facing * s.phase });
    return;
  }
  // Landed: the rake, then low on all fours.
  const v = u - up - aim - fall;
  self.vx = 0;
  if (v === 0) {
    teleport(self, s.tx, s.ty);
    ctx.emit({ kind: 'vfx', id: `${FX}.land`, x: s.tx, y: s.ty, dir: self.facing });
    ctx.emit({ kind: 'vfx', id: `${FX}.cut`, x: s.tx, y: s.ty, dir: self.facing * 4 });
    ctx.emit({ kind: 'cue', id: `boss.${ID}.cut`, x: s.tx, y: s.ty - 1 });
    ctx.emit({ kind: 'shake', trauma: QUEEN.shake.land });
    beat(ctx, 'strike', s.tx, s.ty - 1, 1);
  }
  if (v < W.rake[2]) ctx.attackBox(self, worldAt(self, s.tx - W.rake[0], s.tx + W.rake[0], s.ty - W.rake[1], s.ty + 0.2), W.damage);
  self.anim = 'land';
}

const SPEC: QueenSpec = {
  id: ID,
  fx: FX,
  color: ember[1]!,
  sig: moonlitPounce,
};

export const WOLVES_BRAIN = makeQueen(SPEC);

export const QUEEN_WOLVES_DEF: BossDef<ReturnType<typeof WOLVES_BRAIN.init>> = {
  ...queenDef(ID, 'The Queen of Wolves'),
  attacks: queenAttacks(SIG),
  brain: WOLVES_BRAIN,
  view: {
    // `assets/court/grids/court-queen-wolf.grid.ts`: 96×72 frames, feet on the bottom row, facing right.
    sheet: 'court-queen-wolf',
    anims: QUEEN_ANIMS,
    glow: { color: ember[0]!, radius: 2, flicker: true },
    light: { color: teal[2]!, radius: 2.5, flicker: false },
  },
};
