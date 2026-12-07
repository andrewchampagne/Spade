/**
 * Tallow Pilgrim (`tallow-pilgrim`, ♣ crawler, M; P3-CL-T25, the user, 2026-12-07: "add a weird human character into
 * the clubs as well"): a pilgrim who stayed too long at the Hollows' candle shrines and became candle-tallow. A stooped
 * man in a tattered indigo cassock, rope belt and satchel; his face and hands pale melting wax, two dark eye hollows
 * with cyan pinpoints, three lit wicks on his crown. He shuffles his ledge at 1.3 tiles/s (never off it; an optional
 * `patrol` prop caps his reach); aware (Nil in sight ≤ 6 tiles) he turns and shuffles at Nil at 1.8.
 *
 * **Melt-slide:** Nil ahead within 7 tiles and about level, on the ground, cooldown done: a 66-tick windup (the wicks
 * flare, he sags, wax running; the glint) → he slumps into a glowing puddle (10 ticks) → the puddle runs along the
 * floor at 9 tiles/s toward where Nil stood at the end of the tell, up to 6 tiles or 2 past that point, stopping at
 * walls and ledge ends (never off a ledge); its box is low (22×7 px at the feet, 1 heart), so a jump clears it → a
 * 60-tick rise out of the puddle (the punish) → 2.2 s cooldown. A hit during the windup cancels it.
 *
 * **Twist:** melted or sliding, side and up swings splash through him (0 damage, a wax splash: the hurtbox can't
 * shrink, so this stands in for "too low to hit"); a down attack or pogo, shots, abilities and the Maul land. His
 * contact is the brain's (the def's `contactDamage` is 0): the standing body's box, then the low puddle's, so the jump
 * over the slide is honest. He dies melting down, his wicks guttering out. Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef, PxBox } from '../../../schema/index.ts';
import {
  canStep, dxToNil, faceNil, interrupt, newAwareness, newCycle, patrol, sense, startWindup, stepCycle, type AttackCycle,
  type Awareness,
} from '../../../sim/level/actorsKit.ts';
import { ACTORS, secs, TICK_HZ } from '../../../sim/tuning.ts';
import { CLUBS } from '../../palettes.ts';

const r = CLUBS.ramps;

/** His numbers (ticks, tiles, tiles/s, px boxes; new with the enemy, P3-CL-T25). The code owns them. */
export const TALLOW_PILGRIM = {
  walk: 1.3,
  chase: 1.8,
  /** Reach either side of his spawn when no `patrol` prop is set: the whole ledge. */
  range: Infinity,
  aware: ACTORS.awareCrawler,
  /** His eye height (tiles over the feet) for sight. */
  eye: 1.45,
  /** He starts the melt when Nil is this close ahead (tiles) and his feet within `rise` of his own. */
  reach: 7,
  rise: 1.5,
  /** On cooldown he stops closing in this near (tiles). */
  near: 1.4,
  /** He won't melt with less floor than this ahead (tiles): no slide in place at a ledge end. */
  minRun: 1,
  windup: 66,
  /** The flare at the glint: the windup's last (glint) frame shows from this tick (10 frames at 18 fps). */
  flareAt: 60,
  /** Slumping into the puddle (ticks). */
  melt: 10,
  /** The slide: speed, the most it runs, how far past Nil's mark; its low box (px) and hearts. */
  slide: { speed: 9, max: 6, past: 2, box: { x: -11, y: -7, w: 22, h: 7 }, damage: 1 },
  /** The rise out of the puddle (the punish), and when its slurp sounds. */
  reform: 60,
  reformCue: 10,
  cooldown: secs(2.2),
  interruptCooldown: secs(0.8),
  /** A beat after he first notices Nil before the first melt. */
  notice: secs(0.4),
  /** Contact hearts, dealt by the brain through `body` (standing; the hurtbox inset 2 px, as the framework's) or the slide's box. */
  contact: 1,
  body: { x: -5, y: -26, w: 10, h: 26 },
  /** His death: the wicks' last flare as they gutter. */
  light: { radius: 2, ticks: secs(0.6), color: r['amber']![2]! },
  /** Presentational emits (ticks): a drip off his hand every `drip` as he shuffles, faster through the windup, the slide's trail. */
  fx: { drip: 44, windupDrip: 9, windupDripFrom: 18, trail: 3 },
} as const;

/** Half his 14 px body and half the 22 px puddle, in tiles (ledge and wall checks). */
const HALF_W = 7 / 16;
const PUDDLE_HALF = 11 / 16;
const CUE = 'enemy.tallow-pilgrim';
const K = TALLOW_PILGRIM;
/** The active stage holds the melt and the slide; it ends itself when the slide stops (this cap is a backstop). */
const TIMING = { windup: K.windup, active: K.melt + Math.ceil((K.slide.max / K.slide.speed) * TICK_HZ) + 12, recover: K.reform, cooldown: K.cooldown };

