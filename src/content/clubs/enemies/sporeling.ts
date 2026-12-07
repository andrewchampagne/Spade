/**
 * Sporeling (`sporeling`, ♣ crawler; P3-AN-T08, the user: "add in one other basic enemy but with nice visual details"):
 * a squat walking toadstool, a violet crystal cap freckled with cyan glow-spots over warm amber gills, two cyan eyes
 * peering out of the gills' shadow. It waddles its ledge at 1.4 tiles/s (never off it; an optional `patrol` prop caps
 * its reach). Aware (Nil in sight ≤ 6 tiles), it waddles at him; within 4.5 tiles and roughly level, **Spore Hop**: a
 * 60-tick windup (it rears, then squashes down deep, gills and spots blazing, the glint) → a hop of 0.45 s toward
 * where Nil stood (≤ 4 tiles, never past its ledge) → it lands in a burst of spores: a low shock 2¼ tiles wide, 1
 * heart, for 6 ticks → 0.5 s splatted on the floor, its spots spent (punish) → 1.6 s cooldown. A hit during the windup
 * cancels the hop (0.8 s cooldown); one mid-hop spends it (it lands harmlessly). Its cap is a pogo target; it dies in
 * a puff of glowing spores. Answer: jump the landing, or hit it during the windup or the splat. Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef } from '../../../schema/index.ts';
import {
  canStep, dxToNil, faceNil, interrupt, newAwareness, newCycle, patrol, sense, startWindup, stepCycle, type AttackCycle,
  type Awareness,
} from '../../../sim/level/actorsKit.ts';
import { ACTORS, secs, TICK_HZ } from '../../../sim/tuning.ts';
import { CLUBS } from '../../palettes.ts';

const r = CLUBS.ramps;

/** Its numbers (ticks, tiles, tiles/s; new with the enemy, P3-AN-T08). The code owns them. */
export const SPORELING = {
  walk: 1.4,
  /** Reach either side of its spawn when no `patrol` prop is set: the whole ledge. */
  range: Infinity,
  aware: ACTORS.awareCrawler,
  /** It starts the hop when Nil is this close (tiles) and within `rise` of its level. */
  reach: 4.5,
  rise: 1.5,
  /** It stops closing in (on cooldown) this near. */
  near: 1.2,
  windup: 60,
  /** The hop: `ticks` in the air (ballistic under body gravity), up to `max` tiles. */
  hop: { ticks: 54, max: 4 },
  /** A hop that hasn't landed by this many ticks ends anyway (a fall, a ceiling). */
  maxAir: 120,
  /** The landing's spore shock (px, about its feet; symmetric) for `ticks`, `damage` hearts. */
  land: { box: { x: -18, y: -12, w: 36, h: 14 }, ticks: 6, damage: 1, shake: 0.2 },
  recover: secs(0.5),
  cooldown: secs(1.6),
  interruptCooldown: secs(0.8),
  /** A beat after it first notices Nil before the first hop. */
  notice: secs(0.4),
  /** Its death: a puff of light from the burst cap. */
  light: { radius: 2.5, ticks: secs(0.8), color: r['biolume']![0]! },
  /**
   * Presentational emits (ticks): a spore drifting off its cap every `drift` while it wanders, spores drawn into the
   * gills every `charge` from `chargeFrom` of the windup, a trail every `trail` in the air.
   */
  fx: { drift: 40, chargeFrom: 12, charge: 6, trail: 4 },
} as const;

/** Half its 16 px body, in tiles (ledge and wall checks). */
const HALF_W = 8 / 16;
const CUE = 'enemy.sporeling';
const TIMING = { windup: SPORELING.windup, active: SPORELING.maxAir, recover: SPORELING.recover, cooldown: SPORELING.cooldown };

export interface SporelingState {
  mem: Awareness;
  cyc: AttackCycle;
  homeX: number;
  range: number;
  /** The hop's speed (tiles/s), held through the air. */
  hopVx: number;
  /** Ticks of the landing shock left. */
  land: number;
  /** Hit mid-hop: it lands harmlessly. */
  spent: boolean;
}

/** A spawned actor carries its entity props (`ActorRecord.props`); brains see them through this narrow view. */
const propsOf = (self: object): Readonly<Record<string, unknown>> => ('props' in self ? ((self as { props?: Record<string, unknown> }).props ?? {}) : {});

/** How far (tiles, ≤ `want`) it can hop `dir` and land on its own ledge: no wall, ground under its leading foot. */
function hopReach(self: Actor<SporelingState>, ctx: ActorContext, dir: 1 | -1, want: number): number {
  let d = 0;
  for (let s = 0.25; s <= want + 1e-6; s += 0.25) {
    const x = Math.floor(self.x + dir * (s + HALF_W));
    if (ctx.solid(x, Math.floor(self.y - 0.5)) || !ctx.ground(x, Math.floor(self.y + 0.05))) break;
    d = s;
  }
  return d;
}

/** A presentational effect at its feet (`vfx` events only: no state, no RNG). */
const fx = (self: Actor<SporelingState>, ctx: ActorContext, id: string, dir: number): void =>
  ctx.emit({ kind: 'vfx', id, x: self.x, y: self.y, dir });

