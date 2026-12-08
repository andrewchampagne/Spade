/**
 * Archangel (`archangel`, ♠ flitter M; the user: "i would also like the creatures to be mystical, and one of them should
 * have an archangel style feel"; "mostly heavy hitters ... fair course design"): the ♠ showpiece, a heavy flier. A tall
 * armoured archangel of pearl and bronze, monstrous (P3-SP-T10, the user: "or monstrous archangel type"): a smooth
 * faceless pearl helm with a thin crimson visor slit, a thorned halo of pale pearl light, four great wings in front of
 * which its armoured body stands clear (cloud-white feathers, ink-black tips, violet undersides) with watching eyes
 * among their feathers (ink almonds, crimson irises looking ahead, opening wide as the halo flares), a flowing
 * white-violet tabard and a long spear of pearl light. A solid flier (it collides with terrain; the wings are art, not hitbox).
 *
 * It keeps a **station** about 3 tiles over Nil's floor, 4–5.5 tiles off to its own side, drifting there at ≤ 1.5
 * tiles/s on slow wing beats; it backs off when Nil comes in (never pressing into his jump arc), aware at 10 tiles (the
 * reaping), and loses interest 4 s unseen. Its moves alternate by range, each on the reaping's tokens:
 *   - **Judgement Dive** (melee token; Nil within ≈ 6 tiles, a clear line): an 84-tick windup (it rises a little,
 *     spreads all four wings, draws the spear back over its head, the halo flares; the glint on the spear's tip from
 *     tick 78) → a straight dive-thrust at Nil's middle as marked when the windup ends (the line locks then; the
 *     mark's distance plus ¾ tile, ≤ 7 tiles, at 14 tiles/s, 12°–70° below level), a streak of light behind it; the
 *     spear's box deals 1 heart and a 2-tile shove → it hangs at the dive's end 0.9 s (the spear lodged if it met the
 *     floor, the halo dimmed: the punish, its helm a pogo target) → it rises back to station over 0.8 s. No line at the
 *     windup's end: it lowers the spear and repositions (no dive).
 *   - **Sanctus Pillar** (ranged token; Nil farther than 6.5 tiles to the side): a 72-tick tell (the spear raised to the sky; a pale
 *     2-tile marker of light on the floor under Nil follows him for 40 ticks, then locks with a chime; the glint on the
 *     spear's tip from tick 66) → a column of light strikes the locked marker (1 heart; the marker's width, floor to 4
 *     tiles up) → 0.8 s recovery.
 * Heavy: a hit in a windup never cancels it. Knockback 0.3. Contact 1. Death: it shatters into feathers and pearl
 * light; the halo falls and fades. Answer: walk out from under the dive's line as the glint shows (or bait it into the
 * floor), then punish the lodged spear and pogo the helm; step out of the locked marker. Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef, PxBox } from '../../../schema/index.ts';
import { faceNil, NIL_MID, newAwareness, sense, type Awareness } from '../../../sim/level/actorsKit.ts';
import { pxBoxToTiles } from '../../../sim/level/hits.ts';
import { secs, TICK_HZ } from '../../../sim/tuning.ts';
import { SPADES } from '../../palettes.ts';
import { claim, REAPING, release } from './reaping.ts';

/** Starting values (ticks, tiles, tiles/s; P3-SP-T05). The code owns them from here on; tuning goes in the progress file. */
export const ARCHANGEL = {
  aware: REAPING.aware,
  /** Its feet this far over Nil's floor (under a ceiling: 2.2 tiles of body room below it). */
  hover: 3.1,
  /** Its station: 4–5.5 tiles off Nil, on its own side (inside the dive's reach, short of the pillar's range). */
  near: 4,
  far: 5.5,
  /** Station drift (tiles/s). */
  drift: 1.5,
  /** Unaware: a slow hover to and fro over its post. */
  idle: { range: 1.5, speed: 0.5, period: secs(6) },
  notice: secs(0.5),
  cooldown: REAPING.cooldown,
  dive: {
    windup: 84,
    glintAt: 78,
    /** It faces Nil through this much of the windup, then it is committed; it rises this far (tiles) over the windup. */
    track: 0.6,
    rise: 0.6,
    /** It starts the windup with Nil's middle this close (tiles from its own) and at most this far to the side. */
    trigger: 7,
    side: 6,
    /** The dive: speed, the mark's distance plus `overshoot`, between `min` and `max` tiles, at 12°–70° below level. */
    speed: 14,
    overshoot: 0.75,
    min: 3,
    max: 7,
    minAngle: 12,
    maxAngle: 70,
    /** The spear's box: 22 px square, its centre this far (px) from the body's centre along the dive line (the tip's reach). */
    reach: 22,
    push: 2,
    pushTicks: 30,
    shake: 0.18,
    /** The punish: it hangs (lodged or in the air), then rises back to station (up to `riseSpeed`). */
    hang: secs(0.9),
    recover: secs(0.8),
    riseSpeed: 5,
  },
  pillar: {
    tell: 72,
    glintAt: 66,
    /** The marker follows Nil (≤ `followSpeed` tiles/s) for this long, then locks. */
    follow: 40,
    followSpeed: 9,
    /** Nil farther than this (tiles to the side) → the pillar instead of the dive. */
    range: 6.5,
    /** The column (px): the marker's width, floor up. */
    w: 32,
    h: 64,
    active: 12,
    recover: secs(0.8),
    shake: 0.12,
    /** The marker's light is re-emitted this often (ticks). */
    markEvery: 6,
  },
} as const;

