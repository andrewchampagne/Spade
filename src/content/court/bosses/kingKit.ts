/**
 * The Sovereign DNA the three court Kings share (DESIGN_BIBLE §14.1, §14.2, §14.5; the `boss-design` skill). Pure.
 *
 * Every King: XL 72×96, 420 HP (× tier by the framework), idle 60 ticks, phase 2 at 50% where the arena changes, and
 * three shared attacks: Ground Slam (a shockwave both ways along the floor, 1 tile tall), Overhead Cleave (a 3×4 arc in
 * front) and Royal Decree (96-tick windup, an arena event). Armoured front: frontal hits are blocked unless the weapon
 * breaks shields; his back takes normal damage; a down-strike (a pogo) onto the crown takes ×1.5. His guard drops while
 * he is stuck in a heavy move's recovery (the slam's maul in the floor, the decree's spent bell): the punish window.
 *
 * `makeKing` builds the brain from a `KingSpec`: each King's file supplies the signature (what a slam shakes loose, what
 * the decree does, the extra attacks); this file runs the walk, the tell, the slam's waves, the cleave, the guard, the
 * phase change and the beats the arena stream's light and shaders react to (`../beats.ts`). Deterministic: the only
 * randomness is `ctx.rng`.
 */
import type { Actor, ActorContext, AttackDef, BossBrain, BossDef, HitInfo, PxBox } from '../../../schema/index.ts';
import { canStep, faceNil } from '../../../sim/level/actorsKit.ts';
import { BOSS, GOLD } from '../../../sim/tuning.ts';
import { ARENA } from '../arenaSpec.ts';
import { beat } from '../beats.ts';
import { packTick } from './fxCodes.ts';

/** The shared numbers (ticks, tiles, tiles/s, px). The code owns them; progress/P3-COURT.md logs changes. */
export const KING = {
  hp: BOSS.hp['sovereign']!,
  hitbox: { x: -36, y: -96, w: 72, h: 96 } as PxBox,
  gap: 60,
  walk: 1.7,
  /** He closes to this distance from Nil between attacks (tiles, centre to centre). */
  keep: 4.2,
  halfW: 2.25,
  slam: { windup: 84, active: 36, recover: 180, impact: 8, ahead: 4.4, speed: 12, reach: 24, damage: 2, crush: 1.7, life: 220 },
  cleave: { windup: 78, active: 26, recover: 78, from: 8, to: 16, damage: 2, box: { x: 20, y: -64, w: 60, h: 64 } as PxBox, step: 3, closeIn: 2.4 },
  decree: { windup: 96, recover: 120 },
  crownMult: 1.5,
  /** Tell cadence (ticks between `charge` VFX events). */
  chargeEvery: 6,
} as const;

/** The three shared attacks as `AttackDef`s (a King adds its extras and sets the decree's `active`). */
export const commonAttacks = (decreeActive: number): Record<string, AttackDef> => ({
  slam: { id: 'slam', weight: 3, windup: KING.slam.windup, active: KING.slam.active, recover: KING.slam.recover, damage: KING.slam.damage },
  cleave: { id: 'cleave', weight: 3, windup: KING.cleave.windup, active: KING.cleave.active, recover: KING.cleave.recover, damage: KING.cleave.damage },
  decree: { id: 'decree', weight: 1.5, windup: KING.decree.windup, active: decreeActive, recover: KING.decree.recover, damage: 1 },
});

export interface Wave {
  x: number;
  dir: 1 | -1;
  t: number;
}

/** A column of rubble, light or lightning (the decrees): world x, the tick of its crash, its half width. */
export interface Col {
  x: number;
  at: number;
  half: number;
  /** Per-column extra (a pillar's height, a lane index). */
  k: number;
}

