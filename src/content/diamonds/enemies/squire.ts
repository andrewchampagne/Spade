/**
 * Squire (`squire`, ♦ crawler, rank 2; DESIGN_BIBLE §13.4, the variant table in progress/P3-DIAMONDS.md): a short
 * knight with a round oak buckler held forward. It patrols its stretch of road; with Nil in sight within 9 tiles (the
 * Weald's band sees across the field, `warband.ts`) it turns and runs at him, dropping off a ledge to reach him when
 * he is below. **Jab:** with Nil in front, within reach and about level, a windup (the
 * weapon drawn back, a glint on its point, a scrape of steel) → a straight thrust whose box is live for a moment → a
 * short recovery with the point lowered (the punish) → 1.2 s before the next (the Weald's tempo; each jab waits for a
 * warband token, so a crowd of squires jabs in turn). Contact 1 heart; the thrust 1 heart.
 * **Twist: the buckler blocks the first hit it takes from the front** (any frontal hit but the Maul's, which breaks it
 * and lands; a pogo, an up-cut or a cut from behind gets past it, T27): the hit clangs off, the buckler cracks and falls in two, and the squire reels back a step; it fights bare from then on.
 * A nest's hatchling comes without one. Per-spawn variants (the user, 2026-12-06):
 *   - `sword`: azure tabard, an arming sword; jab after 0.45 s, reach ≈ 1 tile past its body; patrols 2 tiles/s.
 *   - `spear`: gold tabard, a spear with a crimson pennant; thrust after 0.55 s, reach ≈ 1.75 tiles; patrols 1.7.
 * Answer: bait the jab and step in during the recovery; a first swing only strips the buckler. Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef, PxBox } from '../../../schema/index.ts';
import {
  canStep, dxToNil, faceNil, interrupt, newAwareness, newCycle, patrol, sense, startWindup, stepCycle,
  type AttackCycle, type Awareness, type CycleTiming,
} from '../../../sim/level/actorsKit.ts';
import { ACTORS, secs } from '../../../sim/tuning.ts';
import { DIAMONDS } from '../../palettes.ts';
import { clipOf, propsOf, variantAnims, variantOf } from './variant.ts';
import { canDrop, claim, release, WEALD } from './warband.ts';

export const SQUIRE_VARIANTS = ['sword', 'spear'] as const;
export type SquireVariant = (typeof SQUIRE_VARIANTS)[number];

interface Kit {
  /** Patrol speed (tiles/s). */
  readonly speed: number;
  /** Running at Nil once aware (tiles/s; T27). */
  readonly run: number;
  readonly windup: number;
  /** Ticks the thrust's box is live. */
  readonly active: number;
  /** The thrust box (px, facing right, from the feet): it reaches `x + w` px in front of the body's centre. */
  readonly box: PxBox;
  /** It starts the windup when Nil's centre is this far ahead or nearer (tiles). */
  readonly trigger: number;
  /** A small step into the thrust (tiles/s, for the first ticks of the active stage). */
  readonly lunge: number;
}

/** §13.4 and the variant table (ticks, tiles, tiles/s); BIOME_KIT §5 fills the rest. The code owns them from here on. */
export const SQUIRE = {
  /** The Weald's band notices Nil in sight within 9 tiles (§13.1's 6, widened: `WEALD`). */
  aware: WEALD.awareCrawler,
  /** Patrol reach either side of its spawn (a `patrol` prop overrides). */
  patrolRange: 3,
  /** Nil's feet must be within this of its own (tiles) for a jab. */
  level: 1.1,
  recover: secs(0.3),
  cooldown: WEALD.cooldown,
  /** A beat after it first notices Nil before the first jab. */
  notice: secs(0.2),
  /** A hit that lands during the windup cancels it (cooldown after). */
  interruptCooldown: secs(0.8),
  /** The buckler breaking: the squire reels back (tiles/s, easing out) and holds the block pose this long. */
  block: { ticks: secs(0.3), kick: 3 },
  /** Its buckler's face (px from the feet, facing right): where the clang and splinters show. */
  buckler: { x: 6, y: -8 },
  variants: {
    // "Patrols 2; jab after 0.45 s"; reach ≈ 1 tile past the body (7 px half-width + 16): the box ends 23 px out.
    sword: { speed: 2, run: 4.2, windup: secs(0.45), active: 14, box: { x: 3, y: -13, w: 20, h: 8 }, trigger: 1.35, lunge: 2 },
    // Spear: a 0.55 s windup, reach ≈ 1.75 tiles (7 + 28 = 35 px), patrols 1.7.
    spear: { speed: 1.7, run: 3.6, windup: secs(0.55), active: 16, box: { x: 3, y: -13, w: 32, h: 8 }, trigger: 2.05, lunge: 1.5 },
  } satisfies Record<SquireVariant, Kit>,
} as const;

