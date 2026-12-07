/**
 * Lancer Knight (`lancer-knight`, ♦ brute, rank 8; DESIGN_BIBLE §13.4, the variant table in progress/P3-DIAMONDS.md):
 * a knight (a man: his visor raised over his face, P3-DI-T28) on a barded destrier. He walks his beat (1.4 tiles/s), never off a ledge; with Nil in sight within 13
 * tiles (the Weald's band, T27: `warband.ts`) he turns to him and closes at a canter. **Lance charge:** with Nil about
 * level, in sight and within 16 tiles ahead, holding a warband token for the whole run, a 0.8 s windup (the lance lowers, a glint on its point, a trumpet-like whinny) → a gallop along his facing,
 * **heavy** (2 hearts) from the lance and the horse's chest, until he has run his length (a halt: the horse reins in,
 * the punish), reaches a ledge (he reins in on its lip) or meets a wall. **Twist: a wall embeds the lance** (its
 * point, or the horse's chest, strikes it): he is stuck 1.0 s, straining (the punish window: hit him from behind or
 * pogo the rider). Hits never stop a brute's windup. Contact 1.
 * Per-spawn variants (the user, 2026-12-06: "slight differences in both appearance and functionality"):
 *   - `lancer`: azure caparison, white plume; charges 13 tiles/s up to 18 tiles (T27; the bible's 11 and 14).
 *   - `jouster`: crimson-and-gold barding, gold plume; charges 14 tiles/s up to 11 tiles, then **wheels round** (the
 *     horse rears: a 0.45 s windup with its own glint and tell) and charges back toward Nil once more (≤ 11 tiles).
 *     A wall still embeds him on either pass (no second pass after the first embeds).
 * Answer: bait the charge into a wall, or jump it (pogo the rider), then punish the stop. Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef, PxBox } from '../../../schema/index.ts';
import { canStep, dxToNil, faceNil, ledgeAhead, NIL_MID, newAwareness, patrol, sense, startWindup, wallAhead, type Awareness } from '../../../sim/level/actorsKit.ts';
import { secs } from '../../../sim/tuning.ts';
import { DIAMONDS } from '../../palettes.ts';
import { clipOf, propsOf, variantAnims, variantOf } from './variant.ts';
import { claim, release, WEALD } from './warband.ts';

export const LANCER_VARIANTS = ['lancer', 'jouster'] as const;
export type LancerVariant = (typeof LANCER_VARIANTS)[number];

interface Kit {
  readonly speed: number;
  /** The longest charge (tiles). */
  readonly reach: number;
  /** Passes: 1, or 2 with a wheel between (the jouster). */
  readonly passes: number;
}

/** §13.4 and the variant table (ticks, tiles, tiles/s); BIOME_KIT §5 fills the rest. The code owns them from here on. */
export const LANCER = {
  walk: 1.4,
  /** Closing in when aware (tiles/s), until Nil is within `range`. */
  approach: 2.4,
  patrolRange: 4,
  aware: WEALD.aware,
  /** He charges at Nil about level (feet within this, tiles), in sight, no farther than this ahead. */
  level: 1.5,
  range: 16,
  /** §13.4: "0.8 s (lowers lance, glint)". */
  windup: secs(0.8),
  /** The jouster's wheel: a 0.45 s (54-tick) rear with its own glint. */
  wheel: secs(0.45),
  /** §13.4: "a wall embeds the lance: stuck 1.0 s". */
  stuck: secs(1.0),
  /** Reining in after a charge that ends in the open or at a ledge (the punish). */
  halt: secs(0.5),
  /** A heavy's breath between charges (the Weald's tempo, a little longer than the foot's). */
  cooldown: secs(1.6),
  notice: secs(0.3),
  /** Heavy: 2 hearts (§7). The charge box: the horse's chest and the couched lance (px, facing right). */
  hearts: 2,
  box: { x: 6, y: -36, w: 40, h: 30 } as PxBox,
  /** The couched lance: its point this far ahead of the centre, at this height over the hooves (px). */
  lance: { x: 46, y: 26 },
  shake: 0.35,
  /**
   * Presentational: the ticks of the windup and the wheel on which the view's glint frame shows (its last; the def's
   * fps), when the brain emits the glint's sparkle at the lance's point; hoof dust every `dustEvery` ticks of a charge.
   */
  glintAt: { windup: 88, wheel: 50 },
  dustEvery: 12,
  variants: {
    lancer: { speed: 13, reach: 18, passes: 1 },
    jouster: { speed: 14, reach: 11, passes: 2 },
  } satisfies Record<LancerVariant, Kit>,
} as const;

