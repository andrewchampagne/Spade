/**
 * The Heartwood King (`heartwood-king`, K♥; the user, 2026-12-10: "also make the king for hearts"; 2026-12-11: "make
 * him a ghastly circular being, kindof like the heart of the wild, and his attacks are mystical but similar to what his
 * attacks currently are"): the heart of the wild. A floating orb, a cage of woven briar rimmed in teal ghost-light, a
 * great heart beating through its open front, two eyes glaring above it, a crown of gold leaves and antlers waking into
 * light, a broken halo, ghostly roots trailing beneath (`assets/court/grids/court-king-heartwood.grid.ts`). He floats;
 * motes of light rise off him (`court.heartwood.aura`). The Sovereign DNA is `kingKit.ts` (armoured front, crown pogo
 * ×1.5, slam, cleave, decree, phase 2's harder variants); this file is his signature, the same moves cast as magic:
 * - **Root Fist** (his slam, 84-tick tell): an arm of roots grows from the cage, rises with a fist of knotted wood, and
 *   smashes the earth 3 tiles ahead; the shared shockwave both ways (roots and leaves in the VFX). Answer: jump the
 *   1-tile wave, stay out of the crush. Rooted 1.5 s: guard open. Phase 2: the Double Slam.
 * - **Thorn Lash** (his Overhead Cleave, 78): thorn whips coil back over him, then lash through an arc in front, high
 *   to low (4.6 tiles of reach). Answer: back out of reach, or get behind him. Phase 2: the Backhand (he turns and
 *   lashes again).
 * - **Royal Decree: the Wild Hunt** (96, the cage opens and the heart calls): ember wolf-spirits race along the floor from the room's
 *   walls, each 1 tile tall, like a shockwave (1 heart). Each spirit's wall glows for `lead` ticks before it runs. Answer:
 *   jump each one; his guard is open while he catches his breath (the recovery), so punish between spirits. Phase 1: two
 *   from the wall farther from Nil, staggered; phase 2: four, alternating sides, faster.
 * - **Phase 2 (50%): the Grove Burns.** The roar sets the canopy alight (the room view's fire mood); every few seconds a
 *   burning bough creaks over the column where Nil stands (a 0.65 s creak, leaves and embers trickling onto a floor
 *   marker), then crashes down, ceiling to floor (1 heart). No bough is marked during the Wild Hunt. No terrain changes.
 * Pure: `ctx.rng` only.
 */
import type { ActorContext, AttackDef, BossDef } from '../../../schema/index.ts';
import { HEARTS } from '../../palettes.ts';
import { ARENA } from '../arenaSpec.ts';
import { beat } from '../beats.ts';
import { boxAt, ceilingAt, clampX, commonAttacks, DECREE_ANIMS, KING, kingAnims, kingDef, kingPhases, makeKing, worldBox, type KingSpec, type Self } from './kingKit.ts';

const ember = HEARTS.ramps['ember']!;
const teal = HEARTS.ramps['teal']!;

/** His numbers (ticks at 120 Hz, tiles, tiles/s). The code owns them once written. */
export const HEARTWOOD = {
  /** The slam lands where the root fist meets the floor (tiles ahead of him). */
  slamAhead: 3,
  /** The thorn lash's three boxes (tiles from his centre, in front; y from his feet, up negative), one per 4 ticks from tick 8. */
  sweep: [{ a: 0.6, b: 4.2, y0: -6.4, y1: -3.6 }, { a: 1.0, b: 4.6, y0: -4.6, y1: -1.8 }, { a: 1.0, b: 4.4, y0: -2.8, y1: 0.1 }] as const,
  /**
   * The Wild Hunt: at windup tick `mark` the spirits are called; each starts its run at a decree-clock tick (`runs`, phase 1 /
   * phase 2; the windup is ticks 0–95, the active from 96), its wall glowing `lead` ticks before. A spirit is `half` × 2 wide,
   * `tall` tiles tall, runs at `speed` (phase 1 / 2) to the far wall. The decree's `active` lasts past the last start.
   */
  hunt: { mark: 30, lead: 60, runs: [[96, 156], [96, 136, 176, 216]] as const, speed: [15, 17] as const, half: 0.75, tall: 1, damage: 1, active: [84, 144] as const },
  /**
   * The Grove Burns (phase 2): the first bough is marked `first` ticks after the roar, then one `every` ticks after the last
   * crash; each creaks `lead` ticks over Nil's column, then crashes (ceiling to floor, `half` wide each side) for `hold` ticks.
   */
  bough: { first: 150, every: 300, lead: 78, hold: 10, half: 1.1, damage: 1, dust: 6 },
} as const;

