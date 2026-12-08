/**
 * The King of the Pale Throne (`king-of-the-pale-throne`, K♠; DESIGN_BIBLE §14.5/§14.6): a ghost-king of cloud and ink,
 * grey-white plate over an ink-black void, a sunburst crown, a tattered cloud mantle and a long scythe-sword. The
 * Sovereign DNA is `kingKit.ts` (armoured front, crown pogo ×1.5, slam, cleave, decree); this is his signature:
 * - **Ground Slam** (84-tick tell): the scythe plunged into the floor ahead; a ripple of cloud both ways along the floor.
 *   Answer: jump the 1-tile wave, stay out of the crush ahead of him. Stuck 1.5 s: guard open (the punish window).
 * - **Scythe Sweep** (his Overhead Cleave, 78): the scythe-sword drawn back over the shoulder, then a wide, curved sweep
 *   from high to low in front of him, 6.6 tiles of reach. Answer: back out of the reach, or leap behind him.
 * - **Royal Decree: the Pale Toll** (96, the bell tolls four times): at each toll a column of pale light is marked on
 *   the floor where Nil stands (a ring tightening for 60 ticks), then erupts floor to roof. Answer: keep moving; step off
 *   each marker. Phase 2 adds a fourth pillar and tolls faster.
 * - **Scythe Throw** (66): the scythe flung along the floor, a heavy boomerang that returns to his hand. Answer: jump it
 *   going out and again coming back; punish his empty hands (guard open).
 * - **Phase 2 (50%): the floor dissolves.** The roar turns the floor into floating clouds (`-`, dissolving cloud: solid
 *   while it lasts, gone 0.8 s after Nil lands on it); a pit under them (3 tiles deep, never deadly); he levitates over
 *   the gaps. The arena becomes platforming. His death restores the floor.
 * Pure: `ctx.rng` only.
 */
import type { AttackDef, BossDef } from '../../../schema/index.ts';
import { faceNil } from '../../../sim/level/actorsKit.ts';
import { ARENA } from '../arenaSpec.ts';
import { beat } from '../beats.ts';
import { clampX, clipOf, commonAttacks, kingAnims, kingDef, makeKing, worldBox, type KingSpec } from './kingKit.ts';

const PALE_COLOURS = { pearl: '#f4e3b5', violet: '#9d6ad8' } as const;

export const PALE = {
  /** The sweep's three boxes (reach in tiles from his centre, in front; y in tiles from his feet, up negative), one per 4 ticks from tick 8. */
  sweep: [{ a: 0.4, b: 6.0, y0: -5.6, y1: -3.2 }, { a: 0.8, b: 6.6, y0: -4.0, y1: -1.4 }, { a: 0.8, b: 6.2, y0: -2.6, y1: 0.2 }] as const,
  /** The toll: pillars are placed at these windup ticks (phase 1 / phase 2), each erupts `lead` ticks later and stays live `hold`. */
  toll: { at: [[24, 48, 72], [20, 40, 60, 80]] as const, lead: 60, hold: 14, half: 1.1, active: 52, dust: 6 },
  /** The throw: speed (tiles/s) and the tick it turns (phase 1 / 2). */
  throw: { windup: 66, active: 20, recover: 110, speed: [10, 12] as const, returnAfter: [78, 90] as const, radius: 8, damage: 1 },
  /** Phase 2: he hovers this high over the floor line; the clouds are 5 wide with 3-wide gaps; the pit is the 3 floor rows. */
  hover: 1.1,
  cloud: { run: 5, gap: 3, keepFrom: ARENA.exitX - 4 },
} as const;

