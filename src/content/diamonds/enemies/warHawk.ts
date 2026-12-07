/**
 * War Hawk (`war-hawk`, ♦ flitter, rank 3; DESIGN_BIBLE §13.4, the variant table in progress/P3-DIAMONDS.md): a
 * knight's hunting raptor. Unaware it soars in a slow loop over its post. With Nil in sight within 13 tiles (the
 * Weald's band, T27; each swoop takes a warband token, so the hawks and the foot soldiers strike in turn) it climbs
 * to circle high over him (7.5 tiles up, under any ceiling), at the top of the view or past it. **Swoop:** a tell (it
 * drops into view and mantles over him, wings high, talons forward; the glint; a screech; and its shadow: dust
 * kicked up from the ground under it, re-dropped as it slides over Nil) → a stoop at where Nil is at the end of the
 * tell, beak first, until it overshoots by a tile or strikes terrain → a labouring climb (the punish window) → 1.5 s
 * before the next. Contact 1 heart. A hit during the tell spooks it off (no dive); a hit during the stoop breaks it.
 * Per-spawn variants (the user, 2026-12-06):
 *   - `hawk`: rust-brown plumage, a gold eye; a 0.6 s tell → 14 tiles/s → a 0.8 s climb.
 *   - `falcon`: pale steel-grey with an azure hood; a 0.5 s tell → 17 tiles/s, then it skims ≈ 3 tiles along the
 *     ground at Nil's height (talons out) before a 1.0 s climb: jumping the skim is the answer.
 * Answer: watch the ground for its shadow, step aside at the screech, swing it as it climbs. Pure.
 */
import type { ActorContext, EnemyBrain, EnemyDef } from '../../../schema/index.ts';
import { faceNil, interrupt, NIL_MID, newAwareness, newCycle, sense, startWindup, stepCycle, type AttackCycle, type Awareness, type CycleTiming } from '../../../sim/level/actorsKit.ts';
import { ACTORS, secs } from '../../../sim/tuning.ts';
import { DIAMONDS } from '../../palettes.ts';
import { claim, release, WEALD } from './warband.ts';
import { clipOf, variantAnims, variantOf } from './variant.ts';

export const HAWK_VARIANTS = ['hawk', 'falcon'] as const;
export type HawkVariant = (typeof HAWK_VARIANTS)[number];

interface Kit {
  readonly tell: number;
  /** Stoop speed (tiles/s). */
  readonly speed: number;
  /** The skim after the stoop (tiles along the ground; 0 = none). */
  readonly skim: number;
  /** The climb (the punish window), ticks. */
  readonly climb: number;
}

/** §13.4 and the variant table (ticks, tiles, tiles/s); BIOME_KIT §5 fills the rest. The code owns them from here on. */
export const WAR_HAWK = {
  aware: WEALD.aware,
  /** It circles this high over Nil's feet (under a ceiling: 1 tile below it), on a loop this wide, this fast. */
  circle: { up: 7.5, radius: 3, rise: 0.8, period: secs(3.6), speed: 5 },
  /** Unaware: a slow soaring loop over its post. */
  soar: { radius: 2, rise: 0.5, period: secs(5), speed: 2.5 },
  /** It only swoops from at least this far above Nil's middle, with a clear line. */
  minDrop: 3,
  /** During the tell it slides over Nil (tiles/s) and drops into view (tiles over the tell). */
  tellTrack: 3,
  tellDrop: 1.5,
  /** The shadow: dust under it every this many ticks, found within this many tiles below. */
  shadow: { every: 10, reach: 14 },
  /** The stoop ends this far past the aim point (tiles), or after this long, or on terrain. */
  overshoot: 1,
  maxStoop: secs(1.4),
  /** The climb: hangs at first, then beats upward (tiles/s), drifting on. */
  climbRise: { from: 0.8, to: 5, drift: 1.5 },
  cooldown: secs(1.5),
  notice: secs(0.5),
  spooked: secs(1),
  variants: {
    hawk: { tell: secs(0.6), speed: 14, skim: 0, climb: secs(0.8) },
    falcon: { tell: secs(0.5), speed: 17, skim: 3, climb: secs(1.0) },
  } satisfies Record<HawkVariant, Kit>,
} as const;

/** Body centre above its bottom (tiles): a 12-px body. */
const MID = 6 / 16;
const CUE = 'enemy.war-hawk';
/**
 * Presentational effects (P3-DI-T26, `fx/hawk.view.ts`): the glint on the tell's last frame (this many ticks before
 * the stoop: the hawk's 8 frames at 13 fps show it from tick 65 of 72, the falcon's at 15.5 from 55 of 60); its
 * shadow on the ground with the dust; streaks every `streak` ticks of the stoop (`dir` = its heading, radians); the
 * talons raking as it passes within `rake` tiles of Nil; grit off the ground every `skim` ticks of the skim; the
 * wings flaring out of the dive (the `pullout` clip for its first ticks) and beating down through the climb; a loose
 * feather now and then while it circles.
 */
