/**
 * Brigand (`brigand`, ♦ crawler, M; P3-DI-T29, the user: "another human character" and "more fast paced action ...
 * reflect that in combat"): an outlaw of the Crimson Weald, a lean hooded cutthroat in a stolen, torn crimson tabard
 * over a dark leather jerkin, quick and low. He prowls his stretch of road; with Nil in sight within 9 tiles (the
 * Weald's band, `warband.ts`) he closes at a run, dropping off ledges to reach a lower Nil, and attacks in his turn
 * (a warband melee token for the windup and the rush), so a band of brigands and squires strikes one glint at a time.
 * **The crossing dash:** with Nil about level and within reach ahead, a windup (he drops into a crouch, the blade
 * reversed, a glint on it on the windup's last frame; a whetted scrape) → a low rush along his facing that runs
 * **through** Nil's mark and on past it (stopping at a wall or a ledge end) → a skid and a turn, the punish window.
 * His contact is his own (the standing body, `BRIGAND.body`); during the rush only the low slash box hurts, so a jump
 * clears it. Contact 1, the slash 1.
 * Per-spawn variants (one def, the variant table in progress/P3-DIAMONDS.md):
 *   - `cutthroat`: twin knives; the crossing dash at 16 tiles/s ends 2.5 tiles past Nil's mark (≤ 8 tiles): **he ends
 *     up behind you**, so turn to meet the skid.
 *   - `footpad`: an iron-studded cudgel; a shorter rush (12 tiles/s) that pulls up a tile short of Nil's mark, then a
 *     **hop-smash**: a short leap onto where Nil stood and a low shockwave either side of the landing; a longer recovery
 *     (the cudgel in the dirt).
 * Answer: read the crouch; jump the cutthroat's rush and turn to punish his skid; jump the footpad's smash (or step
 * back out of it) and hit him while he pulls his cudgel free. Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef, PxBox } from '../../../schema/index.ts';
import { canStep, dxToNil, faceNil, ledgeAhead, newAwareness, patrol, sense, wallAhead, type Awareness } from '../../../sim/level/actorsKit.ts';
import { ACTORS, secs, TICK_HZ } from '../../../sim/tuning.ts';
import { DIAMONDS } from '../../palettes.ts';
import { clipOf, propsOf, variantAnims, variantOf } from './variant.ts';
import { canDrop, claim, release, WEALD } from './warband.ts';

export const BRIGAND_VARIANTS = ['cutthroat', 'footpad'] as const;
export type BrigandVariant = (typeof BRIGAND_VARIANTS)[number];

interface Kit {
  /** Patrol and closing speeds (tiles/s). */
  readonly prowl: number;
  readonly run: number;
  readonly windup: number;
  /** He starts the windup with Nil this far ahead or nearer (tiles), about level. */
  readonly trigger: number;
  /** The rush: speed (tiles/s), how far past Nil's mark it runs (tiles; negative: it pulls up short), its cap. */
  readonly speed: number;
  readonly past: number;
  readonly reach: number;
  readonly recover: number;
}

