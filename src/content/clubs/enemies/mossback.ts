/**
 * Mossback (`mossback`, ♣ sentinel, rank 5): an old stone tortoise grown over with moss and glowcaps, a cracked geode
 * mortar set in its shell, one cyan eye under a mossy brow. It replaces the Prism Sentinel (P3-AN-T05; the user,
 * 2026-12-06: "swap out the laser cannon thing to a tanky ranged heavy hitter, but super slow").
 * It plods 0.45 tiles/s and turns slowly (it plants 0.5 s before it faces about). Aware (Nil in sight ≤ 13 tiles) it
 * creeps closer while he is farther than 9 tiles, else holds its ground.
 * **Mortar:** a 1.25 s windup (it plants and tips its shell back, crystal light gathers into the barrel: a glint, a
 * groan, converging motes, a growing light) → at its end it aims at the ground under Nil and lobs a heavy geode
 * shell (2 hearts, uncuttable) on a high arc (3–4.5 tiles over the higher end; under a low roof it flattens and
 * floats, never crossing faster than 9 tiles/s); the landing
 * spot is marked for the whole flight (≈ 1 s) → a 0.25 s recoil → 1.1 s venting (the punish) → 1.4 s before the next
 * windup. If Nil gets behind it during the windup, the shot is wasted (the barrel coughs). 90 HP, no knockback,
 * pogo off its shell, contact 1. Answer: keep moving and read the mark (one-way shelves stop shells), close in under
 * the arc, get behind it, punish the venting. Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef } from '../../../schema/index.ts';
import {
  canStep, lob, newAwareness, newCycle, sense, startWindup, stepCycle, type AttackCycle, type Awareness,
} from '../../../sim/level/actorsKit.ts';
import { ACTORS, secs } from '../../../sim/tuning.ts';
import { CLUBS } from '../../palettes.ts';

const crystal = CLUBS.ramps['crystal']!;

/** The code owns these numbers (P3-AN-T05; DESIGN_BIBLE §13.2's sentinel slot, re-cast by the user's ask). */
export const MOSS = {
  walkSpeed: 0.45,
  /** Patrol reach either side of its spawn (a `patrol` prop overrides). */
  patrolRange: 3,
  aware: 13,
  /** Aware, it creeps toward Nil while he is farther than this (tiles); nearer, it holds its ground. */
  far: 9,
  /** Turning about: it plants this long first. */
  turn: secs(0.5),
  windup: secs(1.25),
  /** The recoil (the cycle's active stage). */
  recoil: secs(0.25),
  /** Venting: the punish window. */
  recover: secs(1.1),
  cooldown: secs(1.4),
  /** A beat after it first notices Nil before the first windup. */
  notice: secs(0.6),
  /** The barrel's mouth (px from the feet, facing right; from the sheet's bore, `boreOf` in its grid): raised for the
   * shot (the windup's last frame) and at rest. It glides from rest to raised over the first 60% of the windup. */
  muzzle: { x: -6, y: -35 },
  rest: { x: 1, y: -33 },
  shell: {
    sprite: 'clubs-mossback-shell',
    /** §3.3: heavy = 2 hearts. */
    damage: 2,
    radius: 5,
    gravity: 1,
    /** The arc's peak over the higher end (tiles): the near end of the range to the far end (12 tiles). */
    rise: [3, 4.5],
    /** Under a ceiling the arc flattens to keep this much air under it (tiles), down to `minRise`. */
    minRise: 0.05,
    headroom: 0.7,
    /** The shell never crosses faster than this (tiles/s): a flat shot under a low roof floats (its gravity scales down). */
    maxVx: 9,
    life: secs(4),
    light: { radius: 1.5, ticks: 30, color: crystal[2]! },
  },
  /** The charge light at the muzzle: re-dropped every `every` ticks, growing from `r0` to `r1` over the windup. */
  charge: { every: 6, r0: 0.4, r1: 2.2, color: crystal[2]! },
  /** Converging motes into the barrel (a VFX) every this many windup ticks. */
  motes: 12,
  /** Venting: a puff of spent light out of the barrel (a VFX) every this many recovery ticks. */
  vent: 22,
} as const;

const HALF_W = 22 / 16;
const CUE = 'enemy.mossback';
const TIMING = { windup: MOSS.windup, active: MOSS.recoil, recover: MOSS.recover, cooldown: MOSS.cooldown };

export interface MossState {
  mem: Awareness;
  cyc: AttackCycle;
  homeX: number;
  range: number;
  /** Ticks left of a turn about (it plants, then faces the other way). */
  turn: number;
}

