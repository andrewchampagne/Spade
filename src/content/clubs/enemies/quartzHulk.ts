/**
 * Quartz Hulk (`quartz-hulk`, ♣ brute, rank 8; DESIGN_BIBLE §13.2): a hunched slate-stone ape with a crown of violet
 * quartz growing from its back and one cyan eye under a heavy brow. Patrols 1.5 tiles/s, never off ledges; aware (Nil
 * in sight ≤ 10) it lumbers toward him.
 * **Charge:** a 0.7 s stamp (it rears and slams a fist down: a glint on its crystal crown, a stamp-and-grind tell) →
 * it faces Nil (BIOME_KIT §5: aims at the end of the tell) and charges at 10 tiles/s for at most 12 tiles, **heavy**
 * (2 hearts). Answer: jump it (it is 2.75 tiles tall; Nil jumps 4.2) or dash through.
 * **A wall stuns it 1.2 s** (the punish) and the crash throws **3 crystal shards** (1 heart each) back over its
 * shoulders, landing 4.5, 7 and 9.5 tiles from the wall: the spot right at its back is safe, so the punish rewards
 * staying close; the shards are light (the sword cuts them). A ledge end or the 12-tile limit ends the charge in a
 * short skid (0.5 s, no stun). Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef } from '../../../schema/index.ts';
import {
  canStep, faceNil, lob, newAwareness, patrol, sense, wallAhead, type Awareness,
} from '../../../sim/level/actorsKit.ts';
import { ACTORS, secs } from '../../../sim/tuning.ts';
import { CLUBS } from '../../palettes.ts';

const crystal = CLUBS.ramps['crystal']!;
const bio = CLUBS.ramps['biolume']!;

/** §13.2 numbers (ticks, tiles, tiles/s); BIOME_KIT §5 fills the rest. The code owns them from here on. */
export const HULK = {
  walkSpeed: 1.5,
  /** Patrol reach either side of its spawn (a `patrol` prop overrides). */
  patrolRange: 5,
  aware: ACTORS.aware,
  /** It starts a charge when Nil is ahead within this reach and this height (tiles). */
  chargeReach: 12,
  chargeHeight: 2,
  /** Aware, it lumbers closer until Nil is this near, then waits for the cooldown. */
  near: 3,
  windup: secs(0.7),
  chargeSpeed: 10,
  chargeMax: 12,
  /** §3.3: heavy = 2 hearts. */
  heavy: 2,
  /** A wall: stunned this long (the punish). */
  stun: secs(1.2),
  /** A ledge end or the distance cap: a skid this long, no stun. */
  skid: secs(0.5),
  cooldown: ACTORS.cooldownTicks,
  /** The charge's live box (px, facing right, from the feet): the head, fists and crown. */
  box: { x: -20, y: -40, w: 44, h: 40 },
  /** §13.2 twist: a wall hit throws 3 shards, landing this far from the wall (tiles), from this height (tiles). */
  shards: {
    sprite: 'clubs-quartz-shard', land: [4.5, 7, 9.5], from: 2.2, rise: 1.6, damage: 1, radius: 3, life: secs(2.5),
  },
  /** The stamp's dust-light and the crash's burst (presentation). */
  crash: { radius: 3, ticks: 30, color: crystal[2]! },
} as const;

/**
 * Presentation only (P3-AN-T06): where and when the brain emits its `vfx` / `light` events, matched to the sheet
 * (`clubs-quartz-hulk.grid.ts`: 64×56 frames, feet at the bottom centre). Ticks count the stage's own `t` (the clip's
 * animTick); offsets are px from the feet, facing right. None of it touches movement, timing, damage or hitboxes, and
 * it draws no RNG.
 */
const FX = {
  /** The windup's slam lands on frame 5 at 14 fps (tick 43); the crown gathers light from then to the charge. */
  slam: 43,
  fist: { x: 23, y: 0 },
  crown: { x: -1, y: -44 },
  gatherEvery: 8,
  gather: { r0: 1.25, r1: 3, color: crystal[2]! },
  /** The gallop (6 frames at 16 fps, a 45-tick stride): the fists strike on frame 0, the hind feet on frame 3. */
  stride: 45,
  pound: 1,
  kick: 24,
  feet: { x: -10, y: 0 },
  trailEvery: 4,
  /** The skid: fists dug in ahead, grinding for its first 36 ticks. */
  skidFist: { x: 26, y: 0 },
  grindEvery: 6,
  grind: 36,
  /** Dazed: stars over its head through the stun. */
  head: { x: 17, y: -30 },
  dazeEvery: 24,
} as const;
const px = (self: Actor<HulkState>, o: { x: number; y: number }): { x: number; y: number } => ({ x: self.x + (self.facing * o.x) / 16, y: self.y + o.y / 16 });

