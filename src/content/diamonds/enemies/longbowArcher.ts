/**
 * Longbow Archer (`longbow-archer`, ♦ ranged, rank 4; DESIGN_BIBLE §13.4, the variant table in progress/P3-DIAMONDS.md):
 * a forest archer. Patrols 1.2 tiles/s, never off ledges; aware (Nil in sight within 13: the Weald's band, T27, whose
 * shots take warband tokens so a line of archers looses in turn), it faces him and keeps 6–9
 * tiles (backs off 2.4, closes 2.0). **Shot:** only with a clear line from its bow to Nil: a draw (glint on the
 * arrowhead, the creak of the bow) → the loose (if it lost sight during the draw, it lowers the bow instead) → a short
 * recovery → it **ducks behind cover** to reload (the crouched reload pose, in place; a readable "not now" beat, no
 * gameplay change) → then it repositions until the cooldown ends. A hit during the draw spoils the shot. Contact 1.
 * Per-spawn variants (the user, 2026-12-06: "like changing the projectiles"):
 *   - `longbow`: maroon hood; draw 0.6 s → an arcing volley of 3 light arrows, 6 ticks apart, landing a tile short of,
 *     on and past Nil (any swing cuts them).
 *   - `crossbow`: steel kettle helm; aim 0.75 s → one flat bolt (no gravity) at 18 tiles/s, **heavy** (the sword can't
 *     cut it): level with Nil it flies chest-high, so crouching under it or jumping it is the answer; a slower reload.
 *   - `fire`: ember hood; draw 0.75 s → one arcing fire arrow that leaves an ember glow where it lands (`impactLight`)
 *     and burns the one-way plank it lands on for 2 s (`ignite: 240`). It carries its burning arrow as a small light.
 * Answer: close the gap while it ducks; cut the light arrows; mind the bolt's height. Pure.
 */
import type { ActorContext, EnemyBrain, EnemyDef } from '../../../schema/index.ts';
import {
  canStep, dxToNil, faceNil, interrupt, lob, NIL_MID, newAwareness, newCycle, patrol, sense, startWindup, stepCycle,
  type AttackCycle, type Awareness, type CycleTiming,
} from '../../../sim/level/actorsKit.ts';
import { ACTORS, secs } from '../../../sim/tuning.ts';
import { DIAMONDS } from '../../palettes.ts';
import { clipOf, propsOf, variantAnims, variantOf } from './variant.ts';
import { claim, release, WEALD } from './warband.ts';

export const ARCHER_VARIANTS = ['longbow', 'crossbow', 'fire'] as const;
export type ArcherVariant = (typeof ARCHER_VARIANTS)[number];

interface Kit {
  readonly windup: number;
  readonly cooldown: number;
  /** Arrows in the volley, ticks between them, landing offsets along its facing (tiles from Nil). */
  readonly shots: number;
  readonly spacing: number;
  readonly spread: readonly number[];
}

const torch = DIAMONDS.ramps['torch']![0]!;

/** §13.4 and the variant table (ticks, tiles, tiles/s); BIOME_KIT §5 fills the rest. The code owns them from here on. */
export const ARCHER = {
  patrolSpeed: 1.2,
  /** Patrol reach either side of its spawn (a `patrol` prop overrides). */
  patrolRange: 3,
  aware: WEALD.aware,
  /** §13.4: keeps 6–9 tiles. */
  near: 6,
  far: 9,
  backOff: 2.4,
  approach: 2.0,
  /** The loose clip, then the recovery (bow lowered). */
  loose: 16,
  recover: secs(0.4),
  /** The duck: crouched behind cover reloading, this long at the start of the cooldown. */
  duck: secs(0.7),
  notice: secs(0.35),
  /** A hit during the draw spoils the shot; lost sight lowers the bow. */
  interruptCooldown: secs(1.2),
  lostSightCooldown: secs(0.5),
  /** The bow at the loose (px from the feet, facing right). */
  hand: { x: 9, y: -18 },
  /** The arcing shots: × ACTORS.projectileGravity, the apex this far over the higher point (flatter under a ceiling). */
  arc: { gravity: 1, rise: 2.5, lowRise: 0.5 },
  arrow: { sprite: 'diamonds-arrow', radius: 3, damage: 1, life: secs(4) },
  /** The bolt: flat (gravity 0), 18 tiles/s, heavy; chest-high (1.05 tiles over the feet: a crouch, 0.8 tall, clears it). */
  bolt: { sprite: 'diamonds-bolt', radius: 2.5, damage: 1, life: secs(2), speed: 18, height: 1.05, level: 0.5 },
  /** The fire arrow: an ember glow where it lands (radius, ticks), the one-way span it lands on burns 2 s. */
  fire: { sprite: 'diamonds-fire-arrow', radius: 3, damage: 1, life: secs(4), ignite: 240, light: { radius: 2.5, ticks: secs(2), color: torch } },
  /** The fire archer's carried ember: a small light pool re-dropped every `every` ticks. */
  ember: { radius: 1.25, every: 6, life: 9, color: torch },
  variants: {
    longbow: { windup: secs(0.6), cooldown: secs(1.6), shots: 3, spacing: 6, spread: [-1, 0, 1] },
    crossbow: { windup: secs(0.75), cooldown: secs(2.2), shots: 1, spacing: 0, spread: [0] },
    fire: { windup: secs(0.75), cooldown: secs(1.8), shots: 1, spacing: 0, spread: [0] },
  } satisfies Record<ArcherVariant, Kit>,
} as const;

