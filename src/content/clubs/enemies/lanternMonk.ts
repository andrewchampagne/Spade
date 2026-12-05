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
import type { EnemyBrain, EnemyDef } from '../../../schema/index.ts';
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
  /** The throw clip (2 frames) before the recovery. */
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
    // `assets/clubs/grids/clubs-lantern-monk.grid.ts` (32×40 frames, hem on the bottom row). The orb keeps the
    // `lantern-monk-orb` sprite: the view maps it to the `core-lantern-orb` atlas.
    sheet: 'clubs-lantern-monk',
    anims: {
      idle: { frames: 4, fps: 5 },
      move: { frames: 6, fps: 9 },
      windup: { frames: 2, fps: 3.4, loop: false },
      attack: { frames: 2, fps: 12, loop: false },
      recover: { frames: 2, fps: 4, loop: false },
      hurt: { frames: 1, fps: 1 },
      death: { frames: 4, fps: 10, loop: false },
    },
    glow: { color: r['biolume']![1]!, radius: 2 },
    light: { color: r['amber']![2]!, radius: 2.5, flicker: true },
    rim: r['crystal']![2]!,
  },
};