const HALF_W = 7 / 16;
const CUE = 'enemy.squire';
/**
 * Presentational effects (P3-DI-T26, `fx.view.ts`): the point's glint on the windup's last frame (this many ticks
 * before the release), the thrust on the release, the point scraping the ground as it drops in the recovery (tick).
 */
const FX = { glintBefore: 6, scrapeAt: 14 } as const;

export interface SquireState {
  variant: SquireVariant;
  mem: Awareness;
  cyc: AttackCycle;
  homeX: number;
  range: number;
  /** True while the buckler is whole. */
  buckler: boolean;
  /** Ticks left of the buckler-break reel. */
  reel: number;
}

const kitOf = (s: SquireState): Kit => SQUIRE.variants[s.variant];
const timing = (k: Kit): CycleTiming => ({ windup: k.windup, active: k.active, recover: SQUIRE.recover, cooldown: SQUIRE.cooldown });
/** Clip name: the variant's suffix, and the `bare` set once the buckler is gone. */
const clip = (s: SquireState, name: string): string =>
  clipOf(s.variant, 'sword', s.buckler || name === 'hurt' || name === 'block' ? name : `bare${name[0]!.toUpperCase()}${name.slice(1)}`);

/** A presentational effect at the feet (`dir` = facing): `diamonds.squire.<what>`, `.spear` for the spear. */
function fx(self: Actor<SquireState>, ctx: ActorContext, what: string): void {
  ctx.emit({ kind: 'vfx', id: `diamonds.squire.${what}${self.state.variant === 'spear' ? '.spear' : ''}`, x: self.x, y: self.y, dir: self.facing });
}

export const SQUIRE_BRAIN: EnemyBrain<SquireState> = {
  init(self, ctx) {
    const props = propsOf(self);
    const p = props['patrol'];
    const range = typeof p === 'number' && p > 0 ? p : SQUIRE.patrolRange;
    return {
      variant: variantOf(self, ctx, SQUIRE_VARIANTS), mem: newAwareness(), cyc: newCycle(0), homeX: self.x, range,
      buckler: props['hatchling'] !== true, reel: 0,
    };
  },
  tick(self, ctx) {
    const s = self.state;
    const k = kitOf(s);
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, SQUIRE.aware, 0.7);
    if (aware && !wasAware) s.cyc.cooldown = Math.max(s.cyc.cooldown, SQUIRE.notice);
    if (s.reel > 0) {
      // The buckler-break reel: pushed back a step, easing out; no stepping off a ledge.
      s.reel--;
      const back = (self.facing > 0 ? -1 : 1) as 1 | -1;
      const v = (SQUIRE.block.kick * s.reel) / SQUIRE.block.ticks;
      self.vx = canStep(self, ctx, HALF_W, back) ? back * v : 0;
      self.anim = clip(s, 'block');
      return;
    }
    if (stepCycle(s.cyc, timing(k)) === 'fire') {
      ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: self.x + self.facing, y: self.y - 0.6 });
      fx(self, ctx, 'thrust');
    }
    const st = s.cyc.stage;
    if (st === 'windup') {
      self.vx = 0;
      if (s.cyc.t < k.windup / 2) faceNil(self, ctx);
      if (s.cyc.t === Math.max(k.windup, ACTORS.minWindup) - FX.glintBefore) fx(self, ctx, 'glint');
      self.anim = clip(s, 'windup');
      return;
    }
    if (st === 'active') {
      ctx.attackBox(self, k.box, 1);
      self.vx = s.cyc.t < 6 && canStep(self, ctx, HALF_W, self.facing) ? self.facing * k.lunge : 0;
      self.anim = clip(s, 'attack');
      return;
    }
    if (st === 'recover') {
      self.vx = 0;
      if (s.cyc.t === FX.scrapeAt) fx(self, ctx, 'scrape');
      self.anim = clip(s, 'recover');
      return;
    }
    if (!aware) {
      patrol(self, ctx, { homeX: s.homeX, range: s.range }, HALF_W, k.speed);
      self.anim = clip(s, self.vx !== 0 ? 'move' : 'idle');
      return;
    }
    faceNil(self, ctx);
    const ahead = dxToNil(self, ctx) * self.facing;
    const level = Math.abs(ctx.player.y - self.y) <= SQUIRE.level;
    const inReach = level && ahead > -0.2 && ahead <= k.trigger;
    const go = canStep(self, ctx, HALF_W, self.facing) || canDrop(self, ctx, HALF_W, self.facing);
    self.vx = !inReach && ahead > k.trigger * 0.8 && go ? self.facing * k.run : 0;
    self.anim = clip(s, self.vx !== 0 ? 'move' : 'idle');
    if (s.cyc.cooldown === 0 && inReach && self.onGround && claim(self, ctx, 'melee', Math.max(k.windup, ACTORS.minWindup) + k.active)) {
      self.vx = 0;
      startWindup(s.cyc, self, ctx, CUE);
      self.anim = clip(s, 'windup');
    }
  },
  onDeath(self, ctx) {
    // The framework sets `death`; the variant's own clip (its weapon, its buckler or none) is presentational only.
    self.anim = clip(self.state, 'death');
    release(self, ctx);
  },
  onHit(self, hit, ctx) {
    const s = self.state;
    // The buckler faces forward: a pogo, an up-cut or a cut from behind gets past it (T27).
    const frontal = hit.source !== 'pogo' && hit.dir !== 'down' && hit.dir !== 'up' && (hit.fromX - self.x) * self.facing >= 0;
    if (s.buckler && frontal) {
      // The first frontal hit meets the buckler: it breaks. The Maul's hit carries through; any other is blocked (the
      // framework adds the weapon's clang and its spark).
      s.buckler = false;
      const bx = self.x + (self.facing * SQUIRE.buckler.x) / 16;
      const by = self.y + SQUIRE.buckler.y / 16;
      ctx.emit({ kind: 'cue', id: `${CUE}.break`, x: bx, y: by });
      ctx.emit({ kind: 'vfx', id: 'urn.break', x: bx, y: by, dir: self.facing });
      if (s.cyc.stage === 'windup') {
        interrupt(s.cyc, SQUIRE.interruptCooldown);
        release(self, ctx);
      }
      if (hit.breaksShield) return hit.damage;
      ctx.emit({ kind: 'vfx', id: 'hit.clang', x: bx, y: by, dir: self.facing });
      s.reel = SQUIRE.block.ticks;
      return 0;
    }
    if (s.cyc.stage === 'windup') {
      interrupt(s.cyc, SQUIRE.interruptCooldown);
      release(self, ctx);
    }
    return hit.damage;
  },
};

