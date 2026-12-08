/**
 * Gloom Totem (`gloom-totem`, ♠ sentinel S; DESIGN_BIBLE §13.3, progress/P3-SPADES.md's roster; P3-SP-T12, the look:
 * "monstrous archangel type"): three weeping angel faces stacked in ink-veined pearl stone, bronze bands between them,
 * stone wings folded at its sides. It never moves and never hurts (contact 0): it is support for the heavy hitters.
 * Aware at 10 tiles (the reaping); with Nil within 6 tiles and in sight, **every 4 s**:
 *   - **the wake**: a 72-tick tell (the third eye on the top face opens violet, the veins begin to glow; the glint on the
 *     eye from tick 66) → **the gloom**: a dark zone of radius 3 tiles round it for 1.5 s. Inside it Nil is slowed 40%:
 *     the framework has no slow, so the totem pushes against his own motion each tick (`ctx.push(−0.4 × vx, 0, 1)`; the
 *     level sim applies pushes after Nil's step, so he nets 60% of his speed), side to side only (his jumps keep their
 *     height). One slow per tick per level, however many totems overlap. → 0.25 s as the eye closes.
 * No windup to spoil (a hit never stops the wake), no knockback, pogo off its capstone. Answer: smash it between wakes
 * (40 HP), or fight outside its 3 tiles. Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef } from '../../../schema/index.ts';
import { NIL_MID, newAwareness, sense, type Awareness } from '../../../sim/level/actorsKit.ts';
import { ACTORS, secs, TICK_HZ } from '../../../sim/tuning.ts';
import { SPADES } from '../../palettes.ts';
import { REAPING } from './reaping.ts';

/** Starting values (ticks, tiles; BIBLE §13.3: every 4 s, 0.6 s → radius 3, 1.5 s, 40%). The code owns them from here on. */
export const GLOOM_TOTEM = {
  aware: REAPING.aware,
  /** Its eye this far over its base (tiles), for sight. */
  eye: 0.9,
  /** It wakes only with Nil this near (tiles). */
  wake: 6,
  /** From one wake's start to the next. */
  period: secs(4),
  /** The wake (≥ 54) and its glint tick (the clip's last frame, 6 before the gloom). */
  windup: 72,
  glintAt: 66,
  /** The gloom: its length, its radius (tiles, from the totem's middle to Nil's), the slow (a fraction of his speed). */
  zone: secs(1.5),
  radius: 3,
  slow: 0.4,
  /** The burst clip before the gloom's loop; the zone's edge redrawn every this many ticks (fx). */
  burst: 18,
  pulseEvery: 24,
  /** The eye closing. */
  close: 30,
  notice: secs(0.3),
} as const;

const CUE = 'enemy.gloom-totem';
/** The totem's middle over its base (tiles): the gloom's centre. */
const MID = 0.5;

export type GloomTotemStage = 'rest' | 'wake' | 'gloom' | 'close';

export interface GloomTotemState {
  mem: Awareness;
  stage: GloomTotemStage;
  t: number;
  cooldown: number;
}

/** The last tick a gloom slowed Nil, per level: overlapping totems slow him once. */
const slowed = new WeakMap<ActorContext, number>();

const windupOf = (): number => Math.max(GLOOM_TOTEM.windup, ACTORS.minWindup);

/** A presentational effect: `spades.gloom-totem.<what>` at its middle. */
function fx(self: Actor<GloomTotemState>, ctx: ActorContext, what: string): void {
  ctx.emit({ kind: 'vfx', id: `spades.gloom-totem.${what}`, x: self.x, y: self.y - MID, dir: self.facing });
}

function enter(s: GloomTotemState, stage: GloomTotemStage): void {
  s.stage = stage;
  s.t = 0;
}

/** Is Nil's middle inside the gloom? */
export function inGloom(self: Actor<unknown>, ctx: ActorContext): boolean {
  const p = ctx.player;
  return Math.hypot(p.x - self.x, p.y - NIL_MID - (self.y - MID)) <= GLOOM_TOTEM.radius;
}

