/**
 * Cinderback (`cinderback`, ♥ ranged, L; P3-HE-T06, the user: "mostly beast focused ... they move quick and are
 * large"): a long, low teal salamander of the Heartwood, a row of glowing ember spots down its back, ember eyes. It
 * noses about its patch of the forest floor; with Nil in sight within 12 tiles (the hunt, `hunt.ts`) it **scurries**
 * (≈ 6 tiles/s) to keep 5–9 tiles from him, and when he closes to 3 it **darts** away (a quick burst). Walls and ledge
 * ends stop both (it never runs off a ledge), so it can be **cornered**.
 * **The spit** (a hunt ranged token): with Nil 2.5–10 tiles off in a clear line, a 66-tick **rear-up** (the front half
 * lifts, the throat and the back spots flare; a glint on the windup's last frame; a rising hiss) → a **fan of three
 * arcing cinder globs** (gravity) at the floor under Nil's mark at the release, 2 tiles short of it and 2 past it, each
 * 1 heart, light (a swing cuts it), bursting in embers where it lands (no lingering hazard) → it drops back down (0.6 s,
 * the punish). Its body is a 1-heart contact like any beast's; its back is a pogo target. A hit in the rear-up spoils
 * the spit. Answer: step between the globs (or out of the fan) at the glint; run it into a wall or a ledge end; pogo
 * its back. Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef } from '../../../schema/index.ts';
import { canStep, dxToNil, faceNil, lob, NIL_MID, newAwareness, patrol, sense, type Awareness } from '../../../sim/level/actorsKit.ts';
import { ACTORS, secs } from '../../../sim/tuning.ts';
import { HEARTS } from '../../palettes.ts';
import { claim, groundBelow, HUNT, patrolRange, release } from './hunt.ts';

/** Starting values (ticks, tiles, tiles/s; P3-HE-T06). The code owns them from here on; tuning goes in the progress file. */
export const CINDERBACK = {
  aware: HUNT.aware,
  patrolRange: 3,
  /** Nosing about (patrol) and the scurry that keeps its spacing (tiles/s). */
  walk: 1.8,
  scurry: 6,
  /** It keeps Nil between `near` and `far` tiles off. */
  near: 5,
  far: 9,
  /** Nil within `within` tiles: a burst away at `speed` for up to `ticks` (walls and ledge ends stop it), then a rest. */
  dart: { within: 3, speed: 13, ticks: secs(0.3), rest: secs(1.2) },
  notice: secs(0.3),
  cooldown: secs(1.8),
  windup: secs(0.55),
  /** It spits with Nil this far off (tiles); inside `near` only when it cannot back off (cornered). */
  range: { min: 2.5, max: 10 },
  /** The fan: globs at the floor under Nil's mark and `spread` tiles short and long of it (the short one ≥ `closest` out). */
  spread: 2,
  closest: 1,
  /** The arcs: the apex `rise` tiles over the higher end (flatter, ≥ `lowRise`, under a ceiling); × ACTORS.projectileGravity. */
  rise: 2.2,
  lowRise: 0.6,
  glob: { sprite: 'hearts-cinder', radius: 3.5, damage: 1, life: secs(3), gravity: 1 },
  /** A small, brief ember light where each lands (presentation only). */
  light: { radius: 1.2, ticks: secs(0.35), color: HEARTS.ramps['ember']![0]! },
  /** The mouth at the release (tiles from the feet, facing right): the head reared up. */
  mouth: { x: 1.4, y: 1.1 },
  recover: secs(0.6),
  interruptCooldown: secs(0.6),
  /**
   * Presentational: the rear-up tick of the view's glint frame (its last; the def's fps), the spots' smoulder while it
   * flares, scurry dust.
   */
  glintAt: 63,
  smoulderEvery: 12,
  dustEvery: 8,
} as const;

/** Half its body's width (tiles): the 44-px hurtbox. */
const HALF_W = 22 / 16;
const CUE = 'enemy.cinderback';

export type CinderbackStage = 'ready' | 'dart' | 'windup' | 'recover';

export interface CinderbackState {
  mem: Awareness;
  stage: CinderbackStage;
  t: number;
  cooldown: number;
  /** Ticks before it may dart again. */
  rest: number;
  homeX: number;
  range: number;
  dir: 1 | -1;
}

const windupOf = (): number => Math.max(CINDERBACK.windup, ACTORS.minWindup);

