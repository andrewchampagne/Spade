/**
 * Scythe Acolyte (`scythe-acolyte`, ♠ ranged M; progress/P3-SPADES.md's roster and variant table; the user: "i would
 * also like the creatures to be mystical"; "lots of smooth characters, and fair course design"): a levitating mystic
 * of the cloud cathedral (redrawn P3-SP-T10, the user: "a little more human"). A hooded ink robe trimmed in pearl,
 * faint violet runes stitched down its front, a gaunt human face under the hood (pale skin, hollow cheeks, lank dark
 * hair, dark-ringed sockets with two crimson eye points); its hem frays into wisps that never touch the floor (it floats
 * a hand's breadth up, bobbing). It carries a crescent scythe with a pearl edge-glow.
 *
 * Its body is grounded (the float is drawn), so it never leaves its platform: it glides at 1.2 tiles/s to keep its
 * band off Nil (`canStep`: no ledge-dropping, no walking into walls) and, aware (10 tiles, the reaping), throws on
 * the reaping's ranged token:
 *   - **Boomerang scythe**: a 72-tick wind (the scythe drawn back, the runes flaring; the glint on the blade's edge
 *     from tick 66) → the scythe spins out 7 tiles at 12 tiles/s, brakes over its last 1.5 tiles and homes back to
 *     its hand (`acolyte-scythe`, a minion actor: projectiles draw one frame and are not pogo surfaces, Requests
 *     #4–#5). While it flies the acolyte is **unarmed** (its bare clips, a hand held out to call it back); the catch
 *     rings and it recovers 0.6 s (the punish). It only throws with a clear line and Nil about level (a flat throw),
 *     so the wind is always seen. A hit in the wind spoils it (an M foe), the token goes back.
 * Per-spawn variants (`variantOf`, extra camelCase clips in the one sheet):
 *   - `acolyte`: a flat side-arm throw at chest height: out and back at the same height. Crouch under it (Nil's
 *     crouched body is 0.8 tiles tall; the scythe's lowest pixel flies 15 px over the floor) or jump it.
 *   - `abbess`: a nun: a tall peaked veil over a white wimple framing her face, a veil down her back and a bronze
 *     reliquary. An underhand lob that arcs high over Nil (she throws
 *     with him 2–5.5 tiles off, so the arc clears his head) and lands behind him, then comes back **skimming the
 *     floor**: jump it on its return. She keeps a closer band (3.5–5.5 tiles) to match.
 * The returning scythe is a pogo surface: down-strike it and bounce. Knockback 0.3. Contact 1. Answer: close in while
 * its hands are empty, or dodge the return and strike it in the catch. Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef, PxBox } from '../../../schema/index.ts';
import { canStep, faceNil, NIL_MID, newAwareness, sense, type Awareness } from '../../../sim/level/actorsKit.ts';
import { secs, TICK_HZ } from '../../../sim/tuning.ts';
import { SPADES } from '../../palettes.ts';
import { claim, REAPING, release } from './reaping.ts';
import { clipOf, variantAnims, variantOf } from './variant.ts';

export const ACOLYTE_VARIANTS = ['acolyte', 'abbess'] as const;
export type AcolyteVariant = (typeof ACOLYTE_VARIANTS)[number];

interface Kit {
  /** It glides to keep Nil within this band (tiles, centre to centre). */
  readonly keep: readonly [number, number];
  /** It throws with Nil this far off (tiles), about level. */
  readonly reach: readonly [number, number];
  /** The scythe's flight: flat at its hand's height, or a lob that comes back skimming the floor. */
  readonly path: 'flat' | 'lob';
}