export interface KingState {
  /** The stage the brain last saw (the guard reads it). */
  stage: 'idle' | 'windup' | 'active' | 'recover';
  attack: string;
  /** Facing locked for the attack in progress. */
  dir: 1 | -1;
  phase: 1 | 2 | 3;
  /** Shockwaves racing along the floor. */
  waves: Wave[];
  cols: Col[];
  /** A decree's safe lane (world x), or NaN. */
  lane: number;
  /** An aimed beam or lance: origin, angle (radians), length (tiles), locked yet? */
  aim: { x: number; y: number; ang: number; len: number; locked: boolean };
  /** The charge (Iron Oak): its start, target and tick. */
  charge: { x0: number; x1: number; t: number };
  /** Free counters for a King's own use. */
  n: number;
}

export const newKingState = (): KingState => ({
  stage: 'idle', attack: '', dir: 1, phase: 1, waves: [], cols: [], lane: NaN,
  aim: { x: 0, y: 0, ang: 0, len: 0, locked: false }, charge: { x0: 0, x1: 0, t: 0 }, n: 0,
});

export type Self = Actor<KingState>;

/** A box in WORLD offsets from the boss's feet (tiles, +x right whichever way he faces, +y down) as a `PxBox`. */
export function worldBox(self: Actor<unknown>, x0: number, x1: number, y0: number, y1: number): PxBox {
  const a = x0 * 16;
  const b = x1 * 16;
  return { x: self.facing === 1 ? a : -b, y: y0 * 16, w: b - a, h: (y1 - y0) * 16 };
}

/** A box centred on a world point (tiles). */
export const boxAt = (self: Actor<unknown>, wx: number, wy: number, hw: number, hh: number): PxBox =>
  worldBox(self, wx - self.x - hw, wx - self.x + hw, wy - self.y - hh, wy - self.y + hh);

/** The first air row (full-grid) under the ceiling at column x, for hanging things from it. */
export function ceilingAt(ctx: ActorContext, x: number): number {
  let y = ARENA.ceilY;
  while (y < ARENA.floorY && ctx.solid(Math.floor(x), y)) y++;
  return y;
}

/** A clip name for the phase (phase 2's damaged look repeats every clip suffixed `2`). */
export const clipOf = (s: KingState, name: string): string => (s.phase >= 2 ? `${name}2` : name);

/** The moves whose recovery drops his guard (the commitment is the punish window). */
const GUARD_DOWN: ReadonlySet<string> = new Set(['slam', 'decree', 'beam', 'throw', 'charge', 'call']);

/** Does the armoured front stop this hit? Only side/up swings and shots from the front; never a pogo, ability or hazard. */
export function frontBlocks(self: Actor<KingState>, hit: HitInfo): boolean {
  const s = self.state;
  if (hit.breaksShield || hit.source === 'pogo' || hit.source === 'ability' || hit.source === 'hazard') return false;
  if (s.stage === 'recover' && GUARD_DOWN.has(s.attack)) return false;
  if ((hit.fromX - self.x) * self.facing <= 0) return false;
  return hit.source === 'melee' || hit.source === 'projectile';
}

/** Moves toward Nil to `keep` tiles (or stands). Returns true if it moved. */
export function approach(self: Self, ctx: ActorContext, speed: number, keep: number): boolean {
  faceNil(self, ctx, 0.8);
  const dx = ctx.player.x - self.x;
  if (Math.abs(dx) > keep && canStep(self, ctx, KING.halfW, self.facing)) {
    self.vx = self.facing * speed;
    return true;
  }
  self.vx = 0;
  return false;
}

/** Keeps a world x inside the arena's air (with a margin). */
export const clampX = (x: number, margin = 1.5): number => Math.max(ARENA.minX + margin, Math.min(ARENA.maxX - margin, x));

