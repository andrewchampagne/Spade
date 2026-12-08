/**
 * Gravedigger (`gravedigger`, ♠ crawler M; progress/P3-SPADES.md's roster and variant table; the user: "mostly heavy
 * hitters ... lots of smooth characters, and fair course design"; redrawn P3-SP-T10: "a little more human"): the heavy
 * crawler. A broad, stooped gravedigger, a plain man: an ink frock coat to the knee over dark trousers and heavy boots,
 * a battered stovepipe hat, a weathered bronze face in profile (a heavy brow, a big nose, a stubbled jaw, a crimson eye
 * under the brim), gloved hands on the haft. He lumbers his stretch of the
 * cloud (1.0 tiles/s); with Nil in sight within 7 tiles (the reaping, `reaping.ts`) he closes at 1.6 tiles/s and stops
 * ≈ 1.6 tiles off, then swings in his turn (the reaping's one melee token for the windup and the strike, so two of them
 * never swing on the same beat). Contact 1. A hit in the windup spoils it (an M foe). Knockback 0.4.
 * Per-spawn variants (one def, `variantOf`, extra camelCase clips in the one sheet):
 *   - `digger`: **Grave Slam.** A 78-tick heave (the spade swung up behind his head, a lean back; the glint on the
 *     blade's edge from tick 72) → the slam in front: reach 2.2 tiles, waist to floor, 1 heart and a short shove, a
 *     cloud-and-earth burst, shake 0.2 → the spade stuck in the cloud for 0.8 s (the punish), then he wrenches it free.
 *   - `sexton`: **Lantern Sweep.** A bronze lantern on a chain-pole: a 72-tick swing back (the glint on the lantern's
 *     cap from tick 66) → a long low sweep in front, knee-high (the bottom 10 px, reach 2.4 tiles): jump it → 0.6 s
 *     recovery while the lantern swings back to rest.
 * Answer: wait out the heave just past his reach, then go in while the spade is stuck; jump the sexton's sweep and hit
 * him as the lantern settles. Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef, PxBox } from '../../../schema/index.ts';
import { canStep, dxToNil, faceNil, newAwareness, patrol, sense, type Awareness } from '../../../sim/level/actorsKit.ts';
import { pxBoxToTiles } from '../../../sim/level/hits.ts';
import { ACTORS, secs, TICK_HZ } from '../../../sim/tuning.ts';
import { SPADES } from '../../palettes.ts';
import { claim, REAPING, release } from './reaping.ts';
import { clipOf, propsOf, variantAnims, variantOf } from './variant.ts';

export const GRAVEDIGGER_VARIANTS = ['digger', 'sexton'] as const;
export type GravediggerVariant = (typeof GRAVEDIGGER_VARIANTS)[number];

interface Kit {
  /** The windup (≥ 54) and its glint tick (the clip's last frame, ≈ 6 before the strike). */
  readonly windup: number;
  readonly glintAt: number;
  /** He starts the windup with Nil this far ahead or nearer (tiles), about level. */
  readonly trigger: number;
  /** The strike: its length, the tick the box goes live and for how long (ticks), the box (px from the feet, facing right). */
  readonly strike: number;
  readonly hitFrom: number;
  readonly active: number;
  readonly box: PxBox;
  /** The shove on a hit (tiles over `pushTicks`), the camera's trauma on the strike. */
  readonly push: number;
  readonly shake: number;
  /** The punish: the spade stuck (0 for the sexton), then the recovery. */
  readonly stuck: number;
  readonly recover: number;
}

/** Starting values (ticks, tiles, tiles/s; P3-SP-T03). The code owns them from here on; tuning goes in the progress file. */
export const GRAVEDIGGER = {
  aware: REAPING.awareCrawler,
  patrolRange: 3,
  patrol: 1.0,
  walk: 1.6,
  /** He stops this far from Nil (tiles). */
  keep: 1.6,
  /** Nil's feet within this of his own (tiles) for a swing. */
  level: 1.5,
  notice: secs(0.3),
  cooldown: REAPING.cooldown,
  /** A hit in the windup spoils it (cooldown after). */
  interruptCooldown: secs(0.8),
  pushTicks: 30,
  /** A footfall's dust while he walks (every this many ticks: half his stride at the move clip's rate). */
  stepEvery: 44,
  variants: {
    digger: {
      windup: 78, glintAt: 72, trigger: 2.1, strike: 18, hitFrom: 3, active: 9,
      box: { x: -2, y: -18, w: 37, h: 18 }, push: 1.5, shake: 0.2, stuck: secs(0.8), recover: 36,
    },
    sexton: {
      windup: 72, glintAt: 66, trigger: 2.3, strike: 20, hitFrom: 3, active: 13,
      box: { x: -2, y: -10, w: 40, h: 10 }, push: 1.0, shake: 0.1, stuck: 0, recover: secs(0.6),
    },
  } satisfies Record<GravediggerVariant, Kit>,
} as const;

