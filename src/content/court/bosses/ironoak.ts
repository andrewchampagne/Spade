/**
 * The Iron Oak King (`iron-oak-king`, K♦; DESIGN_BIBLE §14.5/§14.6): a hulking iron-plated knight-king with oak roots
 * grown through his armour, a black-iron antler crown, a crimson cloak and a greatsword. The Sovereign DNA is
 * `kingKit.ts` (armoured front, crown pogo ×1.5, slam, cleave, decree); this is his signature:
 * - **Ground Slam** (84-tick tell): the greatsword driven into the floor ahead, a shockwave both ways. Answer: jump the
 *   1-tile wave, stay out of the crush. Stuck 1.5 s: guard open.
 * - **Overhead Cleave** (78): a 3×4-tile chop as he steps in. Answer: back out of reach, or get behind him.
 * - **Royal Decree: the Thornroot Levy** (96, the bell tolls): roots are marked on the floor where Nil stands (a ring
 *   tightening for 60 ticks) and burst up 3 tiles tall. Answer: keep moving; a root is a jump or a step aside.
 * - **Cavalry Charge** (96 = the 0.8 s lane glow, then a headlong run at 20 tiles/s): a lane glows on the floor from him to
 *   the wall he faces (locked at tick 40); he lowers his antlers and charges down it for 2 hearts, ending in a crash into
 *   the wall (guard open for the 1.7 s recovery). Answer: leave the lane, jump over him (he is 6 tiles tall: pogo his crown and
 *   keep going), or dash through.
 * - **Phase 2 (50%): the squires.** The roar bursts roots out of his plate and he calls two squires (`squire`, the ♦ pack's
 *   knights) from the hall's ends; the arena's charge lane gets crowded. Pogo the squires or ignore them.
 * Pure: `ctx.rng` only.
 */
import type { AttackDef, BossDef } from '../../../schema/index.ts';
import { faceNil } from '../../../sim/level/actorsKit.ts';
import { ARENA } from '../arenaSpec.ts';
import { beat } from '../beats.ts';
import { clampX, clipOf, commonAttacks, kingAnims, kingDef, makeKing, worldBox, type KingSpec } from './kingKit.ts';

export const OAK = {
  /** The roots: placed at these windup ticks (phase 1 / 2), erupt `lead` ticks later, tall (tiles), wide (half, tiles), live `hold`. */
  roots: { at: [[24, 48, 72], [20, 40, 60, 80]] as const, lead: 60, hold: 14, half: 0.9, tall: 3.2, active: 52, dust: 6 },
  /** The charge: lane locked at `lock`, the run at `speed` tiles/s for up to `active` ticks, a front box 2 hearts. */
  charge: { windup: 96, lock: 40, active: 170, recover: 200, speed: 22, damage: 2, crash: 0.7 },
  /** Phase 2: where the squires come from (tiles in from each wall). */
  squires: [6, 8] as const,
} as const;

const ATTACKS: Record<string, AttackDef> = {
  ...commonAttacks(OAK.roots.active),
  // The charge's windup is the 0.8 s lane glow plus the crouch (96 ticks); its recovery is the crash into the wall.
  charge: { id: 'charge', weight: 2.5, windup: OAK.charge.windup, active: OAK.charge.active, recover: OAK.charge.recover, damage: OAK.charge.damage },
};

/** The charge's box: in front of him, antlers to belt. */
const CHARGE_BOX = { x: 14, y: -62, w: 46, h: 62 } as const;

/** The wall he runs to from here, facing `dir` (full-grid x of the last air column's far edge). */
function laneEnd(ctx: { solid(tx: number, ty: number): boolean }, x: number, y: number, dir: 1 | -1): number {
  let tx = Math.floor(x);
  while (!ctx.solid(tx + dir, Math.floor(y - 1)) && tx > ARENA.minX - 2 && tx < ARENA.maxX + 2) tx += dir;
  return dir > 0 ? tx + 1 : tx;
}

