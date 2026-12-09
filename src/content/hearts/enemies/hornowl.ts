/**
 * Hornowl (`hornowl`, ♥ flitter, L; P3-HE-T05, the user: "mostly beast focused ... not many flyers"): the Heartwood's
 * one flyer, a great horned owl, teal plumage, a pale face disc, ember eyes, a wingspan of ≈ 56 px. Unaware it soars a
 * slow loop over its post. With Nil in sight within 12 tiles (the hunt, `hunt.ts`) it **glides** ≈ 4.5 tiles over his
 * floor (under any ceiling), 3 tiles off to its own side, on slow wingbeats, and swoops in its turn (a hunt melee token
 * for the flare, the dive and the climb), so it never strikes on the same beat as a wolf's pounce.
 * **The swoop:** with Nil 1.5–7.5 tiles to the side and ≥ 2.5 tiles below it in a clear line, a 60-tick **wing-flare**
 * (wings thrown wide, it rises a little; the eye glint on the windup's last frame; the only sound it makes, a whoosh)
 * while its **shadow** grows on the floor under the dive's mark (the mark slides after Nil, then locks at the release) →
 * a **curved dive** at ≈ 14 tiles/s down to the mark, skimming 0.75 tiles over the floor through it (the talons live:
 * 1 heart) and out the far side → a **slow climb** back up (1.2 s, the punish: big, slow, hittable and pogo-able) →
 * the glide. It collides with the terrain like any body: a dive that meets a wall or a lip ends there, in the climb.
 * Only the talons in the dive hurt (no body contact). A hit in the flare spoils the swoop. Answer: read the shadow;
 * jump or dash out of the dive's line (toward the owl is safest: it is still high there); hit the climb. Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef, PxBox } from '../../../schema/index.ts';
import { faceNil, NIL_MID, newAwareness, sense, type Awareness } from '../../../sim/level/actorsKit.ts';
import { ACTORS, secs, TICK_HZ } from '../../../sim/tuning.ts';
import { HEARTS } from '../../palettes.ts';
import { claim, groundBelow, HUNT, release } from './hunt.ts';

/** Starting values (ticks, tiles, tiles/s; P3-HE-T05). The code owns them from here on; tuning goes in the progress file. */
export const HORNOWL = {
  aware: HUNT.aware,
  /**
   * The glide: its feet `up` tiles over Nil's floor (under a ceiling: its head 0.25 tiles below it), `side` tiles off
   * to its own side, drifting there at up to `speed`; a slow bob of `bob` tiles every `period`.
   */
  glide: { up: 4.5, side: 3, speed: 4.5, bob: 0.25, period: secs(1.6) },
  /** Unaware: a slow loop over its post (at its glide height over the floor under the spawn). */
  soar: { radius: 2.5, rise: 0.4, period: secs(5), speed: 2 },
  notice: secs(0.4),
  cooldown: secs(1.4),
  windup: secs(0.5),
  /** It swoops with Nil this far to the side (tiles) and at least `drop` below its feet, in a clear line. */
  reach: { min: 1.5, max: 7.5 },
  drop: 2.5,
  /** In the flare the mark slides after Nil at up to `markTrack` tiles/s (it locks at the release); the owl rises `flareRise`. */
  markTrack: 8,
  flareRise: 0.4,
  /**
   * The dive: `speed` along its curve, the talons (its feet) `skim` tiles over the floor at the mark, out to `exit`
   * tiles past it (at least; a long dive runs out as far as it came in, × 0.8) at `exitUp` over the floor. It gives up
   * after `maxDive` ticks, or when the terrain holds it `lost` tiles off its line (a wall, a lip, a blow).
   */
  speed: 14,
  skim: 0.75,
  exit: 3.5,
  exitUp: 2.4,
  maxDive: secs(1.6),
  lost: 1,
  /** The climb (the punish window): this long, rising `rise.from` → `rise.to` tiles/s, drifting on at `drift` (easing off). */
  climb: secs(1.2),
  rise: { from: 0.4, to: 3 },
  drift: 1.5,
  /** A hit in the flare spoils it (cooldown after). */
  interruptCooldown: secs(0.8),
  /** The talons in the dive (px from the feet, facing right): under and ahead of the body, a little below the feet. */
  talons: { x: -8, y: -12, w: 22, h: 16 } satisfies PxBox,
  /**
   * Presentational: the flare tick of the view's glint frame (its last; the def's fps), the shadow every so many
   * ticks of the flare (and the dive's first half), streaks every so many ticks of the dive, a wingbeat's whoosh of
   * air in the climb.
   */
  glintAt: 57,
  shadowEvery: 5,
  streakEvery: 6,
  beatEvery: 40,
} as const;