const ATTACKS: Record<string, AttackDef> = commonAttacks({ active: HEARTWOOD.hunt.active[0], active2: HEARTWOOD.hunt.active[1] });

/** The Wild Hunt's spirits live in `cols`: `x` the spirit's x, `at` its run's start (decree clock), `k` = direction × speed; `half` 0 = done. */
function stepSpirits(self: Self, ctx: ActorContext): void {
  const s = self.state;
  if (s.cols.length === 0) return;
  s.n++;
  const H = HEARTWOOD.hunt;
  const y = ARENA.floorY;
  for (const c of s.cols) {
    const k = s.n - c.at;
    const dir: 1 | -1 = c.k > 0 ? 1 : -1;
    if (k < 0) {
      // The wall glows where the spirit will burst out (the telegraph), brighter as its run nears.
      if (k === -H.lead) ctx.emit({ kind: 'light', x: c.x, y: y - 1, radius: 3, ticks: H.lead, color: ember[0]! });
      if (k >= -H.lead && (k + H.lead) % 6 === 0) ctx.emit({ kind: 'vfx', id: 'court.heartwood.howl', x: c.x, y, dir: dir * (1 - k) });
      continue;
    }
    if (k === 0) {
      ctx.emit({ kind: 'cue', id: 'boss.heartwood-king.spirit', x: c.x, y: y - 1 });
      ctx.emit({ kind: 'vfx', id: 'court.heartwood.loose', x: c.x, y, dir });
    }
    c.x += c.k / 120;
    const ahead = c.x + dir * 0.8;
    if (ahead <= ARENA.minX || ahead >= ARENA.maxX || ctx.solid(Math.floor(ahead), Math.floor(y - 0.5))) {
      ctx.emit({ kind: 'vfx', id: 'court.heartwood.spiritEnd', x: c.x, y, dir });
      c.half = 0;
      continue;
    }
    ctx.attackBox(self, boxAt(self, c.x, y - H.tall / 2, c.half, H.tall / 2), H.damage);
    if (k % 2 === 0) ctx.emit({ kind: 'vfx', id: 'court.heartwood.spirit', x: c.x, y, dir });
  }
  if (s.cols.some((c) => c.half === 0)) s.cols = s.cols.filter((c) => c.half > 0);
}

/** The Grove Burns (phase 2): `charge` is the bough's clock: `x0` the marked column (NaN = none), `x1` its crash (or the next mark's) tick, `t` the clock. */
function stepBoughs(self: Self, ctx: ActorContext): void {
  const s = self.state;
  if (s.phase < 2) return;
  const B = HEARTWOOD.bough;
  const g = s.charge;
  g.t++;
  if (Number.isNaN(g.x0)) {
    if (g.t >= g.x1 && !s.attack.startsWith('decree')) {
      g.x0 = clampX(ctx.player.x, 2);
      g.x1 = g.t + B.lead;
      ctx.emit({ kind: 'cue', id: 'boss.heartwood-king.creak', x: g.x0, y: ARENA.ceilY + 1 });
    }
    return;
  }
  const k = g.t - g.x1;
  if (k < 0 && g.t % B.dust === 0) {
    ctx.emit({ kind: 'vfx', id: 'court.heartwood.creak', x: g.x0, y: ARENA.floorY, dir: -k });
    ctx.emit({ kind: 'vfx', id: 'court.heartwood.trickle', x: g.x0, y: ceilingAt(ctx, g.x0), dir: -k });
  }
  if (k === 0) {
    ctx.emit({ kind: 'vfx', id: 'court.heartwood.bough', x: g.x0, y: ARENA.floorY, dir: B.half });
    ctx.emit({ kind: 'cue', id: 'boss.heartwood-king.bough', x: g.x0, y: ARENA.floorY - 1 });
    ctx.emit({ kind: 'shake', trauma: KING.shake.small });
    ctx.emit({ kind: 'light', x: g.x0, y: ARENA.floorY - 2, radius: 4, ticks: 30, color: ember[1]! });
    beat(ctx, 'strike', g.x0, ARENA.floorY - 1, 1);
  }
  if (k >= 0 && k < B.hold) ctx.attackBox(self, worldBox(self, g.x0 - self.x - B.half, g.x0 - self.x + B.half, ARENA.ceilY - self.y, 0), B.damage);
  if (k >= B.hold) {
    g.x0 = NaN;
    g.x1 = g.t + B.every;
  }
}

