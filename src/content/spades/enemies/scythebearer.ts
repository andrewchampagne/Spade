/**
 * Scythebearer (`scythebearer`, ♠ brute L; DESIGN_BIBLE §13.3's row, progress/P3-SPADES.md's roster and variant table;
 * the user: "mostly heavy hitters ... fair course design"; P3-SP-T16, the look: "a little more human"): a towering
 * executioner, a hulking hooded man in an ink cassock, a gaunt grey face with crimson eye points under the hood, scarred
 * bare forearms, a scythe taller than himself with a pearl edge. He walks his post (1.2 tiles/s); with Nil in sight
 * within 10 tiles (the reaping, `reaping.ts`) he faces him and closes to ≈ 2.6 tiles, slow to turn (Nil must stay
 * behind him 0.5 s; a blow from behind turns him sooner). Each attack takes the reaping's one melee token. Contact 1.
 * Committed: a hit never cancels a windup (heavy). Immovable (knockback 0, Request #8; an L foe takes none anyway).
 *   - `reaper`, **Sweep** (Nil's body inside the arc's reach, 3.6 tiles, in front): a 108-tick wind (the scythe drawn
 *     round behind him, the blade low at his heels; the glint on the blade from tick 102) → the sweep: up over his back,
 *     over his head and down to the cloud in front, a 180° arc of radius 4 tiles about his shoulders (2.2 tiles up),
 *     **heavy** (2 hearts), a 2.5-tile shove, shake 0.3 → 1.0 s hauling the blade out of the cloud (the punish).
 *   - `headsman` (an executioner's hood, a broad axe on the scythe's haft), **Chop** (Nil ahead within 3 tiles, on his
 *     floor): a 96-tick raise (the axe high over his head; the glint on its edge from tick 90) → the chop down in front
 *     (out to 2.5 tiles, overhead to the floor), **heavy** (2), a 2.5-tile shove → the axe bites the cloud 2.4 tiles
 *     ahead and a **shockwave** runs 3 tiles each way along the floor from the bite (10 px high: jump it; 1 heart; it
 *     stops at a wall or a drop) → 1.0 s wrenching the axe free (the punish).
 * **The blade cuts the cloud** (the bible's "the sweep dissolves cloud platforms it touches"): every dissolving-cloud
 * cell (`-`) the sweep's arc or the chop's blade touches is cut away at once (a burst of cloud) and re-forms after the
 * biome's crumble time (3 s), held open while Nil is in it. The actor API can neither read a cell's glyph nor trigger a
 * crumble, so the cells come from the current card's ♠ level layout (`cloudCells`) and are cut with `ctx.setTile`
 * (Request #14 asks for `ctx.crumble`). Answer: back out of his reach as the scythe goes round (or get behind him),
 * let it pass, then go in while he hauls it out of the cloud; jump the headsman's wave. Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef, PxBox } from '../../../schema/index.ts';
import { canStep, dxToNil, NIL_MID, newAwareness, patrol, sense, type Awareness } from '../../../sim/level/actorsKit.ts';
import { FRAME_TILES } from '../../../sim/level/size.ts';
import { ACTORS, secs, TICK_HZ } from '../../../sim/tuning.ts';
import { SPADES_BIOME } from '../biome.ts';
import { SPADES_LEVELS } from '../levels/index.ts';
import { claim, REAPING, release } from './reaping.ts';
import { clipOf, propsOf, variantAnims, variantOf } from './variant.ts';

export const SCYTHEBEARER_VARIANTS = ['reaper', 'headsman'] as const;
export type ScythebearerVariant = (typeof SCYTHEBEARER_VARIANTS)[number];

/** Starting values (ticks, tiles, tiles/s; P3-SP-T16, BIBLE §13.3: walks 1.2, the sweep 0.9 s → a 180° arc of 4 tiles; the roster's 108-tick wind). The code owns them. */
export const SCYTHEBEARER = {
  aware: REAPING.aware,
  /** His eyes this far over his feet (tiles), for sight. */
  eye: 3,
  patrolRange: 3,
  speed: 1.2,
  /** He stops this far from Nil (tiles). */
  keep: 2.6,
  /** Nil this far behind his centre (tiles) is behind him; he turns after `turn` ticks of it (`turnOnHit` once struck there). */
  behind: 0.3,
  turn: secs(0.5),
  turnOnHit: secs(0.2),
  notice: secs(0.4),
  /** After the punish, before the next windup (the punish counts toward the reaping's ≈ 2 s). */
  cooldown: secs(1.2),
  /** A footfall's dust while he walks (every this many ticks: once a stride at the move clip's rate). */
  stepEvery: 60,
  sweep: {
    /** He winds up with Nil's body within this of the arc's centre (tiles), in front, in sight. */
    trigger: 3.6,
    /** The wind (≥ 54; the roster's 108) and its glint tick (the clip's last frame, 6 before the sweep). */
    windup: 108,
    glintAt: 102,
    /** The sweep: its length; the arc live from `hitFrom` for `active` ticks (the clouds cut on `hitFrom`). */
    strike: 24,
    hitFrom: 4,
    active: 10,
    /** The arc: radius (tiles) about his shoulders (`pivot` tiles over his feet), the front half plus `back` tiles over his head. */
    radius: 4,
    pivot: 2.2,
    back: 0.25,
    hearts: 2,
    push: 2.5,
    pushTicks: 30,
    shake: 0.3,
    /** Hauling the blade out of the cloud (the punish). */
    recover: secs(1),
  },
  chop: {
    /** He raises the axe with Nil's centre this far ahead or nearer (tiles) and his feet within `level` of his own. */
    trigger: 3,
    level: 1.5,
    windup: 96,
    glintAt: 90,
    /** The chop: its length; the blade's box live from `hitFrom` for `active` ticks; it bites (and the wave leaves) on `hitFrom`. */
    strike: 18,
    hitFrom: 3,
    active: 6,
    /** The blade's fall in front (px from the feet, facing right: overhead to the floor, out to 2.5 tiles). */
    box: { x: 4, y: -64, w: 36, h: 64 } satisfies PxBox,
    /** Where the axe bites the cloud (tiles ahead of his centre): the wave's source. */
    bite: 2.4,
    hearts: 2,
    push: 2.5,
    pushTicks: 30,
    shake: 0.3,
    /** The shockwave: reach each way from the bite (tiles), speed (tiles/s), its box (px), damage, a puff every `every` ticks. */
    wave: { reach: 3, speed: 12, w: 12, h: 10, hearts: 1, every: 4 },
    /** Wrenching the axe free (the punish). */
    recover: secs(1),
  },
} as const;

