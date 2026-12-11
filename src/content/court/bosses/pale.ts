/**
 * The King of the Pale Throne (`king-of-the-pale-throne`, K♠; DESIGN_BIBLE §14.5/§14.6): a nightly ghast (the user,
 * 2026-12-08). A gaunt hooded wraith in an ink-black robe fraying into wisps, a bone-white skull with crimson eyes, a
 * thin pale-gold crown, a tall staff crowned with a pearl crescent and a bronze bell. He floats. The Sovereign DNA is
 * `kingKit.ts` (armoured front, crown pogo ×1.5, slam, cleave, decree, phase 2's harder variants); this is his signature:
 * - **Staff Slam** (84-tick tell): the crescent driven into the floor just ahead; a ripple of cloud both ways. Answer:
 *   jump the 1-tile wave, stay out of the crush. Stuck 1.5 s: guard open (the punish window). Phase 2: the Double Slam.
 * - **Crescent Sweep** (his Overhead Cleave, 78): the staff drawn back over the shoulder, then swept high to low in front
 *   of him, the crescent trailing a blade of pale light (5.2 tiles of reach). Answer: back out of the reach, or leap
 *   behind him. Phase 2: the Backhand (he turns and sweeps again).
 * - **Royal Decree: the Pale Toll** (96, the bell tolls): at each toll a column of pale light is marked on the floor where
 *   Nil stands (a ring tightening for 60 ticks), then erupts floor to roof. Answer: keep moving; step off each marker.
 *   Phase 1 three pillars; phase 2 five, tolled faster.
 * - **Phase 2 (50%): the floor dissolves.** The roar turns the floor into floating clouds (`-`, dissolving cloud: solid
 *   while it lasts, gone 0.8 s after Nil lands on it); a pit under them (3 tiles deep, never deadly); he levitates over
 *   the gaps. The arena becomes platforming. His death restores the floor.
 * Pure: `ctx.rng` only.
 */
import type { AttackDef, BossDef } from '../../../schema/index.ts';
import { ARENA } from '../arenaSpec.ts';
import { beat } from '../beats.ts';
import { SPADES } from '../../palettes.ts';
import { clampX, commonAttacks, DECREE_ANIMS, KING, kingAnims, kingDef, kingPhases, makeKing, worldBox, type KingSpec } from './kingKit.ts';

const pearl = SPADES.ramps['pearl']!;
const violet = SPADES.ramps['violet']!;

export const PALE = {
  /** The sweep's three boxes (reach in tiles from his centre, in front; y in tiles from his feet, up negative), one per 4 ticks from tick 8. */
  sweep: [{ a: 0.4, b: 4.6, y0: -5.6, y1: -3.2 }, { a: 0.8, b: 5.2, y0: -4.0, y1: -1.4 }, { a: 0.8, b: 5.0, y0: -2.6, y1: 0.2 }] as const,
  /**
   * The toll: pillars are marked at these windup ticks (phase 1 / phase 2), each erupts `lead` ticks later and stays live
   * `hold`. The decree's `active` covers the last eruption (phase 1 / 2).
   */
  toll: { at: [[24, 48, 72], [14, 30, 46, 62, 78]] as const, lead: 60, hold: 14, half: 1.1, active: [52, 58] as const, dust: 6 },
  /** The slam lands where the crescent meets the floor (tiles ahead of him). */
  slamAhead: 2.4,
  /** Phase 2: he hovers this high over the floor line; the clouds are 5 wide with 3-wide gaps; the pit is the 3 floor rows. */
  hover: 1.1,
  cloud: { run: 5, gap: 3, keepFrom: ARENA.exitX - 4 },
} as const;

const ATTACKS: Record<string, AttackDef> = commonAttacks({ active: PALE.toll.active[0], active2: PALE.toll.active[1] });

/** The floor rows the dissolve works on (full grid): the old floor line and the two under it. */
const FLOOR_ROWS = [ARENA.floorY, ARENA.floorY + 1, ARENA.floorY + 2] as const;

/** Phase 2: the floor into floating clouds over a pit (the exit's approach stays solid). */
function dissolveFloor(ctx: { setTile(tx: number, ty: number, glyph: string, ticks?: number): void }): void {
  for (let x = ARENA.minX; x < ARENA.maxX; x++) {
    if (x >= PALE.cloud.keepFrom) continue;
    const island = (x - ARENA.minX) % (PALE.cloud.run + PALE.cloud.gap) < PALE.cloud.run;
    ctx.setTile(x, FLOOR_ROWS[0], island ? '-' : '.');
    ctx.setTile(x, FLOOR_ROWS[1], '.');
    ctx.setTile(x, FLOOR_ROWS[2], '.');
  }
}

/** The killing blow: the floor comes back (so the index gate is reachable). */
function restoreFloor(ctx: { setTile(tx: number, ty: number, glyph: string, ticks?: number): void }): void {
  for (let x = ARENA.minX; x < ARENA.maxX; x++) for (const y of FLOOR_ROWS) ctx.setTile(x, y, '#');
}

