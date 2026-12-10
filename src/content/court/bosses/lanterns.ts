/**
 * The Queen of Lanterns (`queen-of-lanterns`, Q♣; the user, 2026-12-10: "a very fast attacking assassin ... all must be
 * human or humanoid ... very slashy"): a tall veiled figure of wax and shadow in a hooded, tattered cloak, two cyan
 * lantern-flame eyes in the hood, a lantern-sickle in each hand. The assassin DNA is `queenKit.ts` (Dash Slash, Blade
 * Flurry, Shadow Step); her signature:
 * - **Lights Out** (96-tick tell: the lanterns gutter, then every light in the room dies; Nil's own light shrinks to
 *   1.75 tiles). In the dark she strikes three times (phase 2: four, faster): each strike, an amber lantern flare kindles
 *   on the ground where Nil stands, and 0.37 s later (phase 2: 0.32 s) she flashes in on it and cuts across it. Answer:
 *   see the flare, leave it; hit her in the moment she shows, or wait for the lights. Her eyes and the flares are the
 *   only light (the flares are effects above the dark).
 * Pure: `ctx.rng` only (she uses none).
 */
import type { ActorContext, BossDef } from '../../../schema/index.ts';
import { CLUBS } from '../../palettes.ts';
import { beat } from '../beats.ts';
import { footAt, makeQueen, QUEEN, QUEEN_ANIMS, queenAttacks, queenDef, teleport, worldAt, type QueenSpec, type Self, type Stage } from './queenKit.ts';
import { clampX } from './kingKit.ts';

const biolume = CLUBS.ramps['biolume']!;
const amber = CLUBS.ramps['amber']!;

/** Her numbers (ticks at 120 Hz, tiles). The code owns them. */
export const LANTERNS = {
  /** Windup tick when the lights die; they stay dead through the active and `tail` ticks of the recovery. */
  dark: 78,
  tail: 30,
  /** Nil's own light radius in the dark (tiles). */
  nil: 1.75,
  /** The strikes (phase 1 / phase 2): one every `every` ticks of the active, `count` of them; each cuts `lead` ticks after its flare. */
  every: [60, 48] as const,
  count: [3, 4] as const,
  lead: [44, 38] as const,
  /** A strike's cut: `half` tiles either side of the flare, `tall` tiles up from its ground, for `len` ticks. */
  half: 1.7,
  tall: 3.2,
  len: 8,
  /** She melts away again `fade` ticks after she cuts. */
  fade: 14,
} as const;

const SIG = {
  active: LANTERNS.every[0] * LANTERNS.count[0] + 12,
  active2: LANTERNS.every[1] * LANTERNS.count[1] + 12,
};

const FX = 'court.queen.c';
const ID = 'queen-of-lanterns';

function lightsOut(self: Self, stage: Stage, t: number, ctx: ActorContext, two: boolean): void {
  const L = LANTERNS;
  const s = self.state;
  const i = two ? 1 : 0;
  self.vx = 0;
  if (stage === 'windup') {
    self.anim = t < 64 ? 'castWindup' : 'cast';
    if (t % 8 === 0) ctx.emit({ kind: 'vfx', id: `${FX}.gutter`, x: self.x, y: self.y, dir: self.facing * (1 + t) });
    if (t === L.dark) {
      const ticks = (two ? SIG.active2 : SIG.active) + (QUEEN.sig.windup - L.dark) + L.tail;
      ctx.emit({ kind: 'lightsOut', ticks });
      ctx.emit({ kind: 'playerLight', radius: L.nil, ticks });
      ctx.emit({ kind: 'vfx', id: `${FX}.dark`, x: self.x, y: self.y, dir: self.facing });
      ctx.emit({ kind: 'cue', id: `boss.${ID}.dark`, x: self.x, y: self.y - 2 });
      beat(ctx, 'decree', self.x, self.y - 3, 2);
    }
    return;
  }
  if (stage === 'recover') {
    s.hidden = false;
    self.anim = 'recover';
    return;
  }
  const every = L.every[i];
  const lead = L.lead[i];
  const k = Math.floor(t / every);
  const u = t % every;
  if (k >= L.count[i]) {
    // The last strike done: she stands, spent, where it landed.
    s.hidden = false;
    self.anim = 'recover';
    return;
  }
  if (u === 0) {
    // A flare kindles where Nil stands; she melts away.
    if (!s.hidden) ctx.emit({ kind: 'vfx', id: `${FX}.vanish`, x: self.x, y: self.y, dir: self.facing });
    s.hidden = true;
    s.tx = clampX(ctx.player.x, 1.4);
    s.ty = footAt(ctx, s.tx, ctx.player.y);
    ctx.emit({ kind: 'cue', id: `boss.${ID}.flare`, x: s.tx, y: s.ty - 1 });
  }
  if (u < lead) {
    self.anim = 'vanish';
    if (u % 4 === 0) ctx.emit({ kind: 'vfx', id: `${FX}.flare`, x: s.tx, y: s.ty, dir: 1 + Math.floor((u / lead) * 8) });
    return;
  }
  if (u === lead) {
    // She flashes in on the flare, facing Nil, and cuts across it.
    teleport(self, s.tx, s.ty);
    self.facing = ctx.player.x >= s.tx ? 1 : -1;
    s.hidden = false;
    ctx.emit({ kind: 'vfx', id: `${FX}.appear`, x: self.x, y: self.y, dir: self.facing });
    ctx.emit({ kind: 'vfx', id: `${FX}.cut`, x: self.x, y: self.y, dir: self.facing * 9 });
    ctx.emit({ kind: 'cue', id: `boss.${ID}.cut`, x: self.x, y: self.y - 2 });
    ctx.emit({ kind: 'shake', trauma: QUEEN.shake.cut });
    beat(ctx, 'strike', self.x, self.y - 2, 1);
  }
  if (u < lead + L.len) ctx.attackBox(self, worldAt(self, s.tx - L.half, s.tx + L.half, s.ty - L.tall, s.ty + 0.2), 1);
  self.anim = 'slash';
  if (u === lead + L.fade && k < L.count[i] - 1) {
    s.hidden = true;
    ctx.emit({ kind: 'vfx', id: `${FX}.vanish`, x: self.x, y: self.y, dir: self.facing });
  }
  if (s.hidden) self.anim = 'vanish';
}

const SPEC: QueenSpec = {
  id: ID,
  fx: FX,
  color: biolume[0]!,
  sig: lightsOut,
};

export const LANTERNS_BRAIN = makeQueen(SPEC);

export const QUEEN_LANTERNS_DEF: BossDef<ReturnType<typeof LANTERNS_BRAIN.init>> = {
  ...queenDef(ID, 'The Queen of Lanterns'),
  attacks: queenAttacks(SIG),
  brain: LANTERNS_BRAIN,
  view: {
    // `assets/court/grids/court-queen-lanterns.grid.ts`: 96×72 frames, feet on the bottom row, facing right.
    sheet: 'court-queen-lanterns',
    anims: QUEEN_ANIMS,
    glow: { color: biolume[1]!, radius: 2, flicker: true },
    light: { color: amber[1]!, radius: 2.5, flicker: true },
  },
};