const SPEC: KingSpec = {
  fx: 'court.heartwood',
  id: 'heartwood-king',
  slamAhead: HEARTWOOD.slamAhead,
  cleaveTo: 20,

  // The thorn lash: high, then level, then low, in front of him.
  cleaveHit(self, ctx, t) {
    const S = HEARTWOOD.sweep[Math.min(2, Math.floor((t - 8) / 4))]!;
    const f = self.facing;
    ctx.attackBox(self, worldBox(self, f > 0 ? S.a : -S.b, f > 0 ? S.b : -S.a, S.y0, S.y1), KING.cleave.damage);
    if (t % 2 === 0) ctx.emit({ kind: 'vfx', id: 'court.heartwood.sweep', x: self.x, y: self.y, dir: f * (1 + t) });
  },

  tick(self, ctx) {
    stepSpirits(self, ctx);
    stepBoughs(self, ctx);
    // His breath: motes of spirit-light rise off him (phase 2: embers); the view draws them.
    if (ctx.tick % 9 === 0) ctx.emit({ kind: 'vfx', id: 'court.heartwood.aura', x: self.x, y: self.y, dir: self.state.phase >= 2 ? 2 : 1 });
  },

  slamImpact(self, ctx, x) {
    ctx.emit({ kind: 'vfx', id: 'court.heartwood.roots', x, y: self.y, dir: self.facing });
  },

  // The Wild Hunt. Windup: he rises and his cage opens, the heart swelling; at `mark` the spirits are called to their
  // walls (the far wall from Nil; phase 2 alternates). Active: he holds the call while they run; the recovery is spent.
  decree(self, atk, stage, t, ctx) {
    const s = self.state;
    const H = HEARTWOOD.hunt;
    const ph = atk.id === 'decree2' ? 1 : 0;
    // `s.n` is the decree's clock (the spirits' `at` are on it); `stepSpirits` carries it on after the decree.
    s.n = stage === 'windup' ? t : atk.windup + t;
    if (stage === 'windup') {
      if (t === 0) {
        s.cols = [];
        beat(ctx, 'decree', self.x, self.y - 5, 2);
      }
      if (t === H.mark) {
        // The far wall's side (+1 = the right wall): the first spirit gives the longest read along the floor.
        const far: 1 | -1 = ctx.player.x < ARENA.centerX ? 1 : -1;
        H.runs[ph].forEach((at, i) => {
          const side = ph === 1 && i % 2 === 1 ? -far : far;
          s.cols.push({ x: side > 0 ? ARENA.maxX - 0.5 : ARENA.minX + 0.5, at, half: H.half, k: -side * H.speed[ph] });
        });
        ctx.emit({ kind: 'vfx', id: 'court.heartwood.horn', x: self.x, y: self.y, dir: self.facing });
        beat(ctx, 'strike', self.x, self.y - 5, 1);
      }
      return;
    }
    if (t === 0) {
      beat(ctx, 'strike', self.x, self.y - 4, 2);
      ctx.emit({ kind: 'shake', trauma: KING.shake.cleave });
    }
    if (t % 8 === 0) ctx.emit({ kind: 'vfx', id: 'court.heartwood.decree', x: self.x, y: self.y, dir: self.facing * (1 + t) });
  },

  extra: {},

  // The roar: the wild wakes burning (the antlers, the roots' tips, the heart), the canopy burns (the room's mood), and the boughs start to fall.
  onPhase(self, phase, ctx) {
    self.state.charge = { x0: NaN, x1: HEARTWOOD.bough.first, t: 0 };
    ctx.emit({ kind: 'vfx', id: 'court.heartwood.phase', x: self.x, y: self.y, dir: phase });
    ctx.emit({ kind: 'light', x: self.x, y: self.y - 6, radius: 5, ticks: 90, color: ember[0]! });
  },

  // The killing blow: no bough falls after it (the Grove changed no terrain, so the gate's way is clear).
  onDefeat(self) {
    self.state.charge = { x0: NaN, x1: Infinity, t: 0 };
  },
};

export const HEARTWOOD_BRAIN = makeKing(SPEC);

export const HEARTWOOD_KING_DEF: BossDef<ReturnType<typeof HEARTWOOD_BRAIN.init>> = {
  ...kingDef('heartwood-king', 'The Heartwood King'),
  phases: kingPhases('decree'),
  attacks: ATTACKS,
  brain: HEARTWOOD_BRAIN,
  view: {
    // `assets/court/grids/court-king-heartwood.grid.ts` (drawn with the animation kit; the roots' tips on the bottom rows,
    // facing right): the clips fit the stages; phase 2 repeats every clip suffixed `2` (the wild alight, an ember rim).
    sheet: 'court-king-heartwood',
    anims: kingAnims(DECREE_ANIMS),
    // A ghastly orb of cool light in the warm grove (the user, 2026-12-11).
    glow: { color: teal[2]!, radius: 3, flicker: true },
    light: { color: teal[2]!, radius: 5, flicker: true },
  },
};
