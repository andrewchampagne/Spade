/**
 * Wraith (`wraith`, ♠ flitter S; progress/P3-SPADES.md's roster row; the user: "i would also like the creatures to be
 * mystical"; "fair course design"): the seraph wraith (redrawn P3-SP-T10): a cracked porcelain face with crimson eye
 * points wreathed in six ink wings tipped pearl, a violet soul-light under its chin, wisp strands that dither out; its
 * lower pair are its blades (the "claws" below).
 * It drifts through walls (`collides: false`).
 *
 * Aware (10 tiles, the reaping), it floats at ≤ 2 tiles/s to a **hover point** 2.6 tiles off Nil on its own side, level
 * with his head, and swipes on the reaping's melee token:
 *   - **Swipe**: a 60-tick rear-back (it draws up and back half a tile, the claws raised behind it, the eyes flaring;
 *     the glint on the claws from tick 54) → a 3-tile lunge at Nil's middle as marked when the rear-back ends (12
 *     tiles/s, a smear behind it; the claws' box deals 1 heart) → a 0.6 s drift back, slow and open (the punish).
 *     It only starts in the open (its body clear of terrain, a clear line to Nil), so the rear-back is always seen.
 *     A hit in the rear-back spoils it (a small foe), the token goes back.
 *   - **Intangible**: 1 s in every 3 s of its drifting (never in a swipe or its drift back): it fades to a violet
 *     outline and hits pass through it (`onHit` 0; the framework clangs, Request "Actor.intangible"), and it keeps its
 *     distance from Nil while faded. It never starts a swipe faded.
 * Knockback 0.8. Contact 1. Death: it unravels into strands, the mask cracks and falls, the soul rises. Answer: back a
 * step and a half off as the claws glint, then strike it in the drift back. Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef, PxBox } from '../../../schema/index.ts';
import { faceNil, NIL_MID, newAwareness, sense, type Awareness } from '../../../sim/level/actorsKit.ts';
import { secs, TICK_HZ } from '../../../sim/tuning.ts';
import { SPADES } from '../../palettes.ts';
import { claim, REAPING, release } from './reaping.ts';

/** Starting values (ticks, tiles, tiles/s; P3-SP-T05). The code owns them from here on; tuning goes in the progress file. */
export const WRAITH = {
  aware: REAPING.aware,
  /** Its hover point: this far off Nil on its own side, its middle this far over his middle (tiles). */
  near: 2.6,
  lift: 0.45,
  /** Drift speed (tiles/s). */
  drift: 2,
  /** Unaware: a slow bob over its post. */
  idle: { range: 0.4, speed: 0.6, period: secs(3) },
  notice: secs(0.5),
  cooldown: REAPING.cooldown,
  swipe: {
    windup: 60,
    glintAt: 54,
    /** It faces Nil through this much of the rear-back, then it is committed; it draws back this far (tiles). */
    track: 0.7,
    rear: 0.5,
    /** It starts from its hover point: Nil's middle this close to its own (tiles), at most `level` above or below. */
    trigger: 3,
    level: 2,
    /** The lunge: length (tiles) at speed (tiles/s), at most `steep` degrees off level. */
    lunge: 3,
    speed: 12,
    steep: 40,
    /** The claws' box (px, facing right, from the feet): ahead of its middle. */
    box: { x: 2, y: -15, w: 14, h: 14 } as PxBox,
    /** The drift back (the punish): this long, at this speed (tiles/s), away from Nil. */
    recover: secs(0.6),
    back: 1,
    /** A hit in the rear-back spoils it; cooldown after. */
    spoil: secs(1),
  },
  phase: {
    /** Tangible this long, then intangible `faded` (ticks of its drifting; the clock stops in a swipe). */
    solid: secs(2),
    faded: secs(1),
    /** The fade's clips: `vanish` its first ticks, `reform` its last. */
    edge: 16,
    /** Faded, it keeps at least this far from Nil (tiles). */
    keep: 1.8,
  },
} as const;

/** Its middle over its feet (tiles): a 16-px body. */
const MID = 0.5;
const CUE = 'enemy.wraith';
/** A wisp drifts off its tail now and then while it floats (ticks). */
const WISP_EVERY = 90;

