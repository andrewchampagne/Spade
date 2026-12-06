/**
 * Lantern Revenant (`lantern-revenant`, ♣ Elite, rank 10; DESIGN_BIBLE §13.2, BIOME_KIT §5): a tall hooded
 * lamplighter's ghost in a tattered cloak, a cracked pale mask with one ember eye, a long hooked pole with a great
 * lantern hanging from its hook (its weapon and its light). An `EnemyDef` (no boss bar); the boss rules by hand:
 * ~1 s idles (it stalks closer), a weighted seeded choice that never repeats a move, every windup ≥ 54 ticks with a
 * glint and a tell, a punish window after every move, the signature every third cycle. Pure.
 * - **Combo** (0.55 s tell: the pole drawn back over its shoulder, a glint on the hook): two sweeps 0.25 s apart,
 *   each stepping in, 1 heart each. Answer: back out of its reach (≈ 2.75 tiles) and punish the 0.5 s recovery.
 * - **Overhead slam** (0.7 s: the lantern raised high, a glint): the lantern brought down ahead, **heavy** (2 hearts).
 *   Answer: get out from in front of it (or behind it); its pole is stuck for 0.8 s.
 * - **Lantern throw** (0.6 s: the lantern unhooked and swung back, a glint): lobbed to where Nil stands at the end of
 *   the tell, 1 heart; it smashes into a pool of light. Answer: move, or cut it (light shot).
 * - **Lights Out** (signature): a 0.8 s gutter (its lantern sputters, a glint on the ember eye, a hiss and a low
 *   bell) → the room's lights die for 4 s (`lightsOut`; Nil's own light shrinks to 1.25 tiles, `playerLight`).
 *   In the dark it stalks and lunges, shown only by its ember eye: each lunge has a 0.55 s tell (the eye flares: a
 *   glint and a cue) → a leaping lunge (T21: a 0.6 s arc ≈ 2.7 tiles high) to where Nil stood at the end of the tell,
 *   1 heart. Answer: watch the eye; when it leaps, run under it (it lands behind you) or get off the spot. (Its body
 *   is 60 px tall with contact damage, so a flat lunge could not be jumped and pinned Nil in a corner.) The lights
 *   return and it stands spent for 0.75 s (the big punish).
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef } from '../../../schema/index.ts';
import { canStep, faceNil, lob, newAwareness, sense, wallAhead, type Awareness } from '../../../sim/level/actorsKit.ts';
import { ACTORS, secs } from '../../../sim/tuning.ts';
import { CLUBS } from '../../palettes.ts';

const amber = CLUBS.ramps['amber']!;

export type RevMove = 'combo' | 'slam' | 'throw' | 'lightsOut';

/** §13.2 numbers (ticks, tiles, tiles/s); BIOME_KIT §5 and the boss rules fill the rest. The code owns them. */
export const REVENANT = {
  aware: ACTORS.awareElite,
  walkSpeed: 1.8,
  /** In the dark it stalks until Nil is this close (tiles, centre to centre). */
  near: 2.2,
  /** The idle's spacing beat (T21): it holds Nil at this distance, just out of the sword's reach, gliding back
   * (`backSpeed`) when he closes; crowded within `crowd.dist` after `crowd.after` ticks, it cuts the idle and attacks. */
  keep: 3.6,
  backSpeed: 2.2,
  crowd: { dist: 2.8, after: secs(0.3) },
  /** "Near" for the choice: melee weights apply within this reach and height. */
  reach: 4,
  reachHeight: 2,
  /** ~1 s idles (seeded), and how long it may keep closing in for a melee move after a throw. */
  idle: [secs(1.0), secs(1.3)] as const,
  idleExtra: secs(2),
  /** The signature every third cycle. */
  signatureEvery: 3,
  /** Weighted choice, near / far (never the same move twice running). */
  weights: { near: { combo: 3, slam: 2, throw: 1 }, far: { combo: 0.5, slam: 0.5, throw: 4 } },
  combo: { windup: secs(0.55), active: 54, recover: secs(0.5), hits: [0, 30], hitTicks: 12, step: 3, stepTicks: 8, box: { x: 2, y: -46, w: 42, h: 44 }, damage: 1 },
  slam: { windup: secs(0.7), active: 16, recover: secs(0.8), hitTicks: 10, box: { x: 8, y: -40, w: 44, h: 40 }, damage: 2 },
  throw: {
    windup: secs(0.6), active: 24, recover: secs(0.4), sprite: 'clubs-revenant-lantern', damage: 1, radius: 4,
    life: secs(3), rise: 2, from: { x: 0.8, y: 3.2 },
    pool: { radius: 2.5, ticks: secs(3), color: amber[2]! },
  },
  lightsOut: {
    windup: secs(0.8), dark: secs(4), recover: secs(0.75), nilLight: 1.25,
    stalk: 36, stalkSpeed: 2.5, tell: secs(0.55), lunge: secs(0.6), lungeSpeed: 12, rest: 54,
    /** The leap's landing: a small shake. */
    land: 0.15,
    box: { x: -14, y: -56, w: 30, h: 56 }, damage: 1,
  },
} as const;