const HALF_W = 16 / 16;
const CUE = 'enemy.scythebearer';
/** Nil's hurtbox (px, bottom-centre). */
const NIL: PxBox = { x: -5.5, y: -21, w: 11, h: 21 };
/** A cut cell is held open this many ticks at a time while Nil is in it. */
const HOLD = 12;

export type ScythebearerStage = 'ready' | 'windup' | 'strike' | 'recover';

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface ScythebearerState {
  variant: ScythebearerVariant;
  mem: Awareness;
  stage: ScythebearerStage;
  t: number;
  cooldown: number;
  homeX: number;
  range: number;
  /** Ticks Nil has been behind him. */
  behind: number;
  /** This attack's shove given. */
  pushed: boolean;
  walked: number;
  /** The headsman's shockwave: its source (tiles), floor, age (ticks) and reach each way ([west, east], tiles). */
  wave: { sx: number; y: number; t: number; reach: [number, number] } | null;
  /** Cloud cells cut away and when the framework restores them (held open while Nil is in one). */
  cuts: { x: number; y: number; at: number }[];
}

const clip = (s: ScythebearerState, name: string): string => clipOf(s.variant, 'reaper', name);
const lenOf = (windup: number): number => Math.max(windup, ACTORS.minWindup);
const over = (a: Box, b: Box): boolean => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const nilBox = (ctx: ActorContext): Box => {
  const p = ctx.player;
  return { x0: p.x + NIL.x / 16, y0: p.y + NIL.y / 16, x1: p.x + (NIL.x + NIL.w) / 16, y1: p.y };
};
/** A world box (tiles) as a box relative to the actor (px from the feet, in its facing space), for `ctx.attackBox`. */
function relBox(self: Actor<unknown>, b: Box): PxBox {
  const x = self.facing > 0 ? (b.x0 - self.x) * 16 : (self.x - b.x1) * 16;
  return { x, y: (b.y0 - self.y) * 16, w: (b.x1 - b.x0) * 16, h: (b.y1 - b.y0) * 16 };
}
/** A box relative to the actor (px from the feet, facing) in world tiles. */
function worldBox(self: Actor<unknown>, b: PxBox): Box {
  const x0 = self.facing > 0 ? self.x + b.x / 16 : self.x - (b.x + b.w) / 16;
  return { x0, y0: self.y + b.y / 16, x1: x0 + b.w / 16, y1: self.y + (b.y + b.h) / 16 };
}