export type WraithStage = 'ready' | 'windup' | 'lunge' | 'recover';

export interface WraithState {
  mem: Awareness;
  stage: WraithStage;
  t: number;
  cooldown: number;
  homeX: number;
  homeY: number;
  /** Its phase clock (ticks of drifting): faded while `cyc % (solid + faded) >= solid`. */
  cyc: number;
  /** The lunge: its velocity (tiles/s), distance left. */
  lvx: number;
  lvy: number;
  left: number;
  /** Its exact position (tiles): free flight moves in whole 1/32-tile steps with no remainder, so the brain flies it. */
  fx: number;
  fy: number;
}

const CYCLE = WRAITH.phase.solid + WRAITH.phase.faded;

/** Faded (intangible) now? Only ever in its drifting stage. */
export const faded = (s: WraithState): boolean => s.stage === 'ready' && s.cyc % CYCLE >= WRAITH.phase.solid;

function enter(s: WraithState, stage: WraithStage): void {
  s.stage = stage;
  s.t = 0;
}

/** A presentational effect: `spades.wraith.<what>`. */
function fx(self: Actor<WraithState>, ctx: ActorContext, what: string, x = self.x, y = self.y - MID, dir: number = self.facing): void {
  ctx.emit({ kind: 'vfx', id: `spades.wraith.${what}`, x, y, dir });
}

/** Steers toward (tx, ty) at up to `speed`, easing in over the last third of a tile. */
function steer(self: { x: number; y: number; vx: number; vy: number }, tx: number, ty: number, speed: number): void {
  const dx = tx - self.x;
  const dy = ty - self.y;
  const d = Math.hypot(dx, dy);
  const v = Math.min(speed, d * 3);
  self.vx = d > 1e-3 ? (dx / d) * v : 0;
  self.vy = d > 1e-3 ? (dy / d) * v : 0;
}

/** One sub-step of the framework's free flight (tiles). */
const STEP = 1 / 32;

/**
 * Flies it: the framework moves a non-colliding body in whole 1/32-tile steps and drops the remainder (a drift under
 * ≈ 1.9 tiles/s never moves), so the brain keeps its exact position, steps it by the velocity it chose and seats the
 * body there (the framework's "moved directly" path), its velocity then zero. A shove it did not make (a hit's
 * knockback in its stun) is adopted first.
 */
function fly(self: Actor<WraithState>, think: () => void): void {
  const s = self.state;
  if (Math.abs(self.x - s.fx) > 1.5 * STEP || Math.abs(self.y - s.fy) > 1.5 * STEP) {
    s.fx = self.x;
    s.fy = self.y;
  }
  think();
  s.fx += self.vx / TICK_HZ;
  s.fy += self.vy / TICK_HZ;
  self.x = s.fx;
  self.y = s.fy;
  self.vx = 0;
  self.vy = 0;
}

export const WRAITH_BRAIN: EnemyBrain<WraithState> = {
  init(self) {
    self.gravity = 0;
    self.collides = false;
    // Wraiths out of step with each other: the phase clock starts by its uid.
    return { mem: newAwareness(), stage: 'ready', t: 0, cooldown: 0, homeX: self.x, homeY: self.y, cyc: (self.uid * 97) % WRAITH.phase.solid, lvx: 0, lvy: 0, left: 0, fx: self.x, fy: self.y };
  },
  tick(self, ctx) {
    fly(self, () => think(self, ctx));
  },
  onHit(self, hit, ctx) {
    const s = self.state;
    // Faded: the blow passes through it.
    if (faded(s)) {
      ctx.emit({ kind: 'vfx', id: 'spades.wraith.pass', x: self.x, y: self.y - MID, dir: self.facing });
      return 0;
    }
    // A hit in the rear-back spoils it (a small foe); the token goes back.
    if (s.stage === 'windup') {
      enter(s, 'ready');
      s.cooldown = WRAITH.swipe.spoil;
      release(self, ctx);
    }
    return hit.damage;
  },
  onDeath(self, ctx) {
    self.anim = 'death';
    self.vx = 0;
    self.vy = 0;
    release(self, ctx);
    fx(self, ctx, 'unravel');
  },
};

