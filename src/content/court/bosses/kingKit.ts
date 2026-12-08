/**
 * The Sovereign DNA the three court Kings share (DESIGN_BIBLE §14.1, §14.2, §14.5; the `boss-design` skill). Pure.
 *
 * Every King: XL 72×96, 420 HP (× tier by the framework), idle 60 ticks, phase 2 at 50% where the arena changes, and
 * three attacks, no more (the user, 2026-12-08: "a little too complicated"): Ground Slam (a shockwave both ways along
 * the floor, 1 tile tall), Overhead Cleave (an arc in front) and the Royal Decree (96-tick windup, the suit's arena
 * event; the Iron Oak King's decree is his cavalry charge down the lane). Armoured front: frontal hits are blocked unless
 * the weapon breaks shields; his back takes normal damage; a down-strike (a pogo) onto the crown takes ×1.5. His guard
 * drops while he is stuck in a heavy move's recovery (the slam's weapon in the floor, the decree's spent heave, the
 * charge's crash): the punish window.
 *
 * Phase 2 plays the same three moves, harder (the user: "the 2nd phases have variations of the move that make it more
 * difficult"): each is its own attack id suffixed `2` (the framework's stages have fixed lengths, so a longer move is a
 * new `AttackDef`), `base()` maps it back. The same tells; then the **Double Slam** (a second blow turned toward Nil,
 * faster waves, a shorter punish), the **Backhand** (the cleave, a turn, a second arc) and each King's harder decree.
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
  /** The Double Slam: he turns to Nil at `turn`, the second blow lands `again` + `impact` ticks in; its waves race faster. */
  slam2: { active: 66, recover: 150, turn: 18, again: 36, speed: 15 },
  cleave: { windup: 78, active: 26, recover: 78, from: 8, to: 16, damage: 2, box: { x: 20, y: -64, w: 60, h: 64 } as PxBox, step: 3, closeIn: 2.4 },
  /** The Backhand: the cleave, he turns to Nil at `turn` (a glint), the second arc starts `again` ticks in. */
  cleave2: { active: 60, recover: 78, turn: 16, again: 32 },
  decree: { windup: 96, recover: 120 },
  crownMult: 1.5,
  /** Tell cadence (ticks between `charge` VFX events). */
  chargeEvery: 6,
  /** Camera trauma per impact, kept light (the user: "light haptics"; trauma also drives the pad's rumble). */
  shake: { slam: 0.38, cleave: 0.22, big: 0.45, small: 0.14 },
} as const;

/** A phase-2 id's move (`slam2` → `slam`). */
export const base = (id: string): string => (id.endsWith('2') ? id.slice(0, -1) : id);

/**
 * The shared attacks as `AttackDef`s, phase 1's and phase 2's: slam, cleave and (when the King has one) the decree with
 * its `active` lengths. The Iron Oak King's decree is his charge, an `extra`.
 */
export function commonAttacks(decree?: { active: number; active2: number }): Record<string, AttackDef> {
  const S = KING.slam;
  const C = KING.cleave;
  const out: Record<string, AttackDef> = {
    slam: { id: 'slam', weight: 3, windup: S.windup, active: S.active, recover: S.recover, damage: S.damage },
    cleave: { id: 'cleave', weight: 3, windup: C.windup, active: C.active, recover: C.recover, damage: C.damage },
    slam2: { id: 'slam2', weight: 3, windup: S.windup, active: KING.slam2.active, recover: KING.slam2.recover, damage: S.damage },
    cleave2: { id: 'cleave2', weight: 3, windup: C.windup, active: KING.cleave2.active, recover: KING.cleave2.recover, damage: C.damage },
  };
  if (decree) {
    out['decree'] = { id: 'decree', weight: 1.5, windup: KING.decree.windup, active: decree.active, recover: KING.decree.recover, damage: 1 };
    out['decree2'] = { id: 'decree2', weight: 1.5, windup: KING.decree.windup, active: decree.active2, recover: KING.decree.recover, damage: 1 };
  }
  return out;
}