const HALF_W = 7 / 16;
const CUE = 'enemy.gravedigger';
/** Nil's hurtbox (px, bottom-centre), for the shove: the brain only pushes him when its box overlaps him. */
const NIL: PxBox = { x: -5.5, y: -21, w: 11, h: 21 };

export type GravediggerStage = 'ready' | 'windup' | 'strike' | 'stuck' | 'recover';

export interface GravediggerState {
  variant: GravediggerVariant;
  mem: Awareness;
  stage: GravediggerStage;
  t: number;
  cooldown: number;
  homeX: number;
  range: number;
  /** Ticks walked (for the footfalls); the strike's shove given. */
  walked: number;
  pushed: boolean;
}

const kitOf = (s: GravediggerState): Kit => GRAVEDIGGER.variants[s.variant];
const clip = (s: GravediggerState, name: string): string => clipOf(s.variant, 'digger', name);
const windupOf = (k: Kit): number => Math.max(k.windup, ACTORS.minWindup);

/** A presentational effect at the feet: `spades.gravedigger.<what>` (`.sexton` for the sexton). */
function fx(self: Actor<GravediggerState>, ctx: ActorContext, what: string): void {
  ctx.emit({ kind: 'vfx', id: `spades.gravedigger.${what}${self.state.variant === 'sexton' ? '.sexton' : ''}`, x: self.x, y: self.y, dir: self.facing });
}

function enter(s: GravediggerState, stage: GravediggerStage): void {
  s.stage = stage;
  s.t = 0;
}

const over = (a: { x0: number; y0: number; x1: number; y1: number }, b: typeof a): boolean => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

export const GRAVEDIGGER_BRAIN: EnemyBrain<GravediggerState> = {
  init(self, ctx) {
    const p = propsOf(self)['patrol'];
    return {
      variant: variantOf(self, ctx, GRAVEDIGGER_VARIANTS), mem: newAwareness(), stage: 'ready', t: 0, cooldown: 0, homeX: self.x,
      range: typeof p === 'number' && p > 0 ? p : GRAVEDIGGER.patrolRange, walked: 0, pushed: false,
    };
  },
  tick(self, ctx) {
    const s = self.state;
    const k = kitOf(s);
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, GRAVEDIGGER.aware, 1.4);
    if (aware && !wasAware) s.cooldown = Math.max(s.cooldown, GRAVEDIGGER.notice);
    s.t++;
    switch (s.stage) {
      case 'windup': {
        self.vx = 0;
        const len = windupOf(k);
        // He tracks Nil through the first part of the heave, then he is committed.
        if (s.t < len * 0.6) faceNil(self, ctx);
        self.anim = clip(s, 'windup');
        if (s.t === k.glintAt) fx(self, ctx, 'glint');
        if (s.t >= len) {
          enter(s, 'strike');
          s.pushed = false;
          self.anim = clip(s, 'attack');
          ctx.emit({ kind: 'cue', id: s.variant === 'sexton' ? `${CUE}.sweep` : `${CUE}.attack`, x: self.x, y: self.y - 1 });
          fx(self, ctx, 'swing');
        }
        return;
      }
      case 'strike': {
        self.vx = 0;
        self.anim = clip(s, 'attack');
        if (s.t === k.hitFrom) {
          ctx.emit({ kind: 'shake', trauma: k.shake });
          if (s.variant === 'digger') ctx.emit({ kind: 'cue', id: `${CUE}.impact`, x: self.x + self.facing * 1.6, y: self.y - 0.2 });
          fx(self, ctx, 'strike');
        }
        if (s.t >= k.hitFrom && s.t < k.hitFrom + k.active) {
          const p = ctx.player;
          if (!s.pushed && !p.invulnerable && over(pxBoxToTiles(self.x, self.y, self.facing, k.box), pxBoxToTiles(p.x, p.y, 1, NIL))) {
            s.pushed = true;
            ctx.push((self.facing * k.push * TICK_HZ) / GRAVEDIGGER.pushTicks, 0, GRAVEDIGGER.pushTicks);
          }
          ctx.attackBox(self, k.box, 1);
        }
        if (s.t >= k.strike) {
          // The strike is done: the token goes back (another heavy may start its windup in his punish window).
          release(self, ctx);
          enter(s, k.stuck > 0 ? 'stuck' : 'recover');
          self.anim = clip(s, k.stuck > 0 ? 'stuck' : 'recover');
        }
        return;
      }
      case 'stuck':
        self.vx = 0;
        self.anim = clip(s, 'stuck');
        if (s.t % 32 === 16) fx(self, ctx, 'tug');
        if (s.t >= k.stuck) {
          enter(s, 'recover');
          ctx.emit({ kind: 'cue', id: `${CUE}.wrench`, x: self.x + self.facing * 1.6, y: self.y - 0.3 });
          fx(self, ctx, 'wrench');
          self.anim = clip(s, 'recover');
        }
        return;
      case 'recover':
        self.vx = 0;
        self.anim = clip(s, 'recover');
        if (s.t >= k.recover) {
          enter(s, 'ready');
          s.cooldown = GRAVEDIGGER.cooldown;
        }
        return;
      default:
        break;
    }
    // Ready: lumber his patrol, or close to just outside his reach and wait for the token.
    if (s.cooldown > 0) s.cooldown--;
    if (!aware) {
      patrol(self, ctx, { homeX: s.homeX, range: s.range }, HALF_W, GRAVEDIGGER.patrol);
    } else {
      faceNil(self, ctx);
      const ahead = dxToNil(self, ctx) * self.facing;
      self.vx = ahead > GRAVEDIGGER.keep + 0.15 && canStep(self, ctx, HALF_W, self.facing) ? self.facing * GRAVEDIGGER.walk : 0;
      const level = Math.abs(ctx.player.y - self.y) <= GRAVEDIGGER.level;
      if (s.cooldown === 0 && level && ahead > 0.3 && ahead <= k.trigger && self.onGround && claim(self, ctx, 'melee', windupOf(k) + k.strike)) {
        self.vx = 0;
        enter(s, 'windup');
        ctx.emit({ kind: 'glint', actor: self.uid });
        ctx.emit({ kind: 'cue', id: `${CUE}.tell`, x: self.x, y: self.y - 1.5 });
        fx(self, ctx, 'tell');
        self.anim = clip(s, 'windup');
        return;
      }
    }
    if (self.vx !== 0 && ++s.walked % GRAVEDIGGER.stepEvery === 0) fx(self, ctx, 'step');
    self.anim = clip(s, self.vx !== 0 ? 'move' : 'idle');
  },
  onHit(self, hit, ctx) {
    const s = self.state;
    // A hit in the heave spoils it (an M foe); the token goes back.
    if (s.stage === 'windup') {
      enter(s, 'ready');
      s.cooldown = GRAVEDIGGER.interruptCooldown;
      release(self, ctx);
    }
    return hit.damage;
  },
  onDeath(self, ctx) {
    self.anim = clip(self.state, 'death');
    release(self, ctx);
  },
};