/** The sweep's centre (his shoulders), world tiles. */
export function arcCentre(self: Actor<unknown>): [number, number] {
  return [self.x, self.y - SCYTHEBEARER.sweep.pivot];
}

/** Does a world box touch the sweep's arc (within `r` of its centre, reaching into the front half or over his head)? */
export function inArc(self: Actor<unknown>, b: Box, r: number = SCYTHEBEARER.sweep.radius): boolean {
  const [cx, cy] = arcCentre(self);
  const front = self.facing > 0 ? b.x1 - cx : cx - b.x0;
  if (front < -SCYTHEBEARER.sweep.back) return false;
  const qx = Math.max(b.x0, Math.min(cx, b.x1));
  const qy = Math.max(b.y0, Math.min(cy, b.y1));
  return (qx - cx) ** 2 + (qy - cy) ** 2 <= r * r;
}

// ---- The cloud: the current card's dissolving-cloud cells (full-grid tiles), read once per level.
const clouds = new WeakMap<ActorContext, { card: string | null; cells: readonly (readonly [number, number])[] }>();

/** The `-` cells of the level being played (a ♠ free layout: the grid inside its 2-tile bound), or none. */
export function cloudCells(ctx: ActorContext): readonly (readonly [number, number])[] {
  const card = ctx.run.deck.current;
  let c = clouds.get(ctx);
  if (!c || c.card !== card) {
    const lvl = SPADES_LEVELS.find((l) => l.id === card);
    const cells: [number, number][] = [];
    if (lvl && (lvl.layout ?? 'free') === 'free')
      lvl.grid.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) if (row[x] === '-') cells.push([x + FRAME_TILES, y + FRAME_TILES]);
      });
    c = { card, cells };
    clouds.set(ctx, c);
  }
  return c.cells;
}

/** Cuts away every standing cloud cell `touches` accepts; returns how many. */
function cutClouds(self: Actor<ScythebearerState>, ctx: ActorContext, touches: (b: Box) => boolean): number {
  const s = self.state;
  const gone = SPADES_BIOME.crumble?.gone ?? 360;
  let n = 0;
  for (const [x, y] of cloudCells(ctx)) {
    if (!ctx.solid(x, y) || !touches({ x0: x, y0: y, x1: x + 1, y1: y + 1 })) continue;
    ctx.setTile(x, y, '.', gone);
    s.cuts.push({ x, y, at: ctx.tick + gone });
    ctx.emit({ kind: 'vfx', id: 'spades.scythebearer.cut', x: x + 0.5, y: y + 0.5, dir: self.facing });
    n++;
  }
  if (n > 0) ctx.emit({ kind: 'cue', id: `${CUE}.cut`, x: self.x + self.facing * 2, y: self.y - 2.5 });
  return n;
}

/** Keeps a cut cell open a little longer while Nil is in it (the framework's restore has no body guard). */
function holdCuts(self: Actor<ScythebearerState>, ctx: ActorContext): void {
  const s = self.state;
  if (s.cuts.length === 0) return;
  const nil = nilBox(ctx);
  for (let i = s.cuts.length - 1; i >= 0; i--) {
    const c = s.cuts[i]!;
    if (ctx.tick >= c.at) s.cuts.splice(i, 1);
    else if (c.at - ctx.tick <= 2 && over(nil, { x0: c.x, y0: c.y, x1: c.x + 1, y1: c.y + 1 })) {
      ctx.setTile(c.x, c.y, '.', HOLD);
      c.at = ctx.tick + HOLD;
    }
  }
}