const HALF_W = 10 / 16;
const CUE = 'enemy.longbow-archer';
/**
 * Presentational effects (P3-DI-T26, `fx/archer.view.ts`): the glint on the draw's last frame (this many ticks before
 * the loose: the longbow's 9 frames at 15 fps show it from tick 64 of 72, the others' 10 at 13.5 from 80 of 90); in
 * the duck (ticks into it) the crossbow's crank clicks a quarter turn at a time and the bolt drops in, the fire arrow
 * catches at the pot; the carried fire arrow sheds an ember every `ember` ticks.
 */
const FX = {
  glintBefore: { longbow: 8, crossbow: 10, fire: 10 } satisfies Record<ArcherVariant, number>,
  // Scaled to the 0.7 s duck (T27; drawn for 1.1 s: × 84 / 132).
  crank: [25, 34, 43, 51, 59],
  load: 68,
  kindle: 43,
  ember: 20,
} as const;

/** A presentational effect at the feet (`dir` = facing): `diamonds.archer.<what>.<variant>`. */
function fx(self: { x: number; y: number; facing: 1 | -1 }, s: ArcherState, ctx: ActorContext, what: string): void {
  ctx.emit({ kind: 'vfx', id: `diamonds.archer.${what}.${s.variant}`, x: self.x, y: self.y, dir: self.facing });
}

export interface ArcherState {
  variant: ArcherVariant;
  mem: Awareness;
  cyc: AttackCycle;
  homeX: number;
  range: number;
  /** The volley's aim (tiles), fixed at the loose. */
  aimX: number;
  aimY: number;
  /** Arrows loosed in this volley. */
  shot: number;
  /** Ticks left of the duck. */
  duck: number;
}

const kitOf = (s: ArcherState): Kit => ARCHER.variants[s.variant];
const timing = (k: Kit): CycleTiming => ({ windup: k.windup, active: ARCHER.loose + (k.shots - 1) * k.spacing, recover: ARCHER.recover, cooldown: k.cooldown });
const clip = (s: ArcherState, name: string): string => clipOf(s.variant, 'longbow', name);
/** Sprite id for a shot by its direction at the release (the view draws shots unrotated and unflipped). */
const dirSprite = (base: string, vx: number): string => `${base}-${vx >= 0 ? 'r' : 'l'}`;

/** The arc's rise under the ceiling between (x0, y0) and (x1, y1) (the Lantern Monk's low-ceiling rule). */
function riseFor(ctx: ActorContext, x0: number, y0: number, x1: number, y1: number): number {
  const top = Math.min(y0, y1);
  let room = ARCHER.arc.rise + 1;
  for (const x of [x0, (x0 + x1) / 2, x1]) {
    let k = 0;
    while (k < room && !ctx.solid(Math.floor(x), Math.floor(top - k - 0.01))) k += 0.25;
    room = Math.min(room, k);
  }
  return Math.max(ARCHER.arc.lowRise, Math.min(ARCHER.arc.rise, room - 0.5));
}