/** Its body: 22×22 px (the wings are art, not hitbox); its middle over the feet (tiles). */
const BODY_H = 22 / 16;
const MID = 11 / 16;
const CUE = 'enemy.hornowl';

export type HornowlStage = 'ready' | 'windup' | 'dive' | 'recover';

export interface HornowlState {
  mem: Awareness;
  stage: HornowlStage;
  t: number;
  cooldown: number;
  homeX: number;
  homeY: number;
  /** Its loop's phase offset (ticks). */
  phase: number;
  /** The mark (x, its floor's feet y): the flare's shadow, the dive's low point. */
  mx: number;
  mf: number;
  /** The dive: two quadratic segments P0 → M (level at M) → E, flat [x, y] pairs; `u` 0–2 along them. */
  path: number[];
  u: number;
  dir: 1 | -1;
}

const windupOf = (): number => Math.max(HORNOWL.windup, ACTORS.minWindup);

/** A presentational effect: `hearts.hornowl.<what>` (at its feet unless given). */
function fx(self: Actor<HornowlState>, ctx: ActorContext, what: string, dir: number = self.facing, x = self.x, y = self.y): void {
  ctx.emit({ kind: 'vfx', id: `hearts.hornowl.${what}`, x, y, dir });
}

function enter(s: HornowlState, stage: HornowlStage): void {
  s.stage = stage;
  s.t = 0;
}

/** Nil's floor (the feet y of the ground under him; his own feet when nothing is near below). */
const nilFloor = (ctx: ActorContext): number => groundBelow(ctx, ctx.player.x, ctx.player.y, 8) ?? ctx.player.y;

/** How high its feet may glide over `floor` at x: `up`, or with its head 0.25 tiles under the first ceiling. */
export function headroom(ctx: ActorContext, x: number, floor: number, up: number): number {
  const tx = Math.floor(x);
  for (let k = 1; k <= Math.ceil(up + BODY_H) + 1; k++) if (ctx.solid(tx, Math.floor(floor - 0.05) - k + 1)) return Math.max(1.2, Math.min(up, k - 1 - BODY_H - 0.25));
  return up;
}

/** Steers toward (tx, ty) at up to `speed`, easing in over the last third of a tile. */
function steer(self: Actor<HornowlState>, tx: number, ty: number, speed: number): void {
  const dx = tx - self.x;
  const dy = ty - self.y;
  const d = Math.hypot(dx, dy);
  const v = Math.min(speed, d * 3);
  self.vx = d > 1e-3 ? (dx / d) * v : 0;
  self.vy = d > 1e-3 ? (dy / d) * v : 0;
}

/** A point (and the speed of travel, tiles per unit u) along the dive's path at `u` (0–2). */
function along(path: readonly number[], u: number): { x: number; y: number; d: number } {
  const seg = u < 1 ? 0 : 1;
  const t = Math.min(1, u - seg);
  const o = seg * 4;
  const [ax, ay, cx, cy, bx, by] = [path[o]!, path[o + 1]!, path[o + 2]!, path[o + 3]!, path[o + 4]!, path[o + 5]!];
  const m = 1 - t;
  const x = m * m * ax + 2 * t * m * cx + t * t * bx;
  const y = m * m * ay + 2 * t * m * cy + t * t * by;
  const dx = 2 * m * (cx - ax) + 2 * t * (bx - cx);
  const dy = 2 * m * (cy - ay) + 2 * t * (by - cy);
  return { x, y, d: Math.hypot(dx, dy) };
}

/** The release: the curve from where it hangs, level through the mark's low point, and out and up the far side. */
function dive(self: Actor<HornowlState>, ctx: ActorContext): void {
  const s = self.state;
  s.dir = s.mx >= self.x ? 1 : -1;
  self.facing = s.dir;
  const my = s.mf - HORNOWL.skim;
  const ex = s.mx + s.dir * Math.max(HORNOWL.exit, Math.abs(s.mx - self.x) * 0.8);
  const ey = s.mf - HORNOWL.exitUp;
  // P0, C1 (level with M, halfway in: a steep stoop that flattens out), M, C2 (level with M, halfway out), E.
  s.path = [self.x, self.y, (self.x + s.mx) / 2, my, s.mx, my, (s.mx + ex) / 2, my, ex, ey];
  s.u = 0;
  enter(s, 'dive');
  ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: self.x, y: self.y - MID });
  fx(self, ctx, 'dive', s.dir, self.x, self.y - MID);
}