/** A presentational effect at the feet: `hearts.cinderback.<what>`. */
function fx(self: Actor<CinderbackState>, ctx: ActorContext, what: string, dir: number = self.facing): void {
  ctx.emit({ kind: 'vfx', id: `hearts.cinderback.${what}`, x: self.x, y: self.y, dir });
}

function enter(s: CinderbackState, stage: CinderbackStage): void {
  s.stage = stage;
  s.t = 0;
}

/** How high an arc from (x0, y0) toward x1 may rise under the ceiling (tiles over the higher end). */
function riseFor(ctx: ActorContext, x0: number, y0: number, x1: number, top: number): number {
  let room = CINDERBACK.rise + 1;
  for (const x of [x0, (x0 + x1) / 2, x1])
    for (let k = 1; k <= Math.ceil(CINDERBACK.rise) + 1; k++)
      if (ctx.solid(Math.floor(x), Math.floor(Math.min(y0, top) - k))) {
        room = Math.min(room, k - 0.6);
        break;
      }
  return Math.max(CINDERBACK.lowRise, Math.min(CINDERBACK.rise, room));
}

/** The release: three arcing globs at the floor under Nil's mark, short of it and past it. */
function spit(self: Actor<CinderbackState>, ctx: ActorContext): void {
  const p = ctx.player;
  const dir = self.facing;
  const x0 = self.x + dir * CINDERBACK.mouth.x;
  const y0 = self.y - CINDERBACK.mouth.y;
  const g = ACTORS.projectileGravity * CINDERBACK.glob.gravity;
  const mark = p.x;
  const out = Math.max(CINDERBACK.closest, (mark - x0) * dir - CINDERBACK.spread);
  const b = CINDERBACK.glob;
  for (const tx of [x0 + dir * out, mark, mark + dir * CINDERBACK.spread]) {
    const ty = groundBelow(ctx, tx, Math.min(p.y, self.y) - 0.5, 8) ?? p.y;
    const v = lob(x0, y0, tx, ty, g, riseFor(ctx, x0, y0, tx, ty));
    ctx.shoot({
      sprite: b.sprite, x: x0, y: y0, vx: v.vx, vy: v.vy, damage: b.damage, radius: b.radius, life: b.life, gravity: b.gravity,
      impactLight: CINDERBACK.light,
    });
  }
  ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: x0, y: y0 });
  fx(self, ctx, 'spit', dir);
}