/** Steps the shockwaves: each races along the floor, 1 tile tall, 1.5 wide, until a wall; emits its trail. */
export function stepWaves(self: Self, ctx: ActorContext, fx: string, damage: number): void {
  const s = self.state;
  if (s.waves.length === 0) return;
  for (const w of s.waves) {
    w.x += (w.dir * KING.slam.speed) / 120;
    w.t++;
    const ahead = w.x + w.dir * 0.8;
    if (ctx.solid(Math.floor(ahead), Math.floor(self.y - 0.5)) || w.t > KING.slam.life || Math.abs(w.x - self.x) > KING.slam.reach) {
      ctx.emit({ kind: 'vfx', id: `${fx}.waveEnd`, x: w.x, y: self.y, dir: w.dir });
      w.t = 1e9;
      continue;
    }
    ctx.attackBox(self, boxAt(self, w.x, self.y - 0.5, 0.75, 0.5), damage);
    if (w.t % 2 === 0) ctx.emit({ kind: 'vfx', id: `${fx}.wave`, x: w.x, y: self.y, dir: w.dir });
  }
  if (s.waves.some((w) => w.t >= 1e9)) s.waves = s.waves.filter((w) => w.t < 1e9);
}

/** What a King supplies: the signature and the extra attacks. */
export interface KingSpec {
  /** The vfx prefix, e.g. 'court.beneath'. */
  readonly fx: string;
  /** The boss id (cues are `boss.<id>.*`). */
  readonly id: string;
  /** Anim names of the shared attacks' stages: windup / active / recover. */
  readonly anims: Readonly<Record<string, { windup: string; active: string; recover: string }>>;
  /** Hazards stepped every tick, in every stage (crystal marks, columns, lances). */
  tick?(self: Self, ctx: ActorContext): void;
  /** The slam's impact beyond the shockwave (what falls, what splits). */
  slamImpact(self: Self, ctx: ActorContext, x: number): void;
  /** The cleave's damage shape (called for each tick in [from, cleaveTo)); default is the shared 3×4 arc. */
  cleaveHit?(self: Self, ctx: ActorContext, t: number): void;
  /** The cleave's last damaging tick + 1 (default `KING.cleave.to`). */
  readonly cleaveTo?: number;
  /** Phase 2 hover: the King levitates this many tiles above the floor line (the floor is gone). */
  readonly hover?: number;
  /** The royal decree's event (`stage` windup/active; `t` the stage tick). */
  decree(self: Self, atk: AttackDef, stage: 'windup' | 'active', t: number, ctx: ActorContext): void;
  /** The King's own attacks by id (windup, active and recover behaviour). */
  readonly extra: Readonly<Record<string, (self: Self, atk: AttackDef, stage: 'windup' | 'active' | 'recover', t: number, ctx: ActorContext) => void>>;
  /** Phase 2's arena change and look (the roar's start). */
  onPhase(self: Self, phase: number, ctx: ActorContext): void;
  /** Per-King init extras. */
  init?(self: Self, ctx: ActorContext): void;
  /** The killing blow lands (undo arena changes so the exit is reachable). */
  onDefeat?(self: Self, ctx: ActorContext): void;
}