/** The phases every King shares: phase 1 the three moves, phase 2 (50%) their harder variants. */
export const kingPhases = (third: string): BossDef['phases'] => [
  { at: 1, attacks: ['slam', 'cleave', third] },
  { at: 0.5, attacks: ['slam2', 'cleave2', `${third}2`] },
];

export interface Wave {
  x: number;
  dir: 1 | -1;
  t: number;
  /** Speed, tiles/s. */
  v: number;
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
  /** Stunned with his guard open (the charge's crash), until the next move starts. */
  open: boolean;
  /** Free counters for a King's own use. */
  n: number;
}

export const newKingState = (): KingState => ({
  stage: 'idle', attack: '', dir: 1, phase: 1, waves: [], cols: [], lane: NaN,
  aim: { x: 0, y: 0, ang: 0, len: 0, locked: false }, charge: { x0: 0, x1: 0, t: 0 }, open: false, n: 0,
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

/** The moves whose recovery drops his guard (the commitment is the punish window; the charge's crash sets `open`). */
const GUARD_DOWN: ReadonlySet<string> = new Set(['slam', 'decree']);

/** Does the armoured front stop this hit? Only side/up swings and shots from the front; never a pogo, ability or hazard. */
export function frontBlocks(self: Actor<KingState>, hit: HitInfo): boolean {
  const s = self.state;
  if (hit.breaksShield || hit.source === 'pogo' || hit.source === 'ability' || hit.source === 'hazard') return false;
  if (s.open || (s.stage === 'recover' && GUARD_DOWN.has(base(s.attack)))) return false;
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
    w.x += (w.dir * w.v) / 120;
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
  /** How far ahead of him the slam lands (tiles; default `KING.slam.ahead`): where his weapon meets the floor. */
  readonly slamAhead?: number;
  /** Hazards stepped every tick, in every stage (crystal marks, columns, lances). */
  tick?(self: Self, ctx: ActorContext): void;
  /** The slam's impact beyond the shockwave (what falls, what splits); `blow` 0, or 1 for the Double Slam's second. */
  slamImpact(self: Self, ctx: ActorContext, x: number, blow: number): void;
  /** The cleave's damage shape (called for each tick in [from, cleaveTo)); default is the shared 3×4 arc. */
  cleaveHit?(self: Self, ctx: ActorContext, t: number): void;
  /** The cleave's last damaging tick + 1 (default `KING.cleave.to`). */
  readonly cleaveTo?: number;
  /** Phase 2 hover: the King levitates this many tiles above the floor line (the floor is gone). */
  readonly hover?: number;
  /** The royal decree's event (`stage` windup/active; `t` the stage tick; `atk.id` 'decree2' in phase 2); a King whose decree is an `extra` omits it. */
  decree?(self: Self, atk: AttackDef, stage: 'windup' | 'active', t: number, ctx: ActorContext): void;
  /** The King's own attacks by id (windup, active and recover behaviour; a phase-2 id falls back to its base's). */
  readonly extra: Readonly<Record<string, (self: Self, atk: AttackDef, stage: 'windup' | 'active' | 'recover', t: number, ctx: ActorContext) => void>>;
  /** Phase 2's arena change and look (the roar's start). */
  onPhase(self: Self, phase: number, ctx: ActorContext): void;
  /** Per-King init extras. */
  init?(self: Self, ctx: ActorContext): void;
  /** The killing blow lands (undo arena changes so the exit is reachable). */
  onDefeat?(self: Self, ctx: ActorContext): void;
}

/** The clips of the shared moves' stages (phase 2 suffixes each `2`, `clipOf`). */
const ANIMS: Readonly<Record<string, { windup: string; active: string; recover: string }>> = {
  slam: { windup: 'slamWindup', active: 'slam', recover: 'recover' },
  slam2: { windup: 'slamWindup', active: 'reslam', recover: 'recover' },
  cleave: { windup: 'cleaveWindup', active: 'cleave', recover: 'rest' },
  cleave2: { windup: 'cleaveWindup', active: 'recleave', recover: 'rest' },
  decree: { windup: 'decreeWindup', active: 'decree', recover: 'spent' },
  decree2: { windup: 'decreeWindup', active: 'decree', recover: 'spent' },
};

/** The brain every King shares, parameterised by its spec. */
export function makeKing(spec: KingSpec): BossBrain<KingState> {
  // The crown's height on the new art (the crowns sit 82–96 px up; the crown VFX draw just above this point).
  const crownAt = (self: Self): { x: number; y: number } => ({ x: self.x + self.facing * 0.4, y: self.y - 5.2 });
  const tell = (self: Self, atk: AttackDef, t: number, ctx: ActorContext, strength = 1): void => {
    if (t === 0) beat(ctx, 'tell', self.x, self.y - 3, strength);
    if (t % KING.chargeEvery === 0) ctx.emit({ kind: 'vfx', id: `${spec.fx}.charge.${base(atk.id)}`, x: self.x, y: self.y, dir: packTick(self.facing, t) });
  };
  /** A mid-move turn toward Nil (the Double Slam's, the Backhand's): he faces Nil and a glint marks the next blow. */
  const turn = (self: Self, ctx: ActorContext, move: string): void => {
    faceNil(self, ctx, 0.8);
    ctx.emit({ kind: 'vfx', id: `${spec.fx}.turn.${move}`, x: self.x, y: self.y, dir: self.facing });
    beat(ctx, 'tell', self.x, self.y - 3, 1);
  };

  function slam(self: Self, stage: 'windup' | 'active' | 'recover', t: number, ctx: ActorContext, two: boolean): void {
    const s = self.state;
    const S = KING.slam;
    const S2 = KING.slam2;
    self.vx = 0;
    // He stands, turning to Nil for the first half of the windup, then commits (the weapon comes down in front).
    if (stage === 'windup' && t < S.windup / 2) faceNil(self, ctx, 0.8);
    if (stage !== 'active') return;
    if (two && t === S2.turn) turn(self, ctx, 'slam');
    // The blow's clock: the first from tick 0; the Double Slam's second from `again`.
    const blow = two && t >= S2.again ? 1 : 0;
    const u = blow ? t - S2.again : t;
    const ix = clampX(self.x + self.facing * (spec.slamAhead ?? S.ahead));
    // The crush: in front of him just before and as it lands.
    if (u >= S.impact - 3 && u < S.impact + 6) ctx.attackBox(self, boxAt(self, ix, self.y - 1, S.crush, 1), S.damage);
    if (u === S.impact) {
      s.dir = self.facing;
      const v = two ? S2.speed : S.speed;
      s.waves.push({ x: ix, dir: 1, t: 0, v }, { x: ix, dir: -1, t: 0, v });
      ctx.emit({ kind: 'vfx', id: `${spec.fx}.slam`, x: ix, y: self.y, dir: self.facing });
      ctx.emit({ kind: 'shake', trauma: KING.shake.slam });
      ctx.emit({ kind: 'hitstop', ticks: 3 });
      ctx.emit({ kind: 'light', x: ix, y: self.y - 0.5, radius: 4, ticks: 24, color: '#fff4c8' });
      beat(ctx, 'slam', ix, self.y, 2);
      spec.slamImpact(self, ctx, ix, blow);
    }
  }

  function cleave(self: Self, stage: 'windup' | 'active' | 'recover', t: number, ctx: ActorContext, two: boolean): void {
    const C = KING.cleave;
    const C2 = KING.cleave2;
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
    if (two && t === C2.turn) turn(self, ctx, 'cleave');
    // The swing's clock: the first arc from tick 0; the Backhand's second from `again`.
    const u = two && t >= C2.again ? t - C2.again : t;
    self.vx = u >= 4 && u < 12 ? self.facing * C.step : 0;
    if (u === C.from) {
      beat(ctx, 'strike', self.x + self.facing * 3, self.y - 3, 1.5);
      ctx.emit({ kind: 'vfx', id: `${spec.fx}.cleave`, x: self.x, y: self.y, dir: self.facing });
      ctx.emit({ kind: 'shake', trauma: KING.shake.cleave });
      ctx.emit({ kind: 'hitstop', ticks: 2 });
    }
    if (u >= C.from && u < (spec.cleaveTo ?? C.to)) {
      if (spec.cleaveHit) spec.cleaveHit(self, ctx, u);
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
      s.open = false;
      stepWaves(self, ctx, spec.fx, KING.slam.damage);
      spec.tick?.(self, ctx);
      const moved = approach(self, ctx, KING.walk, KING.keep);
      self.anim = clipOf(s, moved ? 'move' : 'idle');
    },
    attack(self, atk, stage, t, ctx) {
      const s = self.state;
      hover(self);
      const id = base(atk.id);
      const two = id !== atk.id;
      s.stage = stage;
      s.attack = atk.id;
      if (stage === 'windup' && t === 0) s.open = false;
      stepWaves(self, ctx, spec.fx, KING.slam.damage);
      spec.tick?.(self, ctx);
      if (stage === 'windup') tell(self, atk, t, ctx, id === 'decree' ? 2 : 1);
      const extra = spec.extra[atk.id] ?? spec.extra[id];
      if (extra) {
        extra(self, atk, stage, t, ctx);
        return;
      }
      const A = ANIMS[atk.id]!;
      self.anim = clipOf(s, stage === 'windup' ? A.windup : stage === 'active' ? A.active : A.recover);
      if (id === 'slam') slam(self, stage, t, ctx, two);
      else if (id === 'cleave') cleave(self, stage, t, ctx, two);
      else if (id === 'decree') {
        self.vx = 0;
        if (stage === 'windup' && t < 48) faceNil(self, ctx, 0.8);
        if (stage !== 'recover') spec.decree?.(self, atk, stage, t, ctx);
      }
    },
    onPhase(self, phase, ctx) {
      const s = self.state;
      s.phase = Math.min(3, phase) as 1 | 2 | 3;
      s.waves = [];
      s.cols = [];
      s.lane = NaN;
      s.aim.locked = false;
      s.open = false;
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
/** The decree's clips (the King Beneath's, the Pale King's): a windup with the glint, then the event (looped). */
export const DECREE_ANIMS: Record<string, Anim> = { decreeWindup: { frames: 12, fps: 15, loop: false }, decree: { frames: 6, fps: 10 } };
/**
 * A King's `ActorView.anims` (`assets/court/gen/kingArt.ts` builds the clips): the shared clips (frames ÷ fps ≈ the
 * stage's ticks) plus its own, phase 2 repeating every one suffixed `2`.
 */
export function kingAnims(extra: Record<string, Anim> = {}): Record<string, Anim> {
  const one: Record<string, Anim> = {
    idle: { frames: 8, fps: 8 },
    move: { frames: 8, fps: 10 },
    // Windups: 84 ticks → 12 @ 17 (the last frame, at 77, carries the glint); the slam's strike 36 → 6 @ 20.
    slamWindup: { frames: 12, fps: 17, loop: false },
    slam: { frames: 6, fps: 20, loop: false },
    // The Double Slam (66 ticks, 11 @ 20): the blow, raised again with a glint, the second blow from frame 6.
    reslam: { frames: 11, fps: 20, loop: false },
    recover: { frames: 8, fps: 5 },
    cleaveWindup: { frames: 12, fps: 18, loop: false },
    cleave: { frames: 8, fps: 36, loop: false },
    // The Backhand (60 ticks, 15 @ 30): the arc, drawn back again with a glint, the second arc from frame 8.
    recleave: { frames: 15, fps: 30, loop: false },
    rest: { frames: 8, fps: 8 },
    // The heave after a decree or a charge's crash (guard open).
    spent: { frames: 8, fps: 6 },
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