/** A spawned actor carries its entity props; brains see them through this narrow view. */
const propsOf = (self: object): Readonly<Record<string, unknown>> => ('props' in self ? ((self as { props?: Record<string, unknown> }).props ?? {}) : {});

/** The barrel's mouth (tiles): `k` 0 at rest → 1 raised for the shot. */
export const muzzleAt = (self: { x: number; y: number }, dir: 1 | -1, k = 1): { x: number; y: number } => ({
  x: self.x + (dir * (MOSS.rest.x + (MOSS.muzzle.x - MOSS.rest.x) * k)) / 16,
  y: self.y + (MOSS.rest.y + (MOSS.muzzle.y - MOSS.rest.y) * k) / 16,
});

/** How far the barrel has risen `t` ticks into the windup (0–1, eased). */
export const raised = (t: number): number => {
  const u = Math.min(1, t / (MOSS.windup * 0.6));
  return u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u);
};

/** The top of the ground under (x, y) (tiles): the first solid or one-way tile at or below y, at most 14 down. */
export function groundUnder(ctx: Pick<ActorContext, 'ground'>, x: number, y: number): number {
  const tx = Math.floor(x);
  for (let ty = Math.floor(y); ty < Math.floor(y) + 14; ty++) if (ctx.ground(tx, ty)) return ty;
  return Math.floor(y) + 14;
}

/** The lowest clearance (tiles) over the columns from x0 to x1, measured up from `top`. */
export function clearance(ctx: Pick<ActorContext, 'solid'>, x0: number, x1: number, top: number): number {
  let clear = 8;
  const n = Math.max(2, Math.ceil(Math.abs(x1 - x0) * 2));
  for (let i = 0; i <= n; i++) {
    const tx = Math.floor(x0 + ((x1 - x0) * i) / n);
    let h = top - Math.floor(top);
    for (let ty = Math.floor(top) - 1; h < 8 && !ctx.solid(tx, ty); ty--) h++;
    clear = Math.min(clear, h);
  }
  return clear;
}

/** The shot: a lob onto the ground under Nil (or a cough if he got behind it). */
function fire(self: Actor<MossState>, ctx: ActorContext): void {
  const dir = self.facing;
  const m = muzzleAt(self, dir);
  const p = ctx.player;
  if ((p.x - self.x) * dir < -0.5) {
    ctx.emit({ kind: 'vfx', id: 'mossback.dud', x: m.x, y: m.y, dir });
    ctx.emit({ kind: 'cue', id: `${CUE}.dud`, x: m.x, y: m.y });
    return;
  }
  const sh = MOSS.shell;
  const tx = p.x;
  const ty = groundUnder(ctx, p.x, p.y);
  const top = Math.min(m.y, ty);
  const want = sh.rise[0] + Math.min(1, Math.abs(tx - m.x) / 12) * (sh.rise[1] - sh.rise[0]);
  const rise = Math.max(sh.minRise, Math.min(want, clearance(ctx, m.x, tx, top) - sh.headroom));
  let gravity: number = sh.gravity;
  let v = lob(m.x, m.y, tx, ty, ACTORS.projectileGravity * gravity, rise);
  if (Math.abs(v.vx) > sh.maxVx) {
    gravity *= (sh.maxVx / Math.abs(v.vx)) ** 2;
    v = lob(m.x, m.y, tx, ty, ACTORS.projectileGravity * gravity, rise);
  }
  ctx.shoot({
    sprite: sh.sprite, x: m.x, y: m.y, vx: v.vx, vy: v.vy, damage: sh.damage, radius: sh.radius, life: sh.life,
    gravity, heavy: true, impactLight: sh.light,
  });
  ctx.emit({ kind: 'vfx', id: 'mossback.fire', x: m.x, y: m.y, dir });
  // The mark: where it will land, for the whole flight (`dir` carries the flight in ticks).
  ctx.emit({ kind: 'vfx', id: 'mossback.mark', x: tx, y: ty, dir: Math.max(1, Math.round(v.time * 120)) });
  ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: m.x, y: m.y });
  ctx.emit({ kind: 'shake', trauma: 0.18 });
}