export interface TallowPilgrimState {
  mem: Awareness;
  cyc: AttackCycle;
  homeX: number;
  range: number;
  /** The slide's direction and where it ends (tiles), set as he melts. */
  dir: 1 | -1;
  endX: number;
  sliding: boolean;
}

/** A spawned actor carries its entity props (`ActorRecord.props`); brains see them through this narrow view. */
const propsOf = (self: object): Readonly<Record<string, unknown>> => ('props' in self ? ((self as { props?: Record<string, unknown> }).props ?? {}) : {});

/** Is the floor clear for the puddle's front `d` tiles further along `dir`: no wall, ground under it? */
function clear(self: Actor<TallowPilgrimState>, ctx: ActorContext, dir: 1 | -1, d: number): boolean {
  const x = Math.floor(self.x + dir * (d + PUDDLE_HALF));
  return !ctx.solid(x, Math.floor(self.y - 0.25)) && ctx.ground(x, Math.floor(self.y + 0.05));
}

/** How far (tiles, ≤ `want`) the puddle can run `dir` on his own ledge. */
function runAhead(self: Actor<TallowPilgrimState>, ctx: ActorContext, dir: 1 | -1, want: number): number {
  let d = 0;
  for (let s = 0.25; s <= want + 1e-6; s += 0.25) {
    if (!clear(self, ctx, dir, s)) break;
    d = s;
  }
  return d;
}

/** A presentational effect at his feet (`vfx` events only: no state, no RNG). */
const fx = (self: Actor<TallowPilgrimState>, ctx: ActorContext, id: string, dir: number): void =>
  ctx.emit({ kind: 'vfx', id: `clubs.tallow.${id}`, x: self.x, y: self.y, dir });

const cue = (self: Actor<TallowPilgrimState>, ctx: ActorContext, what: string, up = 0.5): void =>
  ctx.emit({ kind: 'cue', id: `${CUE}.${what}`, x: self.x, y: self.y - up });

/** His contact: the standing body, or the low puddle while melted. */
const touch = (self: Actor<TallowPilgrimState>, ctx: ActorContext, low: boolean): void =>
  ctx.attackBox(self, (low ? K.slide.box : K.body) as PxBox, K.contact);

/** The windup ends: he slumps; the slide's mark is where Nil stands now. */
function melt(self: Actor<TallowPilgrimState>, ctx: ActorContext): void {
  const s = self.state;
  s.dir = self.facing;
  const want = Math.min(K.slide.max, Math.max(0, s.dir * dxToNil(self, ctx)) + K.slide.past);
  s.endX = self.x + s.dir * want;
  s.sliding = false;
  self.vx = 0;
  cue(self, ctx, 'melt');
  fx(self, ctx, 'melt', s.dir);
}

/** The slide stops (its mark, a wall, a ledge end): the puddle slaps to rest and the reform begins. */
function stop(self: Actor<TallowPilgrimState>, ctx: ActorContext): void {
  const s = self.state;
  self.vx = 0;
  s.cyc.stage = 'recover';
  s.cyc.t = 0;
  cue(self, ctx, 'impact', 0.2);
  fx(self, ctx, 'stop', s.dir);
}