/** The brain every King shares, parameterised by its spec. */
export function makeKing(spec: KingSpec): BossBrain<KingState> {
  const crownAt = (self: Self): { x: number; y: number } => ({ x: self.x + self.facing * 0.2, y: self.y - 6 });
  const tell = (self: Self, atk: AttackDef, t: number, ctx: ActorContext, strength = 1): void => {
    if (t === 0) beat(ctx, 'tell', self.x, self.y - 3, strength);
    if (t % KING.chargeEvery === 0) ctx.emit({ kind: 'vfx', id: `${spec.fx}.charge.${atk.id}`, x: self.x, y: self.y, dir: packTick(self.facing, t) });
  };

  function slam(self: Self, stage: 'windup' | 'active' | 'recover', t: number, ctx: ActorContext): void {
    const s = self.state;
    const S = KING.slam;
    self.vx = 0;
    // He stands, turning to Nil for the first half of the windup, then commits (the maul comes down in front).
    if (stage === 'windup' && t < S.windup / 2) faceNil(self, ctx, 0.8);
    if (stage !== 'active') return;
    s.dir = self.facing;
    const ix = clampX(self.x + self.facing * S.ahead);
    // The maul's crush: in front of him just before and as it lands.
    if (t >= S.impact - 3 && t < S.impact + 6) ctx.attackBox(self, boxAt(self, ix, self.y - 1, S.crush, 1), S.damage);
    if (t === S.impact) {
      s.waves.push({ x: ix, dir: 1, t: 0 }, { x: ix, dir: -1, t: 0 });
      ctx.emit({ kind: 'vfx', id: `${spec.fx}.slam`, x: ix, y: self.y, dir: self.facing });
      ctx.emit({ kind: 'shake', trauma: 0.65 });
      ctx.emit({ kind: 'hitstop', ticks: 3 });
      ctx.emit({ kind: 'light', x: ix, y: self.y - 0.5, radius: 4, ticks: 24, color: '#fff4c8' });
      beat(ctx, 'slam', ix, self.y, 2);
      spec.slamImpact(self, ctx, ix);
    }
  }

  function cleave(self: Self, stage: 'windup' | 'active' | 'recover', t: number, ctx: ActorContext): void {
    const C = KING.cleave;
    self.vx = 0;
    if (stage === 'windup') {
      // He closes in while he winds up (so the arc reaches Nil), then holds still for the last beat.
      if (t < C.windup - 22) {
        faceNil(self, ctx, 0.8);
        const far = Math.abs(ctx.player.x - self.x) > 3.4 && canStep(self, ctx, KING.halfW, self.facing);
        self.vx = far ? self.facing * C.closeIn : 0;
      }
      return;
    }
    if (stage === 'recover') return;
    self.vx = t >= 4 && t < 12 ? self.facing * C.step : 0;
    if (t === C.from) {
      beat(ctx, 'strike', self.x + self.facing * 3, self.y - 3, 1.5);
      ctx.emit({ kind: 'vfx', id: `${spec.fx}.cleave`, x: self.x, y: self.y, dir: self.facing });
      ctx.emit({ kind: 'shake', trauma: 0.4 });
      ctx.emit({ kind: 'hitstop', ticks: 2 });
    }
    if (t >= C.from && t < (spec.cleaveTo ?? C.to)) {
      if (spec.cleaveHit) spec.cleaveHit(self, ctx, t);
      else ctx.attackBox(self, C.box, C.damage);
    }
  }

  /** Phase 2 hover: no gravity, eased to the hover height above the floor line. */
  function hover(self: Self): void {
    if (spec.hover === undefined || self.state.phase < 2) return;
    self.gravity = 0;
    self.vy = (ARENA.floorY - spec.hover - self.y) * 8;
  }

  return {
    init(self, ctx) {
      beat(ctx, 'init', self.x, self.y, 1);
      spec.init?.(self, ctx);
      return newKingState();
    },
    idle(self, ctx) {
      const s = self.state;
      hover(self);
      s.stage = 'idle';
      s.attack = '';
      stepWaves(self, ctx, spec.fx, KING.slam.damage);
      spec.tick?.(self, ctx);
      const moved = approach(self, ctx, KING.walk, KING.keep);
      self.anim = clipOf(s, moved ? 'move' : 'idle');
    },
    attack(self, atk, stage, t, ctx) {
      const s = self.state;
      hover(self);
      s.stage = stage;
      s.attack = atk.id;
      stepWaves(self, ctx, spec.fx, KING.slam.damage);
      spec.tick?.(self, ctx);
      if (stage === 'windup') tell(self, atk, t, ctx, atk.id === 'decree' ? 2 : 1);
      const extra = spec.extra[atk.id];
      if (extra) {
        extra(self, atk, stage, t, ctx);
        return;
      }
      const A = spec.anims[atk.id]!;
      self.anim = clipOf(s, stage === 'windup' ? A.windup : stage === 'active' ? A.active : A.recover);
      if (atk.id === 'slam') slam(self, stage, t, ctx);
      else if (atk.id === 'cleave') cleave(self, stage, t, ctx);
      else if (atk.id === 'decree') {
        self.vx = 0;
        if (stage === 'windup' && t < 48) faceNil(self, ctx, 0.8);
        if (stage !== 'recover') spec.decree(self, atk, stage, t, ctx);
      }
    },
    onPhase(self, phase, ctx) {
      const s = self.state;
      s.phase = Math.min(3, phase) as 1 | 2 | 3;
      s.waves = [];
      s.cols = [];
      s.lane = NaN;
      s.aim.locked = false;
      s.stage = 'idle';
      s.attack = '';
      self.vx = 0;
      beat(ctx, 'roar', self.x, self.y - 3, phase);
      beat(ctx, 'armor', self.x, self.y - 4, 2);
      spec.onPhase(self, phase, ctx);
    },
    onHit(self, hit, ctx) {
      const s = self.state;
      if (frontBlocks(self, hit)) {
        ctx.emit({ kind: 'cue', id: `boss.${spec.id}.block`, x: self.x + self.facing * 2, y: self.y - 3 });
        ctx.emit({ kind: 'vfx', id: `${spec.fx}.block`, x: self.x + self.facing * 2.2, y: self.y - 3.2, dir: self.facing });
        return 0;
      }
      let dmg = hit.damage;
      if (hit.source === 'pogo') {
        dmg = Math.max(1, Math.round(dmg * KING.crownMult));
        const c = crownAt(self);
        ctx.emit({ kind: 'vfx', id: `${spec.fx}.crown`, x: c.x, y: c.y, dir: self.facing });
        ctx.emit({ kind: 'cue', id: `boss.${spec.id}.crown`, x: c.x, y: c.y });
      }
      if (self.hp - dmg <= 0) {
        beat(ctx, 'defeat', self.x, self.y - 3, 2);
        spec.onDefeat?.(self, ctx);
        s.waves = [];
        s.cols = [];
        s.aim.locked = false;
      }
      return dmg;
    },
  };
}