/** Starting values (ticks, tiles, tiles/s; P3-SP-T05). The code owns them from here on; tuning goes in the progress file. */
export const ACOLYTE = {
  aware: REAPING.aware,
  /** Its glide (tiles/s); unaware it drifts its post. */
  drift: 1.2,
  idle: { range: 2, speed: 0.5 },
  /** Nil's feet within this of its own (tiles) for a throw: a flat throw needs him about level. */
  level: 0.6,
  notice: secs(0.5),
  cooldown: REAPING.cooldown,
  /** A hit in the wind spoils it; cooldown after. */
  spoil: secs(0.8),
  throw: {
    windup: 72,
    glintAt: 66,
    /** It faces Nil through this much of the wind, then it is committed. */
    track: 0.6,
    /** The throw's follow-through (the `attack` clip, ticks), then its bare clips while the scythe flies. */
    follow: 24,
    /** The catch, then the recovery (the punish): `catch` plays its first `catchTicks`. */
    recover: secs(0.6),
    catchTicks: 22,
    /** No catch by then (the scythe lost): it re-forms in its hand. */
    lost: secs(5),
  },
  variants: {
    acolyte: { keep: [5, 8], reach: [2, 7], path: 'flat' },
    abbess: { keep: [3.5, 5.5], reach: [2, 5.5], path: 'lob' },
  } satisfies Record<AcolyteVariant, Kit>,
} as const;

/** The scythe's flight (tiles, tiles/s, ticks). */
export const SCYTHE = {
  out: 7,
  speed: 12,
  /** It brakes to a stop over the last `brake` tiles out, and gathers speed back at the same rate. */
  brake: 1.5,
  /** Its hand (where the scythe leaves and is caught): ahead of the acolyte's middle, the scythe's box bottom this high. */
  hand: { x: 0.6, y: 15 / 16 },
  /** The lob: its peak over the straight line (tiles); the skim: the box bottom over the floor on the way back. */
  lob: 2.4,
  skim: 1 / 16,
  /** The abbess's return rises to her hand once this close (tiles to the side). */
  rise: 1,
  /** Caught within this of the hand (tiles). */
  catchR: 0.35,
  /** Never out longer than this: it vanishes back to its hand. */
  timeout: secs(4),
  /** After a blow on it (a pogo from above), it deals nothing this long (ticks): the bounce is always clean. */
  safe: 18,
  /** A soft whirr every this many ticks of flight. */
  whirr: 30,
} as const;

const HALF_W = 11 / 16;
const CUE = 'enemy.scythe-acolyte';
const SCUE = 'enemy.acolyte-scythe';
/** Its middle over its feet (tiles): a 30-px body. */
const MID = 15 / 16;
/** The scythe's hurtbox (px from its box's bottom-centre) and the blade's damage box inside it. */
const SCYTHE_BOX: PxBox = { x: -7, y: -12, w: 14, h: 12 };
const BLADE_BOX: PxBox = { x: -6, y: -10, w: 12, h: 9 };
/** Braking rate (tiles/s²): from full speed to a stop over `brake` tiles. */
const BRAKE = (SCYTHE.speed * SCYTHE.speed) / (2 * SCYTHE.brake);
/** Ticks the token is held for a throw: the wind and the scythe's whole flight, with slack (released on the catch). */
const HOLD = ACOLYTE.throw.windup + Math.ceil(((2 * SCYTHE.out) / SCYTHE.speed + (2 * SCYTHE.speed) / BRAKE) * TICK_HZ) + 60;

export type AcolyteStage = 'ready' | 'windup' | 'flight' | 'recover';

export interface AcolyteState {
  variant: AcolyteVariant;
  mem: Awareness;
  stage: AcolyteStage;
  t: number;
  cooldown: number;
  homeX: number;
  /** Its scythe in flight (uid; 0 = in hand) and whether it came back this tick. */
  scythe: number;
  caught: boolean;
}

const kitOf = (s: AcolyteState): Kit => ACOLYTE.variants[s.variant];
const clip = (s: AcolyteState, name: string): string => clipOf(s.variant, 'acolyte', name);

function enter(s: AcolyteState, stage: AcolyteStage): void {
  s.stage = stage;
  s.t = 0;
}

/** A presentational effect at its middle: `spades.acolyte.<what>` (`dir` its facing). */
function fx(self: Actor<AcolyteState>, ctx: ActorContext, what: string, x = self.x, y = self.y - MID): void {
  ctx.emit({ kind: 'vfx', id: `spades.acolyte.${what}`, x, y, dir: self.facing });
}