/** Looses one shot of the volley. */
function loose(self: { x: number; y: number; facing: 1 | -1 }, s: ArcherState, ctx: ActorContext): void {
  const k = kitOf(s);
  const x0 = self.x + (self.facing * ARCHER.hand.x) / 16;
  const y0 = self.y + ARCHER.hand.y / 16;
  if (s.variant === 'crossbow') {
    const b = ARCHER.bolt;
    const level = Math.abs(ctx.player.y - self.y) <= b.level;
    // Level with Nil it flies flat at chest height; otherwise straight at his chest.
    const ty = level ? y0 : ctx.player.y - b.height;
    const d = Math.hypot(s.aimX - x0, ty - y0) || 1;
    const vx = level ? self.facing * b.speed : ((s.aimX - x0) / d) * b.speed;
    const vy = level ? 0 : ((ty - y0) / d) * b.speed;
    ctx.shoot({ sprite: dirSprite(b.sprite, vx), x: x0, y: y0, vx, vy, damage: b.damage, radius: b.radius, life: b.life, gravity: 0, heavy: true });
    ctx.emit({ kind: 'cue', id: `${CUE}.crossbow`, x: x0, y: y0 });
    return;
  }
  const off = k.spread[s.shot] ?? 0;
  const tx = s.aimX + self.facing * off;
  const g = ACTORS.projectileGravity * ARCHER.arc.gravity;
  const v = lob(x0, y0, tx, s.aimY, g, riseFor(ctx, x0, y0, tx, s.aimY));
  if (s.variant === 'fire') {
    const f = ARCHER.fire;
    ctx.shoot({
      sprite: dirSprite(f.sprite, v.vx), x: x0, y: y0, vx: v.vx, vy: v.vy, damage: f.damage, radius: f.radius, life: f.life,
      gravity: ARCHER.arc.gravity, ignite: f.ignite, impactLight: f.light,
    });
    ctx.emit({ kind: 'cue', id: `${CUE}.fire`, x: x0, y: y0 });
    return;
  }
  const a = ARCHER.arrow;
  ctx.shoot({ sprite: dirSprite(a.sprite, v.vx), x: x0, y: y0, vx: v.vx, vy: v.vy, damage: a.damage, radius: a.radius, life: a.life, gravity: ARCHER.arc.gravity });
  ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: x0, y: y0 });
}

export const ARCHER_BRAIN: EnemyBrain<ArcherState> = {
  init(self, ctx) {
    const p = propsOf(self)['patrol'];
    const range = typeof p === 'number' && p > 0 ? p : ARCHER.patrolRange;
    return { variant: variantOf(self, ctx, ARCHER_VARIANTS), mem: newAwareness(), cyc: newCycle(0), homeX: self.x, range, aimX: 0, aimY: 0, shot: 0, duck: 0 };
  },
  tick(self, ctx) {
    const s = self.state;
    const k = kitOf(s);
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, ARCHER.aware, 1.4);
    if (aware && !wasAware) s.cyc.cooldown = Math.max(s.cyc.cooldown, ARCHER.notice);
    if (s.variant === 'fire' && ctx.tick % ARCHER.ember.every === 0) {
      const e = ARCHER.ember;
      ctx.emit({ kind: 'light', x: self.x + (self.facing * 6) / 16, y: self.y - 1.1, radius: e.radius, ticks: e.life, color: e.color });
    }
    const handY = self.y + ARCHER.hand.y / 16;
    const px = ctx.player.x;
    const py = ctx.player.y - NIL_MID;
    if (stepCycle(s.cyc, timing(k)) === 'fire') {
      // Needs sight to fire: a lost line lowers the bow.
      if (!ctx.sightClear(self.x + (self.facing * ARCHER.hand.x) / 16, handY, px, py)) interrupt(s.cyc, ARCHER.lostSightCooldown);
      else {
        s.aimX = px;
        s.aimY = py;
        s.shot = 0;
        loose(self, s, ctx);
        s.shot = 1;
      }
    } else if (s.cyc.stage === 'active' && s.shot < k.shots && s.cyc.t === s.shot * k.spacing) {
      loose(self, s, ctx);
      s.shot++;
    }
    const st = s.cyc.stage;
    if (st === 'windup') {
      self.vx = 0;
      faceNil(self, ctx);
      if (s.cyc.t === Math.max(k.windup, ACTORS.minWindup) - FX.glintBefore[s.variant]) fx(self, s, ctx, 'glint');
      self.anim = clip(s, 'windup');
      return;
    }
    if (st === 'active') {
      self.vx = 0;
      self.anim = clip(s, 'attack');
      return;
    }
    if (st === 'recover') {
      self.vx = 0;
      self.anim = clip(s, 'recover');
      if (s.cyc.t + 1 >= ARCHER.recover) s.duck = ARCHER.duck;
      return;
    }
    if (s.duck > 0) {
      // Ducked behind cover, reloading.
      s.duck--;
      self.vx = 0;
      const t = ARCHER.duck - s.duck;
      if (s.variant === 'crossbow' && (FX.crank as readonly number[]).includes(t)) fx(self, s, ctx, 'crank');
      if (s.variant === 'crossbow' && t === FX.load) fx(self, s, ctx, 'load');
      if (s.variant === 'fire' && t === FX.kindle) fx(self, s, ctx, 'kindle');
      self.anim = clip(s, 'duck');
      return;
    }
    if (s.variant === 'fire' && ctx.tick % FX.ember === 0) fx(self, s, ctx, 'ember');
    if (!aware) {
      patrol(self, ctx, { homeX: s.homeX, range: s.range }, HALF_W, ARCHER.patrolSpeed);
      self.anim = clip(s, self.vx !== 0 ? 'move' : 'idle');
      return;
    }
    faceNil(self, ctx);
    const dx = Math.abs(dxToNil(self, ctx));
    const dir = (dx < ARCHER.near ? -self.facing : self.facing) as 1 | -1;
    const speed = dx < ARCHER.near ? ARCHER.backOff : dx > ARCHER.far ? ARCHER.approach : 0;
    self.vx = speed > 0 && canStep(self, ctx, HALF_W, dir) ? dir * speed : 0;
    // Backing off it steps back, still facing him (the walk run backwards).
    self.anim = clip(s, self.vx === 0 ? 'idle' : Math.sign(self.vx) === self.facing ? 'move' : 'retreat');
    if (
      s.cyc.cooldown === 0 && self.onGround && ctx.sightClear(self.x + (self.facing * ARCHER.hand.x) / 16, handY, px, py) &&
      claim(self, ctx, 'ranged', Math.max(k.windup, ACTORS.minWindup) + ARCHER.loose + (k.shots - 1) * k.spacing)
    ) {
      self.vx = 0;
      startWindup(s.cyc, self, ctx, CUE);
      self.anim = clip(s, 'windup');
    }
  },
  onHit(self, hit, ctx) {
    if (self.state.cyc.stage === 'windup') {
      interrupt(self.state.cyc, ARCHER.interruptCooldown);
      release(self, ctx);
    }
    return hit.damage;
  },
  onDeath(self, ctx) {
    release(self, ctx);
    // The framework sets `death`; the variant's own fall (and its gear's effect) is presentational only.
    self.anim = clip(self.state, 'death');
    fx(self, self.state, ctx, 'fall');
  },
};