/** Starting values (ticks, tiles, tiles/s; P3-DI-T29). The code owns them from here on; tuning goes in the progress file. */
export const BRIGAND = {
  aware: WEALD.awareCrawler,
  patrolRange: 3,
  /** Nil's feet within this of his own (tiles) for a dash. */
  level: 1.1,
  notice: secs(0.2),
  cooldown: WEALD.cooldown,
  /** A hit in the windup spoils it (cooldown after). */
  interruptCooldown: secs(0.6),
  /** His standing body (contact, the brain's: px from the feet). */
  body: { x: -6, y: -24, w: 12, h: 24 } satisfies PxBox,
  /** The low dash-slash (px from the feet, facing right): knee-high, a jump clears it. */
  slash: { x: -4, y: -12, w: 20, h: 12 } satisfies PxBox,
  /** The footpad's smash: a low shockwave either side of where he lands, live this many ticks. */
  smash: { box: { x: -22, y: -9, w: 44, h: 9 } satisfies PxBox, ticks: 6, shake: 0.2 },
  /** The footpad's hop (tiles/s up, tiles/s along). */
  hop: { vy: 11, vx: 4 },
  /** The cutthroat's skid: he slides out of the rush over this many ticks, then turns to Nil on `turnAt`. */
  skid: 18,
  turnAt: 30,
  /**
   * Presentational: the windup tick on which the view's glint frame shows (its last; the def's fps), when the brain
   * emits the glint's sparkle on the blade or the cudgel's head; rush dust every `dustEvery` ticks.
   */
  glintAt: { cutthroat: 57, footpad: 63 } satisfies Record<BrigandVariant, number>,
  dustEvery: 6,
  variants: {
    cutthroat: { prowl: 2.2, run: 5, windup: secs(0.5), trigger: 4.5, speed: 16, past: 2.5, reach: 8, recover: secs(0.55) },
    footpad: { prowl: 2, run: 4.4, windup: secs(0.55), trigger: 4, speed: 12, past: -1.2, reach: 6, recover: secs(0.7) },
  } satisfies Record<BrigandVariant, Kit>,
} as const;

const HALF_W = 6 / 16;
const CUE = 'enemy.brigand';

export type BrigandStage = 'ready' | 'windup' | 'dash' | 'hop' | 'recover';

export interface BrigandState {
  variant: BrigandVariant;
  mem: Awareness;
  stage: BrigandStage;
  t: number;
  cooldown: number;
  homeX: number;
  range: number;
  /** The rush's direction, its length (tiles) and how far it has run. */
  dir: 1 | -1;
  goal: number;
  ran: number;
  /** Ticks left of the footpad's live smash box. */
  smash: number;
}

const kitOf = (s: BrigandState): Kit => BRIGAND.variants[s.variant];
const clip = (s: BrigandState, name: string): string => clipOf(s.variant, 'cutthroat', name);
const windupOf = (k: Kit): number => Math.max(k.windup, ACTORS.minWindup);

/** A presentational effect at the feet: `diamonds.brigand.<what>` (`.footpad` for the footpad). */
function fx(self: Actor<BrigandState>, ctx: ActorContext, what: string, dir: number = self.facing): void {
  ctx.emit({ kind: 'vfx', id: `diamonds.brigand.${what}${self.state.variant === 'footpad' ? '.footpad' : ''}`, x: self.x, y: self.y, dir });
}

function enter(s: BrigandState, stage: BrigandStage): void {
  s.stage = stage;
  s.t = 0;
}

/** Ends the attack: the recovery's punish window, then the cooldown. */
function recover(self: Actor<BrigandState>, ctx: ActorContext): void {
  enter(self.state, 'recover');
  fx(self, ctx, 'skid', self.state.dir);
}

/** Can the rush go on one more step (no wall, no ledge end within the step)? */
function clear(self: Actor<BrigandState>, ctx: ActorContext, dir: 1 | -1, step: number): boolean {
  return !wallAhead(self, ctx, HALF_W + step, dir) && (!self.onGround || !ledgeAhead(self, ctx, HALF_W + step, dir));
}