const HALF_W = 22 / 16;
const CUE = 'enemy.quartz-hulk';

export type HulkStage = 'roam' | 'windup' | 'charge' | 'skid' | 'stun';

export interface HulkState {
  mem: Awareness;
  stage: HulkStage;
  /** Ticks in the stage. */
  t: number;
  /** Ticks before the next charge may start. */
  cooldown: number;
  homeX: number;
  range: number;
  /** The charge's start x and direction. */
  fromX: number;
  dir: 1 | -1;
  /** The last tick's charge speed was set (a zero vx now means the framework stopped it). */
  charging: boolean;
}

/** A spawned actor carries its entity props (`ActorRecord.props`); brains see them through this narrow view. */
const propsOf = (self: object): Readonly<Record<string, unknown>> => ('props' in self ? ((self as { props?: Record<string, unknown> }).props ?? {}) : {});

const enter = (s: HulkState, stage: HulkStage): void => {
  s.stage = stage;
  s.t = 0;
};

export const QUARTZ_HULK_BRAIN: EnemyBrain<HulkState> = {
  init: (self) => {
    const p = propsOf(self)['patrol'];
    const range = typeof p === 'number' && p > 0 ? p : HULK.patrolRange;
    return { mem: newAwareness(), stage: 'roam', t: 0, cooldown: 0, homeX: self.x, range, fromX: self.x, dir: self.facing, charging: false };
  },
  tick(self, ctx) {
    const s = self.state;
    const aware = sense(self, s.mem, ctx, HULK.aware, 2);
    const p = ctx.player;
    s.t++;
    if (s.stage === 'windup') {
      self.vx = 0;
      self.anim = 'windup';
      if (s.t === FX.slam) {
        const f = px(self, FX.fist);
        ctx.emit({ kind: 'vfx', id: 'quartz-hulk.stomp', x: f.x, y: f.y, dir: self.facing });
      }
      if (s.t >= FX.slam && s.t % FX.gatherEvery === 0) {
        const k = Math.min(1, (s.t - FX.slam) / (HULK.windup - FX.slam));
        const c = px(self, FX.crown);
        const g = FX.gather;
        ctx.emit({ kind: 'vfx', id: 'quartz-hulk.gather', x: c.x, y: c.y, dir: k });
        ctx.emit({ kind: 'light', x: c.x, y: c.y, radius: g.r0 + (g.r1 - g.r0) * k, ticks: FX.gatherEvery + 2, color: g.color });
      }
      if (s.t < Math.max(ACTORS.minWindup, HULK.windup)) return;
      // The tell is over: it faces Nil and goes.
      faceNil(self, ctx);
      s.dir = self.facing;
      s.fromX = self.x;
      s.charging = false;
      enter(s, 'charge');
      ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: self.x, y: self.y - 1 });
      ctx.emit({ kind: 'shake', trauma: 0.2 });
    }
    if (s.stage === 'charge') {
      self.anim = 'attack';
      const blocked = s.charging && self.vx === 0;
      if (blocked || wallAhead(self, ctx, HALF_W, s.dir)) {
        crash(self, ctx);
        return;
      }
      const far = Math.abs(self.x - s.fromX) >= HULK.chargeMax;
      if (far || (self.onGround && !canStep(self, ctx, HALF_W, s.dir))) {
        s.charging = false;
        self.vx = 0;
        enter(s, 'skid');
        self.anim = 'recover';
        return;
      }
      self.vx = s.dir * HULK.chargeSpeed;
      s.charging = true;
      ctx.attackBox(self, HULK.box, HULK.heavy);
      const beat = s.t % FX.stride;
      if (beat === FX.pound || beat === FX.kick) {
        const f = px(self, beat === FX.pound ? FX.fist : FX.feet);
        ctx.emit({ kind: 'vfx', id: beat === FX.pound ? 'quartz-hulk.pound' : 'quartz-hulk.kick', x: f.x, y: f.y, dir: s.dir });
      }
      if (s.t % FX.trailEvery === 0) {
        const c = px(self, FX.crown);
        ctx.emit({ kind: 'vfx', id: 'quartz-hulk.trail', x: c.x, y: c.y, dir: s.dir });
      }
      return;
    }
    if (s.stage === 'stun' || s.stage === 'skid') {
      self.vx = 0;
      self.anim = s.stage === 'stun' ? 'stun' : 'recover';
      if (s.stage === 'skid' && s.t < FX.grind && s.t % FX.grindEvery === 1) {
        const f = px(self, FX.skidFist);
        ctx.emit({ kind: 'vfx', id: s.t === 1 ? 'quartz-hulk.skid' : 'quartz-hulk.grind', x: f.x, y: f.y, dir: self.facing });
      }
      if (s.stage === 'stun' && s.t % FX.dazeEvery === 12 && s.t < HULK.stun - 24) {
        const h = px(self, FX.head);
        ctx.emit({ kind: 'vfx', id: 'quartz-hulk.daze', x: h.x, y: h.y, dir: self.facing });
      }
      if (s.t >= (s.stage === 'stun' ? HULK.stun : HULK.skid)) {
        enter(s, 'roam');
        s.cooldown = HULK.cooldown;
      }
      return;
    }
    // Roaming.
    if (s.cooldown > 0) s.cooldown--;
    if (!aware) {
      patrol(self, ctx, { homeX: s.homeX, range: s.range }, HALF_W, HULK.walkSpeed);
      return;
    }
    faceNil(self, ctx);
    const dx = p.x - self.x;
    const ahead = dx * self.facing;
    self.vx = Math.abs(dx) > HULK.near && canStep(self, ctx, HALF_W, self.facing) ? self.facing * HULK.walkSpeed : 0;
    self.anim = self.vx !== 0 ? 'move' : 'idle';
    if (s.cooldown === 0 && self.onGround && ahead > 0 && ahead <= HULK.chargeReach && Math.abs(p.y - self.y) <= HULK.chargeHeight) {
      self.vx = 0;
      enter(s, 'windup');
      self.anim = 'windup';
      ctx.emit({ kind: 'glint', actor: self.uid });
      ctx.emit({ kind: 'cue', id: `${CUE}.tell`, x: self.x, y: self.y - 1 });
    }
  },
};

