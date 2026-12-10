/**
 * The Queen of Thorns (`queen-of-thorns`, Q♦; the user, 2026-12-10: "the diamond and spade levels must be a human. the
 * diamond one must be a girl"): a young woman with one long red braid, a thorn circlet, a crimson cape, rose-gold and
 * steel light armour and twin rose-gold daggers. The assassin DNA is `queenKit.ts` (Dash Slash, Blade Flurry, Shadow
 * Step); her signature:
 * - **Thousand Thorns** (96-tick tell: she springs to the middle of the room and hangs there, daggers crossed). Three
 *   rose marks bloom on the ground: one under Nil, one 5 tiles to each side (each 3.2 tiles wide, the full height of the
 *   room). Then she blinks into each in turn, the farthest from Nil first, and it erupts in a storm of cuts. Answer: step
 *   into a gap between the marks (1.8 tiles wide) and stay there; hit her where she lands. Phase 2: a second volley
 *   blooms around wherever Nil stands after the first.
 * Pure: `ctx.rng` only (she uses none); the eruptions keep time on `ctx.tick`.
 */
import type { ActorContext, BossDef } from '../../../schema/index.ts';
import { faceNil } from '../../../sim/level/actorsKit.ts';
import { DIAMONDS } from '../../palettes.ts';
import { ARENA } from '../arenaSpec.ts';
import { beat } from '../beats.ts';
import { flyTo, makeQueen, QUEEN, QUEEN_ANIMS, queenAttacks, queenDef, teleport, worldAt, type QueenSpec, type Self, type Stage } from './queenKit.ts';

const rose = DIAMONDS.ramps['roseGold']!;
const foliage = DIAMONDS.ramps['foliage']!;

/** Her numbers (ticks at 120 Hz, tiles). The code owns them. */
export const THORNS = {
  /** Windup: a crouch, the spring at `spring` to the room's middle `hang` tiles above the floor (in `rise` ticks), the marks at `mark`. */
  spring: 16,
  rise: 24,
  hang: 7,
  mark: 44,
  /** The marks: one on Nil, one `spread` tiles to each side (inside the room), `half` tiles wide each side, floor to ceiling. */
  spread: 5,
  half: 1.6,
  /** A volley erupts `lead` ticks after its marks, farthest from Nil first, `every` apart, each cutting for `len` ticks. */
  lead: 52,
  every: 26,
  len: 12,
  /** Phase 2: the second volley marks at active tick `again`. */
  again: 84,
  damage: 1,
} as const;

const SIG = {
  active: THORNS.every * 2 + THORNS.len + 12,
  active2: THORNS.again + THORNS.lead + THORNS.every * 2 + THORNS.len + 12,
};

const FX = 'court.queen.d';
const ID = 'queen-of-thorns';

/** Three marks around Nil (shifted inward at a wall), each to erupt in turn from tick `at`, the farthest first. */
function markZones(self: Self, ctx: ActorContext, at: number, first: boolean): void {
  const T = THORNS;
  const lo = ARENA.minX + T.half;
  const hi = ARENA.maxX - T.half;
  const c = Math.max(lo, Math.min(hi, ctx.player.x));
  const xs = [c];
  for (const d of [-T.spread, T.spread, -2 * T.spread, 2 * T.spread]) if (xs.length < 3 && c + d >= lo && c + d <= hi) xs.push(c + d);
  xs.sort((a, b) => Math.abs(b - c) - Math.abs(a - c));
  xs.forEach((x, j) => self.state.haz.push({ x, y: ARENA.floorY, at: at + j * T.every, half: T.half, k: j }));
  ctx.emit({ kind: 'cue', id: `boss.${ID}.mark`, x: c, y: ARENA.floorY - 1 });
  beat(ctx, first ? 'decree' : 'tell', self.x, self.y - 3, first ? 2 : 1);
}