const steel = DIAMONDS.ramps['steel']!;

export const SQUIRE_DEF: EnemyDef<SquireState> = {
  id: 'squire',
  name: 'Squire',
  suit: 'D',
  role: 'crawler',
  size: 'S',
  hp: 20,
  contactDamage: 1,
  gold: 1,
  hitbox: { x: -7, y: -16, w: 14, h: 16 },
  knockback: 1,
  pogo: true,
  threat: 1,
  brain: SQUIRE_BRAIN,
  view: {
    // `assets/diamonds/grids/diamonds-squire.grid.ts` (P3-DI-T26, on the animation kit): 56×32 frames, the soles on the
    // bottom row, the body's centre on x 18, so the sprite sits 10 px forward of the frame's centre. `…Spear` clips are
    // the spear variant, `bare…` the broken buckler (`onDeath` picks the death clip; `hurt` is gear-free). The rates
    // fit the brain (120 Hz): the windup's 9 frames span the sword's 54 ticks (the glint frame from tick 48), the
    // spear's 10 its 66 (from 60); the thrust's 6 its 14 / 16 active ticks; the recovery's 6 its 36 (T27); the block's 6 the
    // 36-tick reel; the death's 6 the 40 ticks.
    sheet: 'diamonds-squire',
    origin: { x: 10, y: 0 },
    anims: {
      ...variantAnims('sword', SQUIRE_VARIANTS, {
        idle: { frames: 6, fps: 6 },
        move: { frames: 8, fps: 20 },
        windup: { frames: 9, fps: 20, loop: false },
        attack: { frames: 6, fps: 50, loop: false },
        recover: { frames: 6, fps: 20, loop: false },
        block: { frames: 6, fps: 20, loop: false },
        bareIdle: { frames: 6, fps: 6 },
        bareMove: { frames: 8, fps: 20 },
        bareWindup: { frames: 9, fps: 20, loop: false },
        bareAttack: { frames: 6, fps: 50, loop: false },
        bareRecover: { frames: 6, fps: 20, loop: false },
        death: { frames: 6, fps: 18, loop: false },
        bareDeath: { frames: 6, fps: 18, loop: false },
      }, {
        spear: {
          move: { frames: 8, fps: 18 },
          windup: { frames: 10, fps: 18, loop: false },
          attack: { frames: 6, fps: 45, loop: false },
          bareMove: { frames: 8, fps: 18 },
          bareWindup: { frames: 10, fps: 18, loop: false },
          bareAttack: { frames: 6, fps: 45, loop: false },
        },
      }),
      hurt: { frames: 3, fps: 24, loop: false },
    },
    // The kettle hat's polished crown catches the torchlight (the steel-on-maroon accent, §12.7).
    glow: { color: steel[4]!, radius: 1 },
  },
};