/** Into the climb (the dive ran out, or struck something). */
function climb(self: Actor<HornowlState>, ctx: ActorContext, struck: boolean): void {
  enter(self.state, 'recover');
  self.vx = self.state.dir * HORNOWL.drift;
  self.vy = -HORNOWL.rise.from;
  if (struck) fx(self, ctx, 'strike', self.state.dir);
  fx(self, ctx, 'pullout', self.state.dir, self.x, self.y - MID);
}

export const HORNOWL_BRAIN: EnemyBrain<HornowlState> = {
  init(self, ctx) {
    // Its post: its glide height over the floor under the spawn (a mob slot may stand it on the ground).
    const floor = groundBelow(ctx, self.x, self.y, 12) ?? self.y;
    const homeY = Math.min(self.y, floor - headroom(ctx, self.x, floor, HORNOWL.glide.up));
    return {
      mem: newAwareness(), stage: 'ready', t: 0, cooldown: 0, homeX: self.x, homeY,
      phase: Math.round(self.x * 37 + self.y * 11) % HORNOWL.soar.period, mx: self.x, mf: floor, path: [], u: 0, dir: self.facing,
    };
  },
  tick(self, ctx) {
    const s = self.state;
    self.gravity = 0;
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, HORNOWL.aware, MID);
    if (aware && !wasAware) s.cooldown = Math.max(s.cooldown, HORNOWL.notice);
    const p = ctx.player;
    s.t++;
    switch (s.stage) {
      case 'windup': {
        // The flare: it hangs, rising a little, wings thrown wide; the mark slides after Nil, its shadow growing.
        const len = windupOf();
        self.vx = 0;
        self.vy = -(HORNOWL.flareRise * TICK_HZ) / len;
        if (s.t < len * 0.6) faceNil(self, ctx);
        const step = HORNOWL.markTrack / TICK_HZ;
        s.mx += Math.max(-step, Math.min(step, p.x - s.mx));
        const g = groundBelow(ctx, s.mx, Math.min(p.y, s.mf), 8);
        if (g !== null) s.mf = g;
        if (s.t % HORNOWL.shadowEvery === 0) fx(self, ctx, 'shadow', Math.min(1, s.t / len), s.mx, s.mf);
        if (s.t === HORNOWL.glintAt) fx(self, ctx, 'glint');
        self.anim = 'windup';
        if (s.t >= len) {
          dive(self, ctx);
          self.anim = 'attack';
        }
        return;
      }
      case 'dive': {
        // Along the curve at its speed; the body collides, so terrain (or a blow) that holds it off the line ends it.
        const at = along(s.path, s.u);
        if (s.t > 1 && Math.hypot(self.x - at.x, self.y - at.y) > HORNOWL.lost) {
          climb(self, ctx, true);
          self.anim = 'recover';
          return;
        }
        s.u += HORNOWL.speed / TICK_HZ / Math.max(at.d, 1e-3);
        if (s.u >= 2 || s.t > HORNOWL.maxDive) {
          climb(self, ctx, false);
          self.anim = 'recover';
          return;
        }
        const to = along(s.path, s.u);
        let vx = (to.x - self.x) * TICK_HZ;
        let vy = (to.y - self.y) * TICK_HZ;
        const v = Math.hypot(vx, vy);
        const cap = HORNOWL.speed * 1.5;
        if (v > cap) {
          vx *= cap / v;
          vy *= cap / v;
        }
        self.vx = vx;
        self.vy = vy;
        ctx.attackBox(self, HORNOWL.talons, 1);
        if (s.u < 1 && s.t % HORNOWL.shadowEvery === 0) fx(self, ctx, 'shadow', 1, s.mx, s.mf);
        if (s.t % HORNOWL.streakEvery === 0) fx(self, ctx, 'streak', Math.atan2(vy, vx), self.x, self.y - MID);
        self.anim = 'attack';
        return;
      }
      case 'recover': {
        // The climb: a beat of hanging, then labouring wingbeats back up, drifting on (the punish window).
        const k = Math.min(1, s.t / HORNOWL.climb);
        self.vx = s.dir * HORNOWL.drift * (1 - k);
        self.vy = -(HORNOWL.rise.from + (HORNOWL.rise.to - HORNOWL.rise.from) * k * k);
        if (s.t % HORNOWL.beatEvery === 0) fx(self, ctx, 'beat', s.dir);
        self.anim = 'recover';
        if (s.t >= HORNOWL.climb) {
          enter(s, 'ready');
          s.cooldown = HORNOWL.cooldown;
          release(self, ctx);
        }
        return;
      }
      default:
        break;
    }
    // Ready: soar over its post, or glide over Nil's floor off to its side and wait for a token.
    if (s.cooldown > 0) s.cooldown--;
    if (!aware) {
      const o = HORNOWL.soar;
      const a = ((ctx.tick + s.phase) / o.period) * Math.PI * 2;
      steer(self, s.homeX + Math.cos(a) * o.radius, s.homeY + Math.sin(a) * o.rise, o.speed);
      if (Math.abs(self.vx) > 0.2) self.facing = self.vx > 0 ? 1 : -1;
      self.anim = 'idle';
      return;
    }
    const o = HORNOWL.glide;
    const floor = nilFloor(ctx);
    const side = self.x >= p.x ? 1 : -1;
    const tx = p.x + side * o.side;
    const bob = Math.sin(((ctx.tick + s.phase) / o.period) * Math.PI * 2) * o.bob;
    const up = headroom(ctx, tx, floor, o.up);
    steer(self, tx, floor - up + bob, o.speed);
    faceNil(self, ctx);
    self.anim = Math.hypot(self.vx, self.vy) > o.speed * 0.6 ? 'move' : 'idle';
    // It swoops from its glide (settled within 0.2 tiles of its bob), with Nil off to the side and well below.
    const dx = Math.abs(p.x - self.x);
    const settled = floor - self.y >= Math.min(HORNOWL.drop, up) && floor - self.y >= up - o.bob - 0.2;
    const inReach = settled && dx >= HORNOWL.reach.min && dx <= HORNOWL.reach.max;
    if (s.cooldown === 0 && inReach && ctx.sightClear(self.x, self.y - MID, p.x, p.y - NIL_MID) && claim(self, ctx, 'melee', windupOf() + secs(2.4))) {
      self.vx = self.vy = 0;
      s.mx = p.x;
      s.mf = floor;
      enter(s, 'windup');
      ctx.emit({ kind: 'glint', actor: self.uid });
      ctx.emit({ kind: 'cue', id: `${CUE}.tell`, x: self.x, y: self.y - MID });
      fx(self, ctx, 'flare');
      self.anim = 'windup';
    }
  },
  onHit(self, hit, ctx) {
    const s = self.state;
    // A hit in the flare spoils the swoop.
    if (s.stage === 'windup') {
      enter(s, 'ready');
      s.cooldown = HORNOWL.interruptCooldown;
      release(self, ctx);
    }
    return hit.damage;
  },
  onDeath(self, ctx) {
    // It falls out of the air as it dies.
    self.anim = 'death';
    self.gravity = 1;
    self.vy = Math.max(0, self.vy);
    release(self, ctx);
  },
};