export const GRAVEDIGGER_DEF: EnemyDef<GravediggerState> = {
  id: 'gravedigger',
  name: 'Gravedigger',
  suit: 'S',
  role: 'crawler',
  size: 'M',
  hp: 30,
  contactDamage: 1,
  gold: 1,
  hitbox: { x: -7, y: -28, w: 14, h: 28 },
  knockback: 0.4,
  threat: 1.5,
  brain: GRAVEDIGGER_BRAIN,
  view: {
    // `assets/spades/grids/spades-gravedigger.grid.ts` (on the animation kit): 96×56 frames, the soles on the bottom
    // row, the body's centre on the frame's centre (the room either side is the spade's heave and slam, the lantern's
    // swing and sweep). `…Sexton` clips are the sexton (`onDeath` picks the death clip; `hurt` is gear-free). The rates
    // fit the brain (120 Hz): the windup's 12 frames span the digger's 78 ticks (the glint frame from tick 72,
    // `glintAt`), the sexton's 72 (from 66); the strike's 6 its 18 / 20 ticks (the impact frame on `hitFrom`); the stuck
    // loop tugs; the recovery's 8 its 36 / 72; the death's 8 the 40.
    sheet: 'spades-gravedigger',
    anims: {
      ...variantAnims('digger', GRAVEDIGGER_VARIANTS, {
        idle: { frames: 6, fps: 6 },
        move: { frames: 8, fps: 11 },
        windup: { frames: 12, fps: (11 * TICK_HZ) / 72, loop: false },
        attack: { frames: 6, fps: (5 * TICK_HZ) / 16, loop: false },
        stuck: { frames: 6, fps: 8 },
        recover: { frames: 8, fps: (7 * TICK_HZ) / 34, loop: false },
        death: { frames: 8, fps: 24, loop: false },
      }, {
        sexton: {
          windup: { frames: 12, fps: (11 * TICK_HZ) / 66, loop: false },
          attack: { frames: 6, fps: (5 * TICK_HZ) / 18, loop: false },
          recover: { frames: 8, fps: (7 * TICK_HZ) / 68, loop: false },
        },
      }),
      hurt: { frames: 3, fps: 14, loop: false },
    },
    // The crimson eye under the hat's brim (§12.7 accent).
    glow: { color: SPADES.ramps['crimson']![1]!, radius: 1 },
  },
};