/** Body centre above its feet (tiles): a 30-px body. */
const MID = 15 / 16;
const CUE = 'enemy.archangel';
/** Nil's hurtbox (px, bottom-centre), for the shove. */
const NIL: PxBox = { x: -5.5, y: -21, w: 11, h: 21 };
/** A loose feather drifts off now and then while it keeps station (ticks). */
const FEATHER_EVERY = 360;
/** Room a ceiling must leave over its feet (tiles): the body and a little. */
const ROOM = 2.95;

export type ArchangelStage = 'ready' | 'windup' | 'dive' | 'hang' | 'rise' | 'pillar' | 'smite' | 'cast';

export interface ArchangelState {
  mem: Awareness;
  stage: ArchangelStage;
  t: number;
  cooldown: number;
  homeX: number;
  homeY: number;
  /** Nil's floor (feet y when last grounded): the hover's reference. */
  floor: number;
  /** The dive: its velocity (tiles/s), the angle below level (degrees), the distance left; lodged in the floor. */
  dvx: number;
  dvy: number;
  angle: number;
  left: number;
  lodged: boolean;
  pushed: boolean;
  /** The pillar's marker (x, floor y). */
  mx: number;
  my: number;
  /** The brain's last tick (a stun gap in a windup shows the held `brace` clip, so the clip never restarts). */
  seen: number;
  braced: boolean;
  /** Where it was last tick (an axis that stopped moving struck terrain). */
  lx: number;
  ly: number;
}

function enter(s: ArchangelState, stage: ArchangelStage): void {
  s.stage = stage;
  s.t = 0;
  s.braced = false;
}