const FX = {
  glintBefore: { hawk: 7, falcon: 5 } satisfies Record<HawkVariant, number>,
  streak: 6,
  rake: 1.3,
  skim: 8,
  pullout: 24,
  /** The climb's downstrokes: the recover clip's 8 frames at 12 fps (80 ticks a beat), the downstroke at tick 20. */
  beat: { every: 80, at: 20 },
  feather: 420,
} as const;

/** A presentational effect at its feet: `diamonds.hawk.<what>.<variant>` (`dir` = facing unless given). */
function fx(self: { x: number; y: number; facing: 1 | -1 }, s: HawkState, ctx: ActorContext, what: string, dir: number = self.facing, y = self.y): void {
  ctx.emit({ kind: 'vfx', id: `diamonds.hawk.${what}.${s.variant}`, x: self.x, y, dir });
}

export interface HawkState {
  variant: HawkVariant;
  mem: Awareness;
  cyc: AttackCycle;
  homeX: number;
  homeY: number;
  /** Its loop's phase offset (ticks). */
  phase: number;
  /** The stoop's velocity and distance left (tiles); the skim's distance left. */
  dvx: number;
  dvy: number;
  left: number;
  skim: number;
  /** Where it was last tick (an axis that stopped moving struck terrain). */
  lx: number;
  ly: number;
}

const kitOf = (s: HawkState): Kit => WAR_HAWK.variants[s.variant];
const timing = (k: Kit): CycleTiming => ({ windup: k.tell, active: WAR_HAWK.maxStoop, recover: k.climb, cooldown: WAR_HAWK.cooldown });
const clip = (s: HawkState, name: string): string => clipOf(s.variant, 'hawk', name);

/** Steers toward (tx, ty) at up to `speed`, easing in over the last tile. */
function steer(self: { x: number; y: number; vx: number; vy: number }, tx: number, ty: number, speed: number): void {
  const dx = tx - self.x;
  const dy = ty - self.y;
  const d = Math.hypot(dx, dy);
  const v = Math.min(speed, d * 3);
  self.vx = d > 1e-3 ? (dx / d) * v : 0;
  self.vy = d > 1e-3 ? (dy / d) * v : 0;
}

/** How high it may circle over (x, feet): `up`, or 1 tile under the first ceiling. */
function headroom(ctx: { solid(x: number, y: number): boolean }, x: number, feet: number, up: number): number {
  for (let k = 2; k <= Math.ceil(up) + 1; k++) if (ctx.solid(Math.floor(x), Math.floor(feet - k))) return Math.max(1.5, k - 1.25);
  return up;
}

/** Ends the stoop: into the skim (falcon) or the climb. */
function endStoop(s: HawkState, self: { facing: 1 | -1 }, k: Kit): void {
  if (k.skim > 0 && s.skim === 0) {
    s.skim = k.skim;
    s.dvx = (Math.abs(s.dvx) > 0.5 ? Math.sign(s.dvx) : self.facing) * k.speed;
    s.dvy = 0;
    return;
  }
  s.skim = -1;
  s.cyc.stage = 'recover';
  s.cyc.t = 0;
}