export const BRIGAND_BRAIN: EnemyBrain<BrigandState> = {
  init(self, ctx) {
    const p = propsOf(self)['patrol'];
    return {
      variant: variantOf(self, ctx, BRIGAND_VARIANTS), mem: newAwareness(), stage: 'ready', t: 0, cooldown: 0, homeX: self.x,
      range: typeof p === 'number' && p > 0 ? p : BRIGAND.patrolRange, dir: self.facing, goal: 0, ran: 0, smash: 0,
    };
  },
  tick(self, ctx) {
    const s = self.state;
    const k = kitOf(s);
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, BRIGAND.aware, 0.7);
    if (aware && !wasAware) s.cooldown = Math.max(s.cooldown, BRIGAND.notice);
    s.t++;
    switch (s.stage) {
      case 'windup': {
        self.vx = 0;
        const len = windupOf(k);
        if (s.t < len * 0.6) faceNil(self, ctx);
        ctx.attackBox(self, BRIGAND.body, 1);
        self.anim = clip(s, 'windup');
        if (s.t === BRIGAND.glintAt[s.variant]) fx(self, ctx, 'glint');
        if (s.t >= len) {
          // The rush runs along his facing to Nil's mark at the release, and past it (or pulls up short of it).
          s.dir = self.facing;
          const d = dxToNil(self, ctx) * s.dir;
          s.goal = Math.min(k.reach, Math.max(s.variant === 'footpad' ? 0 : 1.5, d + k.past));
          s.ran = 0;
          enter(s, 'dash');
          ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: self.x, y: self.y - 0.5 });
          fx(self, ctx, 'dash');
        }
        return;
      }
      case 'dash': {
        const step = k.speed / TICK_HZ;
        if (s.ran >= s.goal || !clear(self, ctx, s.dir, step)) {
          self.vx = 0;
          if (s.variant === 'footpad') {
            enter(s, 'hop');
            self.vy = -BRIGAND.hop.vy;
            self.vx = clear(self, ctx, s.dir, BRIGAND.hop.vx / TICK_HZ) ? s.dir * BRIGAND.hop.vx : 0;
            ctx.emit({ kind: 'cue', id: `${CUE}.hop`, x: self.x, y: self.y - 0.5 });
            self.anim = clip(s, 'hop');
            return;
          }
          recover(self, ctx);
          self.anim = clip(s, 'recover');
          return;
        }
        self.vx = s.dir * k.speed;
        s.ran += step;
        // The cutthroat's rush is the low slash (a jump clears it); the footpad barrels in on his body.
        ctx.attackBox(self, s.variant === 'footpad' ? BRIGAND.body : BRIGAND.slash, 1);
        if (s.t % BRIGAND.dustEvery === 1) fx(self, ctx, 'rush', s.dir);
        self.anim = clip(s, 'attack');
        return;
      }
      case 'hop': {
        // In the air on his hop; a wall stops him going on. He smashes down on landing.
        if (self.vx !== 0 && !clear(self, ctx, s.dir, BRIGAND.hop.vx / TICK_HZ)) self.vx = 0;
        self.anim = clip(s, 'hop');
        if (s.t > 4 && self.onGround) {
          self.vx = 0;
          s.smash = BRIGAND.smash.ticks;
          ctx.emit({ kind: 'cue', id: `${CUE}.smash`, x: self.x, y: self.y - 0.2 });
          ctx.emit({ kind: 'shake', trauma: BRIGAND.smash.shake });
          fx(self, ctx, 'smash', s.dir);
          enter(s, 'recover');
          self.anim = clip(s, 'recover');
        }
        return;
      }
      case 'recover': {
        if (s.smash > 0) {
          s.smash--;
          ctx.attackBox(self, BRIGAND.smash.box, 1);
        }
        // The cutthroat skids out of the rush, then turns to face Nil (the punish: his back is open until then).
        if (s.variant === 'cutthroat' && s.t <= BRIGAND.skid) {
          const v = k.speed * 0.5 * (1 - s.t / BRIGAND.skid) ** 2;
          self.vx = clear(self, ctx, s.dir, v / TICK_HZ) ? s.dir * v : 0;
        } else self.vx = 0;
        if (s.variant === 'cutthroat' && s.t === BRIGAND.turnAt) {
          faceNil(self, ctx);
          if (self.facing !== s.dir) fx(self, ctx, 'turn');
        }
        ctx.attackBox(self, BRIGAND.body, 1);
        self.anim = clip(s, 'recover');
        if (s.t >= k.recover) {
          enter(s, 'ready');
          s.cooldown = BRIGAND.cooldown;
          release(self, ctx);
        }
        return;
      }
      default:
        break;
    }
    // Ready: prowl, or close in and wait for a token.
    if (s.cooldown > 0) s.cooldown--;
    ctx.attackBox(self, BRIGAND.body, 1);
    if (!aware) {
      patrol(self, ctx, { homeX: s.homeX, range: s.range }, HALF_W, k.prowl);
      self.anim = clip(s, self.vx !== 0 ? 'move' : 'idle');
      return;
    }
    faceNil(self, ctx);
    const ahead = dxToNil(self, ctx) * self.facing;
    const level = Math.abs(ctx.player.y - self.y) <= BRIGAND.level;
    const inReach = level && ahead > 0.4 && ahead <= k.trigger;
    const go = canStep(self, ctx, HALF_W, self.facing) || canDrop(self, ctx, HALF_W, self.facing);
    self.vx = !inReach && ahead > k.trigger * 0.7 && go ? self.facing * k.run : 0;
    self.anim = clip(s, self.vx !== 0 ? 'move' : 'idle');
    const rush = Math.ceil(((k.trigger + Math.max(0, k.past)) / k.speed) * TICK_HZ) + 60;
    if (s.cooldown === 0 && inReach && self.onGround && claim(self, ctx, 'melee', windupOf(k) + rush)) {
      self.vx = 0;
      enter(s, 'windup');
      ctx.emit({ kind: 'glint', actor: self.uid });
      ctx.emit({ kind: 'cue', id: `${CUE}.tell`, x: self.x, y: self.y - 1 });
      self.anim = clip(s, 'windup');
    }
  },
  onHit(self, hit, ctx) {
    const s = self.state;
    // A hit in the crouch spoils the windup (a brave, quick player can stop him).
    if (s.stage === 'windup') {
      enter(s, 'ready');
      s.cooldown = BRIGAND.interruptCooldown;
      release(self, ctx);
    }
    return hit.damage;
  },
  onDeath(self, ctx) {
    self.anim = clip(self.state, 'death');
    release(self, ctx);
  },
};