/** A presentational effect: `spades.archangel.<what>` (`dir` facing unless given). */
function fx(self: Actor<ArchangelState>, ctx: ActorContext, what: string, x = self.x, y = self.y, dir: number = self.facing): void {
  ctx.emit({ kind: 'vfx', id: `spades.archangel.${what}`, x, y, dir });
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

/** The floor's top under (x, from y down), within `reach` tiles; else `y`. */
function floorUnder(ctx: ActorContext, x: number, y: number, reach = 10): number {
  const tx = Math.floor(x);
  for (let ty = Math.floor(y + 0.01); ty <= Math.floor(y) + reach; ty++) if (ctx.ground(tx, ty)) return ty;
  return y;
}

/** Its station's feet y over `floor` at column x: `hover` up, or its body's height (and a little) under a ceiling. */
function stationY(ctx: ActorContext, x: number, floor: number): number {
  const up = ARCHANGEL.hover;
  for (let k = 1; k <= Math.ceil(up + ROOM); k++) if (ctx.solid(Math.floor(x), Math.floor(floor - k + 0.01))) return floor - Math.max(1, Math.min(up, k - ROOM));
  return floor - up;
}

const over = (a: { x0: number; y0: number; x1: number; y1: number }, b: typeof a): boolean => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/** The spear's box (px from the feet, facing right) for a dive at `angle` degrees below level. */
export function spearBox(angle: number): PxBox {
  const a = (angle * Math.PI) / 180;
  const r = ARCHANGEL.dive.reach;
  return { x: Math.round(r * Math.cos(a)) - 11, y: Math.round(-15 + r * Math.sin(a)) - 11, w: 22, h: 22 };
}

/** The column's box (px from the feet, facing `facing`) over the marker. */
function columnBox(self: Actor<unknown>, mx: number, my: number): PxBox {
  const P = ARCHANGEL.pillar;
  return { x: Math.round((self.facing * (mx - self.x)) * 16 - P.w / 2), y: Math.round((my - self.y) * 16 - P.h), w: P.w, h: P.h };
}

/** Ends the dive: lodged in the floor or hanging where it stopped; the token goes back. */
function endDive(self: Actor<ArchangelState>, ctx: ActorContext, lodged: boolean): void {
  const s = self.state;
  s.lodged = lodged;
  self.vx = 0;
  self.vy = 0;
  release(self, ctx);
  if (lodged) {
    ctx.emit({ kind: 'shake', trauma: ARCHANGEL.dive.shake });
    ctx.emit({ kind: 'cue', id: `${CUE}.impact`, x: self.x + self.facing, y: self.y - 0.2 });
    fx(self, ctx, 'lodge');
  } else fx(self, ctx, 'halt', self.x, self.y - MID);
  enter(s, 'hang');
  self.anim = lodged ? 'lodged' : 'hang';
}

export const ARCHANGEL_BRAIN: EnemyBrain<ArchangelState> = {
  init(self, ctx) {
    self.gravity = 0;
    return {
      mem: newAwareness(), stage: 'ready', t: 0, cooldown: 0, homeX: self.x, homeY: self.y, floor: floorUnder(ctx, self.x, self.y),
      dvx: 0, dvy: 0, angle: 0, left: 0, lodged: false, pushed: false, mx: self.x, my: self.y, seen: ctx.tick, braced: false, lx: self.x, ly: self.y,
    };
  },
  tick(self, ctx) {
    const s = self.state;
    const D = ARCHANGEL.dive;
    const P = ARCHANGEL.pillar;
    self.gravity = 0;
    const gap = ctx.tick - s.seen > 1;
    s.seen = ctx.tick;
    // Blocked: it meant to move but didn't (the body moves in 1/32-tile steps: only a real component counts).
    const blockedX = Math.abs(s.dvx) > 4 && Math.abs(self.x - s.lx) < Math.abs(s.dvx) / 240;
    const blockedY = Math.abs(s.dvy) > 4 && Math.abs(self.y - s.ly) < Math.abs(s.dvy) / 240;
    s.lx = self.x;
    s.ly = self.y;
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, ARCHANGEL.aware, MID);
    if (aware && !wasAware) s.cooldown = Math.max(s.cooldown, ARCHANGEL.notice);
    const p = ctx.player;
    if (p.onGround) s.floor = p.y;
    const px = p.x;
    const py = p.y - NIL_MID;
    const cy = self.y - MID;
    s.t++;
    switch (s.stage) {
      case 'windup': {
        // Heavy: a stun gap (a hit's 2-tick flinch) never restarts the clip: it holds the drawn pose from then on.
        if (gap) s.braced = true;
        self.vx = 0;
        self.vy = -(D.rise * TICK_HZ) / D.windup;
        if (s.t < D.windup * D.track) faceNil(self, ctx);
        self.anim = s.braced ? 'brace' : 'windup';
        if (s.t === D.glintAt) fx(self, ctx, 'glint');
        if (s.t >= D.windup) {
          if (!ctx.sightClear(self.x, cy, px, py)) {
            // No line: it lowers the spear and repositions.
            release(self, ctx);
            enter(s, 'rise');
            s.cooldown = secs(0.6);
            self.vy = 0;
            self.anim = 'recover';
            return;
          }
          faceNil(self, ctx, 0.05);
          const dx = Math.abs(px - self.x);
          const dy = py - cy;
          const deg = Math.max(D.minAngle, Math.min(D.maxAngle, (Math.atan2(dy, dx) * 180) / Math.PI));
          const a = (deg * Math.PI) / 180;
          s.angle = deg;
          s.dvx = self.facing * Math.cos(a) * D.speed;
          s.dvy = Math.sin(a) * D.speed;
          s.left = Math.max(D.min, Math.min(D.max, Math.hypot(dx, dy) + D.overshoot));
          s.pushed = false;
          s.lx = self.x;
          s.ly = self.y;
          enter(s, 'dive');
          self.vx = s.dvx;
          self.vy = s.dvy;
          self.anim = 'attack';
          ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: self.x, y: cy });
          fx(self, ctx, 'dive', self.x, cy, (Math.atan2(s.dvy, s.dvx) * 180) / Math.PI);
        }
        return;
      }
      case 'dive': {
        self.anim = 'attack';
        if (s.t > 1 && (blockedX || blockedY)) {
          endDive(self, ctx, blockedY && s.dvy > 0);
          s.dvx = s.dvy = 0;
          return;
        }
        s.left -= D.speed / TICK_HZ;
        const box = spearBox(s.angle);
        if (!s.pushed && !p.invulnerable && over(pxBoxToTiles(self.x, self.y, self.facing, box), pxBoxToTiles(p.x, p.y, 1, NIL))) {
          s.pushed = true;
          ctx.push((self.facing * D.push * TICK_HZ) / D.pushTicks, 0, D.pushTicks);
        }
        ctx.attackBox(self, box, 1);
        if (s.t % 4 === 0) fx(self, ctx, 'streak', self.x, cy, (Math.atan2(s.dvy, s.dvx) * 180) / Math.PI);
        if (s.left <= 0) {
          endDive(self, ctx, self.onGround);
          s.dvx = s.dvy = 0;
          return;
        }
        self.vx = s.dvx;
        self.vy = s.dvy;
        return;
      }
      case 'hang':
        self.vx = 0;
        self.vy = 0;
        self.anim = s.lodged ? 'lodged' : 'hang';
        if (s.lodged && s.t % 36 === 18) fx(self, ctx, 'tug');
        if (s.t >= D.hang) {
          enter(s, 'rise');
          ctx.emit({ kind: 'cue', id: `${CUE}.rise`, x: self.x, y: cy });
          fx(self, ctx, s.lodged ? 'wrench' : 'beat');
          self.anim = 'recover';
        }
        return;
      case 'rise': {
        // Back up to station with labouring beats, faster as it climbs.
        const k = Math.min(1, s.t / D.recover);
        const side = Math.sign(self.x - px) || -self.facing;
        const tx = px + side * Math.max(ARCHANGEL.near, Math.min(ARCHANGEL.far, Math.abs(self.x - px)));
        steer(self, tx, stationY(ctx, tx, s.floor), 1 + (D.riseSpeed - 1) * k);
        faceNil(self, ctx);
        self.anim = 'recover';
        if (s.t >= D.recover) {
          enter(s, 'ready');
          s.cooldown = ARCHANGEL.cooldown;
        }
        return;
      }
      case 'pillar': {
        self.vx = 0;
        self.vy = 0;
        faceNil(self, ctx);
        if (gap) s.braced = true;
        self.anim = s.braced ? 'praise' : 'pillar';
        if (s.t < P.follow) {
          const step = P.followSpeed / TICK_HZ;
          s.mx += Math.max(-step, Math.min(step, px - s.mx));
          s.my = floorUnder(ctx, s.mx, p.y);
        } else if (s.t === P.follow) {
          ctx.emit({ kind: 'cue', id: `${CUE}.lock`, x: s.mx, y: s.my - 1 });
          fx(self, ctx, 'lock', s.mx, s.my);
        }
        if (s.t % P.markEvery === 0) fx(self, ctx, s.t < P.follow ? 'mark' : 'marked', s.mx, s.my);
        if (s.t === P.glintAt) fx(self, ctx, 'glint.up');
        if (s.t >= P.tell) {
          enter(s, 'smite');
          ctx.emit({ kind: 'cue', id: `${CUE}.smite`, x: s.mx, y: s.my - 2 });
          ctx.emit({ kind: 'shake', trauma: P.shake });
          fx(self, ctx, 'column', s.mx, s.my);
          self.anim = 'cast';
        }
        return;
      }
      case 'smite':
        self.vx = 0;
        self.vy = 0;
        self.anim = 'cast';
        ctx.attackBox(self, columnBox(self, s.mx, s.my), 1);
        if (s.t >= P.active) {
          release(self, ctx);
          enter(s, 'cast');
        }
        return;
      case 'cast':
        self.vx = 0;
        self.vy = 0;
        self.anim = 'cast';
        if (s.t >= P.recover) {
          enter(s, 'ready');
          s.cooldown = ARCHANGEL.cooldown;
        }
        return;
      default:
        break;
    }
    // Ready: keep station (or hover over its post), then strike in its turn.
    if (s.cooldown > 0) s.cooldown--;
    if ((ctx.tick + self.uid * 37) % FEATHER_EVERY === 0) fx(self, ctx, 'feather', self.x, cy);
    if (!aware) {
      const I = ARCHANGEL.idle;
      const a = ((ctx.tick + self.uid * 53) / I.period) * Math.PI * 2;
      steer(self, s.homeX + Math.sin(a) * I.range, s.homeY, I.speed);
      if (Math.abs(self.vx) > 0.1) self.facing = self.vx > 0 ? 1 : -1;
      self.anim = 'idle';
      return;
    }
    faceNil(self, ctx);
    const dxs = self.x - px;
    let side: 1 | -1 = dxs > 0.1 ? 1 : dxs < -0.1 ? -1 : self.facing > 0 ? -1 : 1;
    let tx = px + side * Math.max(ARCHANGEL.near, Math.min(ARCHANGEL.far, Math.abs(dxs)));
    let ty = stationY(ctx, tx, s.floor);
    if (ctx.solid(Math.floor(tx), Math.floor(ty - MID))) {
      // Its side is walled: it crosses over him, high.
      side = side > 0 ? -1 : 1;
      tx = px + side * ARCHANGEL.near;
      ty = stationY(ctx, tx, s.floor);
    }
    if (Math.abs(dxs) < ARCHANGEL.near - 0.5) ty = Math.min(ty, stationY(ctx, self.x, s.floor) - 1);
    steer(self, tx, ty, ARCHANGEL.drift);
    self.anim = Math.hypot(self.vx, self.vy) > 0.4 ? 'move' : 'idle';
    if (s.cooldown > 0) return;
    const dx = Math.abs(px - self.x);
    const d = Math.hypot(px - self.x, py - cy);
    if (!ctx.sightClear(self.x, cy, px, py)) return;
    if (dx <= D.side && d <= D.trigger && py - cy >= 1 && claim(self, ctx, 'melee', D.windup + Math.ceil((D.max / D.speed) * TICK_HZ))) {
      enter(s, 'windup');
      self.vx = 0;
      self.vy = 0;
      ctx.emit({ kind: 'glint', actor: self.uid });
      ctx.emit({ kind: 'cue', id: `${CUE}.tell`, x: self.x, y: cy });
      fx(self, ctx, 'tell', self.x, cy);
      self.anim = 'windup';
    } else if (dx > P.range && claim(self, ctx, 'ranged', P.tell + P.active)) {
      enter(s, 'pillar');
      self.vx = 0;
      self.vy = 0;
      s.mx = px;
      s.my = floorUnder(ctx, px, p.y);
      ctx.emit({ kind: 'glint', actor: self.uid });
      ctx.emit({ kind: 'cue', id: `${CUE}.pillar`, x: self.x, y: cy });
      fx(self, ctx, 'raise', self.x, cy);
      self.anim = 'pillar';
    }
  },
  onDeath(self, ctx) {
    self.anim = 'death';
    self.vx = 0;
    self.vy = 0;
    release(self, ctx);
    fx(self, ctx, 'shatter', self.x, self.y - MID);
  },
};