/** Its hand (where the scythe's box bottom-centre leaves and is caught). */
export const handOf = (self: { x: number; y: number; facing: 1 | -1 }): { x: number; y: number } => ({ x: self.x + self.facing * SCYTHE.hand.x, y: self.y - SCYTHE.hand.y });

/**
 * The owner of the scythe being spawned: `ctx.spawn` runs the child's `init` synchronously and returns nothing, so the
 * acolyte names itself here just before it spawns, and the scythe's `init` links back and clears it.
 */
let pending: { ctx: ActorContext; owner: Actor<AcolyteState> } | null = null;
/** True once the scythe's `init` has taken `pending`. */
const linked = (): boolean => pending === null;

export const ACOLYTE_BRAIN: EnemyBrain<AcolyteState> = {
  init(self, ctx) {
    return { variant: variantOf(self, ctx, ACOLYTE_VARIANTS), mem: newAwareness(), stage: 'ready', t: 0, cooldown: 0, homeX: self.x, scythe: 0, caught: false };
  },
  tick(self, ctx) {
    const s = self.state;
    const k = kitOf(s);
    const T = ACOLYTE.throw;
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, ACOLYTE.aware, MID);
    if (aware && !wasAware) s.cooldown = Math.max(s.cooldown, ACOLYTE.notice);
    s.t++;
    switch (s.stage) {
      case 'windup': {
        self.vx = 0;
        if (s.t < T.windup * T.track) faceNil(self, ctx);
        self.anim = clip(s, 'windup');
        if (s.t === T.glintAt) fx(self, ctx, s.variant === 'abbess' ? 'glint.abbess' : 'glint');
        if (s.t >= T.windup) throwScythe(self, ctx);
        return;
      }
      case 'flight': {
        // Unarmed while the scythe flies: it holds its band, a hand held out to call the scythe back.
        if (s.caught || s.t >= T.lost) {
          catchIt(self, ctx);
          return;
        }
        if (aware) keepBand(self, ctx, k);
        else self.vx = 0;
        self.anim = s.t < T.follow ? clip(s, 'attack') : clip(s, self.vx !== 0 ? 'moveBare' : 'idleBare');
        return;
      }
      case 'recover': {
        self.vx = 0;
        self.anim = clip(s, s.t < T.catchTicks ? 'catch' : 'recover');
        if (s.t >= T.recover) {
          enter(s, 'ready');
          s.cooldown = ACOLYTE.cooldown;
        }
        return;
      }
      default:
        break;
    }
    if (s.cooldown > 0) s.cooldown--;
    if (!aware) {
      drift(self, ctx, s);
      self.anim = clip(s, self.vx !== 0 ? 'move' : 'idle');
      return;
    }
    keepBand(self, ctx, k);
    self.anim = clip(s, self.vx !== 0 ? 'move' : 'idle');
    if (s.cooldown > 0 || !self.onGround) return;
    const p = ctx.player;
    const dx = Math.abs(p.x - self.x);
    if (dx < k.reach[0] || dx > k.reach[1] || Math.abs(p.y - self.y) > ACOLYTE.level) return;
    // A clear line from its hand to Nil's middle: the wind is always seen, the throw never starts through a wall.
    const h = handOf(self);
    if (!ctx.sightClear(self.x, self.y - MID, p.x, p.y - NIL_MID) || !ctx.sightClear(h.x, h.y - 0.4, p.x, h.y - 0.4)) return;
    if (!claim(self, ctx, 'ranged', HOLD)) return;
    self.vx = 0;
    enter(s, 'windup');
    ctx.emit({ kind: 'glint', actor: self.uid });
    ctx.emit({ kind: 'cue', id: `${CUE}.tell`, x: self.x, y: self.y - MID });
    fx(self, ctx, s.variant === 'abbess' ? 'tell.abbess' : 'tell');
    self.anim = clip(s, 'windup');
  },
  onHit(self, hit, ctx) {
    const s = self.state;
    // A hit in the wind spoils it (an M foe); the token goes back.
    if (s.stage === 'windup') {
      enter(s, 'ready');
      s.cooldown = ACOLYTE.spoil;
      release(self, ctx);
    }
    return hit.damage;
  },
  onDeath(self, ctx) {
    const s = self.state;
    self.anim = clip(s, 'death');
    self.vx = 0;
    release(self, ctx);
    fx(self, ctx, 'unravel');
    // Its scythe, if in hand, dissolves with it (one in flight sees its owner gone and fades).
    if (s.scythe === 0) fx(self, ctx, 'shatter');
  },
};