const SPEC: KingSpec = {
  fx: 'court.pale',
  id: 'king-of-the-pale-throne',
  hover: PALE.hover,
  slamAhead: PALE.slamAhead,
  cleaveTo: 20,

  // The crescent sweep: high, then level, then low, each box a little wider than the 3×4 arc.
  cleaveHit(self, ctx, t) {
    const S = PALE.sweep[Math.min(2, Math.floor((t - 8) / 4))]!;
    const f = self.facing;
    ctx.attackBox(self, worldBox(self, f > 0 ? S.a : -S.b, f > 0 ? S.b : -S.a, S.y0, S.y1), 2);
    if (t % 2 === 0) ctx.emit({ kind: 'vfx', id: 'court.pale.sweep', x: self.x, y: self.y, dir: f * (1 + t) });
  },

  // The pillars of the toll (`cols`): the marker, the eruption, the damage while it stands.
  tick(self, ctx) {
    const s = self.state;
    if (s.cols.length === 0) return;
    s.n++;
    const T = PALE.toll;
    for (const c of s.cols) {
      const k = s.n - c.at;
      if (k < 0 && s.n % T.dust === 0) ctx.emit({ kind: 'vfx', id: 'court.pale.mark', x: c.x, y: ARENA.floorY, dir: 60 + k });
      if (k === 0) {
        ctx.emit({ kind: 'vfx', id: 'court.pale.erupt', x: c.x, y: ARENA.floorY, dir: c.half });
        ctx.emit({ kind: 'shake', trauma: KING.shake.small });
        ctx.emit({ kind: 'light', x: c.x, y: ARENA.floorY - 6, radius: 5, ticks: 28, color: pearl[1]! });
      }
      if (k >= 0 && k < T.hold) {
        ctx.attackBox(self, worldBox(self, c.x - self.x - c.half, c.x - self.x + c.half, ARENA.ceilY - self.y, ARENA.floorY + 3 - self.y), 1);
        if (k % 2 === 0) ctx.emit({ kind: 'vfx', id: 'court.pale.pillar', x: c.x, y: ARENA.floorY, dir: c.half });
      }
    }
    if (s.cols.every((c) => s.n - c.at > T.hold + 4) && !s.attack.startsWith('decree')) s.cols = [];
  },

  slamImpact(self, ctx, x) {
    ctx.emit({ kind: 'vfx', id: 'court.pale.ripple', x, y: self.y, dir: self.facing });
  },

  // The Pale Toll. Windup: the bell tolls (a ring from the crescent) and at each toll a pillar is marked where Nil stands.
  decree(self, atk, stage, t, ctx) {
    const s = self.state;
    const T = PALE.toll;
    // `s.n` is the decree's clock (the pillars' `at` are on it): the windup tick, then the windup length plus the active tick.
    s.n = stage === 'windup' ? t : atk.windup + t;
    if (stage === 'windup') {
      if (t === 0) s.cols = [];
      if ((T.at[atk.id === 'decree2' ? 1 : 0] as readonly number[]).includes(t)) {
        s.cols.push({ x: clampX(ctx.player.x, 2), at: t + T.lead, half: T.half, k: 0 });
        ctx.emit({ kind: 'vfx', id: 'court.pale.toll', x: self.x, y: self.y, dir: self.facing });
        beat(ctx, 'strike', self.x, self.y - 5, 1);
      }
      return;
    }
    if (t === 0) beat(ctx, 'strike', self.x, self.y - 4, 2);
    if (t % 8 === 0) ctx.emit({ kind: 'vfx', id: 'court.pale.decree', x: self.x, y: self.y, dir: t });
  },

  extra: {},

  // The roar: the eyes blaze, the floor dissolves into clouds, he lifts off the ground.
  onPhase(self, phase, ctx) {
    dissolveFloor(ctx);
    ctx.emit({ kind: 'vfx', id: 'court.pale.phase', x: self.x, y: self.y, dir: phase });
    ctx.emit({ kind: 'light', x: self.x, y: self.y - 5, radius: 4, ticks: 72, color: violet[1]! });
  },

  onDefeat(_self, ctx) {
    restoreFloor(ctx);
  },
};

export const PALE_BRAIN = makeKing(SPEC);

/**
 * The ghast's clips (`assets/court/gen/ghast.ts` builds them; keep the two in step): twice the frames of the other Kings
 * at twice the rate (the same stage timings, frames ÷ fps ≈ ticks ÷ 120), for a fluid float; the glints still land at
 * tick 77 of the slam's windup.
 */
const GHAST_ANIMS: NonNullable<Parameters<typeof kingAnims>[0]> = {
  ...DECREE_ANIMS,
  idle: { frames: 16, fps: 16 },
  move: { frames: 16, fps: 20 },
  slamWindup: { frames: 24, fps: 34, loop: false },
  slam: { frames: 12, fps: 40, loop: false },
  reslam: { frames: 22, fps: 40, loop: false },
  recover: { frames: 16, fps: 10 },
  cleaveWindup: { frames: 24, fps: 36, loop: false },
  rest: { frames: 16, fps: 16 },
  spent: { frames: 16, fps: 12 },
  decreeWindup: { frames: 24, fps: 30, loop: false },
  decree: { frames: 12, fps: 20 },
};

export const KING_PALE_DEF: BossDef<ReturnType<typeof PALE_BRAIN.init>> = {
  ...kingDef('king-of-the-pale-throne', 'The King of the Pale Throne'),
  phases: kingPhases('decree'),
  attacks: ATTACKS,
  brain: PALE_BRAIN,
  view: {
    // `assets/court/grids/court-king-pale-throne.grid.ts` (built from the SpriteCook poses by `assets/court/gen/`; the hem on
    // the bottom row): clips fit the stages; phase 2 repeats every clip suffixed `2` (blazing eyes, a violet rim, violet smoke).
    sheet: 'court-king-pale-throne',
    anims: { ...kingAnims(GHAST_ANIMS), roar: { frames: 20, fps: 28, loop: false } },
    glow: { color: violet[1]!, radius: 3, flicker: true },
    light: { color: pearl[1]!, radius: 4, flicker: true },
  },
};