/** One tick of its mind: sets its velocity (`fly` moves it), anim and attacks. */
function think(self: Actor<WraithState>, ctx: ActorContext): void {
  const s = self.state;
  const W = WRAITH.swipe;
  const F = WRAITH.phase;
  self.gravity = 0;
  self.collides = false;
  const wasAware = s.mem.aware;
  const aware = sense(self, s.mem, ctx, WRAITH.aware, MID);
  if (aware && !wasAware) s.cooldown = Math.max(s.cooldown, WRAITH.notice);
  const p = ctx.player;
  const px = p.x;
  const py = p.y - NIL_MID;
  const cy = self.y - MID;
  s.t++;
  switch (s.stage) {
    case 'windup': {
      // It draws up and back, away from Nil.
      const away = -self.facing;
      self.vx = (away * W.rear * TICK_HZ) / W.windup;
      self.vy = -(0.15 * TICK_HZ) / W.windup;
      if (s.t < W.windup * W.track) faceNil(self, ctx);
      self.anim = 'windup';
      if (s.t === W.glintAt) fx(self, ctx, 'glint');
      if (s.t >= W.windup) {
        faceNil(self, ctx, 0.05);
        const dx = Math.abs(px - self.x);
        const dy = py - cy;
        const deg = Math.max(-W.steep, Math.min(W.steep, (Math.atan2(dy, Math.max(dx, 0.01)) * 180) / Math.PI));
        const a = (deg * Math.PI) / 180;
        s.lvx = self.facing * Math.cos(a) * W.speed;
        s.lvy = Math.sin(a) * W.speed;
        s.left = W.lunge;
        enter(s, 'lunge');
        self.vx = s.lvx;
        self.vy = s.lvy;
        self.anim = 'attack';
        ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: self.x, y: cy });
        fx(self, ctx, 'lunge', self.x, cy, (Math.atan2(s.lvy, s.lvx) * 180) / Math.PI);
      }
      return;
    }
    case 'lunge': {
      self.anim = 'attack';
      ctx.attackBox(self, W.box, 1);
      if (s.t % 3 === 0) fx(self, ctx, 'smear', self.x, cy, (Math.atan2(s.lvy, s.lvx) * 180) / Math.PI);
      s.left -= W.speed / TICK_HZ;
      if (s.left <= 0) {
        release(self, ctx);
        enter(s, 'recover');
        self.anim = 'recover';
        fx(self, ctx, 'spent');
      }
      self.vx = s.lvx;
      self.vy = s.lvy;
      return;
    }
    case 'recover': {
      // The drift back: it bleeds off the lunge, then floats slowly away from him, open.
      const k = Math.min(1, s.t / 18);
      const side = Math.sign(self.x - px) || -self.facing;
      self.vx = s.lvx * (1 - k) + side * W.back * k;
      self.vy = s.lvy * (1 - k) - 0.3 * k;
      self.anim = 'recover';
      if (s.t >= W.recover) {
        enter(s, 'ready');
        s.cooldown = WRAITH.cooldown;
      }
      return;
    }
    default:
      break;
  }
  // Drifting: its phase clock runs (faded 1 s in 3), it floats to its hover point, then swipes in its turn.
  if (s.cooldown > 0) s.cooldown--;
  const was = faded(s);
  s.cyc++;
  const fade = faded(s);
  const into = (s.cyc % CYCLE) - F.solid;
  if (fade && !was) {
    ctx.emit({ kind: 'cue', id: `${CUE}.fade`, x: self.x, y: cy });
    fx(self, ctx, 'fade');
  } else if (!fade && was) fx(self, ctx, 'form');
  if ((ctx.tick + self.uid * 31) % WISP_EVERY === 0) fx(self, ctx, 'wisp');
  const clip = (base: string): string => (!fade ? base : into < F.edge ? 'vanish' : into >= F.faded - F.edge ? 'reform' : 'intangible');
  if (!aware) {
    const I = WRAITH.idle;
    const a = ((ctx.tick + self.uid * 53) / I.period) * Math.PI * 2;
    steer(self, s.homeX + Math.sin(a) * I.range, s.homeY + Math.sin(a * 2) * 0.15, I.speed);
    if (Math.abs(self.vx) > 0.1) self.facing = self.vx > 0 ? 1 : -1;
    self.anim = clip('idle');
    return;
  }
  faceNil(self, ctx);
  const dxs = self.x - px;
  const side = dxs > 0.1 ? 1 : dxs < -0.1 ? -1 : self.facing > 0 ? -1 : 1;
  const near = fade ? Math.max(WRAITH.near, F.keep + 0.4) : WRAITH.near;
  steer(self, px + side * near, py - WRAITH.lift + MID, WRAITH.drift);
  // Faded, it never drifts onto him: it backs straight off.
  if (fade && Math.hypot(dxs, cy - py) < F.keep) {
    self.vx = side * WRAITH.drift;
    self.vy = 0;
  }
  self.anim = clip(Math.hypot(self.vx, self.vy) > 0.5 ? 'move' : 'idle');
  if (fade || s.cooldown > 0) return;
  const dx = Math.abs(px - self.x);
  const dy = py - cy;
  if (dx > W.trigger || Math.abs(dy) > W.level || Math.hypot(dx, dy) > W.trigger) return;
  // In the open only: its body clear of terrain and a clear line to Nil, so the rear-back is always seen.
  if (ctx.solid(Math.floor(self.x), Math.floor(cy)) || !ctx.sightClear(self.x, cy, px, py)) return;
  if (!claim(self, ctx, 'melee', W.windup + Math.ceil((W.lunge / W.speed) * TICK_HZ))) return;
  enter(s, 'windup');
  self.vx = 0;
  self.vy = 0;
  ctx.emit({ kind: 'glint', actor: self.uid });
  ctx.emit({ kind: 'cue', id: `${CUE}.tell`, x: self.x, y: cy });
  fx(self, ctx, 'tell');
  self.anim = 'windup';
}