type Anim = { frames: number; fps: number; loop?: boolean };
/** A King's `ActorView.anims`: the shared clips (frames ÷ fps ≈ the stage's ticks) plus its own, phase 2 repeating every one suffixed `2`. */
export function kingAnims(extra: Record<string, Anim> = {}): Record<string, Anim> {
  const one: Record<string, Anim> = {
    idle: { frames: 8, fps: 8 },
    move: { frames: 8, fps: 10 },
    // Windups: 84 ticks → 12 @ 17 (the last frame, at 77, carries the glint); the slam's strike 36 → 6 @ 20.
    slamWindup: { frames: 12, fps: 17, loop: false },
    slam: { frames: 6, fps: 20, loop: false },
    recover: { frames: 8, fps: 5 },
    cleaveWindup: { frames: 12, fps: 18, loop: false },
    cleave: { frames: 8, fps: 36, loop: false },
    rest: { frames: 8, fps: 8 },
    decreeWindup: { frames: 12, fps: 15, loop: false },
    decree: { frames: 6, fps: 10 },
    ...extra,
  };
  const out: Record<string, Anim> = { ...one };
  for (const [k, v] of Object.entries(one)) out[`${k}2`] = v;
  out['roar'] = { frames: 10, fps: 14, loop: false };
  out['death'] = { frames: 6, fps: 36, loop: false };
  return out;
}

/** The def fields every King shares. */
export const kingDef = (id: string, name: string): Pick<BossDef, 'id' | 'name' | 'kind' | 'face' | 'hp' | 'bar' | 'contactDamage' | 'hitbox' | 'gold' | 'heal' | 'gap'> => ({
  id, name, kind: 'court', face: 'K', hp: KING.hp, bar: 'modest', contactDamage: 1, hitbox: KING.hitbox, gold: GOLD.courtClear.K, heal: GOLD.courtHeal, gap: KING.gap,
});