export const HORNOWL_DEF: EnemyDef<HornowlState> = {
  id: 'hornowl',
  name: 'Hornowl',
  suit: 'H',
  role: 'flitter',
  size: 'L',
  hp: 20,
  // Only the talons in the dive hurt (`HORNOWL.talons`): a glide or a climb overhead is safe to jump into and pogo.
  contactDamage: 0,
  gold: 2,
  hitbox: { x: -11, y: -22, w: 22, h: 22 },
  knockback: 0.4,
  pogo: true,
  threat: 1.5,
  brain: HORNOWL_BRAIN,
  view: {
    // `assets/hearts/grids/hearts-hornowl.grid.ts` (on the animation kit): 64×48 frames, the body's centre on the
    // frame's centre column, the talons on row 37 (the frame sits 10 px low, so the wings beat above and below the
    // body). The rates fit the brain (120 Hz): a slow 1.3 s glide beat; the flare's 9 frames span its 60 ticks (the
    // glint frame from tick 57, `glintAt`); the dive's 4 loop; the climb's labouring 8 loop; the death's 6 the 40.
    sheet: 'hearts-hornowl',
    origin: { x: 0, y: 10 },
    anims: {
      idle: { frames: 8, fps: 6 },
      move: { frames: 8, fps: 12 },
      windup: { frames: 9, fps: 17, loop: false },
      attack: { frames: 4, fps: 14 },
      recover: { frames: 8, fps: 10 },
      hurt: { frames: 2, fps: 12, loop: false },
      death: { frames: 6, fps: 16, loop: false },
    },
    // The ember eyes (§12.7 accent).
    glow: { color: HEARTS.ramps['ember']![1]!, radius: 1 },
  },
};