/** Glides to keep Nil within its band, facing him; never off its floor or into a wall. */
function keepBand(self: Actor<AcolyteState>, ctx: ActorContext, k: Kit): void {
  faceNil(self, ctx);
  const d = Math.abs(ctx.player.x - self.x);
  if (d >= k.keep[0] && d <= k.keep[1]) {
    self.vx = 0;
    return;
  }
  // Too near: it glides back, still facing him; too far: it comes in.
  const dir: 1 | -1 = d < k.keep[0] ? (self.facing > 0 ? -1 : 1) : self.facing;
  self.vx = canStep(self, ctx, HALF_W, dir) ? dir * ACOLYTE.drift : 0;
}

/** Unaware: drifts its post, turning at walls, ledge ends and the range ends. */
function drift(self: Actor<AcolyteState>, ctx: ActorContext, s: AcolyteState): void {
  const out = (self.x - s.homeX) * self.facing >= ACOLYTE.idle.range;
  if (out || !canStep(self, ctx, HALF_W, self.facing)) self.facing = self.facing > 0 ? -1 : 1;
  self.vx = canStep(self, ctx, HALF_W, self.facing) ? self.facing * ACOLYTE.idle.speed : 0;
}

/** The wind's end: the scythe leaves its hand (spawned last: `ctx.spawn` clears the runtime's current actor). */
function throwScythe(self: Actor<AcolyteState>, ctx: ActorContext): void {
  const s = self.state;
  enter(s, 'flight');
  s.caught = false;
  self.anim = clip(s, 'attack');
  const h = handOf(self);
  ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: h.x, y: h.y });
  fx(self, ctx, s.variant === 'abbess' ? 'throw.abbess' : 'throw', h.x, h.y - 0.4);
  pending = { ctx, owner: self };
  ctx.spawn('acolyte-scythe', h.x, h.y);
  // The spawn was refused (the summon cap): the scythe never left; it recovers as if caught.
  if (!linked()) {
    pending = null;
    s.scythe = 0;
    s.caught = true;
  }
}

/** The scythe is back in its hand: the catch rings, then the recovery (the punish). */
function catchIt(self: Actor<AcolyteState>, ctx: ActorContext): void {
  const s = self.state;
  s.scythe = 0;
  s.caught = false;
  release(self, ctx);
  enter(s, 'recover');
  self.vx = 0;
  self.anim = clip(s, 'catch');
  const h = handOf(self);
  ctx.emit({ kind: 'cue', id: `${CUE}.catch`, x: h.x, y: h.y });
  fx(self, ctx, 'catch', h.x, h.y - 0.4);
}

// ---------------------------------------------------------------------------------------------------------------
// The scythe (`acolyte-scythe`, a stream-local minion actor off the roster).

export type ScytheStage = 'out' | 'back';

export interface ScytheState {
  /** Its owner (null: spawned alone, it comes back to where it started). */
  owner: Actor<AcolyteState> | null;
  path: 'flat' | 'lob';
  dir: 1 | -1;
  stage: ScytheStage;
  /** Where it left (tiles: box bottom-centre), the owner's floor, the release height over it. */
  x0: number;
  y0: number;
  floor: number;
  /** Distance out (tiles) and speed (tiles/s); ticks alive; ticks of harmlessness left (after a pogo). */
  d: number;
  v: number;
  t: number;
  safe: number;
  /** Its exact position (tiles): free flight drops sub-step remainders, so the brain flies it (as the Wraith). */
  fx: number;
  fy: number;
}