export const MOSSBACK_BRAIN: EnemyBrain<MossState> = {
  init: (self) => {
    const pr = propsOf(self)['patrol'];
    return { mem: newAwareness(), cyc: newCycle(0), homeX: self.x, range: typeof pr === 'number' && pr > 0 ? pr : MOSS.patrolRange, turn: 0 };
  },
  tick(self, ctx) {
    const s = self.state;
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, MOSS.aware, 1.6);
    if (aware && !wasAware) s.cyc.cooldown = Math.max(s.cyc.cooldown, MOSS.notice);
    if (stepCycle(s.cyc, TIMING) === 'fire') fire(self, ctx);
    const st = s.cyc.stage;
    if (st !== 'ready') {
      self.vx = 0;
      self.anim = st === 'windup' ? 'windup' : st === 'active' ? 'attack' : 'recover';
      if (st === 'windup') {
        const m = muzzleAt(self, self.facing, raised(s.cyc.t));
        const c = MOSS.charge;
        if (s.cyc.t % c.every === 0)
          ctx.emit({ kind: 'light', x: m.x, y: m.y, radius: c.r0 + ((c.r1 - c.r0) * s.cyc.t) / MOSS.windup, ticks: c.every + 2, color: c.color });
        if (s.cyc.t % MOSS.motes === 0) ctx.emit({ kind: 'vfx', id: 'mossback.charge', x: m.x, y: m.y, dir: s.cyc.t / MOSS.windup });
      } else if (st === 'recover' && s.cyc.t % MOSS.vent === 0) {
        const m = muzzleAt(self, self.facing, 1 - s.cyc.t / MOSS.recover);
        ctx.emit({ kind: 'vfx', id: 'mossback.vent', x: m.x, y: m.y, dir: 1 - s.cyc.t / MOSS.recover });
      }
      return;
    }
    // Turning about: planted, then it faces the other way.
    if (s.turn > 0) {
      self.vx = 0;
      self.anim = 'idle';
      if (--s.turn === 0) self.facing = self.facing > 0 ? -1 : 1;
      return;
    }
    if (!aware) {
      // Its patrol, with the same slow turn at the ends.
      if ((self.x - s.homeX) * self.facing >= s.range || !canStep(self, ctx, HALF_W, self.facing)) {
        self.vx = 0;
        self.anim = 'idle';
        s.turn = MOSS.turn;
        return;
      }
      self.vx = self.facing * MOSS.walkSpeed;
      self.anim = 'move';
      return;
    }
    const dx = ctx.player.x - self.x;
    if (Math.abs(dx) > 0.5 && (dx > 0 ? 1 : -1) !== self.facing) {
      self.vx = 0;
      self.anim = 'idle';
      s.turn = MOSS.turn;
      return;
    }
    self.vx = Math.abs(dx) > MOSS.far && canStep(self, ctx, HALF_W, self.facing) ? self.facing * MOSS.walkSpeed : 0;
    self.anim = self.vx !== 0 ? 'move' : 'idle';
    if (s.cyc.cooldown === 0 && self.onGround) {
      self.vx = 0;
      self.anim = 'windup';
      startWindup(s.cyc, self, ctx, CUE);
    }
  },
};

export const MOSSBACK_DEF: EnemyDef<MossState> = {
  id: 'mossback',
  name: 'Mossback',
  suit: 'C',
  role: 'sentinel',
  size: 'L',
  // Tanky (the user's ask): more than a brute's 80.
  hp: 90,
  contactDamage: 1,
  gold: 2,
  hitbox: { x: -22, y: -30, w: 44, h: 30 },
  knockback: 0,
  pogo: true,
  threat: 2.5,
  brain: MOSSBACK_BRAIN,
  view: {
    // `assets/clubs/grids/clubs-mossback.grid.ts` (64×48 frames, feet on the bottom row, facing right).
    sheet: 'clubs-mossback',
    // Timed to the brain: the windup's 8 frames end on the glint as it fires (150 ticks), the attack's 5 fill the 30-tick
    // recoil, the recovery's 6 its 132 ticks, the death's 6 the 40-tick death; the plod's 8 frames step 0.45 tiles/s.
    anims: {
      idle: { frames: 6, fps: 4 },
      move: { frames: 8, fps: 6.5 },
      windup: { frames: 8, fps: 6.4, loop: false },
      attack: { frames: 5, fps: 20, loop: false },
      recover: { frames: 6, fps: 5.5, loop: false },
      hurt: { frames: 1, fps: 1 },
      death: { frames: 6, fps: 18, loop: false },
    },
    // The eye is painted (the view's `glow` sits at the hitbox's top front, the shell here); the bore's crystal light
    // keeps it readable in the dark.
    light: { color: crystal[1]!, radius: 1.4 },
    rim: crystal[2]!,
  },
};
