/**
 * Wisp (`wisp`, ♣ flitter, rank 3; DESIGN_BIBLE §13.2): a little hooded flame of cyan light, one amber eye in a dark
 * cowl. It bobs at home; with Nil in sight within 8 tiles it drifts (2.5 tiles/s) to a perch 3.5 tiles above him and
 * 2.5 to his side. **Dive:** it douses its glow (the body goes dark, only the amber eye shows) for a 0.5 s tell with
 * a glint and a hiss → 12 tiles/s at where Nil was at the end of the tell, for up to 1.2 s (terrain ends it early)
 * → 0.8 s hovering, relit and dazed (the punish window) → 2.5 s before the next dive. Contact 1 heart.
 * **Twist:** its light is the warning. The douse is presentation: while lit it drops a short light pool every few
 * ticks (a light that follows it); doused, it stops, and the eye (the `glow` accent) is all that shows.
 * Answer: when the light goes out, move; swing it while it hovers. Pure.
 */
import type { EnemyBrain, EnemyDef } from '../../../schema/index.ts';
import { faceNil, NIL_MID, newAwareness, newCycle, sense, startWindup, stepCycle, type AttackCycle, type Awareness } from '../../../sim/level/actorsKit.ts';
import { secs } from '../../../sim/tuning.ts';
import { CLUBS } from '../../palettes.ts';

const bio = CLUBS.ramps['biolume']!;
const amber = CLUBS.ramps['amber']!;

/** §13.2 numbers (ticks, tiles, tiles/s); BIOME_KIT §5 fills the rest. The code owns them from here on. */
export const WISP = {
  /** §13.2 "drifts to Nil within 8": its sensing range. */
  aware: 8,
  drift: 2.5,
  /** BIOME_KIT §5: flyers hover 3–5 tiles up; its perch over Nil's feet and to his side. */
  perchUp: 3.5,
  perchSide: 2.5,
  /** Starts a dive when this close (tiles, centre to centre) with a clear line. */
  diveRange: 7,
  windup: secs(0.5),
  dive: { speed: 12, ticks: secs(1.2) },
  hover: secs(0.8),
  cooldown: secs(2.5),
  /** A beat after it first notices Nil before the first dive. */
  notice: secs(0.8),
  /** Idle bob at home (tiles, ticks per cycle). */
  bob: { amp: 0.25, period: 160 },
  /** Its light while lit: a pool of this radius re-dropped every `every` ticks, each living `life` ticks. */
  light: { radius: 1.75, every: 5, life: 9, color: bio[0]! },
  /** Presentation (P3-AN-T06, `vfx` events only): the dive's trail every `trail` ticks, the relight as the hover
   * starts, a dazed glint every `daze` ticks of it. */
  fx: { trail: 3, daze: 16 },
} as const;

/** Body centre above its bottom (tiles): 12 px body. */
const MID = 6 / 16;
const CUE = 'enemy.wisp';
const TIMING = { windup: WISP.windup, active: WISP.dive.ticks, recover: WISP.hover, cooldown: WISP.cooldown };

export interface WispState {
  mem: Awareness;
  cyc: AttackCycle;
  homeX: number;
  homeY: number;
  /** Dive velocity (tiles/s), fixed at the end of the tell. */
  dvx: number;
  dvy: number;
  /** Where it was last tick (a dive axis that stops moving hit terrain). */
  lx: number;
  ly: number;
}

/** True while the wisp is doused (the tell and the dive). */
export const isDoused = (s: WispState): boolean => s.cyc.stage === 'windup' || s.cyc.stage === 'active';

/** Steers toward (tx, ty) at up to `speed`, easing in over the last tile. */
function steer(self: { x: number; y: number; vx: number; vy: number }, tx: number, ty: number, speed: number): void {
  const dx = tx - self.x;
  const dy = ty - self.y;
  const d = Math.hypot(dx, dy);
  const v = Math.min(speed, d * 3);
  self.vx = d > 1e-3 ? (dx / d) * v : 0;
  self.vy = d > 1e-3 ? (dy / d) * v : 0;
}