const HALF_W = 1;
const CUE = 'enemy.lantern-revenant';
/**
 * Presentational effects (P3-AN-T06; `src/phaser/enemyFx/lanternRevenant.ts`): `vfx` events only, no RNG, nothing the
 * sim reads back. `dir` carries `facing × (1 + stage tick)` where the effect rides the sheet's lantern. In the dark
 * they are additive particles only (no `light` events: Lights Out stays dark).
 */
const FX = 'lantern-revenant';
const FX_EVERY = { charge: 6, spent: 10, hem: 8, eye: 2, sweep: 2 } as const;
/** The slam's lantern meets the floor on the active's 4th tick, 45 px ahead (the sheet's slam frame 1). */
const SLAM_FX = { tick: 4, ahead: 45 / 16 } as const;
/** The view's eye glow (px from the feet: `ActorView` sets it by the hitbox). */
const EYE_FX = { x: 6 / 16, y: 47 / 16 } as const;
const fxAt = (self: Actor<RevenantState>, t: number): number => self.facing * (1 + t);

export type RevStage = 'dormant' | 'idle' | 'windup' | 'active' | 'recover' | 'dark';
export type DarkPhase = 'stalk' | 'tell' | 'lunge' | 'rest';

export interface RevenantState {
  mem: Awareness;
  stage: RevStage;
  /** Ticks in the stage. */
  t: number;
  move: RevMove;
  /** The last move (no immediate repeats). */
  last: RevMove | null;
  /** Moves finished: every third is the signature. */
  cycles: number;
  idleFor: number;
  /** Lights Out: the sub-phase, its ticks, the ticks of dark so far, the lunge's direction and count. */
  dark: { phase: DarkPhase; t: number; elapsed: number; dir: 1 | -1; lunges: number };
}

/**
 * The weighted, seeded choice (boss rules): never `last` again; `r` is one uniform draw in [0, 1).
 * The signature is not in the pool: it comes every third cycle.
 */
export function pickMove(last: RevMove | null, near: boolean, r: number): RevMove {
  const w = near ? REVENANT.weights.near : REVENANT.weights.far;
  const pool = (['combo', 'slam', 'throw'] as const).filter((m) => m !== last);
  const total = pool.reduce((s, m) => s + w[m], 0);
  let x = r * total;
  for (const m of pool) {
    x -= w[m];
    if (x < 0) return m;
  }
  return pool[pool.length - 1]!;
}

/** Windup ticks of a move (≥ 54, the readability rule). */
export const windupOf = (m: RevMove): number => Math.max(ACTORS.minWindup, REVENANT[m].windup);

const enter = (s: RevenantState, stage: RevStage): void => {
  s.stage = stage;
  s.t = 0;
};

const clipOf: Record<RevMove, { windup: string; active: string }> = {
  combo: { windup: 'windup', active: 'attack' },
  slam: { windup: 'slamWindup', active: 'slam' },
  throw: { windup: 'throwWindup', active: 'throw' },
  lightsOut: { windup: 'gutter', active: 'stalk' },
};