/** A presentational effect: `spades.scythebearer.<what>` (`.headsman` for the headsman's gear). */
function fx(self: Actor<ScythebearerState>, ctx: ActorContext, what: string, x = self.x, y = self.y): void {
  ctx.emit({ kind: 'vfx', id: `spades.scythebearer.${what}${self.state.variant === 'headsman' ? '.headsman' : ''}`, x, y, dir: self.facing });
}

function enter(s: ScythebearerState, stage: ScythebearerStage): void {
  s.stage = stage;
  s.t = 0;
}

/** Strikes Nil when `hit` holds: the shove once, then the hearts through a box over his body. */
function strikeNil(self: Actor<ScythebearerState>, ctx: ActorContext, hit: boolean, hearts: number, push: number, pushTicks: number): void {
  const s = self.state;
  const p = ctx.player;
  if (!hit) return;
  if (!s.pushed && !p.invulnerable) {
    s.pushed = true;
    const dir = p.x === self.x ? self.facing : p.x > self.x ? 1 : -1;
    ctx.push((dir * push * TICK_HZ) / pushTicks, 0, pushTicks);
  }
  ctx.attackBox(self, relBox(self, nilBox(ctx)), hearts);
}

/** The headsman's shockwave: two fronts run out from the bite along his floor. */
function stepWave(self: Actor<ScythebearerState>, ctx: ActorContext): void {
  const s = self.state;
  const w = s.wave;
  if (!w) return;
  const V = SCYTHEBEARER.chop.wave;
  const d = (V.speed * w.t) / TICK_HZ;
  if (d > Math.max(w.reach[0], w.reach[1])) {
    s.wave = null;
    return;
  }
  const nil = nilBox(ctx);
  for (const dir of [-1, 1] as const) {
    if (d > w.reach[dir < 0 ? 0 : 1]) continue;
    const x = w.sx + dir * d;
    const b: Box = { x0: x - V.w / 32, y0: w.y - V.h / 16, x1: x + V.w / 32, y1: w.y };
    if (!ctx.player.invulnerable && over(b, nil)) ctx.attackBox(self, relBox(self, b), V.hearts);
    if (w.t % V.every === 0) ctx.emit({ kind: 'vfx', id: 'spades.scythebearer.wave', x, y: w.y, dir });
  }
  w.t++;
}

/** How far the wave may run from `sx` toward `dir` along the floor at feet row `y` before a wall or a drop (tiles). */
function waveReach(ctx: ActorContext, sx: number, y: number, dir: 1 | -1): number {
  const R = SCYTHEBEARER.chop.wave.reach;
  for (let d = 0; d <= R; d += 0.25) {
    const x = Math.floor(sx + dir * d);
    if (!ctx.ground(x, Math.floor(y + 0.05)) || ctx.solid(x, Math.floor(y - 0.5))) return Math.max(0, d - 0.25);
  }
  return R;
}