/** The lob's height over the floor (tiles) at fraction `u` of the way out: from the hand, high over, down to the skim. */
export const lobHeight = (h0: number, u: number): number => h0 + (SCYTHE.skim - h0) * u + SCYTHE.lob * Math.sin(Math.PI * u);

function vanish(self: Actor<ScytheState>, ctx: ActorContext): void {
  ctx.emit({ kind: 'vfx', id: 'spades.acolyte-scythe.fade', x: self.x, y: self.y - 0.4, dir: self.facing });
  self.dead = true;
}

export const SCYTHE_BRAIN: EnemyBrain<ScytheState> = {
  init(self, ctx) {
    self.gravity = 0;
    self.collides = false;
    const link = pending && pending.ctx === ctx ? pending.owner : null;
    pending = null;
    const dir = link ? link.facing : self.facing;
    if (link) link.state.scythe = self.uid;
    self.facing = dir;
    const floor = link ? link.y : self.y + SCYTHE.hand.y;
    return {
      owner: link, path: link ? ACOLYTE.variants[link.state.variant].path : 'flat', dir, stage: 'out', x0: self.x, y0: self.y, floor,
      d: 0, v: SCYTHE.speed, t: 0, safe: 0, fx: self.x, fy: self.y,
    };
  },
  tick(self, ctx) {
    const s = self.state;
    self.gravity = 0;
    self.collides = false;
    self.vx = 0;
    self.vy = 0;
    self.anim = 'idle';
    self.facing = s.dir;
    s.t++;
    const o = s.owner;
    // Its owner gone (dead or dying): it fades.
    if (o && (o.dead || o.hp <= 0)) {
      vanish(self, ctx);
      return;
    }
    if (s.t >= SCYTHE.timeout) {
      if (o) o.state.caught = true;
      vanish(self, ctx);
      return;
    }
    if (s.safe > 0) s.safe--;
    if (s.t % SCYTHE.whirr === 0) ctx.emit({ kind: 'cue', id: `${SCUE}.whirr`, x: s.fx, y: s.fy - 0.4 });
    if (s.t % 3 === 0) ctx.emit({ kind: 'vfx', id: 'spades.acolyte-scythe.trail', x: s.fx, y: s.fy - 0.4, dir: s.dir });
    if (s.stage === 'out') {
      // Out at full speed, braking over the last tiles to the turn.
      const left = SCYTHE.out - s.d;
      s.v = Math.min(SCYTHE.speed, Math.sqrt(2 * BRAKE * Math.max(0, left)));
      s.d = Math.min(SCYTHE.out, s.d + s.v / TICK_HZ);
      s.fx = s.x0 + s.dir * s.d;
      const h0 = s.floor - s.y0;
      s.fy = s.path === 'lob' ? s.floor - lobHeight(h0, s.d / SCYTHE.out) : s.y0;
      if (SCYTHE.out - s.d < 0.03) {
        s.stage = 'back';
        s.v = 0;
        // The lob ends at the skim (to within a hair): it comes back along the floor.
        if (s.path === 'lob') s.fy = s.floor - SCYTHE.skim;
        ctx.emit({ kind: 'cue', id: `${SCUE}.turn`, x: s.fx, y: s.fy - 0.4 });
        ctx.emit({ kind: 'vfx', id: 'spades.acolyte-scythe.turn', x: s.fx, y: s.fy - 0.4, dir: s.dir });
      }
    } else {
      // Back: it gathers speed and homes on the hand (the abbess's skims the floor until it is under her, then rises).
      s.v = Math.min(SCYTHE.speed, s.v + BRAKE / TICK_HZ);
      const hand = o ? handOf(o) : { x: s.x0, y: s.y0 };
      const tx = hand.x;
      const ty = s.path === 'lob' && Math.abs(s.fx - hand.x) > SCYTHE.rise ? (o ? o.y : s.floor) - SCYTHE.skim : hand.y;
      const dx = tx - s.fx;
      const dy = ty - s.fy;
      const dist = Math.hypot(dx, dy);
      const step = s.v / TICK_HZ;
      if (dist <= Math.max(SCYTHE.catchR, step) && (s.path === 'flat' || Math.abs(s.fx - hand.x) <= SCYTHE.rise)) {
        if (o) o.state.caught = true;
        self.dead = true;
        return;
      }
      if (dist > 1e-6) {
        s.fx += (dx / dist) * Math.min(step, dist);
        s.fy += (dy / dist) * Math.min(step, dist);
      }
    }
    self.x = s.fx;
    self.y = s.fy;
    if (s.safe === 0) ctx.attackBox(self, BLADE_BOX, 1);
  },
  onHit(self, hit, ctx) {
    // It never breaks; a blow from above (a pogo) bounces Nil clean off it (no bite for a moment).
    if (hit.dir === 'down' || hit.source === 'pogo') self.state.safe = SCYTHE.safe;
    ctx.emit({ kind: 'vfx', id: 'spades.acolyte-scythe.ping', x: self.x, y: self.y - 0.4, dir: self.facing });
    return 0;
  },
};