export const LANTERN_REVENANT_BRAIN: EnemyBrain<RevenantState> = {
  init: () => ({
    mem: newAwareness(), stage: 'dormant', t: 0, move: 'combo', last: null, cycles: 0, idleFor: REVENANT.idle[1],
    dark: { phase: 'stalk', t: 0, elapsed: 0, dir: 1, lunges: 0 },
  }),
  tick(self, ctx) {
    const s = self.state;
    const aware = sense(self, s.mem, ctx, REVENANT.aware, 3);
    s.t++;
    switch (s.stage) {
      case 'dormant':
        self.vx = 0;
        self.anim = 'idle';
        if (aware) {
          enter(s, 'idle');
          s.idleFor = REVENANT.idle[1];
          faceNil(self, ctx);
        }
        return;
      case 'idle':
        return idle(self, ctx, aware);
      case 'windup':
        self.vx = 0;
        self.anim = clipOf[s.move].windup;
        if ((s.t - 1) % FX_EVERY.charge === 0) ctx.emit({ kind: 'vfx', id: `${FX}.charge.${s.move}`, x: self.x, y: self.y, dir: fxAt(self, s.t) });
        if (s.t >= windupOf(s.move)) fire(self, ctx);
        return;
      case 'active':
        return active(self, ctx);
      case 'dark':
        return dark(self, ctx);
      case 'recover': {
        self.vx = 0;
        self.anim = 'recover';
        if ((s.t - 1) % FX_EVERY.spent === 0) ctx.emit({ kind: 'vfx', id: `${FX}.spent.${s.move}`, x: self.x, y: self.y, dir: fxAt(self, s.t - 1) });
        const rec = REVENANT[s.move].recover;
        if (s.t >= rec) {
          s.cycles++;
          enter(s, 'idle');
          s.idleFor = ctx.rng.int(REVENANT.idle[0], REVENANT.idle[1]);
        }
      }
    }
  },
};

type Self = Actor<RevenantState>;

function near(self: Self, ctx: ActorContext): boolean {
  const p = ctx.player;
  return Math.abs(p.x - self.x) <= REVENANT.reach && Math.abs(p.y - self.y) <= REVENANT.reachHeight;
}

/** Stalks closer, then picks the next move (the signature every third cycle). */
function idle(self: Self, ctx: ActorContext, aware: boolean): void {
  const s = self.state;
  if (!aware) {
    enter(s, 'dormant');
    self.vx = 0;
    self.anim = 'idle';
    return;
  }
  faceNil(self, ctx);
  const R = REVENANT;
  const adx = Math.abs(ctx.player.x - self.x);
  const close = near(self, ctx);
  self.vx = 0;
  self.anim = 'idle';
  if (adx > R.keep + 0.3 && canStep(self, ctx, HALF_W, self.facing)) {
    self.vx = self.facing * R.walkSpeed;
    self.anim = 'move';
  } else if (adx < R.keep - 0.3 && canStep(self, ctx, HALF_W, -self.facing as 1 | -1)) {
    // It glides back (facing Nil) to hold him off.
    self.vx = -self.facing * R.backSpeed;
    self.anim = 'stalk';
  }
  const crowded = s.t >= R.crowd.after && close && adx <= R.crowd.dist;
  if (s.t < s.idleFor && !crowded) return;
  const signature = s.cycles % REVENANT.signatureEvery === REVENANT.signatureEvery - 1;
  // After a throw, a far Nil is closed on (up to 2 s) rather than swung at from afar.
  if (!signature && !close && s.last === 'throw' && s.t < s.idleFor + REVENANT.idleExtra && self.vx !== 0) return;
  const move: RevMove = signature ? 'lightsOut' : pickMove(s.last, close, ctx.rng.next());
  s.move = move;
  s.last = move;
  self.vx = 0;
  enter(s, 'windup');
  self.anim = clipOf[move].windup;
  ctx.emit({ kind: 'glint', actor: self.uid });
  ctx.emit({ kind: 'cue', id: `${CUE}.${move}.tell`, x: self.x, y: self.y - 2 });
}

/** The end of a windup. */
function fire(self: Self, ctx: ActorContext): void {
  const s = self.state;
  ctx.emit({ kind: 'cue', id: `${CUE}.${s.move}`, x: self.x, y: self.y - 2 });
  if (s.move === 'lightsOut') {
    const L = REVENANT.lightsOut;
    enter(s, 'dark');
    s.dark = { phase: 'stalk', t: 0, elapsed: 0, dir: self.facing, lunges: 0 };
    ctx.emit({ kind: 'lightsOut', ticks: L.dark });
    ctx.emit({ kind: 'playerLight', radius: L.nilLight, ticks: L.dark });
    self.anim = 'stalk';
    return;
  }
  enter(s, 'active');
  if (s.move === 'throw') {
    const T = REVENANT.throw;
    const p = ctx.player;
    const x0 = self.x + self.facing * T.from.x;
    const y0 = self.y - T.from.y;
    const v = lob(x0, y0, p.x, p.y - 0.3, ACTORS.projectileGravity, T.rise);
    ctx.shoot({ sprite: T.sprite, x: x0, y: y0, vx: v.vx, vy: v.vy, damage: T.damage, radius: T.radius, life: T.life, gravity: 1, impactLight: T.pool });
    ctx.emit({ kind: 'vfx', id: `${FX}.throw`, x: x0, y: y0, dir: self.facing });
  }
  if (s.move === 'slam') ctx.emit({ kind: 'shake', trauma: 0.4 });
  active(self, ctx);
}