export const CINDERBACK_BRAIN: EnemyBrain<CinderbackState> = {
  init(self) {
    return { mem: newAwareness(), stage: 'ready', t: 0, cooldown: 0, rest: 0, homeX: self.x, range: patrolRange(self, CINDERBACK.patrolRange), dir: self.facing };
  },
  tick(self, ctx) {
    const s = self.state;
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, CINDERBACK.aware, 0.6);
    if (aware && !wasAware) s.cooldown = Math.max(s.cooldown, CINDERBACK.notice);
    if (s.rest > 0) s.rest--;
    s.t++;
    switch (s.stage) {
      case 'windup': {
        // The rear-up: the front lifts, the throat and spots flare.
        self.vx = 0;
        const len = windupOf();
        if (s.t < len * 0.6) faceNil(self, ctx);
        if (s.t % CINDERBACK.smoulderEvery === 0) fx(self, ctx, 'smoulder', s.t / len);
        if (s.t === CINDERBACK.glintAt) fx(self, ctx, 'glint');
        self.anim = 'windup';
        if (s.t >= len) {
          spit(self, ctx);
          enter(s, 'recover');
          self.anim = 'attack';
        }
        return;
      }
      case 'recover': {
        // The spit's follow-through, then it drops back onto its forelegs (the punish).
        self.vx = 0;
        self.anim = s.t < 30 ? 'attack' : 'recover';
        if (s.t >= CINDERBACK.recover) {
          enter(s, 'ready');
          s.cooldown = CINDERBACK.cooldown;
          release(self, ctx);
        }
        return;
      }
      case 'dart': {
        // A burst away from Nil; a wall or a ledge end stops it dead (cornered).
        const go = s.t <= CINDERBACK.dart.ticks && canStep(self, ctx, HALF_W, s.dir);
        self.vx = go ? s.dir * CINDERBACK.dart.speed : 0;
        self.anim = 'run';
        if (go && s.t % 4 === 0) fx(self, ctx, 'dart', s.dir);
        if (!go) {
          enter(s, 'ready');
          s.rest = CINDERBACK.dart.rest;
          faceNil(self, ctx);
        }
        return;
      }
      default:
        break;
    }
    // Ready: nose about, or keep its spacing (darting when crowded) and wait for a token.
    if (s.cooldown > 0) s.cooldown--;
    if (!aware) {
      patrol(self, ctx, { homeX: s.homeX, range: s.range }, HALF_W, CINDERBACK.walk);
      return;
    }
    const dx = dxToNil(self, ctx);
    const dist = Math.abs(dx);
    const away: 1 | -1 = dx > 0 ? -1 : 1;
    const toward: 1 | -1 = away > 0 ? -1 : 1;
    const canAway = self.onGround && canStep(self, ctx, HALF_W, away);
    if (dist <= CINDERBACK.dart.within && s.rest === 0 && canAway) {
      s.dir = away;
      self.facing = away;
      self.vx = away * CINDERBACK.dart.speed;
      enter(s, 'dart');
      ctx.emit({ kind: 'cue', id: `${CUE}.dart`, x: self.x, y: self.y - 0.5 });
      fx(self, ctx, 'dart', away);
      self.anim = 'run';
      return;
    }
    if (dist < CINDERBACK.near && canAway) {
      self.facing = away;
      self.vx = away * CINDERBACK.scurry;
    } else if (dist > CINDERBACK.far && self.onGround && canStep(self, ctx, HALF_W, toward)) {
      self.facing = toward;
      self.vx = toward * CINDERBACK.scurry;
    } else {
      self.vx = 0;
      faceNil(self, ctx);
    }
    self.anim = self.vx !== 0 ? 'move' : 'idle';
    if (self.vx !== 0 && s.t % CINDERBACK.dustEvery === 0) fx(self, ctx, 'scurry', self.facing);
    // It spits from its spacing, or point-blank when cornered.
    const spacing = dist >= CINDERBACK.near - 0.5 || !canAway;
    const inRange = dist >= CINDERBACK.range.min && dist <= CINDERBACK.range.max;
    if (s.cooldown === 0 && spacing && inRange && self.onGround && ctx.sightClear(self.x, self.y - 0.6, ctx.player.x, ctx.player.y - NIL_MID) && claim(self, ctx, 'ranged', windupOf() + secs(0.4))) {
      self.vx = 0;
      faceNil(self, ctx);
      enter(s, 'windup');
      ctx.emit({ kind: 'glint', actor: self.uid });
      ctx.emit({ kind: 'cue', id: `${CUE}.tell`, x: self.x, y: self.y - 1 });
      self.anim = 'windup';
    }
  },
  onHit(self, hit, ctx) {
    const s = self.state;
    // A hit in the rear-up spoils the spit.
    if (s.stage === 'windup') {
      enter(s, 'ready');
      s.cooldown = CINDERBACK.interruptCooldown;
      release(self, ctx);
    }
    return hit.damage;
  },
  onDeath(self, ctx) {
    self.anim = 'death';
    release(self, ctx);
  },
};

export const CINDERBACK_DEF: EnemyDef<CinderbackState> = {
  id: 'cinderback',
  name: 'Cinderback',
  suit: 'H',
  role: 'ranged',
  size: 'L',
  hp: 22,
  contactDamage: 1,
  gold: 2,
  hitbox: { x: -22, y: -16, w: 44, h: 16 },
  knockback: 0.5,
  // Its back is a pogo target.
  pogo: true,
  threat: 2,
  brain: CINDERBACK_BRAIN,
  view: {
    // `assets/hearts/grids/hearts-cinderback.grid.ts` (on the animation kit): 64×28 frames, the feet on the bottom row,
    // the body's centre on the frame's centre column. The rates fit the brain (120 Hz): the scurry's 8 frames loop (the
    // dart runs the same stride faster); the rear-up's 9 span its 66 ticks (the glint frame from tick 63, `glintAt`);
    // the spit's 4 its first 30 ticks of the recovery, the settle's 4 the other 42; the death's 6 the 40.
    sheet: 'hearts-cinderback',
    anims: {
      idle: { frames: 6, fps: 6 },
      move: { frames: 8, fps: 18 },
      run: { frames: 8, fps: 30 },
      windup: { frames: 9, fps: 15.3, loop: false },
      attack: { frames: 4, fps: 14, loop: false },
      recover: { frames: 4, fps: 10, loop: false },
      hurt: { frames: 2, fps: 12, loop: false },
      death: { frames: 6, fps: 16, loop: false },
    },
    // The ember eyes and back spots (§12.7 accent).
    glow: { color: HEARTS.ramps['ember']![1]!, radius: 1 },
  },
};
