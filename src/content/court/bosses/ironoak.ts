/**
 * The Iron Oak King (`iron-oak-king`, K♦; DESIGN_BIBLE §14.5/§14.6): a rugged, evil old warrior king (the user,
 * 2026-12-08: "a rugged evil looking king with a long beard (same size as what he already is)"). Battered dark steel, a
 * tattered crimson cloak, a spiked iron crown of dull gold, a long grey beard to his belt, torch-orange eyes, a
 * two-handed greatsword. The Sovereign DNA is `kingKit.ts` (armoured front, crown pogo ×1.5, slam, cleave, phase 2's
 * harder variants); his decree is the charge. This is his signature:
 * - **Ground Slam** (84-tick tell): the greatsword driven into the floor ahead, a shockwave both ways. Answer: jump the
 *   1-tile wave, stay out of the crush. Stuck 1.5 s: guard open. Phase 2: the Double Slam.
 * - **Overhead Cleave** (78): the greatsword over his shoulder, then a chop as he steps in. Answer: back out of reach,
 *   or get behind him. Phase 2: the Backhand.
 * - **Cavalry Charge** (his Royal Decree; 96 = the crouch and a 0.5 s lane glow, then a headlong run at 22 tiles/s): a
 *   lane glows on the floor from him to the wall he faces (locked at tick 40); he charges down it for 2 hearts and
 *   crashes into the wall, stunned with his guard open for 1.4 s. Answer: leave the lane, jump over him (pogo his crown
 *   on the way), or dash through. Phase 2: after the crash he staggers, turns, a lane glows back across the hall for
 *   0.5 s, and he charges again, faster (26 tiles/s); only the second crash stuns him.
 * - **Phase 2 (50%)**: the roar; his cloak darkens to blood and a torch-ember rim burns along his plate.
 * Pure: `ctx.rng` only.
 */
import type { ActorContext, AttackDef, BossDef } from '../../../schema/index.ts';
import { faceNil } from '../../../sim/level/actorsKit.ts';
import { ARENA } from '../arenaSpec.ts';
import { beat } from '../beats.ts';
import { approach, clipOf, commonAttacks, KING, kingAnims, kingDef, kingPhases, makeKing, type KingSpec, type Self } from './kingKit.ts';

export const OAK = {
  /**
   * The charge: lane locked at `lock`; the run at `speed` tiles/s, its front box 2 hearts, until `stop` tiles from the
   * wall (the crash); then `stun` ticks with his guard open; then he walks back toward Nil until the move ends.
   */
  charge: { windup: 96, lock: 40, active: 240, recover: 60, speed: 22, damage: 2, stop: 2.6, stun: 170 },
  /** Phase 2: after the first crash he staggers `pause` ticks, turns, the lane back glows `glow` ticks, he runs at `speed`; the second crash stuns him `stun`. */
  charge2: { active: 520, pause: 30, glow: 60, speed: 26, stun: 140 },
  /** The slam lands where the greatsword meets the floor (tiles ahead of him). */
  slamAhead: 3.4,
} as const;

const ATTACKS: Record<string, AttackDef> = {
  ...commonAttacks(),
  charge: { id: 'charge', weight: 2, windup: OAK.charge.windup, active: OAK.charge.active, recover: OAK.charge.recover, damage: OAK.charge.damage },
  charge2: { id: 'charge2', weight: 2, windup: OAK.charge.windup, active: OAK.charge2.active, recover: OAK.charge.recover, damage: OAK.charge.damage },
};

/** The charge's box: in front of him, crown to belt. */
const CHARGE_BOX = { x: 14, y: -62, w: 46, h: 62 } as const;

/** The wall he runs to from here, facing `dir` (full-grid x of the last air column's far edge). */
function laneEnd(ctx: { solid(tx: number, ty: number): boolean }, x: number, y: number, dir: 1 | -1): number {
  let tx = Math.floor(x);
  while (!ctx.solid(tx + dir, Math.floor(y - 1)) && tx > ARENA.minX - 2 && tx < ARENA.maxX + 2) tx += dir;
  return dir > 0 ? tx + 1 : tx;
}

/** The lane's glow (every 6 ticks): from its start to its wall; `locked` marks the run's own lane. */
const laneFx = (ctx: ActorContext, x0: number, x1: number, locked: boolean): void =>
  ctx.emit({ kind: 'vfx', id: 'court.oak.lane', x: x0, y: ARENA.floorY, dir: x1 + (locked ? 0.01 : 0) });

/** The crash into the wall: debris, a hit-stop, the hall's beat. */
function crash(self: Self, ctx: ActorContext, d: 1 | -1): void {
  self.vx = 0;
  ctx.emit({ kind: 'vfx', id: 'court.oak.crash', x: self.x + d * OAK.charge.stop, y: self.y, dir: d });
  ctx.emit({ kind: 'shake', trauma: KING.shake.big });
  ctx.emit({ kind: 'hitstop', ticks: 4 });
  beat(ctx, 'slam', self.x + d * OAK.charge.stop, self.y - 2, 2);
}