export const SCYTHE_ACOLYTE_DEF: EnemyDef<AcolyteState> = {
  id: 'scythe-acolyte',
  name: 'Scythe Acolyte',
  suit: 'S',
  role: 'ranged',
  size: 'M',
  hp: 30,
  contactDamage: 1,
  gold: 1,
  hitbox: { x: -11, y: -30, w: 22, h: 30 },
  knockback: 0.3,
  threat: 2,
  brain: ACOLYTE_BRAIN,
  view: {
    // `assets/spades/grids/spades-acolyte.grid.ts`: 64×56 frames, its middle on the frame's centre column, its floor
    // (the hitbox's bottom) on the frame's bottom row; the robe floats above it. `…Abbess` clips are the abbess
    // (`hurt` is shared). The rates fit the brain (120 Hz): the windup's 12 frames reach the blade's glint frame on
    // tick 66 (`throw.glintAt`); the throw's 4 its 24-tick follow-through; the catch's 4 its 22; the recovery's 8 the
    // rest of the 72; the death's 8 the 40.
    sheet: 'spades-acolyte',
    anims: {
      ...variantAnims('acolyte', ACOLYTE_VARIANTS, {
        idle: { frames: 8, fps: 7 },
        move: { frames: 8, fps: 9 },
        windup: { frames: 12, fps: (11 * TICK_HZ) / ACOLYTE.throw.glintAt, loop: false },
        attack: { frames: 4, fps: (3 * TICK_HZ) / 20, loop: false },
        idleBare: { frames: 8, fps: 7 },
        moveBare: { frames: 8, fps: 9 },
        catch: { frames: 4, fps: (3 * TICK_HZ) / 18, loop: false },
        recover: { frames: 8, fps: (7 * TICK_HZ) / 46, loop: false },
        death: { frames: 8, fps: 24, loop: false },
      }),
      hurt: { frames: 3, fps: 14, loop: false },
    },
    // The crimson eye points; the runes' violet light.
    glow: { color: SPADES.ramps['crimson']![1]!, radius: 1 },
    light: { color: SPADES.ramps['violet']![1]!, radius: 1.2, flicker: true },
  },
};

export const ACOLYTE_SCYTHE_DEF: EnemyDef<ScytheState> = {
  id: 'acolyte-scythe',
  name: 'Acolyte Scythe',
  suit: 'S',
  role: 'minion',
  size: 'S',
  hp: 1,
  // The blade's bite is the brain's own box (`BLADE_BOX`), off for a moment after a pogo.
  contactDamage: 0,
  gold: 0,
  hitbox: SCYTHE_BOX,
  knockback: 0,
  pogo: true,
  threat: 0,
  brain: SCYTHE_BRAIN,
  view: {
    // `assets/spades/grids/spades-scythe.grid.ts`: 28×28 frames, the blade's middle on the frame's centre, which sits
    // on the hurtbox's middle (the frame 8 px low). `idle` is the spin (8 drawn frames, a turn every 1/3 s).
    sheet: 'spades-scythe',
    origin: { x: 0, y: 8 },
    anims: { idle: { frames: 8, fps: 24 } },
    glow: { color: SPADES.ramps['pearl']![2]!, radius: 1 },
  },
};
