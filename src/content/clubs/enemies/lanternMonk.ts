/**
 * The Lantern Monk (`lantern-monk`, ♣ ranged, rank 4; DESIGN_BIBLE §13.6): the reference enemy, taken over by CLUBS
 * (P3-CL-T06: this id overrides core's `src/content/core/lanternMonk.ts`; §13.6's numbers kept). A hooded monk in
 * crystal robes with a moss-green hem of club sigils, a brass lantern on a chain-staff:
 *   patrol 1.2 tiles/s within its range, never off ledges → aware (Nil in sight ≤ 10 tiles): faces him and keeps
 *   5–8 tiles (backs off 1.6 when closer, approaches 1.2 when farther) → Lantern Lob: a 72-tick windup (lantern
 *   overhead, glint, rising chime) → one 8×8 light orb on a ballistic arc (30 tiles/s²) at Nil, its apex ≥ 2 tiles
 *   above the higher of the two, ≈ 1.0 s of flight, 1 heart → 0.5 s recovery with the lantern lowered (punish) →
 *   2.8 s cooldown. The orb bursts into a harmless pool of light (radius 3, 2 s). A hit during the windup cancels
 *   the throw and resets the cooldown to 1.2 s. Its hood is a pogo target; at death the lantern shatters into 6 cyan
 *   motes. Answer: close the gap during the cooldown, or pogo the hood; sidestep the arc. Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef } from '../../../schema/index.ts';
import {
  canStep, dxToNil, faceNil, interrupt, lob, NIL_MID, newAwareness, newCycle, patrol, sense, startWindup, stepCycle,
  type AttackCycle, type Awareness,
} from '../../../sim/level/actorsKit.ts';
import { ACTORS, secs } from '../../../sim/tuning.ts';
import { CLUBS } from '../../palettes.ts';

const r = CLUBS.ramps;

/** §13.6 numbers (ticks, tiles, tiles/s). The code owns them from here on. */
export const MONK = {
  patrolSpeed: 1.2,
  /** Patrol reach either side of its spawn. */
  patrolRange: 3,
  aware: ACTORS.aware,
  near: 5,
  far: 8,
  backOff: 1.6,
  approach: 1.2,
  windup: 72,
  /** The throw clip (the staff's whip) before the recovery. */
  throwTicks: 16,
  recover: secs(0.5),
  cooldown: secs(2.8),
  interruptCooldown: secs(1.2),
  /** A beat after it first notices Nil before the first lob. */
  notice: secs(0.6),
  orb: {
    /** 8×8 px. */
    radius: 4,
    /** × ACTORS.projectileGravity (30 tiles/s²). */
    gravity: 1,
    /** Apex ≥ 2 tiles above the higher point; 3.75 above a level target gives ≈ 1.0 s of flight at 30 tiles/s². */
    minRise: 2,
    levelRise: 3.75,
    /** The flattest arc it throws under a low ceiling. */
    lowRise: 0.5,
    damage: 1,
    life: secs(4),
    /** The twist: a harmless pool of light (radius 3, 2 s). */
    light: { radius: 3, ticks: secs(2), color: r['amber']![3]! },
  },
  /** The lantern held overhead at release (px from the feet, facing right). */
  hand: { x: 5, y: -36 },
  /**
   * Presentational emits (ticks; P3-AN-T06): embers drawn to the lantern every `charge` ticks from `chargeFrom` of the
   * windup, the whip each `whip` ticks of the throw, the spent lantern smoking every `smoke` ticks until `smokeUntil`.
   */
  fx: { chargeFrom: 24, charge: 6, whip: 4, smoke: 15, smokeUntil: 45 },
} as const;

const HALF_W = 10 / 16;
const CUE = 'enemy.lantern-monk';
const TIMING = { windup: MONK.windup, active: MONK.throwTicks, recover: MONK.recover, cooldown: MONK.cooldown };

export interface MonkState {
  mem: Awareness;
  cyc: AttackCycle;
  homeX: number;
  range: number;
}

/**
 * The lantern's effects through the attack (presentational: `vfx` events at its feet, `dir` = facing × the stage's
 * tick, so the view finds the lantern on the clip's frame; no state, no RNG).
 */
function lanternFx(self: Actor<MonkState>, ctx: ActorContext, st: AttackCycle['stage'], t: number): void {
  const fx = MONK.fx;
  let id: string | null = null;
  if (st === 'windup' && t >= fx.chargeFrom && t % fx.charge === 0) id = 'lantern-monk.charge';
  else if (st === 'active' && t > 0 && t % fx.whip === 0) id = 'lantern-monk.whip';
  else if (st === 'recover' && t === 0) id = 'lantern-monk.spent';
  else if (st === 'recover' && t < fx.smokeUntil && t % fx.smoke === 0) id = 'lantern-monk.smoke';
  if (id) ctx.emit({ kind: 'vfx', id, x: self.x, y: self.y, dir: self.facing * Math.max(1, t) });
}