export const SCYTHEBEARER_BRAIN: EnemyBrain<ScythebearerState> = {
  init(self, ctx) {
    const p = propsOf(self)['patrol'];
    return {
      variant: variantOf(self, ctx, SCYTHEBEARER_VARIANTS), mem: newAwareness(), stage: 'ready', t: 0, cooldown: 0, homeX: self.x,
      range: typeof p === 'number' && p > 0 ? p : SCYTHEBEARER.patrolRange, behind: 0, pushed: false, walked: 0, wave: null, cuts: [],
    };
  },
  tick(self, ctx) {
    const s = self.state;
    const B = SCYTHEBEARER;
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, B.aware, B.eye);
    if (aware && !wasAware) s.cooldown = Math.max(s.cooldown, B.notice);
    holdCuts(self, ctx);
    stepWave(self, ctx);
    s.t++;
    const reaper = s.variant === 'reaper';
    switch (s.stage) {
      case 'windup': {
        // Committed: he never turns once the blade is going round.
        const W = reaper ? B.sweep : B.chop;
        self.vx = 0;
        self.anim = clip(s, 'windup');
        if (s.t === W.glintAt) fx(self, ctx, 'glint');
        if (s.t >= lenOf(W.windup)) {
          enter(s, 'strike');
          s.pushed = false;
          self.anim = clip(s, 'attack');
          ctx.emit({ kind: 'cue', id: `${CUE}.attack${reaper ? '' : '.chop'}`, x: self.x, y: self.y - 2 });
          fx(self, ctx, 'swing');
        }
        return;
      }
      case 'strike': {
        self.vx = 0;
        self.anim = clip(s, 'attack');
        if (reaper) {
          const W = B.sweep;
          if (s.t === W.hitFrom) {
            ctx.emit({ kind: 'shake', trauma: W.shake });
            ctx.emit({ kind: 'cue', id: `${CUE}.impact`, x: self.x + self.facing * 3, y: self.y - 0.3 });
            fx(self, ctx, 'strike');
            cutClouds(self, ctx, (b) => inArc(self, b));
          }
          if (s.t >= W.hitFrom && s.t < W.hitFrom + W.active) {
            const p = ctx.player;
            const [cx, cy] = arcCentre(self);
            strikeNil(self, ctx, inArc(self, nilBox(ctx)) && ctx.sightClear(cx, cy, p.x, p.y - NIL_MID), W.hearts, W.push, W.pushTicks);
          }
        } else {
          const W = B.chop;
          if (s.t === W.hitFrom) {
            ctx.emit({ kind: 'shake', trauma: W.shake });
            ctx.emit({ kind: 'cue', id: `${CUE}.impact.chop`, x: self.x + self.facing * W.bite, y: self.y - 0.2 });
            fx(self, ctx, 'strike');
            const blade = worldBox(self, W.box);
            cutClouds(self, ctx, (b) => over(b, blade));
            const sx = self.x + self.facing * W.bite;
            s.wave = { sx, y: self.y, t: 0, reach: [waveReach(ctx, sx, self.y, -1), waveReach(ctx, sx, self.y, 1)] };
            ctx.emit({ kind: 'cue', id: `${CUE}.wave`, x: sx, y: self.y - 0.3 });
          }
          if (s.t >= W.hitFrom && s.t < W.hitFrom + W.active) strikeNil(self, ctx, over(worldBox(self, W.box), nilBox(ctx)), W.hearts, W.push, W.pushTicks);
        }
        if (s.t >= (reaper ? B.sweep.strike : B.chop.strike)) {
          // The swing is done: the token goes back (another heavy may start in his punish window).
          release(self, ctx);
          enter(s, 'recover');
          self.anim = clip(s, 'recover');
        }
        return;
      }
      case 'recover':
        self.vx = 0;
        self.anim = clip(s, 'recover');
        if (s.t === 30) fx(self, ctx, 'haul', self.x + self.facing * (reaper ? 3.4 : B.chop.bite), self.y);
        if (s.t >= (reaper ? B.sweep.recover : B.chop.recover)) {
          enter(s, 'ready');
          s.cooldown = B.cooldown;
        }
        return;
      default:
        break;
    }
    // Ready: walk his post; aware, face Nil (slowly), close in, and swing in his turn.
    if (s.cooldown > 0) s.cooldown--;
    if (!aware) {
      s.behind = 0;
      patrol(self, ctx, { homeX: s.homeX, range: s.range }, HALF_W, B.speed);
    } else {
      if (dxToNil(self, ctx) * self.facing < -B.behind) {
        if (++s.behind >= B.turn) {
          self.facing = self.facing > 0 ? -1 : 1;
          s.behind = 0;
          ctx.emit({ kind: 'cue', id: `${CUE}.turn`, x: self.x, y: self.y - 1 });
          fx(self, ctx, 'turn');
        }
      } else s.behind = 0;
      const ahead = dxToNil(self, ctx) * self.facing;
      const p = ctx.player;
      self.vx = ahead > B.keep + 0.15 && canStep(self, ctx, HALF_W, self.facing) ? self.facing * B.speed : 0;
      if (s.cooldown === 0 && self.onGround && ahead > 0) {
        const [cx, cy] = arcCentre(self);
        const ready = reaper
          ? inArc(self, nilBox(ctx), B.sweep.trigger) && ctx.sightClear(cx, cy, p.x, p.y - NIL_MID)
          : ahead <= B.chop.trigger && Math.abs(p.y - self.y) <= B.chop.level;
        const W = reaper ? B.sweep : B.chop;
        if (ready && claim(self, ctx, 'melee', lenOf(W.windup) + W.strike)) {
          self.vx = 0;
          enter(s, 'windup');
          ctx.emit({ kind: 'glint', actor: self.uid });
          ctx.emit({ kind: 'cue', id: `${CUE}.tell${reaper ? '' : '.chop'}`, x: self.x, y: self.y - 3 });
          fx(self, ctx, 'tell');
          self.anim = clip(s, 'windup');
          return;
        }
      }
    }
    if (self.vx !== 0 && ++s.walked % B.stepEvery === 0) fx(self, ctx, 'step');
    self.anim = clip(s, self.vx !== 0 ? 'move' : 'idle');
  },
  onHit(self, hit) {
    // Struck from behind: he wheels round sooner. Heavy: a hit never cancels a windup.
    const s = self.state;
    if ((hit.fromX - self.x) * self.facing < 0) s.behind = Math.max(s.behind, SCYTHEBEARER.turn - SCYTHEBEARER.turnOnHit);
    return hit.damage;
  },
  onDeath(self, ctx) {
    self.anim = clip(self.state, 'death');
    self.state.wave = null;
    release(self, ctx);
  },
};

