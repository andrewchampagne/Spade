/**
 * Candlewarden (`candlewarden`, ♣ warden, rank 6; DESIGN_BIBLE §13.2): a squat warden in a dark lamplighter's robe,
 * a candle burning on its helm (its light), a tall brass lantern-shield carried forward with a flame behind its glass.
 * Patrols 1.5 tiles/s, never off ledges; aware (Nil in sight ≤ 10), it turns to him and closes to shoving range.
 * **Shove:** a 0.6 s tell (the shield drawn back, a glint on its rim, a scrape and a bell) → the shield thrust forward:
 * Nil in front of it is pushed 2 tiles (no damage: a shove into water or off a ledge is the danger) → 0.5 s with the
 * shield swung wide (the punish: it blocks nothing) → 2.5 s before the next. Contact 1 heart.
 * **The shield:** a hit from the front while the shield is up is blocked (0 damage) and **flares** it: a burst of
 * light that leaves Nil's eyes dazzled (his light shrinks to 2 tiles for 2 s, the `playerLight` event). Answers: pogo
 * it (down strikes go over the shield), hit it from behind, hit it while it recovers, or break the shield with the
 * Maul (the flame goes out for good; it blocks nothing after). Pure.
 */
import type { EnemyBrain, EnemyDef } from '../../../schema/index.ts';
import {
  canStep, faceNil, newAwareness, newCycle, patrol, sense, startWindup, stepCycle, type AttackCycle, type Awareness,
} from '../../../sim/level/actorsKit.ts';
import { ACTORS, secs } from '../../../sim/tuning.ts';
import { CLUBS } from '../../palettes.ts';

const amber = CLUBS.ramps['amber']!;

/** §13.2 numbers (ticks, tiles, tiles/s); BIOME_KIT §5 fills the rest. The code owns them from here on. */
export const WARDEN = {
  patrolSpeed: 1.5,
  /** Patrol reach either side of its spawn (a `patrol` prop overrides). */
  patrolRange: 4,
  aware: ACTORS.aware,
  /** Aware, it closes on Nil at the patrol speed until he is this close (tiles, centre to centre). */
  near: 1.6,
  /** It starts a shove when Nil is in front within this reach and this height. */
  shoveReach: 1.9,
  shoveHeight: 1.5,
  windup: secs(0.6),
  /** The thrust: its box is live this long. */
  thrust: 14,
  recover: secs(0.5),
  /** Heavy with its shield, it turns only after Nil has been behind it this long (the window to strike its back). */
  turn: secs(0.6),
  cooldown: ACTORS.cooldownTicks,
  /** "Pushes 2 tiles": 2 ÷ (36 / 120) = 6.67 tiles/s for 36 ticks (BIOME_KIT §4). */
  push: { tiles: 2, ticks: 36, lift: 2 },
  /** The thrust box (px, facing right, from the feet). */
  box: { x: 4, y: -30, w: 24, h: 30 },
  /** §13.2 twist: a struck shield flares, Nil's light shrinks to 2 tiles for 2 s. */
  flare: { radius: 2, ticks: secs(2), burst: { radius: 3.5, ticks: 24, color: amber[3]! } },
  /** The shield's face (px from the feet, facing right): where the flare bursts. */
  shield: { x: 11, y: -18 },
} as const;

const HALF_W = 13 / 16;
const CUE = 'enemy.candlewarden';
const TIMING = { windup: WARDEN.windup, active: WARDEN.thrust, recover: WARDEN.recover, cooldown: WARDEN.cooldown };
/** Nil's hurtbox (px, centre x / feet y). */
const NIL = { w: 11, h: 21 };

export interface WardenState {
  mem: Awareness;
  cyc: AttackCycle;
  homeX: number;
  range: number;
  /** False once the Maul has broken the shield. */
  shield: boolean;
  /** Nil was shoved by this thrust already. */
  shoved: boolean;
  /** Ticks Nil has been behind it (it turns at `WARDEN.turn`). */
  behind: number;
}

/** True when the shield covers the front: up, intact, not swung wide after a shove. */
export const shieldUp = (s: WardenState): boolean => s.shield && s.cyc.stage !== 'recover';

/** A spawned actor carries its entity props (`ActorRecord.props`); brains see them through this narrow view. */
const propsOf = (self: object): Readonly<Record<string, unknown>> => ('props' in self ? ((self as { props?: Record<string, unknown> }).props ?? {}) : {});

/** Clip name for a stage: the broken shield has its own (flame out) frames. */
const clip = (s: WardenState, name: string): string => (s.shield ? name : `bare${name[0]!.toUpperCase()}${name.slice(1)}`);