/** The live part of combo, slam and throw (`s.t` = 0 on the tick it fires). */
function active(self: Self, ctx: ActorContext): void {
  const s = self.state;
  const t = s.t;
  self.anim = clipOf[s.move].active;
  self.vx = 0;
  if (s.move === 'combo') {
    const C = REVENANT.combo;
    for (const h of C.hits) {
      if (t >= h && t < h + C.stepTicks && canStep(self, ctx, HALF_W, self.facing)) self.vx = self.facing * C.step;
      if (t >= h && t < h + C.hitTicks) ctx.attackBox(self, C.box, C.damage);
      if (t >= h && t < h + C.hitTicks && (t - h) % FX_EVERY.sweep === 0) ctx.emit({ kind: 'vfx', id: `${FX}.sweep`, x: self.x, y: self.y, dir: fxAt(self, t) });
    }
  } else if (s.move === 'slam') {
    const S = REVENANT.slam;
    if (t < S.hitTicks) ctx.attackBox(self, S.box, S.damage);
    if (t === SLAM_FX.tick) ctx.emit({ kind: 'vfx', id: `${FX}.slam`, x: self.x + self.facing * SLAM_FX.ahead, y: self.y, dir: self.facing });
  }
  if (t + 1 >= REVENANT[s.move as 'combo' | 'slam' | 'throw'].active) enter(s, 'recover');
}

/** Lights Out: stalk → the eye flares (tell) → lunge → rest, while the dark lasts; then the spent recovery. */
function dark(self: Self, ctx: ActorContext): void {
  const s = self.state;
  const L = REVENANT.lightsOut;
  const d = s.dark;
  d.elapsed++;
  d.t++;
  if (d.elapsed >= L.dark) {
    self.vx = 0;
    enter(s, 'recover');
    self.anim = 'recover';
    ctx.emit({ kind: 'cue', id: `${CUE}.lightsBack`, x: self.x, y: self.y - 2 });
    ctx.emit({ kind: 'vfx', id: `${FX}.relight`, x: self.x, y: self.y, dir: self.facing });
    return;
  }
  if (d.elapsed % FX_EVERY.hem === 0 && d.phase !== 'lunge') ctx.emit({ kind: 'vfx', id: `${FX}.hem`, x: self.x, y: self.y });
  const next = (phase: DarkPhase): void => {
    d.phase = phase;
    d.t = 0;
  };
  switch (d.phase) {
    case 'stalk': {
      faceNil(self, ctx);
      const dx = ctx.player.x - self.x;
      self.vx = Math.abs(dx) > REVENANT.near && canStep(self, ctx, HALF_W, self.facing) ? self.facing * L.stalkSpeed : 0;
      self.anim = 'stalk';
      // A lunge only starts if it finishes before the lights return.
      const fits = d.elapsed + (L.stalk - d.t) + L.tell + L.lunge < L.dark;
      if (d.t >= L.stalk && fits) {
        self.vx = 0;
        next('tell');
        self.anim = 'lungeWindup';
        ctx.emit({ kind: 'glint', actor: self.uid });
        ctx.emit({ kind: 'cue', id: `${CUE}.lunge.tell`, x: self.x, y: self.y - 2 });
      }
      return;
    }
    case 'tell':
      self.vx = 0;
      self.anim = 'lungeWindup';
      if (d.t >= Math.max(ACTORS.minWindup, L.tell)) {
        faceNil(self, ctx);
        d.dir = self.facing;
        d.lunges++;
        next('lunge');
        ctx.emit({ kind: 'cue', id: `${CUE}.lunge`, x: self.x, y: self.y - 2 });
        lunge(self, ctx);
      }
      return;
    case 'lunge':
      // In the air until it lands (a wall stops it sideways; it falls the rest).
      if ((self.onGround && d.t > 2) || d.t >= L.lunge + 24) {
        self.vx = 0;
        next('rest');
        self.anim = 'stalk';
        ctx.emit({ kind: 'shake', trauma: L.land });
        ctx.emit({ kind: 'vfx', id: `${FX}.land`, x: self.x, y: self.y, dir: self.facing });
        return;
      }
      if (wallAhead(self, ctx, HALF_W, d.dir)) self.vx = 0;
      self.anim = 'lunge';
      if (d.t % FX_EVERY.eye === 0) ctx.emit({ kind: 'vfx', id: `${FX}.eye`, x: self.x + self.facing * EYE_FX.x, y: self.y - EYE_FX.y, dir: fxAt(self, d.t) });
      ctx.attackBox(self, L.box, L.damage);
      return;
    case 'rest':
      self.vx = 0;
      self.anim = 'stalk';
      if (d.t >= L.rest) next('stalk');
  }
}