export const LANTERN_MONK_BRAIN: EnemyBrain<MonkState> = {
  init: (self) => ({ mem: newAwareness(), cyc: newCycle(0), homeX: self.x, range: MONK.patrolRange }),
  tick(self, ctx) {
    const s = self.state;
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, MONK.aware, 1.4);
    if (aware && !wasAware) s.cyc.cooldown = Math.max(s.cyc.cooldown, MONK.notice);
    if (stepCycle(s.cyc, TIMING) === 'fire') {
      const x0 = self.x + (self.facing * MONK.hand.x) / 16;
      const y0 = self.y + MONK.hand.y / 16;
      const x1 = ctx.player.x;
      const y1 = ctx.player.y - NIL_MID;
      const g = ACTORS.projectileGravity * MONK.orb.gravity;
      // Under a low ceiling the arc flattens to fit (a 4-tall corridor can't hold a 2-tile apex over the lantern).
      const top = Math.min(y0, y1);
      let room = MONK.orb.levelRise + 1;
      for (const x of [x0, (x0 + x1) / 2, x1]) {
        let k = 0;
        while (k < room && !ctx.solid(Math.floor(x), Math.floor(top - k - 0.01))) k += 0.25;
        room = Math.min(room, k);
      }
      const want = Math.max(MONK.orb.minRise, MONK.orb.levelRise - Math.abs(y1 - y0) / 2);
      const rise = Math.max(MONK.orb.lowRise, Math.min(want, room - 0.5));
      const v = lob(x0, y0, x1, y1, g, rise);
      ctx.shoot({
        sprite: 'lantern-monk-orb', x: x0, y: y0, vx: v.vx, vy: v.vy, damage: MONK.orb.damage, radius: MONK.orb.radius,
        life: MONK.orb.life, gravity: MONK.orb.gravity, impactLight: MONK.orb.light,
      });
      ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: x0, y: y0 });
    }
    const st = s.cyc.stage;
    if (st !== 'ready') {
      self.vx = 0;
      self.anim = st === 'active' ? 'attack' : st;
      if (st === 'windup') faceNil(self, ctx);
      lanternFx(self, ctx, st, s.cyc.t);
      return;
    }
    if (!aware) {
      patrol(self, ctx, { homeX: s.homeX, range: s.range }, HALF_W, MONK.patrolSpeed);
      return;
    }
    faceNil(self, ctx);
    const dx = Math.abs(dxToNil(self, ctx));
    const dir = (dx < MONK.near ? -self.facing : self.facing) as 1 | -1;
    const speed = dx < MONK.near ? MONK.backOff : dx > MONK.far ? MONK.approach : 0;
    self.vx = speed > 0 && canStep(self, ctx, HALF_W, dir) ? dir * speed : 0;
    self.anim = self.vx !== 0 ? 'move' : 'idle';
    if (s.cyc.cooldown === 0 && self.onGround && ctx.sightClear(self.x, self.y + MONK.hand.y / 16, ctx.player.x, ctx.player.y - NIL_MID))
      startWindup(s.cyc, self, ctx, CUE);
  },
  onHit(self, hit) {
    // §13.6 interrupt: a hit during the windup cancels the throw; the cooldown resets to 1.2 s.
    if (self.state.cyc.stage === 'windup') interrupt(self.state.cyc, MONK.interruptCooldown);
    return hit.damage;
  },
  onDeath(self, ctx) {
    // The lantern shatters: a brief flare of its light (the view adds the 6 cyan motes, `enemy.lantern-monk.death`).
    ctx.emit({ kind: 'light', x: self.x, y: self.y - 1.6, radius: 2.5, ticks: secs(0.6), color: r['biolume']![1]! });
  },
};

export const LANTERN_MONK: EnemyDef<MonkState> = {
  id: 'lantern-monk',
  name: 'Lantern Monk',
  suit: 'C',
  role: 'ranged',
  size: 'M',
  hp: 30,
  contactDamage: 1,
  gold: 1,
  hitbox: { x: -10, y: -30, w: 20, h: 30 },
  knockback: 1,
  pogo: true,
  threat: 2,
  brain: LANTERN_MONK_BRAIN,
  view: {
    // `assets/clubs/grids/clubs-lantern-monk.grid.ts` (44×44 frames, the hem's outline on the bottom row; P3-AN-T06).
    // The rates fit the brain's ticks: the windup's 8 frames span its 72 (the glint frame from tick 65), the throw's 4
    // its 16, the recovery's 6 its 60. The orb keeps the `lantern-monk-orb` sprite (the `core-lantern-orb` atlas).
    sheet: 'clubs-lantern-monk',
    anims: {
      idle: { frames: 6, fps: 6 },
      move: { frames: 8, fps: 10 },
      windup: { frames: 8, fps: 13, loop: false },
      attack: { frames: 4, fps: 30, loop: false },
      recover: { frames: 6, fps: 12, loop: false },
      hurt: { frames: 2, fps: 12, loop: false },
      death: { frames: 6, fps: 18, loop: false },
    },
    glow: { color: r['biolume']![1]!, radius: 2 },
    light: { color: r['amber']![2]!, radius: 2.5, flicker: true },
    rim: r['crystal']![2]!,
  },
};