export const CANDLEWARDEN_BRAIN: EnemyBrain<WardenState> = {
  init: (self) => {
    const p = propsOf(self)['patrol'];
    const range = typeof p === 'number' && p > 0 ? p : WARDEN.patrolRange;
    return { mem: newAwareness(), cyc: newCycle(0), homeX: self.x, range, shield: true, shoved: false, behind: 0 };
  },
  tick(self, ctx) {
    const s = self.state;
    const aware = sense(self, s.mem, ctx, WARDEN.aware, 1.6);
    const p = ctx.player;
    const fire = stepCycle(s.cyc, TIMING) === 'fire';
    if (fire) {
      s.shoved = false;
      ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: self.x, y: self.y - 1 });
    }
    const st = s.cyc.stage;
    if (st === 'windup') {
      self.vx = 0;
      self.anim = clip(s, 'windup');
      return;
    }
    if (st === 'active') {
      self.vx = 0;
      self.anim = clip(s, 'attack');
      if (!s.shoved) {
        const b = WARDEN.box;
        const x0 = self.x + (self.facing > 0 ? b.x : -b.x - b.w) / 16;
        const x1 = x0 + b.w / 16;
        const y0 = self.y + b.y / 16;
        const y1 = y0 + b.h / 16;
        const hit = p.x + NIL.w / 32 > x0 && p.x - NIL.w / 32 < x1 && p.y > y0 && p.y - NIL.h / 16 < y1;
        if (hit) {
          s.shoved = true;
          const t = WARDEN.push.ticks;
          ctx.push((self.facing * WARDEN.push.tiles) / (t / 120), -WARDEN.push.lift, t);
          ctx.emit({ kind: 'cue', id: `${CUE}.impact`, x: p.x, y: p.y - 0.6 });
          ctx.emit({ kind: 'shake', trauma: 0.15 });
        }
      }
      return;
    }
    if (st === 'recover') {
      self.vx = 0;
      self.anim = clip(s, 'recover');
      return;
    }
    if (!aware) {
      patrol(self, ctx, { homeX: s.homeX, range: s.range }, HALF_W, WARDEN.patrolSpeed);
      self.anim = clip(s, self.anim === 'move' ? 'move' : 'idle');
      return;
    }
    const back = (p.x - self.x) * self.facing < -0.25;
    s.behind = back ? s.behind + 1 : 0;
    if (s.behind >= WARDEN.turn) {
      faceNil(self, ctx);
      s.behind = 0;
    }
    const dx = p.x - self.x;
    const ahead = dx * self.facing;
    const close = Math.abs(dx) <= WARDEN.near;
    self.vx = !close && ahead > 0 && canStep(self, ctx, HALF_W, self.facing) ? self.facing * WARDEN.patrolSpeed : 0;
    self.anim = clip(s, self.vx !== 0 ? 'move' : 'idle');
    if (s.cyc.cooldown === 0 && ahead > 0 && ahead <= WARDEN.shoveReach && Math.abs(p.y - self.y) <= WARDEN.shoveHeight) {
      self.vx = 0;
      startWindup(s.cyc, self, ctx, CUE);
    }
  },
  onHit(self, hit, ctx) {
    const s = self.state;
    const front = (hit.fromX - self.x) * self.facing > 0;
    const over = hit.source === 'pogo' || hit.dir === 'down';
    if (!front || over || !shieldUp(s)) return hit.damage;
    if (hit.breaksShield) {
      s.shield = false;
      ctx.emit({ kind: 'cue', id: `${CUE}.break`, x: self.x, y: self.y - 1 });
      ctx.emit({ kind: 'vfx', id: 'hit.clang', x: self.x + (self.facing * WARDEN.shield.x) / 16, y: self.y + WARDEN.shield.y / 16, dir: self.facing });
      return hit.damage;
    }
    // Blocked: the shield flares.
    const f = WARDEN.flare;
    const sx = self.x + (self.facing * WARDEN.shield.x) / 16;
    const sy = self.y + WARDEN.shield.y / 16;
    ctx.emit({ kind: 'cue', id: `${CUE}.flare`, x: sx, y: sy });
    ctx.emit({ kind: 'light', x: sx, y: sy, radius: f.burst.radius, ticks: f.burst.ticks, color: f.burst.color });
    ctx.emit({ kind: 'playerLight', radius: f.radius, ticks: f.ticks });
    return 0;
  },
};

export const CANDLEWARDEN_DEF: EnemyDef<WardenState> = {
  id: 'candlewarden',
  name: 'Candlewarden',
  suit: 'C',
  role: 'warden',
  size: 'M',
  hp: 60,
  contactDamage: 1,
  gold: 2,
  hitbox: { x: -13, y: -34, w: 26, h: 34 },
  knockback: 0.4,
  pogo: true,
  threat: 3,
  brain: CANDLEWARDEN_BRAIN,
  view: {
    // `assets/clubs/grids/clubs-candlewarden.grid.ts` (40×40 frames, feet on the bottom row, facing right). The bare*
    // clips are the same frames with the shield's flame out (broken by the Maul).
    sheet: 'clubs-candlewarden',
    anims: {
      idle: { frames: 2, fps: 3 },
      move: { frames: 4, fps: 6 },
      windup: { frames: 2, fps: 3, loop: false },
      attack: { frames: 2, fps: 14, loop: false },
      recover: { frames: 1, fps: 1 },
      bareIdle: { frames: 2, fps: 3 },
      bareMove: { frames: 4, fps: 6 },
      bareWindup: { frames: 2, fps: 3, loop: false },
      bareAttack: { frames: 2, fps: 14, loop: false },
      bareRecover: { frames: 1, fps: 1 },
      hurt: { frames: 1, fps: 1 },
      death: { frames: 4, fps: 8, loop: false },
    },
    // The helm candle: its glow and its light (a lamplighter carries its own).
    glow: { color: amber[3]!, radius: 1, flicker: true },
    light: { color: amber[2]!, radius: 2.25, flicker: true },
  },
};