const HALF_W = 28 / 16;
const CUE = 'enemy.lancer-knight';

export type LancerStage = 'ready' | 'windup' | 'charge' | 'stuck' | 'halt' | 'wheel';

export interface LancerState {
  variant: LancerVariant;
  mem: Awareness;
  stage: LancerStage;
  /** Ticks in the stage. */
  t: number;
  cooldown: number;
  homeX: number;
  range: number;
  /** The charge: its direction, the tiles run, the pass (1 or 2). */
  dir: 1 | -1;
  run: number;
  pass: number;
}

const kitOf = (s: LancerState): Kit => LANCER.variants[s.variant];
const clip = (s: LancerState, name: string): string => clipOf(s.variant, 'lancer', name);

function enter(s: LancerState, stage: LancerStage): void {
  s.stage = stage;
  s.t = 0;
}

/** Ends the charge: stuck in a wall, or reined in (then the jouster wheels for his second pass). */
function endCharge(self: Actor<LancerState>, ctx: ActorContext, wall: boolean): void {
  const s = self.state;
  self.vx = 0;
  if (wall) {
    enter(s, 'stuck');
    release(self, ctx);
    const tx = self.x + (s.dir * LANCER.lance.x) / 16;
    ctx.emit({ kind: 'cue', id: `${CUE}.impact`, x: tx, y: self.y - LANCER.lance.y / 16 });
    ctx.emit({ kind: 'vfx', id: 'hit.clang', x: tx, y: self.y - LANCER.lance.y / 16, dir: s.dir });
    ctx.emit({ kind: 'shake', trauma: LANCER.shake });
    return;
  }
  ctx.emit({ kind: 'vfx', id: 'diamonds.lancer.halt', x: self.x, y: self.y, dir: s.dir });
  if (s.pass < kitOf(s).passes) {
    claim(self, ctx, 'melee', LANCER.wheel + Math.ceil((kitOf(s).reach / kitOf(s).speed) * 120), true);
    enter(s, 'wheel');
    self.anim = clip(s, 'wheel');
    startWindup({ stage: 'ready', t: 0, cooldown: 0 }, self, ctx, CUE);
    return;
  }
  enter(s, 'halt');
  release(self, ctx);
}