const SPEC: KingSpec = {
  fx: 'court.oak',
  id: 'iron-oak-king',
  anims: { slam: { windup: 'slamWindup', active: 'slam', recover: 'recover' }, cleave: { windup: 'cleaveWindup', active: 'cleave', recover: 'rest' }, decree: { windup: 'decreeWindup', active: 'decree', recover: 'rest' } },

  // The roots (`cols`): the marker, the eruption, the damage while they stand.
  tick(self, ctx) {
    const s = self.state;
    if (s.cols.length === 0) return;
    s.n++;
    const R = OAK.roots;
    for (const c of s.cols) {
      const k = s.n - c.at;
      if (k < 0 && s.n % R.dust === 0) ctx.emit({ kind: 'vfx', id: 'court.oak.mark', x: c.x, y: ARENA.floorY, dir: 60 + k });
      if (k === 0) {
        ctx.emit({ kind: 'vfx', id: 'court.oak.root', x: c.x, y: ARENA.floorY, dir: c.half });
        ctx.emit({ kind: 'shake', trauma: 0.25 });
      }
      if (k >= 0 && k < R.hold) ctx.attackBox(self, worldBox(self, c.x - self.x - c.half, c.x - self.x + c.half, ARENA.floorY - R.tall - self.y, ARENA.floorY + 0.5 - self.y), 1);
    }
    if (s.cols.every((c) => s.n - c.at > R.hold + 4) && s.attack !== 'decree') s.cols = [];
  },

  slamImpact(self, ctx, x) {
    ctx.emit({ kind: 'vfx', id: 'court.oak.splinter', x, y: self.y, dir: self.facing });
  },

  // The Thornroot Levy. Windup: the bell tolls; at each toll a root is marked where Nil stands, 60 ticks ahead.
  decree(self, atk, stage, t, ctx) {
    const s = self.state;
    const R = OAK.roots;
    s.n = stage === 'windup' ? t : atk.windup + t;
    if (stage === 'windup') {
      if (t === 0) s.cols = [];
      if ((R.at[s.phase >= 2 ? 1 : 0] as readonly number[]).includes(t)) {
        s.cols.push({ x: clampX(ctx.player.x, 2), at: t + R.lead, half: R.half, k: 0 });
        ctx.emit({ kind: 'vfx', id: 'court.oak.toll', x: self.x, y: self.y, dir: self.facing });
        beat(ctx, 'strike', self.x, self.y - 5, 1);
      }
      return;
    }
    if (t === 0) beat(ctx, 'strike', self.x, self.y - 4, 2);
    if (t % 8 === 0) ctx.emit({ kind: 'vfx', id: 'court.oak.decree', x: self.x, y: self.y, dir: t });
  },

  extra: {
    // The Cavalry Charge. Windup: he turns to Nil until tick 40, then the lane (him → the wall ahead) is locked and glows
    // for the remaining 56 ticks (a 0.8 s+ tell). Active: the headlong run; a crash into the wall ends it.
    charge(self, _atk, stage, t, ctx) {
      const s = self.state;
      const C = OAK.charge;
      if (stage === 'windup') {
        self.vx = 0;
        self.anim = clipOf(s, 'chargeWindup');
        if (t < C.lock) faceNil(self, ctx, 0.8);
        if (t === C.lock) {
          s.dir = self.facing;
          s.charge = { x0: self.x, x1: laneEnd(ctx, self.x, self.y, self.facing), t: 0 };
          s.aim.locked = true;
          s.aim.len = 0;
        }
        const x1 = s.aim.locked ? s.charge.x1 : laneEnd(ctx, self.x, self.y, self.facing);
        if (t >= 14 && t % 6 === 0) ctx.emit({ kind: 'vfx', id: 'court.oak.lane', x: s.aim.locked ? s.charge.x0 : self.x, y: ARENA.floorY, dir: x1 + (s.aim.locked ? 0.01 : 0) });
        return;
      }
      if (stage === 'recover') {
        self.vx = 0;
        self.anim = clipOf(s, 'rest');
        s.aim.locked = false;
        return;
      }
      // Active.
      self.anim = clipOf(s, 'charge');
      const d = s.dir;
      s.charge.t++;
      const stopAt = d > 0 ? s.charge.x1 - 2.6 : s.charge.x1 + 2.6;
      const arrived = d > 0 ? self.x >= stopAt : self.x <= stopAt;
      if (t === 0) {
        beat(ctx, 'strike', self.x, self.y - 4, 2);
        ctx.emit({ kind: 'shake', trauma: 0.4 });
      }
      if (arrived || s.aim.len === 1) {
        // The crash: debris from the wall, a hit-stop, and he stays put until the move ends.
        if (s.aim.len !== 1) {
          s.aim.len = 1;
          self.vx = 0;
          ctx.emit({ kind: 'vfx', id: 'court.oak.crash', x: self.x + d * 2.6, y: self.y, dir: d });
          ctx.emit({ kind: 'shake', trauma: 0.8 });
          ctx.emit({ kind: 'hitstop', ticks: 4 });
          beat(ctx, 'slam', self.x + d * 2.6, self.y - 2, 2);
        }
        self.vx = 0;
        return;
      }
      self.vx = d * C.speed;
      ctx.attackBox(self, CHARGE_BOX, C.damage);
      if (t % 3 === 0) ctx.emit({ kind: 'vfx', id: 'court.oak.dash', x: self.x, y: self.y, dir: d });
    },
  },

  // The roar: roots burst out of the plate, two squires answer his call from the hall's ends.
  onPhase(self, phase, ctx) {
    const s = self.state;
    s.n = 0;
    ctx.emit({ kind: 'vfx', id: 'court.oak.phase', x: self.x, y: self.y, dir: phase });
    const [a, b] = OAK.squires;
    ctx.spawn('squire', ARENA.minX + a, ARENA.floorY);
    ctx.spawn('squire', ARENA.maxX - b, ARENA.floorY);
  },
};

export const OAK_BRAIN = makeKing(SPEC);

export const IRON_OAK_DEF: BossDef<ReturnType<typeof OAK_BRAIN.init>> = {
  ...kingDef('iron-oak-king', 'The Iron Oak King'),
  phases: [
    { at: 1, attacks: ['slam', 'cleave', 'decree', 'charge'] },
    { at: 0.5, attacks: ['slam', 'cleave', 'decree', 'charge'] },
  ],
  attacks: ATTACKS,
  brain: OAK_BRAIN,
  view: {
    // `assets/court/grids/court-king-iron-oak.grid.ts` (160×128, feet on the bottom row): clips fit the stages like the
    // other Kings'; phase 2 repeats every clip suffixed `2`.
    sheet: 'court-king-iron-oak',
    anims: kingAnims({ chargeWindup: { frames: 12, fps: 15, loop: false }, charge: { frames: 4, fps: 16 } }),
    glow: { color: '#ffb070', radius: 2.5, flicker: true },
    light: { color: '#ffb070', radius: 3.5, flicker: true },
  },
};