export const WISP_BRAIN: EnemyBrain<WispState> = {
  init: (self) => ({ mem: newAwareness(), cyc: newCycle(0), homeX: self.x, homeY: self.y, dvx: 0, dvy: 0, lx: self.x, ly: self.y }),
  tick(self, ctx) {
    const s = self.state;
    self.gravity = 0;
    // A dive axis that stopped moving hit terrain (the framework zeroes a blocked axis; the brain re-sets it).
    const blocked = (Math.abs(s.dvx) > 1 && Math.abs(self.x - s.lx) < Math.abs(s.dvx) / 240) || (Math.abs(s.dvy) > 1 && Math.abs(self.y - s.ly) < Math.abs(s.dvy) / 240);
    s.lx = self.x;
    s.ly = self.y;
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, WISP.aware, MID);
    if (aware && !wasAware) s.cyc.cooldown = Math.max(s.cyc.cooldown, WISP.notice);
    const px = ctx.player.x;
    const py = ctx.player.y - NIL_MID;
    if (stepCycle(s.cyc, TIMING) === 'fire') {
      // Aim where Nil is at the end of the tell (BIOME_KIT §5).
      const d = Math.hypot(px - self.x, py - (self.y - MID)) || 1;
      s.dvx = ((px - self.x) / d) * WISP.dive.speed;
      s.dvy = ((py - (self.y - MID)) / d) * WISP.dive.speed;
      if (Math.abs(s.dvx) > 0.1) self.facing = s.dvx > 0 ? 1 : -1;
      ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: self.x, y: self.y - MID });
    } else if (s.cyc.stage === 'active' && s.cyc.t > 1 && blocked) {
      // It struck terrain: the dive ends, the hover (punish) starts.
      s.cyc.stage = 'recover';
      s.cyc.t = 0;
      ctx.emit({ kind: 'cue', id: `${CUE}.impact`, x: self.x, y: self.y - MID });
    }
    const st = s.cyc.stage;
    if (!isDoused(s) && ctx.tick % WISP.light.every === 0)
      ctx.emit({ kind: 'light', x: self.x, y: self.y - MID, radius: WISP.light.radius, ticks: WISP.light.life, color: WISP.light.color });
    if (st === 'windup') {
      self.vx = self.vy = 0;
      faceNil(self, ctx);
      self.anim = 'windup';
      return;
    }
    if (st === 'active') {
      self.vx = s.dvx;
      self.vy = s.dvy;
      self.anim = 'attack';
      if (s.cyc.t % WISP.fx.trail === 0) ctx.emit({ kind: 'vfx', id: 'wisp.trail', x: self.x, y: self.y - MID, dir: Math.atan2(s.dvy, s.dvx) });
      return;
    }
    if (st === 'recover') {
      self.vx *= 0.8;
      self.vy *= 0.8;
      self.anim = 'recover';
      if (s.cyc.t === 0) ctx.emit({ kind: 'vfx', id: 'wisp.relight', x: self.x, y: self.y - MID, dir: self.facing });
      else if (s.cyc.t % WISP.fx.daze === 0) ctx.emit({ kind: 'vfx', id: 'wisp.daze', x: self.x, y: self.y - MID, dir: s.cyc.t / WISP.fx.daze });
      return;
    }
    if (!aware) {
      const bob = Math.sin((ctx.tick / WISP.bob.period) * Math.PI * 2) * WISP.bob.amp;
      steer(self, s.homeX, s.homeY + bob, WISP.drift);
      self.anim = Math.hypot(self.vx, self.vy) > 0.6 ? 'move' : 'idle';
      return;
    }
    faceNil(self, ctx);
    const side = self.x < px ? -1 : 1;
    steer(self, px + side * WISP.perchSide, ctx.player.y - WISP.perchUp, WISP.drift);
    self.anim = Math.hypot(self.vx, self.vy) > 0.6 ? 'move' : 'idle';
    const dist = Math.hypot(px - self.x, py - (self.y - MID));
    if (s.cyc.cooldown === 0 && dist <= WISP.diveRange && ctx.sightClear(self.x, self.y - MID, px, py)) {
      self.vx = self.vy = 0;
      startWindup(s.cyc, self, ctx, CUE);
    }
  },
};

export const WISP_DEF: EnemyDef<WispState> = {
  id: 'wisp',
  name: 'Wisp',
  suit: 'C',
  role: 'flitter',
  size: 'S',
  hp: 20,
  contactDamage: 1,
  gold: 1,
  hitbox: { x: -6, y: -12, w: 12, h: 12 },
  knockback: 1,
  pogo: true,
  threat: 1.5,
  brain: WISP_BRAIN,
  view: {
    // `assets/clubs/grids/clubs-wisp.grid.ts` (24×26 frames, the bulb's bottom on the bottom row, the flame rising
    // above the hitbox; P3-AN-T06). windup is the douse (6 frames over its 60 ticks: the flame gutters to stone, the eye
    // blazes), attack the doused dive, recover the relight and the dazed hover (8 frames over its 96 ticks).
    sheet: 'clubs-wisp',
    anims: {
      idle: { frames: 8, fps: 10 },
      move: { frames: 8, fps: 12 },
      windup: { frames: 6, fps: 12, loop: false },
      attack: { frames: 4, fps: 16 },
      recover: { frames: 8, fps: 10, loop: false },
      hurt: { frames: 2, fps: 12, loop: false },
      death: { frames: 6, fps: 18, loop: false },
    },
    // The amber eye: the one thing left showing when it douses.
    glow: { color: amber[2]!, radius: 1 },
  },
};
