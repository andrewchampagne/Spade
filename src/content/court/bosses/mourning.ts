/**
 * The Queen of Mourning (`queen-of-mourning`, Q♠; the user, 2026-12-10: "the diamond and spade levels must be a human"):
 * a human woman in a black mourning gown, a long black veil trailing behind her, pale skin and silver-white hair, one
 * long curved single-edged black blade, violet accents. The assassin DNA is `queenKit.ts` (Dash Slash, Blade Flurry,
 * Shadow Step); her signature:
 * - **Crescent Requiem** (96-tick tell: she rises tall, the blade raised, ink gathering on it). She cuts three ink
 *   crescents along the ground toward Nil (phase 2: five, faster), alternating LOW (along the ground, 1.4 tiles tall)
 *   and HIGH (1.9–3.3 tiles up: over a standing Nil's head), low first. Before each swing a glint shows at the height
 *   the crescent will fly. Answer: jump the low ones, stay on the ground under the high ones; punish her spent pose.
 * Pure: `ctx.rng` only (she uses none).
 */
import type { ActorContext, BossDef } from '../../../schema/index.ts';
import { faceNil } from '../../../sim/level/actorsKit.ts';
import { SPADES } from '../../palettes.ts';
import { beat } from '../beats.ts';
import { makeQueen, QUEEN, QUEEN_ANIMS, queenAttacks, queenDef, worldAt, type QueenSpec, type Self, type Stage } from './queenKit.ts';

const violet = SPADES.ramps['violet']!;
const pearl = SPADES.ramps['pearl']!;

/** Her numbers (ticks at 120 Hz, tiles, tiles/s). The code owns them. */
export const MOURNING = {
  /** Launch ticks on the active clock (phase 1 / phase 2); even swings are low, odd swings high. */
  at: [[0, 40, 80], [0, 32, 64, 96, 128]] as const,
  speed: [13, 15] as const,
  /** A crescent's centre line above the launch feet (low / high) and its half height and half width. */
  low: 0.7,
  high: 2.6,
  halfH: 0.7,
  half: 0.75,
  /** The glint at the coming crescent's height shows `aim` ticks before its swing. */
  aim: 18,
  life: 300,
  damage: 1,
} as const;

const SIG = { active: MOURNING.at[0][2] + 16, active2: MOURNING.at[1][4] + 16 };

const FX = 'court.queen.s';
const ID = 'queen-of-mourning';

function requiem(self: Self, stage: Stage, t: number, ctx: ActorContext, two: boolean): void {
  const M = MOURNING;
  const s = self.state;
  const list: readonly number[] = M.at[two ? 1 : 0];
  self.vx = 0;
  /** A swing's glint at the height its crescent will fly (j even: low). */
  const aim = (j: number): void => {
    faceNil(self, ctx, 0.3);
    const h = j % 2 === 0 ? M.low : M.high;
    ctx.emit({ kind: 'vfx', id: `${FX}.aim`, x: self.x + self.facing * 1.4, y: self.y - h, dir: self.facing * (j % 2 === 0 ? 1 : 2) });
    ctx.emit({ kind: 'cue', id: `boss.${ID}.mark`, x: self.x, y: self.y - h });
  };
  if (stage === 'windup') {
    self.anim = t < 64 ? 'castWindup' : 'cast';
    if (t < 72) faceNil(self, ctx, 0.3);
    if (t % 6 === 0) ctx.emit({ kind: 'vfx', id: `${FX}.ink`, x: self.x, y: self.y, dir: self.facing * (1 + t) });
    if (t === 48) beat(ctx, 'decree', self.x, self.y - 3, 2);
    if (t === QUEEN.sig.windup - M.aim) aim(0);
    return;
  }
  if (stage === 'recover') {
    self.anim = 'recover';
    return;
  }
  list.forEach((at, j) => {
    if (j > 0 && t === at - M.aim) aim(j);
    if (t !== at) return;
    const high = j % 2 === 1;
    s.haz.push({ x: self.x + self.facing * 1.2, y: self.y - (high ? M.high : M.low), at: 0, half: M.half, k: self.facing * M.speed[two ? 1 : 0] });
    self.anim = high ? 'throw' : 'slash';
    ctx.emit({ kind: 'vfx', id: `${FX}.cut`, x: self.x, y: self.y, dir: self.facing * (high ? 8 : 7) });
    ctx.emit({ kind: 'cue', id: `boss.${ID}.crescent`, x: self.x, y: self.y - 2 });
    ctx.emit({ kind: 'shake', trauma: QUEEN.shake.cut });
    beat(ctx, 'strike', self.x + self.facing * 2, self.y - 2, 1);
  });
}

/** The crescents in flight: each races along at its speed until a wall, hurting in its box. */
function stepCrescents(self: Self, ctx: ActorContext): void {
  const s = self.state;
  if (s.haz.length === 0) return;
  const M = MOURNING;
  for (const h of s.haz) {
    const dir = h.k > 0 ? 1 : -1;
    h.x += h.k / 120;
    h.at++;
    const ahead = h.x + dir * 0.8;
    if (h.at > M.life || ctx.solid(Math.floor(ahead), Math.floor(h.y))) {
      ctx.emit({ kind: 'vfx', id: `${FX}.crescentEnd`, x: h.x, y: h.y, dir });
      h.half = 0;
      continue;
    }
    ctx.attackBox(self, worldAt(self, h.x - h.half, h.x + h.half, h.y - M.halfH, h.y + M.halfH), M.damage);
    if (h.at % 2 === 0) ctx.emit({ kind: 'vfx', id: `${FX}.crescent`, x: h.x, y: h.y, dir });
  }
  if (s.haz.some((h) => h.half === 0)) s.haz = s.haz.filter((h) => h.half > 0);
}

const SPEC: QueenSpec = {
  id: ID,
  fx: FX,
  color: violet[1]!,
  sig: requiem,
  tick: stepCrescents,
};

export const MOURNING_BRAIN = makeQueen(SPEC);

export const QUEEN_MOURNING_DEF: BossDef<ReturnType<typeof MOURNING_BRAIN.init>> = {
  ...queenDef(ID, 'The Queen of Mourning'),
  attacks: queenAttacks(SIG),
  brain: MOURNING_BRAIN,
  view: {
    // `assets/court/grids/court-queen-mourning.grid.ts`: 96×72 frames, feet on the bottom row, facing right.
    sheet: 'court-queen-mourning',
    anims: QUEEN_ANIMS,
    glow: { color: violet[1]!, radius: 2, flicker: false },
    light: { color: pearl[2]!, radius: 2.5, flicker: false },
  },
};