const SPEC: KingSpec = {
  fx: 'court.oak',
  id: 'iron-oak-king',
  slamAhead: OAK.slamAhead,

  slamImpact(self, ctx, x) {
    ctx.emit({ kind: 'vfx', id: 'court.oak.splinter', x, y: self.y, dir: self.facing });
  },

  extra: {
    // The Cavalry Charge. Windup: he turns to Nil until tick 40, then the lane (him → the wall ahead) is locked and glows
    // for the remaining 56 ticks. Active: the run(s) (`s.n`: 0 the run, 1 the crash or phase 2's turn, 2 the run back,
    // 3 the last crash), then the stun (guard open, `s.open`), then he walks back toward Nil. Recover: he gathers himself.
    charge(self, atk, stage, t, ctx) {
      const s = self.state;
      const C = OAK.charge;
      const C2 = OAK.charge2;
      const two = atk.id === 'charge2';
      if (stage === 'windup') {
        self.vx = 0;
        self.anim = clipOf(s, 'chargeWindup');
        if (t < C.lock) faceNil(self, ctx, 0.8);
        if (t === C.lock) {
          s.dir = self.facing;
          s.charge = { x0: self.x, x1: laneEnd(ctx, self.x, self.y, self.facing), t: 0 };
          s.aim.locked = true;
        }
        const x1 = s.aim.locked ? s.charge.x1 : laneEnd(ctx, self.x, self.y, self.facing);
        if (t >= 14 && t % 6 === 0) laneFx(ctx, s.aim.locked ? s.charge.x0 : self.x, x1, s.aim.locked);
        return;
      }
      if (stage === 'recover') {
        self.vx = 0;
        self.anim = clipOf(s, 'rest');
        s.aim.locked = false;
        return;
      }
      // Active.
      if (t === 0) {
        s.n = 0;
        s.charge.t = 0;
        beat(ctx, 'strike', self.x, self.y - 4, 2);
        ctx.emit({ kind: 'shake', trauma: KING.shake.cleave });
      } else s.charge.t++;
      const k = s.charge.t;
      const d = s.dir;
      if (s.n === 0 || s.n === 2) {
        // The run: down the lane until the wall.
        self.anim = clipOf(s, 'charge');
        const stopAt = s.charge.x1 - d * C.stop;
        if (d > 0 ? self.x >= stopAt : self.x <= stopAt) {
          crash(self, ctx, d);
          s.n++;
          s.charge.t = 0;
          if (!two || s.n === 3) s.open = true;
          self.anim = clipOf(s, 'spent');
          return;
        }
        self.facing = d;
        self.vx = d * (s.n === 2 ? C2.speed : C.speed);
        ctx.attackBox(self, CHARGE_BOX, C.damage);
        if (t % 3 === 0) ctx.emit({ kind: 'vfx', id: 'court.oak.dash', x: self.x, y: self.y, dir: d });
        return;
      }
      self.vx = 0;
      if (two && s.n === 1) {
        // Phase 2: the stagger, the turn, the lane back across the hall, then the second run.
        self.anim = clipOf(s, k < C2.pause ? 'spent' : 'chargeWindup');
        if (k === C2.pause) {
          s.dir = d > 0 ? -1 : 1;
          self.facing = s.dir;
          s.charge = { x0: self.x, x1: laneEnd(ctx, self.x, self.y, s.dir), t: k };
          ctx.emit({ kind: 'vfx', id: 'court.oak.turn.charge', x: self.x, y: self.y, dir: s.dir });
          beat(ctx, 'tell', self.x, self.y - 3, 2);
        }
        if (k >= C2.pause && (k - C2.pause) % 6 === 0) laneFx(ctx, s.charge.x0, s.charge.x1, true);
        if (k >= C2.pause + C2.glow) {
          s.n = 2;
          s.charge.t = 0;
          beat(ctx, 'strike', self.x, self.y - 4, 2);
          ctx.emit({ kind: 'shake', trauma: KING.shake.cleave });
        }
        return;
      }
      // Crashed: stunned against the wall (guard open), then he walks back toward Nil.
      if (k < (two ? C2.stun : C.stun)) {
        self.anim = clipOf(s, 'spent');
        return;
      }
      s.open = false;
      self.anim = clipOf(s, approach(self, ctx, KING.walk, KING.keep) ? 'move' : 'idle');
    },
  },

  // The roar: the cloak darkens to blood, embers burst off his plate.
  onPhase(self, phase, ctx) {
    self.state.n = 0;
    ctx.emit({ kind: 'vfx', id: 'court.oak.phase', x: self.x, y: self.y, dir: phase });
    ctx.emit({ kind: 'light', x: self.x, y: self.y - 5, radius: 4, ticks: 72, color: '#ffb070' });
  },
};

export const OAK_BRAIN = makeKing(SPEC);

export const IRON_OAK_DEF: BossDef<ReturnType<typeof OAK_BRAIN.init>> = {
  ...kingDef('iron-oak-king', 'The Iron Oak King'),
  phases: kingPhases('charge'),
  attacks: ATTACKS,
  brain: OAK_BRAIN,
  view: {
    // `assets/court/grids/court-king-iron-oak.grid.ts` (built from the SpriteCook poses by `assets/court/gen/`; feet on
    // the bottom row): clips fit the stages like the other Kings'; phase 2 repeats every clip suffixed `2`.
    sheet: 'court-king-iron-oak',
    anims: kingAnims({ chargeWindup: { frames: 12, fps: 15, loop: false }, charge: { frames: 4, fps: 16 } }),
    glow: { color: '#ffb070', radius: 1.5, flicker: true },
    light: { color: '#ffb070', radius: 3.5, flicker: true },
  },
};