export const TALLOW_PILGRIM_BRAIN: EnemyBrain<TallowPilgrimState> = {
  init(self) {
    const p = propsOf(self)['patrol'];
    return {
      mem: newAwareness(), cyc: newCycle(0), homeX: self.x, range: typeof p === 'number' && p > 0 ? p : K.range,
      dir: self.facing, endX: self.x, sliding: false,
    };
  },
  tick(self, ctx) {
    const s = self.state;
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, K.aware, K.eye);
    if (aware && !wasAware) s.cyc.cooldown = Math.max(s.cyc.cooldown, K.notice);
    if (stepCycle(s.cyc, TIMING) === 'fire') melt(self, ctx);
    const t = s.cyc.t;
    if (s.cyc.stage === 'active') {
      if (t < K.melt) {
        self.vx = 0;
        self.anim = 'melt';
        touch(self, ctx, t >= K.melt / 2);
        return;
      }
      self.anim = 'attack';
      if (!s.sliding) {
        s.sliding = true;
        cue(self, ctx, 'attack', 0.2);
      }
      const rem = (s.endX - self.x) * s.dir;
      const step = Math.min(K.slide.speed / TICK_HZ, Math.max(0, rem));
      if (rem <= 0.02 || !clear(self, ctx, s.dir, step)) stop(self, ctx);
      else {
        self.vx = s.dir * Math.min(K.slide.speed, rem * TICK_HZ);
        if ((t - K.melt) % K.fx.trail === 0) fx(self, ctx, 'trail', s.dir);
        ctx.attackBox(self, K.slide.box, K.slide.damage);
        return;
      }
    }
    if (s.cyc.stage === 'recover') {
      self.vx = 0;
      self.anim = 'reform';
      if (s.cyc.t === K.reformCue) {
        cue(self, ctx, 'reform');
        fx(self, ctx, 'reform', self.facing);
      }
      touch(self, ctx, s.cyc.t < K.reform / 2);
      return;
    }
    touch(self, ctx, false);
    if (s.cyc.stage === 'windup') {
      self.vx = 0;
      self.anim = 'windup';
      faceNil(self, ctx);
      if (t === K.flareAt) fx(self, ctx, 'flare', self.facing);
      else if (t >= K.fx.windupDripFrom && t % K.fx.windupDrip === 0) fx(self, ctx, 'drip', self.facing);
      return;
    }
    if (!aware) patrol(self, ctx, { homeX: s.homeX, range: s.range }, HALF_W, K.walk);
    else {
      faceNil(self, ctx);
      const dx = Math.abs(dxToNil(self, ctx));
      const level = Math.abs(ctx.player.y - self.y) <= K.rise;
      const inReach = dx <= K.reach && level;
      const out = (self.x - s.homeX) * self.facing >= s.range;
      const closing = (!inReach || dx > K.near) && !out;
      self.vx = closing && canStep(self, ctx, HALF_W, self.facing) ? self.facing * K.chase : 0;
      self.anim = self.vx !== 0 ? 'move' : 'idle';
      if (
        inReach && s.cyc.cooldown === 0 && self.onGround && runAhead(self, ctx, self.facing, K.minRun) >= K.minRun &&
        ctx.sightClear(self.x, self.y - K.eye, ctx.player.x, ctx.player.y - 0.66)
      ) {
        self.vx = 0;
        self.anim = 'windup';
        startWindup(s.cyc, self, ctx, CUE);
        return;
      }
    }
    if (self.vx !== 0 && (ctx.tick + self.uid * 11) % K.fx.drip === 0) fx(self, ctx, 'drip', self.facing);
  },
  onHit(self, hit, ctx) {
    const s = self.state;
    if (s.cyc.stage === 'windup') interrupt(s.cyc, K.interruptCooldown);
    else if (s.cyc.stage === 'active' && hit.source === 'melee' && hit.dir !== 'down' && !hit.stagger && !hit.breaksShield) {
      // Too low to hit: the swing splashes through the wax.
      ctx.emit({ kind: 'vfx', id: 'clubs.tallow.splash', x: self.x, y: self.y, dir: hit.fromX <= self.x ? 1 : -1 });
      return 0;
    }
    return hit.damage;
  },
  onDeath(self, ctx) {
    const L = K.light;
    ctx.emit({ kind: 'light', x: self.x, y: self.y - 1.6, radius: L.radius, ticks: L.ticks, color: L.color });
  },
};

export const TALLOW_PILGRIM_DEF: EnemyDef<TallowPilgrimState> = {
  id: 'tallow-pilgrim',
  name: 'Tallow Pilgrim',
  suit: 'C',
  role: 'crawler',
  size: 'M',
  hp: 20,
  // His contact (1 heart) is the brain's, shaped to the standing body or the low puddle (`TALLOW_PILGRIM.contact`).
  contactDamage: 0,
  gold: 1,
  hitbox: { x: -7, y: -28, w: 14, h: 28 },
  knockback: 1,
  pogo: true,
  threat: 1,
  brain: TALLOW_PILGRIM_BRAIN,
  view: {
    // `assets/clubs/grids/clubs-tallow-pilgrim.grid.ts` (44×40 frames, the feet's outline on the bottom row). The rates
    // fit the brain's ticks (120 Hz): the windup's 10 frames span its 66 (the glint frame from tick 60, the flare), the
    // melt's 4 its 10, the reform's 8 its 60, the death's 6 the 40 the body lingers; the slide (`attack`) loops 6 at
    // 15; move: two steps per loop at 12 fps (a planted foot sweeps 7 px in 4 frames, 1.3 tiles/s; the 1.8 chase shuffles).
    sheet: 'clubs-tallow-pilgrim',
    anims: {
      idle: { frames: 6, fps: 6 },
      move: { frames: 8, fps: 12 },
      windup: { frames: 10, fps: 18, loop: false },
      melt: { frames: 4, fps: 48, loop: false },
      attack: { frames: 6, fps: 15 },
      reform: { frames: 8, fps: 16, loop: false },
      hurt: { frames: 3, fps: 12, loop: false },
      death: { frames: 6, fps: 18, loop: false },
    },
    glow: { color: r['amber']![3]!, radius: 2, flicker: true },
    light: { color: r['amber']![2]!, radius: 2.5, flicker: true },
  },
};