export const ARCHANGEL_DEF: EnemyDef<ArchangelState> = {
  id: 'archangel',
  name: 'Archangel',
  suit: 'S',
  role: 'flitter',
  size: 'M',
  hp: 40,
  contactDamage: 1,
  gold: 2,
  hitbox: { x: -10, y: -30, w: 20, h: 30 },
  knockback: 0.3,
  threat: 2.5,
  brain: ARCHANGEL_BRAIN,
  view: {
    // `assets/spades/grids/spades-archangel.grid.ts`: 96×84 frames, the body's centre on the frame's centre column,
    // its feet (the tabard's hem, the hitbox's bottom) on row 68: the frame sits 16 px low, so the wings and the
    // lodged spear have room. The rates fit the brain (120 Hz): a 1.33 s wing beat; the windup's 12 frames reach the
    // glint frame on tick 78 (`dive.glintAt`), the pillar's 10 on tick 66 (`pillar.glintAt`); `brace` and `praise`
    // hold those drawn poses (a flinch mid-windup never restarts the clip); the recovery's 8 fit its 96 ticks, the
    // cast's 6 the smite and its recovery; the death's 8 the 40. `column` is the pillar's light (a flipbook, fx only).
    sheet: 'spades-archangel',
    origin: { x: 0, y: 16 },
    anims: {
      idle: { frames: 8, fps: 6 },
      move: { frames: 8, fps: 7 },
      windup: { frames: 12, fps: (11 * TICK_HZ) / 78, loop: false },
      brace: { frames: 4, fps: 8 },
      attack: { frames: 4, fps: 16 },
      hang: { frames: 4, fps: 5 },
      lodged: { frames: 6, fps: 6 },
      recover: { frames: 8, fps: (7 * TICK_HZ) / 90, loop: false },
      pillar: { frames: 10, fps: (9 * TICK_HZ) / 66, loop: false },
      praise: { frames: 4, fps: 8 },
      cast: { frames: 6, fps: (5 * TICK_HZ) / 100, loop: false },
      hurt: { frames: 3, fps: 14, loop: false },
      death: { frames: 8, fps: 24, loop: false },
    },
    // The crimson visor slit; the halo's pale light.
    glow: { color: SPADES.ramps['crimson']![1]!, radius: 1 },
    light: { color: SPADES.ramps['pearl']![2]!, radius: 2.5, flicker: true },
  },
};