export const WAR_HAWK_BRAIN: EnemyBrain<HawkState> = {
  init(self, ctx) {
    return {
      variant: variantOf(self, ctx, HAWK_VARIANTS), mem: newAwareness(), cyc: newCycle(0), homeX: self.x, homeY: self.y,
      phase: Math.round(self.x * 37 + self.y * 11) % WAR_HAWK.circle.period, dvx: 0, dvy: 0, left: 0, skim: 0, lx: self.x, ly: self.y,
    };
  },
  tick(self, ctx) {
    const s = self.state;
    const k = kitOf(s);
    self.gravity = 0;
    // Blocked: it meant to move but didn't. Only a component of at least a sub-unit a tick counts (the body moves in
    // 1/32-tile steps, so a slow one stands still on most ticks: T27 found a near-vertical stoop "striking" thin air).
    const blockedX = Math.abs(s.dvx) > 4 && Math.abs(self.x - s.lx) < Math.abs(s.dvx) / 240;
    const blockedY = Math.abs(s.dvy) > 4 && Math.abs(self.y - s.ly) < Math.abs(s.dvy) / 240;
    s.lx = self.x;
    s.ly = self.y;
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, WAR_HAWK.aware, MID);
    if (aware && !wasAware) s.cyc.cooldown = Math.max(s.cyc.cooldown, WAR_HAWK.notice);
    const p = ctx.player;
    const px = p.x;
    const py = p.y - NIL_MID;
    if (stepCycle(s.cyc, timing(k)) === 'fire') {
      // The stoop: at Nil's position at the end of the tell (BIOME_KIT §5).
      const d = Math.hypot(px - self.x, py - (self.y - MID)) || 1;
      s.dvx = ((px - self.x) / d) * k.speed;
      s.dvy = ((py - (self.y - MID)) / d) * k.speed;
      s.left = d + WAR_HAWK.overshoot;
      s.skim = 0;
      if (Math.abs(s.dvx) > 0.1) self.facing = s.dvx > 0 ? 1 : -1;
      ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: self.x, y: self.y - MID });
    }
    const st = s.cyc.stage;
    if (st === 'windup') {
      faceNil(self, ctx);
      const dx = px - self.x;
      self.vx = Math.sign(dx) * Math.min(Math.abs(dx) * 4, WAR_HAWK.tellTrack);
      self.vy = (WAR_HAWK.tellDrop * 120) / k.tell;
      if (s.cyc.t === Math.max(k.tell, ACTORS.minWindup) - FX.glintBefore[s.variant]) fx(self, s, ctx, 'glint');
      if (s.cyc.t % WAR_HAWK.shadow.every === 0) {
        // Its shadow on the ground: dust kicked up under it (the view draws one sprite per actor).
        for (let dy = 0; dy <= WAR_HAWK.shadow.reach; dy++) {
          const ty = Math.floor(self.y) + dy;
          if (ctx.ground(Math.floor(self.x), ty)) {
            ctx.emit({ kind: 'vfx', id: 'nil.dust', x: self.x, y: ty, dir: self.facing });
            fx(self, s, ctx, 'shadow', dy, ty);
            break;
          }
        }
      }
      self.anim = clip(s, 'windup');
      return;
    }
    if (st === 'active') {
      const skimming = s.skim > 0;
      const speed = Math.hypot(s.dvx, s.dvy) / 120;
      if (s.cyc.t > 1 && (blockedX || (blockedY && !skimming))) {
        // It struck terrain: a puff and a thud; the falcon levels into its skim off the ground, else it climbs.
        ctx.emit({ kind: 'cue', id: `${CUE}.impact`, x: self.x, y: self.y - MID });
        ctx.emit({ kind: 'vfx', id: 'nil.dust', x: self.x, y: self.y, dir: self.facing });
        if (skimming || blockedX) {
          s.skim = -1;
          s.cyc.stage = 'recover';
          s.cyc.t = 0;
        } else endStoop(s, self, k);
      } else if (skimming) {
        s.skim -= speed;
        if (s.skim <= 0) {
          s.skim = -1;
          s.cyc.stage = 'recover';
          s.cyc.t = 0;
        }
      } else {
        s.left -= speed;
        if (s.left <= 0) endStoop(s, self, k);
      }
      if (s.cyc.stage === 'active') {
        self.vx = s.dvx;
        self.vy = s.dvy;
        self.anim = clip(s, s.skim > 0 ? 'skim' : 'attack');
        if (s.skim > 0 && s.cyc.t % FX.skim === 0) fx(self, s, ctx, 'skim');
        else if (s.skim <= 0 && s.cyc.t % FX.streak === 0) fx(self, s, ctx, 'stoop', Math.atan2(s.dvy, s.dvx));
        // The talons rake as it passes him (crossing into reach this tick).
        const near = (x: number, y: number): boolean => Math.hypot(px - x, py - (y - MID)) <= FX.rake;
        if (near(self.x, self.y) && !near(self.x - self.vx / 120, self.y - self.vy / 120)) fx(self, s, ctx, 'rake');
        return;
      }
    }
    if (s.cyc.stage === 'recover') {
      // The climb: a beat of hanging, then labouring wingbeats back up, drifting on (the punish window).
      const t = Math.min(1, s.cyc.t / k.climb);
      const c = WAR_HAWK.climbRise;
      self.vx = self.facing * c.drift * (1 - t * 0.5);
      self.vy = -(c.from + (c.to - c.from) * t * t);
      // Out of the dive the wings flare (the `pullout` clip), then it labours up.
      if (s.cyc.t === 0) fx(self, s, ctx, 'flare');
      else if (s.cyc.t >= FX.pullout && (s.cyc.t - FX.pullout) % FX.beat.every === FX.beat.at) fx(self, s, ctx, 'beat');
      self.anim = clip(s, s.cyc.t < FX.pullout ? 'pullout' : 'recover');
      s.dvx = s.dvy = 0;
      return;
    }
    s.dvx = s.dvy = 0;
    if ((ctx.tick + s.phase) % FX.feather === 0) fx(self, s, ctx, 'feather');
    if (!aware) {
      const o = WAR_HAWK.soar;
      const a = ((ctx.tick + s.phase) / o.period) * Math.PI * 2;
      steer(self, s.homeX + Math.cos(a) * o.radius, s.homeY + Math.sin(a) * o.rise, o.speed);
      if (Math.abs(self.vx) > 0.2) self.facing = self.vx > 0 ? 1 : -1;
      self.anim = clip(s, 'idle');
      return;
    }
    const o = WAR_HAWK.circle;
    const a = ((ctx.tick + s.phase) / o.period) * Math.PI * 2;
    const tx = px + Math.cos(a) * o.radius;
    const up = headroom(ctx, tx, p.y, o.up);
    steer(self, tx, p.y - up + Math.sin(a) * Math.min(o.rise, up * 0.2), o.speed);
    if (Math.abs(self.vx) > 0.2) self.facing = self.vx > 0 ? 1 : -1;
    self.anim = clip(s, self.vy < -0.5 ? 'move' : 'idle');
    const drop = py - (self.y - MID);
    if (s.cyc.cooldown === 0 && drop >= WAR_HAWK.minDrop && ctx.sightClear(self.x, self.y - MID, px, py) && claim(self, ctx, 'melee', kitOf(s).tell + 40)) {
      startWindup(s.cyc, self, ctx, CUE);
      self.anim = clip(s, 'windup');
    }
  },
  onHit(self, hit, ctx) {
    const s = self.state;
    fx(self, s, ctx, 'hurt');
    // A hit during the tell spooks it off; one during the stoop or skim knocks it into its climb.
    if (s.cyc.stage === 'windup') {
      interrupt(s.cyc, WAR_HAWK.spooked);
      release(self, ctx);
    } else if (s.cyc.stage === 'active') {
      s.cyc.stage = 'recover';
      s.cyc.t = 0;
      s.skim = -1;
    }
    return hit.damage;
  },
  onDeath(self, ctx) {
    // The framework sets `death`; the variant's own tumble and its feathers are presentational only.
    self.anim = clip(self.state, 'death');
    fx(self, self.state, ctx, 'death');
    release(self, ctx);
  },
};