export const WRAITH_DEF: EnemyDef<WraithState> = {
  id: 'wraith',
  name: 'Wraith',
  suit: 'S',
  role: 'flitter',
  size: 'S',
  hp: 20,
  contactDamage: 1,
  gold: 1,
  hitbox: { x: -8, y: -16, w: 16, h: 16 },
  knockback: 0.8,
  threat: 1.5,
  brain: WRAITH_BRAIN,
  view: {
    // `assets/spades/grids/spades-wraith.grid.ts`: 56×48 frames, its middle on the frame's centre column, its body's
    // bottom (the hitbox's) on row 36: the frame sits 12 px low (the trailing tail of wisps hangs below it). The rates
    // fit the brain (120 Hz): the windup's 12 frames reach the claws' glint frame on tick 54 (`swipe.glintAt`); the
    // lunge's 4 its 30 ticks; the recovery's 8 its 72; `vanish` and `reform` the fade's 16-tick edges; the death's 8 the 40.
    sheet: 'spades-wraith',
    origin: { x: 0, y: 12 },
    anims: {
      idle: { frames: 8, fps: 8 },
      move: { frames: 8, fps: 10 },
      windup: { frames: 12, fps: (11 * TICK_HZ) / 54, loop: false },
      attack: { frames: 4, fps: (3 * TICK_HZ) / 24, loop: false },
      recover: { frames: 8, fps: (7 * TICK_HZ) / 66, loop: false },
      vanish: { frames: 4, fps: (3 * TICK_HZ) / 14, loop: false },
      intangible: { frames: 6, fps: 8 },
      reform: { frames: 4, fps: (3 * TICK_HZ) / 14, loop: false },
      hurt: { frames: 3, fps: 14, loop: false },
      death: { frames: 8, fps: 24, loop: false },
    },
    // The crimson eye points; the soul-light at its heart.
    glow: { color: SPADES.ramps['crimson']![1]!, radius: 1 },
    light: { color: SPADES.ramps['violet']![1]!, radius: 1.5, flicker: true },
  },
};