export const LONGBOW_ARCHER_DEF: EnemyDef<ArcherState> = {
  id: 'longbow-archer',
  name: 'Longbow Archer',
  suit: 'D',
  role: 'ranged',
  size: 'M',
  hp: 30,
  contactDamage: 1,
  gold: 1,
  hitbox: { x: -10, y: -30, w: 20, h: 30 },
  knockback: 1,
  pogo: true,
  threat: 2,
  brain: ARCHER_BRAIN,
  view: {
    // `assets/diamonds/grids/diamonds-longbow-archer.grid.ts` (P3-DI-T26, on the animation kit): 48×36 frames, the
    // soles on the bottom row, the body's centre on x 20, so the sprite sits 4 px forward of the frame's centre.
    // `…Crossbow` and `…Fire` clips are the variants (`onDeath` picks the death clip; `hurt` is gear-free). Shots:
    // `proj-diamonds-{arrow,bolt,fire-arrow}-{r,l}`. The rates fit the brain (120 Hz): the walk's 8 frames a 0.67 s
    // stride of 12.8 px (1.2 tiles/s; 16 fps stepping back at 1.6); the longbow's draw 9 frames over its 72 ticks (the
    // glint frame from tick 64), the others' 10 over 90 (from 80); the loose's 6 the volley's 28 active ticks (the
    // others' 16); the recovery's 6 its 48; the duck's 10 its 132 (rising into the idle pose); the death's 6 its 40.
    sheet: 'diamonds-longbow-archer',
    origin: { x: 4, y: 0 },
    anims: {
      ...variantAnims('longbow', ARCHER_VARIANTS, {
        idle: { frames: 6, fps: 6 },
        move: { frames: 8, fps: 12 },
        retreat: { frames: 8, fps: 16 },
        windup: { frames: 9, fps: 15, loop: false },
        attack: { frames: 6, fps: 24, loop: false },
        recover: { frames: 6, fps: 15, loop: false },
        duck: { frames: 10, fps: 14, loop: false },
        death: { frames: 6, fps: 16, loop: false },
      }, {
        crossbow: { windup: { frames: 10, fps: 13.5, loop: false }, attack: { frames: 6, fps: 40, loop: false } },
        fire: { windup: { frames: 10, fps: 13.5, loop: false }, attack: { frames: 6, fps: 40, loop: false } },
      }),
      hurt: { frames: 3, fps: 24, loop: false },
    },
    // The steel arrowhead and the archer's eye catch the torchlight (§12.7 accent).
    glow: { color: DIAMONDS.ramps['roseGold']![1]!, radius: 1 },
  },
};