/** The landing: the spore shock begins, the punish window opens. */
function land(self: Actor<SporelingState>, ctx: ActorContext): void {
  const s = self.state;
  self.vx = 0;
  s.cyc.stage = 'recover';
  s.cyc.t = 0;
  fx(self, ctx, s.spent ? 'sporeling.land.soft' : 'sporeling.land', self.facing);
  if (s.spent) return;
  s.land = SPORELING.land.ticks;
  ctx.emit({ kind: 'cue', id: `${CUE}.impact`, x: self.x, y: self.y });
  ctx.emit({ kind: 'shake', trauma: SPORELING.land.shake });
}

export const SPORELING_BRAIN: EnemyBrain<SporelingState> = {
  init(self) {
    const p = propsOf(self)['patrol'];
    return {
      mem: newAwareness(), cyc: newCycle(0), homeX: self.x, range: typeof p === 'number' && p > 0 ? p : SPORELING.range,
      hopVx: 0, land: 0, spent: false,
    };
  },
  tick(self, ctx) {
    const s = self.state;
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, SPORELING.aware, 0.6);
    if (aware && !wasAware) s.cyc.cooldown = Math.max(s.cyc.cooldown, SPORELING.notice);
    if (stepCycle(s.cyc, TIMING) === 'fire') {
      const T = SPORELING.hop.ticks / TICK_HZ;
      const dist = hopReach(self, ctx, self.facing, Math.min(Math.abs(dxToNil(self, ctx)), SPORELING.hop.max));
      s.hopVx = (self.facing * dist) / T;
      s.spent = false;
      self.vx = s.hopVx;
      self.vy = -(ACTORS.gravity * T) / 2;
      ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: self.x, y: self.y - 0.4 });
    }
    const st = s.cyc.stage;
    const t = s.cyc.t;
    if (st === 'active') {
      self.anim = 'attack';
      if (t > 2 && self.onGround) land(self, ctx);
      else {
        self.vx = s.hopVx;
        if (t > 0 && t % SPORELING.fx.trail === 0) fx(self, ctx, 'sporeling.trail', self.facing);
      }
      if (s.cyc.stage === 'active') return;
    }
    if (s.cyc.stage === 'recover') {
      self.vx = 0;
      self.anim = 'recover';
      if (s.land > 0) {
        ctx.attackBox(self, SPORELING.land.box, SPORELING.land.damage);
        s.land--;
      }
      return;
    }
    if (st === 'windup') {
      self.vx = 0;
      self.anim = 'windup';
      faceNil(self, ctx);
      if (t >= SPORELING.fx.chargeFrom && t % SPORELING.fx.charge === 0) fx(self, ctx, 'sporeling.charge', self.facing * (t / SPORELING.windup));
      return;
    }
    if ((ctx.tick + self.uid * 7) % SPORELING.fx.drift === 0) fx(self, ctx, 'sporeling.drift', self.facing);
    if (!aware) {
      patrol(self, ctx, { homeX: s.homeX, range: s.range }, HALF_W, SPORELING.walk);
      return;
    }
    faceNil(self, ctx);
    const dx = Math.abs(dxToNil(self, ctx));
    const level = Math.abs(ctx.player.y - self.y) <= SPORELING.rise;
    const inReach = dx <= SPORELING.reach && level;
    const out = (self.x - s.homeX) * self.facing >= s.range;
    const closing = (!inReach || dx > SPORELING.near) && !out;
    self.vx = closing && canStep(self, ctx, HALF_W, self.facing) ? self.facing * SPORELING.walk : 0;
    self.anim = self.vx !== 0 ? 'move' : 'idle';
    if (inReach && s.cyc.cooldown === 0 && self.onGround && ctx.sightClear(self.x, self.y - 0.6, ctx.player.x, ctx.player.y - 0.66))
      startWindup(s.cyc, self, ctx, CUE);
  },
  onHit(self, hit) {
    const s = self.state;
    if (s.cyc.stage === 'windup') interrupt(s.cyc, SPORELING.interruptCooldown);
    else if (s.cyc.stage === 'active') s.spent = true;
    return hit.damage;
  },
  onDeath(self, ctx) {
    const L = SPORELING.light;
    ctx.emit({ kind: 'light', x: self.x, y: self.y - 0.7, radius: L.radius, ticks: L.ticks, color: L.color });
  },
};

export const SPORELING_DEF: EnemyDef<SporelingState> = {
  id: 'sporeling',
  name: 'Sporeling',
  suit: 'C',
  role: 'crawler',
  size: 'S',
  hp: 20,
  contactDamage: 1,
  gold: 1,
  hitbox: { x: -8, y: -16, w: 16, h: 16 },
  knockback: 1,
  pogo: true,
  threat: 1,
  brain: SPORELING_BRAIN,
  view: {
    // `assets/clubs/grids/clubs-sporeling.grid.ts` (28×24 frames, the feet's outline on the bottom row). The rates fit
    // the brain's ticks: the windup's 8 frames span its 60 (the glint frame from tick 53), the hop's 5 its 54, the
    // recovery's 6 its 60; move: two steps per loop at 12 fps (a planted foot sweeps 7.4 px in 4 frames, 1.4 tiles/s).
    sheet: 'clubs-sporeling',
    anims: {
      idle: { frames: 6, fps: 6 },
      move: { frames: 8, fps: 12 },
      windup: { frames: 8, fps: 16, loop: false },
      attack: { frames: 5, fps: 11, loop: false },
      recover: { frames: 6, fps: 12, loop: false },
      hurt: { frames: 2, fps: 12, loop: false },
      death: { frames: 6, fps: 18, loop: false },
    },
    glow: { color: r['biolume']![0]!, radius: 2 },
    light: { color: r['biolume']![1]!, radius: 1.5, flicker: true },
  },
};