export const GLOOM_TOTEM_BRAIN: EnemyBrain<GloomTotemState> = {
  init() {
    return { mem: newAwareness(), stage: 'rest', t: 0, cooldown: 0 };
  },
  tick(self, ctx) {
    const s = self.state;
    const G = GLOOM_TOTEM;
    self.vx = 0;
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, G.aware, G.eye);
    if (aware && !wasAware) s.cooldown = Math.max(s.cooldown, G.notice);
    s.t++;
    switch (s.stage) {
      case 'wake':
        self.anim = 'windup';
        if (s.t === G.glintAt) fx(self, ctx, 'glint');
        if (s.t >= windupOf()) {
          enter(s, 'gloom');
          self.anim = 'attack';
          ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: self.x, y: self.y - MID });
          fx(self, ctx, 'gloom');
        }
        return;
      case 'gloom': {
        self.anim = s.t < G.burst ? 'attack' : 'zone';
        if (s.t % G.pulseEvery === 0) fx(self, ctx, 'pulse');
        const p = ctx.player;
        if (inGloom(self, ctx) && p.vx !== 0 && slowed.get(ctx) !== ctx.tick) {
          slowed.set(ctx, ctx.tick);
          ctx.push(-G.slow * p.vx, 0, 1);
        }
        if (s.t >= G.zone) {
          enter(s, 'close');
          fx(self, ctx, 'fade');
          self.anim = 'recover';
        }
        return;
      }
      case 'close':
        self.anim = 'recover';
        if (s.t >= G.close) {
          enter(s, 'rest');
          s.cooldown = Math.max(0, G.period - windupOf() - G.zone - G.close);
        }
        return;
      default:
        break;
    }
    if (s.cooldown > 0) s.cooldown--;
    self.anim = 'idle';
    if (!aware || s.cooldown > 0) return;
    if (Math.hypot(ctx.player.x - self.x, ctx.player.y - self.y) > G.wake) return;
    enter(s, 'wake');
    ctx.emit({ kind: 'glint', actor: self.uid });
    ctx.emit({ kind: 'cue', id: `${CUE}.tell`, x: self.x, y: self.y - MID });
    fx(self, ctx, 'tell');
    self.anim = 'windup';
  },
  onDeath(self) {
    self.anim = 'death';
  },
};

export const GLOOM_TOTEM_DEF: EnemyDef<GloomTotemState> = {
  id: 'gloom-totem',
  name: 'Gloom Totem',
  suit: 'S',
  role: 'sentinel',
  size: 'S',
  hp: 40,
  contactDamage: 0,
  gold: 1,
  hitbox: { x: -7, y: -16, w: 14, h: 16 },
  knockback: 0,
  threat: 2.5,
  brain: GLOOM_TOTEM_BRAIN,
  view: {
    // `assets/spades/grids/spades-gloom-totem.grid.ts`: 32×28 frames, the base on the bottom row, the column's centre
    // on the frame's centre; the drawn totem stands 19 px (the capstone and the brow 3 px over the hurtbox). The rates
    // fit the brain (120 Hz): the wake's 6 frames reach the glint frame on tick 66 (`glintAt`); the burst's 3 its 18
    // ticks; the gloom loops; the eye closes over the 30; the death's 6 inside the 40.
    sheet: 'spades-gloom-totem',
    anims: {
      idle: { frames: 4, fps: 3 },
      move: { frames: 4, fps: 3 },
      windup: { frames: 6, fps: (5 * TICK_HZ) / 66, loop: false },
      attack: { frames: 3, fps: (3 * TICK_HZ) / 18, loop: false },
      zone: { frames: 4, fps: 6 },
      recover: { frames: 3, fps: (2 * TICK_HZ) / 26, loop: false },
      hurt: { frames: 2, fps: 14, loop: false },
      death: { frames: 6, fps: 18, loop: false },
    },
    // The violet third eye and tears.
    glow: { color: SPADES.ramps['violet']![1]!, radius: 1 },
  },
};