/** The leap: lands on Nil's spot at the end of the tell after `lunge` ticks (ballistic under body gravity). */
function lunge(self: Self, ctx: ActorContext): void {
  const L = REVENANT.lightsOut;
  const T = L.lunge / 120;
  const dx = ctx.player.x - self.x;
  self.anim = 'lunge';
  self.vx = Math.max(-L.lungeSpeed, Math.min(L.lungeSpeed, dx / T));
  self.vy = -(ACTORS.gravity * T) / 2;
  ctx.attackBox(self, L.box, L.damage);
}

export const LANTERN_REVENANT_DEF: EnemyDef<RevenantState> = {
  id: 'lantern-revenant',
  name: 'Lantern Revenant',
  suit: 'C',
  role: 'elite',
  size: 'L',
  // T21: 240, not §13.1's 150 (raised last, after the idle beat): 24 sword hits, a 15–19 s fight for the near-perfect
  // headless bot (every move, two Lights Outs), ≈ 25–35 s for a player; under the lowest court (the Knave, 300).
  hp: 240,
  contactDamage: 1,
  gold: 6,
  hitbox: { x: -16, y: -60, w: 32, h: 60 },
  knockback: 0,
  pogo: true,
  threat: 8,
  brain: LANTERN_REVENANT_BRAIN,
  view: {
    // `assets/clubs/grids/clubs-lantern-revenant.grid.ts` (128×84 frames, feet on the bottom row, facing right; P3-AN-T06
    // re-animated on the kit). Each clip's frames ÷ fps fit its stage (ticks): a windup is coiled by its stage's end and
    // its last frame carries the glint; a strike's frames follow the hit ticks; death fits `ACTORS.deathTicks` (40).
    sheet: 'clubs-lantern-revenant',
    anims: {
      idle: { frames: 8, fps: 8 },
      move: { frames: 8, fps: 10 },
      // The combo: windup 66 (8 @ 14: coiled by 60), attack 54 (11 @ 24: the sweeps on ticks 0 and 30).
      windup: { frames: 8, fps: 14, loop: false },
      attack: { frames: 11, fps: 24, loop: false },
      // The slam: windup 84 (10 @ 14: coiled by 77), active 16 (4 @ 30: the hook bites the floor on tick 4).
      slamWindup: { frames: 10, fps: 14, loop: false },
      slam: { frames: 4, fps: 30, loop: false },
      // The throw: windup 72 (9 @ 14: coiled by 69), active 24 (6 @ 30: released on tick 0).
      throwWindup: { frames: 9, fps: 14, loop: false },
      throw: { frames: 6, fps: 30, loop: false },
      // Spent (48–96 ticks after every move): a 1 s haul on the stuck pole, looped.
      recover: { frames: 8, fps: 8 },
      // Lights Out: the gutter 96 (12 @ 14: dark by 77, the eye's glint at 94); the dark's stalk (and the idle's glide
      // back), the lunge's tell 66 (8 @ 14: coiled by 60) and the 72-tick leap (9 @ 12).
      gutter: { frames: 12, fps: 14, loop: false },
      stalk: { frames: 8, fps: 8 },
      lungeWindup: { frames: 8, fps: 14, loop: false },
      lunge: { frames: 9, fps: 12, loop: false },
      hurt: { frames: 2, fps: 10, loop: false },
      death: { frames: 6, fps: 18, loop: false },
    },
    // The ember eye: its glow stays on through Lights Out (the view drops lights, not glows): the tell in the dark.
    // Its lantern is its light, which `lightsOut` puts out.
    glow: { color: amber[2]!, radius: 2, flicker: true },
    light: { color: amber[2]!, radius: 2.5, flicker: true },
  },
};