/** The marks: they bloom brighter as their eruption nears; then she blinks in and the column erupts. */
function stepZones(self: Self, ctx: ActorContext): void {
  const s = self.state;
  if (s.haz.length === 0) return;
  const T = THORNS;
  for (const z of s.haz) {
    const u = ctx.tick - z.at;
    if (u < 0) {
      if (-u % 6 === 0) ctx.emit({ kind: 'vfx', id: `${FX}.zone`, x: z.x, y: z.y, dir: 1 + Math.min(9, Math.floor(-u / 8)) });
      continue;
    }
    if (u === 0) {
      ctx.emit({ kind: 'vfx', id: `${FX}.streak`, x: self.x, y: self.y, dir: z.x - self.x || 1 });
      teleport(self, z.x, ARENA.floorY);
      self.facing = ctx.player.x >= z.x ? 1 : -1;
      s.k = 1;
      self.anim = z.k % 2 === 0 ? 'slash' : 'flurry';
      ctx.emit({ kind: 'vfx', id: `${FX}.thorns`, x: z.x, y: z.y, dir: self.facing });
      ctx.emit({ kind: 'cue', id: `boss.${ID}.thorns`, x: z.x, y: z.y - 2 });
      ctx.emit({ kind: 'shake', trauma: QUEEN.shake.cut * 1.5 });
      beat(ctx, 'strike', z.x, z.y - 3, 1);
    }
    if (u < T.len) {
      ctx.attackBox(self, worldAt(self, z.x - z.half, z.x + z.half, ARENA.ceilY, ARENA.floorY), T.damage);
      if (u % 3 === 0) ctx.emit({ kind: 'vfx', id: `${FX}.thornCut`, x: z.x, y: z.y, dir: self.facing * (1 + u) });
    } else z.half = 0;
  }
  if (s.haz.some((z) => z.half === 0)) s.haz = s.haz.filter((z) => z.half > 0);
}

function thousandThorns(self: Self, stage: Stage, t: number, ctx: ActorContext, two: boolean): void {
  const T = THORNS;
  const s = self.state;
  if (stage === 'windup') {
    if (t < T.spring) {
      self.vx = 0;
      self.anim = 'dashWindup';
      faceNil(self, ctx, 0.3);
      s.k = 0;
      return;
    }
    const hx = ARENA.centerX;
    const hy = ARENA.floorY - T.hang;
    const left = T.spring + T.rise - t;
    const d = Math.hypot(hx - self.x, hy - self.y);
    flyTo(self, hx, hy, left > 0 ? (d / left) * 120 : 60);
    self.anim = left > 0 ? 'leap' : 'cast';
    if (t === T.spring) ctx.emit({ kind: 'vfx', id: `${FX}.hop`, x: self.x, y: self.y, dir: self.facing });
    if (t === T.mark) markZones(self, ctx, ctx.tick + T.lead, true);
    return;
  }
  if (stage === 'recover') {
    self.vx = 0;
    self.anim = 'recover';
    return;
  }
  self.vx = 0;
  if (s.k !== 1) {
    // Still hanging over the room (the first eruption brings her down).
    self.gravity = 0;
    self.vy = 0;
    self.anim = 'cast';
  }
  if (two && t === T.again) {
    markZones(self, ctx, ctx.tick + T.lead, false);
    self.anim = 'cast';
    ctx.emit({ kind: 'vfx', id: `${FX}.ink`, x: self.x, y: self.y, dir: self.facing });
  }
}

const SPEC: QueenSpec = {
  id: ID,
  fx: FX,
  color: rose[1]!,
  sig: thousandThorns,
  tick: stepZones,
};

export const THORNS_BRAIN = makeQueen(SPEC);

export const QUEEN_THORNS_DEF: BossDef<ReturnType<typeof THORNS_BRAIN.init>> = {
  ...queenDef(ID, 'The Queen of Thorns'),
  attacks: queenAttacks(SIG),
  brain: THORNS_BRAIN,
  view: {
    // `assets/court/grids/court-queen-thorns.grid.ts`: 96×72 frames, feet on the bottom row, facing right.
    sheet: 'court-queen-thorns',
    anims: QUEEN_ANIMS,
    glow: { color: foliage[3]!, radius: 2, flicker: false },
    light: { color: rose[1]!, radius: 2.5, flicker: false },
  },
};