export const BRIGAND_DEF: EnemyDef<BrigandState> = {
  id: 'brigand',
  name: 'Brigand',
  suit: 'D',
  role: 'crawler',
  size: 'M',
  hp: 24,
  // His contact is the brain's (`BRIGAND.body` while he stands, the low slash in the rush): a jump clears the dash.
  contactDamage: 0,
  gold: 1,
  hitbox: { x: -6, y: -24, w: 12, h: 24 },
  knockback: 1,
  pogo: true,
  threat: 1.25,
  brain: BRIGAND_BRAIN,
  view: {
    // `assets/diamonds/grids/diamonds-brigand.grid.ts` (P3-DI-T29, on the animation kit): 64×36 frames, the soles on the
    // bottom row, the body's centre on the frame's centre (the room either side is the rush's smear and the cudgel's
    // swing). `…Footpad` clips are the footpad (`onDeath` picks the death clip; `hurt` is gear-free). The rates fit the
    // brain (120 Hz): the windup's 9 frames span the cutthroat's 60 ticks (the glint frame from tick 57, `glintAt`),
    // the footpad's 66 (from 63); the rush loops at 24 fps; the hop's 4 its ≈ 44 airborne ticks; the recovery's 6 its
    // 66 / 84 (the skid, then the turn); the death's 6 the 40.
    sheet: 'diamonds-brigand',
    anims: {
      ...variantAnims('cutthroat', BRIGAND_VARIANTS, {
        idle: { frames: 6, fps: 7 },
        move: { frames: 8, fps: 22 },
        windup: { frames: 9, fps: 17, loop: false },
        attack: { frames: 4, fps: 24 },
        hop: { frames: 4, fps: 10, loop: false },
        recover: { frames: 6, fps: 11, loop: false },
        death: { frames: 6, fps: 18, loop: false },
      }, { footpad: { windup: { frames: 9, fps: 15.3, loop: false }, recover: { frames: 6, fps: 8.5, loop: false } } }),
      hurt: { frames: 2, fps: 12, loop: false },
    },
    // The blade's edge catches the torchlight (§12.7 accent).
    glow: { color: DIAMONDS.ramps['steel']![4]!, radius: 1 },
  },
};