export const LANCER_BRAIN: EnemyBrain<LancerState> = {
  init(self, ctx) {
    const p = propsOf(self)['patrol'];
    const range = typeof p === 'number' && p > 0 ? p : LANCER.patrolRange;
    return { variant: variantOf(self, ctx, LANCER_VARIANTS), mem: newAwareness(), stage: 'ready', t: 0, cooldown: 0, homeX: self.x, range, dir: 1, run: 0, pass: 0 };
  },
  tick(self, ctx) {
    const s = self.state;
    const k = kitOf(s);
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, LANCER.aware, 2.6);
    if (aware && !wasAware) s.cooldown = Math.max(s.cooldown, LANCER.notice);
    s.t++;
    switch (s.stage) {
      case 'windup':
      case 'wheel': {
        self.vx = 0;
        const len = s.stage === 'windup' ? LANCER.windup : LANCER.wheel;
        // He aims at Nil's position through the tell, then holds it.
        if (s.t < len * 0.75) faceNil(self, ctx);
        self.anim = clip(s, s.stage);
        if (s.t === (s.stage === 'windup' ? LANCER.glintAt.windup : LANCER.glintAt.wheel)) ctx.emit({ kind: 'vfx', id: 'diamonds.lancer.glint', x: self.x, y: self.y, dir: self.facing });
        if (s.t >= len) {
          enter(s, 'charge');
          s.dir = self.facing;
          s.run = 0;
          s.pass++;
          ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: self.x, y: self.y - 1.5 });
        }
        return;
      }
      case 'charge': {
        self.facing = s.dir;
        const tipX = self.x + (s.dir * (LANCER.lance.x + 1)) / 16;
        const tipY = self.y - LANCER.lance.y / 16;
        if (ctx.solid(Math.floor(tipX), Math.floor(tipY)) || wallAhead(self, ctx, HALF_W, s.dir)) return endCharge(self, ctx, true);
        if (s.run >= k.reach || ledgeAhead(self, ctx, HALF_W, s.dir)) return endCharge(self, ctx, false);
        self.vx = s.dir * k.speed;
        s.run += k.speed / 120;
        ctx.attackBox(self, LANCER.box, LANCER.hearts);
        self.anim = clip(s, 'attack');
        if (s.t % LANCER.dustEvery === 0) ctx.emit({ kind: 'vfx', id: 'diamonds.lancer.gallop', x: self.x, y: self.y, dir: s.dir });
        return;
      }
      case 'stuck':
      case 'halt': {
        self.vx = 0;
        self.anim = clip(s, s.stage === 'stuck' ? 'stuck' : 'recover');
        if (s.t >= (s.stage === 'stuck' ? LANCER.stuck : LANCER.halt)) {
          enter(s, 'ready');
          s.cooldown = LANCER.cooldown;
        }
        return;
      }
      default:
        break;
    }
    if (s.cooldown > 0) s.cooldown--;
    if (!aware) {
      patrol(self, ctx, { homeX: s.homeX, range: s.range }, HALF_W, LANCER.walk);
      self.anim = clip(s, self.vx !== 0 ? 'move' : 'idle');
      return;
    }
    faceNil(self, ctx);
    const ahead = dxToNil(self, ctx) * self.facing;
    self.vx = ahead > LANCER.range * 0.75 && canStep(self, ctx, HALF_W, self.facing) ? self.facing * LANCER.approach : 0;
    self.anim = clip(s, self.vx !== 0 ? 'move' : 'idle');
    const level = Math.abs(ctx.player.y - self.y) <= LANCER.level;
    const sight = ctx.sightClear(self.x, self.y - 1.5, ctx.player.x, ctx.player.y - NIL_MID);
    const run = LANCER.windup + Math.ceil((k.reach / k.speed) * 120);
    if (s.cooldown === 0 && self.onGround && level && sight && ahead > 0 && ahead <= LANCER.range && claim(self, ctx, 'melee', run)) {
      self.vx = 0;
      enter(s, 'windup');
      s.pass = 0;
      startWindup({ stage: 'ready', t: 0, cooldown: 0 }, self, ctx, CUE);
      self.anim = clip(s, 'windup');
    }
  },
  onDeath(self, ctx) {
    self.anim = clip(self.state, 'death');
    release(self, ctx);
  },
};

export const LANCER_KNIGHT_DEF: EnemyDef<LancerState> = {
  id: 'lancer-knight',
  name: 'Lancer Knight',
  suit: 'D',
  role: 'brute',
  size: 'L',
  hp: 80,
  contactDamage: 1,
  gold: 1,
  hitbox: { x: -28, y: -52, w: 56, h: 52 },
  knockback: 0,
  pogo: true,
  threat: 4,
  brain: LANCER_BRAIN,
  view: {
    // `assets/diamonds/grids/diamonds-lancer-knight.grid.ts` (P3-DI-T28, on the animation kit): 96×76 frames, the hooves
    // on the bottom row, the body centred. `…Jouster` clips are the jouster variant (`onDeath` picks the death clip;
    // `hurt` is one). The rates fit the brain (120 Hz): the windup's 9 frames span its 96 ticks (the glint frame from
    // tick 88, `glintAt`), the wheel's 6 its 54 (the glint from tick 50), the halt's 6 its 60, the death's 6 the 40;
    // the gallop strides 3⅓ times a second, the walk's feet keep pace with the patrol.
    sheet: 'diamonds-lancer-knight',
    anims: {
      ...variantAnims('lancer', LANCER_VARIANTS, {
        idle: { frames: 6, fps: 6 },
        move: { frames: 8, fps: 14 },
        windup: { frames: 9, fps: 11, loop: false },
        attack: { frames: 6, fps: 20 },
        stuck: { frames: 4, fps: 8 },
        wheel: { frames: 6, fps: 12, loop: false },
        recover: { frames: 6, fps: 12, loop: false },
        death: { frames: 6, fps: 18, loop: false },
      }),
      hurt: { frames: 2, fps: 12, loop: false },
    },
    // The lance's point and the raised visor catch the torchlight (§12.7 accent).
    glow: { color: DIAMONDS.ramps['steel']![4]!, radius: 1 },
  },
};