export const SCYTHEBEARER_DEF: EnemyDef<ScythebearerState> = {
  id: 'scythebearer',
  name: 'Scythebearer',
  suit: 'S',
  role: 'brute',
  size: 'L',
  hp: 80,
  contactDamage: 1,
  gold: 3,
  // His body (the hulking cassock, hood to soles); the bible's 52×56 is the silhouette with the scythe, which never hurts by contact.
  hitbox: { x: -16, y: -56, w: 32, h: 56 },
  knockback: 0,
  threat: 4,
  brain: SCYTHEBEARER_BRAIN,
  view: {
    // `assets/spades/grids/spades-scythebearer.grid.ts`: 160×96 frames, the soles on the bottom row, the body's centre on
    // the frame's centre column (the room around is the scythe going round: 4 tiles from his shoulders). `…Headsman`
    // clips are the headsman (`onDeath` picks the death clip; `hurt` is the reaper's). The rates fit the brain (120 Hz):
    // the wind's 10 frames reach the glint frame on tick 102 (`sweep.glintAt`; the headsman's raise on tick 90); the
    // sweep's 6 show the blade in front by `hitFrom` and end inside its 24 (the chop's inside its 18); the haul's 6 fit
    // the 120-tick punish; the death's 6 the 40; the walk's feet keep pace (1.2).
    sheet: 'spades-scythebearer',
    anims: {
      ...variantAnims('reaper', SCYTHEBEARER_VARIANTS, {
        idle: { frames: 4, fps: 4 },
        move: { frames: 6, fps: 5 },
        windup: { frames: 10, fps: (9 * TICK_HZ) / SCYTHEBEARER.sweep.glintAt, loop: false },
        attack: { frames: 6, fps: 30, loop: false },
        recover: { frames: 6, fps: (5 * TICK_HZ) / 100, loop: false },
        death: { frames: 6, fps: 18, loop: false },
      }, {
        headsman: {
          windup: { frames: 10, fps: (9 * TICK_HZ) / SCYTHEBEARER.chop.glintAt, loop: false },
          attack: { frames: 6, fps: 40, loop: false },
        },
      }),
      hurt: { frames: 2, fps: 14, loop: false },
    },
    // No `glow`: the framework seats it a fifth of the hitbox ahead and 22% down (Request #12), on his chest here; the
    // crimson eye points are drawn in the sheet, the pearl edge is the other lit accent (§12.7).
  },
};