/** The wall: a crash, the 1.2 s stun and three shards thrown back over its shoulders. */
function crash(self: Actor<HulkState>, ctx: ActorContext): void {
  const s = self.state;
  s.charging = false;
  self.vx = 0;
  enter(s, 'stun');
  self.anim = 'stun';
  const wx = self.x + s.dir * HALF_W;
  const sh = HULK.shards;
  const g = ACTORS.projectileGravity;
  const y0 = self.y - sh.from;
  ctx.emit({ kind: 'cue', id: `${CUE}.crash`, x: wx, y: self.y - 1.5 });
  ctx.emit({ kind: 'shake', trauma: 0.35 });
  ctx.emit({ kind: 'vfx', id: 'hit.clang', x: wx, y: self.y - 1.5, dir: s.dir });
  ctx.emit({ kind: 'vfx', id: 'quartz-hulk.crash', x: wx, y: self.y, dir: s.dir });
  ctx.emit({ kind: 'light', x: wx, y: self.y - 1.5, radius: HULK.crash.radius, ticks: HULK.crash.ticks, color: HULK.crash.color });
  for (const d of sh.land) {
    const v = lob(wx, y0, wx - s.dir * d, self.y, g, sh.rise);
    ctx.shoot({ sprite: sh.sprite, x: wx, y: y0, vx: v.vx, vy: v.vy, damage: sh.damage, radius: sh.radius, life: sh.life, gravity: 1 });
  }
}

export const QUARTZ_HULK_DEF: EnemyDef<HulkState> = {
  id: 'quartz-hulk',
  name: 'Quartz Hulk',
  suit: 'C',
  role: 'brute',
  size: 'L',
  hp: ACTORS.hp.brute,
  contactDamage: 1,
  gold: 3,
  hitbox: { x: -22, y: -40, w: 44, h: 40 },
  knockback: 0.2,
  pogo: true,
  threat: 4,
  brain: QUARTZ_HULK_BRAIN,
  view: {
    // `assets/clubs/grids/clubs-quartz-hulk.grid.ts` (64×56 frames, feet on the bottom row, facing right; P3-AN-T06).
    // Each clip fits its stage: windup 10 @ 14 = 0.71 s (84 ticks; the slam on frame 5, the last at tick 77), the
    // gallop 6 @ 16 (a 45-tick stride), the skid 6 @ 12 = 0.5 s (60), the stun 12 @ 10 = 1.2 s (144), death 6 @ 18 =
    // 0.33 s (40).
    sheet: 'clubs-quartz-hulk',
    anims: {
      idle: { frames: 6, fps: 6 },
      move: { frames: 8, fps: 12 },
      windup: { frames: 10, fps: 14, loop: false },
      attack: { frames: 6, fps: 16 },
      recover: { frames: 6, fps: 12, loop: false },
      stun: { frames: 12, fps: 10, loop: false },
      hurt: { frames: 3, fps: 30, loop: false },
      death: { frames: 6, fps: 18, loop: false },
    },
    // The quartz crown glows violet; its cyan eye and veins are drawn bright. A faint light so it reads in the dark.
    glow: { color: crystal[2]!, radius: 2 },
    light: { color: bio[0]!, radius: 1.75 },
  },
};