export const WAR_HAWK_DEF: EnemyDef<HawkState> = {
  id: 'war-hawk',
  name: 'War Hawk',
  suit: 'D',
  role: 'flitter',
  size: 'S',
  hp: 20,
  contactDamage: 1,
  gold: 1,
  hitbox: { x: -8, y: -12, w: 16, h: 12 },
  knockback: 1,
  pogo: true,
  threat: 1.5,
  brain: WAR_HAWK_BRAIN,
  view: {
    // `assets/diamonds/grids/diamonds-war-hawk.grid.ts` (P3-DI-T26, on the animation kit): 40×32 frames, the body's
    // centre on (19, 22), the hitbox's bottom on row 27: the frame sits 1 px forward and 4 px low, so the wings beat
    // above and below the body. `…Falcon` clips are the falcon (and its `skimFalcon`); `hurt` is shared. The rates fit
    // the brain (120 Hz): a 0.5 s wingbeat; the tell's 8 frames over the hawk's 72 ticks (the glint frame from tick
    // 65), the falcon's over 60 (from 55); the pullout's 4 the climb's first 24 ticks, then 0.67 s labouring beats;
    // the death's 6 its 40.
    sheet: 'diamonds-war-hawk',
    origin: { x: 1, y: 4 },
    anims: {
      ...variantAnims('hawk', HAWK_VARIANTS, {
        idle: { frames: 6, fps: 6 },
        move: { frames: 8, fps: 16 },
        windup: { frames: 8, fps: 13, loop: false },
        attack: { frames: 4, fps: 20 },
        pullout: { frames: 4, fps: 20, loop: false },
        recover: { frames: 8, fps: 12 },
        death: { frames: 6, fps: 16, loop: false },
      }, { falcon: { windup: { frames: 8, fps: 15.5, loop: false } } }),
      skimFalcon: { frames: 4, fps: 16 },
      hurt: { frames: 3, fps: 24, loop: false },
    },
    // The gold eye (§12.7 accent).
    glow: { color: DIAMONDS.ramps['heraldGold']![1]!, radius: 1 },
  },
};