const ATTACKS: Record<string, AttackDef> = {
  ...commonAttacks(PALE.toll.active),
  throw: { id: 'throw', weight: 2, windup: PALE.throw.windup, active: PALE.throw.active, recover: PALE.throw.recover, damage: PALE.throw.damage },
};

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
  anims: { slam: { windup: 'slamWindup', active: 'slam', recover: 'recover' }, cleave: { windup: 'cleaveWindup', active: 'cleave', recover: 'rest' }, decree: { windup: 'decreeWindup', active: 'decree', recover: 'rest' } },
  hover: PALE.hover,
  cleaveTo: 20,

  // The scythe sweep: high, then level, then low, each box a little wider than the 3×4 arc.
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
        ctx.emit({ kind: 'shake', trauma: 0.3 });
        ctx.emit({ kind: 'light', x: c.x, y: ARENA.floorY - 6, radius: 5, ticks: 28, color: '#f4e3b5' });
      }
      if (k >= 0 && k < T.hold) {
        ctx.attackBox(self, worldBox(self, c.x - self.x - c.half, c.x - self.x + c.half, ARENA.ceilY - self.y, ARENA.floorY + 3 - self.y), 1);
        if (k % 2 === 0) ctx.emit({ kind: 'vfx', id: 'court.pale.pillar', x: c.x, y: ARENA.floorY, dir: c.half });
      }
    }
    if (s.cols.every((c) => s.n - c.at > T.hold + 4) && s.attack !== 'decree') s.cols = [];
  },

  slamImpact(self, ctx, x) {
    ctx.emit({ kind: 'vfx', id: 'court.pale.ripple', x, y: self.y, dir: self.facing });
  },

  // The Pale Toll. Windup: the bell tolls (a ring from the crown) and at each toll a pillar is marked where Nil stands.
  decree(self, atk, stage, t, ctx) {
    const s = self.state;
    const T = PALE.toll;
    // `s.n` is the decree's clock (the pillars' `at` are on it): the windup tick, then the windup length plus the active tick.
    s.n = stage === 'windup' ? t : atk.windup + t;
    if (stage === 'windup') {
      if (t === 0) s.cols = [];
      if ((T.at[s.phase >= 2 ? 1 : 0] as readonly number[]).includes(t)) {
        s.cols.push({ x: clampX(ctx.player.x, 2), at: t + T.lead, half: T.half, k: 0 });
        ctx.emit({ kind: 'vfx', id: 'court.pale.toll', x: self.x, y: self.y, dir: self.facing });
        beat(ctx, 'strike', self.x, self.y - 5, 1);
      }
      return;
    }
    if (t === 0) beat(ctx, 'strike', self.x, self.y - 4, 2);
    if (t % 8 === 0) ctx.emit({ kind: 'vfx', id: 'court.pale.decree', x: self.x, y: self.y, dir: t });
  },

  extra: {
    // The Scythe Throw. Windup: drawn back across the body. Active: flung along the floor (a heavy boomerang).
    throw(self, _atk, stage, t, ctx) {
      const s = self.state;
      self.vx = 0;
      if (stage === 'windup') {
        self.anim = clipOf(s, 'throwWindup');
        if (t < 40) faceNil(self, ctx, 0.8);
        return;
      }
      if (stage === 'recover') {
        self.anim = clipOf(s, 'rest');
        return;
      }
      self.anim = clipOf(s, 'throw');
      if (t === 0) {
        const T = PALE.throw;
        const ph = s.phase >= 2 ? 1 : 0;
        ctx.shoot({
          sprite: 'court-pale-scythe', x: self.x + self.facing * 2, y: self.y - 0.9, vx: self.facing * T.speed[ph], vy: 0, damage: T.damage, radius: T.radius,
          life: 400, gravity: 0, returnAfter: T.returnAfter[ph], heavy: true,
        });
        beat(ctx, 'strike', self.x + self.facing * 2, self.y - 1, 1.5);
        ctx.emit({ kind: 'vfx', id: 'court.pale.throw', x: self.x, y: self.y, dir: self.facing });
        ctx.emit({ kind: 'shake', trauma: 0.25 });
      }
    },
  },

  // The roar: the plates burst off, the floor dissolves into clouds, he lifts off the ground.
  onPhase(self, phase, ctx) {
    dissolveFloor(ctx);
    ctx.emit({ kind: 'vfx', id: 'court.pale.phase', x: self.x, y: self.y, dir: phase });
    ctx.emit({ kind: 'light', x: self.x, y: self.y - 5, radius: 4, ticks: 72, color: PALE_COLOURS.pearl });
  },

  onDefeat(_self, ctx) {
    restoreFloor(ctx);
  },
};

export const PALE_BRAIN = makeKing(SPEC);

export const KING_PALE_DEF: BossDef<ReturnType<typeof PALE_BRAIN.init>> = {
  ...kingDef('king-of-the-pale-throne', 'The King of the Pale Throne'),
  phases: [
    { at: 1, attacks: ['slam', 'cleave', 'decree', 'throw'] },
    { at: 0.5, attacks: ['slam', 'cleave', 'decree', 'throw'] },
  ],
  attacks: ATTACKS,
  brain: PALE_BRAIN,
  view: {
    // `assets/court/grids/court-king-pale-throne.grid.ts` (160×128, feet on the bottom row): clips fit the stages like the
    // King Beneath's; phase 2 repeats every clip suffixed `2`.
    sheet: 'court-king-pale-throne',
    anims: kingAnims({ throwWindup: { frames: 10, fps: 18, loop: false }, throw: { frames: 5, fps: 30, loop: false } }),
    glow: { color: PALE_COLOURS.violet, radius: 3, flicker: true },
    light: { color: PALE_COLOURS.pearl, radius: 4, flicker: true },
  },
};
