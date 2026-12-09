/**
 * Mourning Angel (`mourning-angel`, ♠ sentinel L; progress/P3-SPADES.md's roster; the user: "mostly heavy hitters ...
 * fair course design"; P3-SP-T12, the look: "a little more human, or monstrous archangel type"): a towering weathered
 * pearl-stone archangel, a sentinel that never moves. A hooded stone robe to the floor, a blank weeping face bowed under
 * the hood (violet ink tears), folded stone wings with shut eyes on their feathers, both hands on a great stone sword
 * planted point-down before it. Aware at 10 tiles (the reaping, `reaping.ts`); with Nil behind it, it turns about in
 * 0.8 s (stone grinding), so getting past it is a real answer.
 *   - **Judgement** (the reaping's one melee token, as the brutes'): Nil ahead within ≈ 3.4 tiles, about level → a
 *     90-tick raise (it draws the sword up out of the cloud and lifts it high, the wings spread, their feathers open
 *     into eyes; the glint on the blade's tip from tick 84) → the cleave down in front: the blade's arc (2.5 tiles high,
 *     out to 2.75 tiles) and a crack of cloud along the floor out to 3.5 tiles; 1 heart, a 2.5-tile shove, shake 0.3 →
 *     the sword stuck in the cloud 0.8 s (the punish: it is bowed over the hilt, its head and shoulders low, a pogo
 *     target like all of it) → 0.5 s to wrench it free and plant it again; 2.4 s from the cleave to the next raise.
 * Heavy: a hit never cancels the raise. No knockback. Contact 1. Answer: step back out of its reach as the sword
 * rises (or get behind it), let the cleave fall, then go in while the blade is stuck; pogo its head. Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef, PxBox } from '../../../schema/index.ts';
import { dxToNil, newAwareness, sense, type Awareness } from '../../../sim/level/actorsKit.ts';
import { pxBoxToTiles } from '../../../sim/level/hits.ts';
import { ACTORS, secs, TICK_HZ } from '../../../sim/tuning.ts';
import { SPADES } from '../../palettes.ts';
import { claim, REAPING, release } from './reaping.ts';

/** Starting values (ticks, tiles; P3-SP-T12, the roster row). The code owns them from here on; tuning goes in the progress file. */
export const MOURNING_ANGEL = {
  aware: REAPING.aware,
  /** Its eyes this far over its feet (tiles), for sight. */
  eye: 2.4,
  /** It turns about with Nil this far behind it (tiles), in `turn` ticks. */
  behind: 0.4,
  turn: secs(0.8),
  notice: secs(0.4),
  /** It raises the sword with Nil's centre this far ahead or nearer (tiles) and his feet within `level` of its own. */
  trigger: 3.4,
  level: 2,
  /** The raise (≥ 54) and its glint tick (the clip's last frame, 6 before the cleave). */
  windup: 90,
  glintAt: 84,
  /** The cleave: its length; the blade's box from `hitFrom` for `active` ticks; the blade lands on `impactAt`. */
  strike: 18,
  hitFrom: 3,
  active: 8,
  impactAt: 6,
  /** The blade's arc in front (px from the feet, facing right: 2.5 tiles high, out to 2.75 tiles from its centre). */
  box: { x: 2, y: -40, w: 42, h: 40 } satisfies PxBox,
  /** The crack of cloud the blade sends along the floor (out to 3.5 tiles), live from `impactAt` for `crackTicks`. */
  crack: { x: 40, y: -10, w: 16, h: 10 } satisfies PxBox,
  crackTicks: 6,
  /** The shove on a hit (tiles over `pushTicks`) and the camera's trauma on the impact. */
  push: 2.5,
  pushTicks: 30,
  shake: 0.3,
  /** The punish: the sword stuck in the cloud, then the wrench back to rest. */
  stuck: secs(0.8),
  recover: secs(0.5),
  /** From the cleave's end to the next raise (the stuck time and the recovery count toward it). */
  between: secs(2.4),
  /** The blade's tip in the cloud, from its feet (tiles ahead), for the crack and the tug. */
  tip: 43.5 / 16,
} as const;

const CUE = 'enemy.mourning-angel';
/** Nil's hurtbox (px, bottom-centre), for the shove: it only pushes him when a box overlaps him. */
const NIL: PxBox = { x: -5.5, y: -21, w: 11, h: 21 };

export type MourningAngelStage = 'ready' | 'turn' | 'windup' | 'strike' | 'stuck' | 'recover';

export interface MourningAngelState {
  mem: Awareness;
  stage: MourningAngelStage;
  t: number;
  cooldown: number;
  /** The cleave's shove given. */
  pushed: boolean;
}

const windupOf = (): number => Math.max(MOURNING_ANGEL.windup, ACTORS.minWindup);
const over = (a: { x0: number; y0: number; x1: number; y1: number }, b: typeof a): boolean => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/** A presentational effect at the feet: `spades.mourning-angel.<what>`. */
function fx(self: Actor<MourningAngelState>, ctx: ActorContext, what: string): void {
  ctx.emit({ kind: 'vfx', id: `spades.mourning-angel.${what}`, x: self.x, y: self.y, dir: self.facing });
}

function enter(s: MourningAngelState, stage: MourningAngelStage): void {
  s.stage = stage;
  s.t = 0;
}

/** Deals a box (and the shove, once) when it overlaps Nil. */
function strikeBox(self: Actor<MourningAngelState>, ctx: ActorContext, box: PxBox): void {
  const s = self.state;
  const p = ctx.player;
  if (!s.pushed && !p.invulnerable && over(pxBoxToTiles(self.x, self.y, self.facing, box), pxBoxToTiles(p.x, p.y, 1, NIL))) {
    s.pushed = true;
    ctx.push((self.facing * MOURNING_ANGEL.push * TICK_HZ) / MOURNING_ANGEL.pushTicks, 0, MOURNING_ANGEL.pushTicks);
  }
  ctx.attackBox(self, box, 1);
}

export const MOURNING_ANGEL_BRAIN: EnemyBrain<MourningAngelState> = {
  init() {
    return { mem: newAwareness(), stage: 'ready', t: 0, cooldown: 0, pushed: false };
  },
  tick(self, ctx) {
    const s = self.state;
    const M = MOURNING_ANGEL;
    self.vx = 0;
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, M.aware, M.eye);
    if (aware && !wasAware) s.cooldown = Math.max(s.cooldown, M.notice);
    s.t++;
    switch (s.stage) {
      case 'windup':
        // Committed: it never turns once the sword is rising.
        self.anim = 'windup';
        if (s.t === M.glintAt) fx(self, ctx, 'glint');
        if (s.t >= windupOf()) {
          enter(s, 'strike');
          s.pushed = false;
          self.anim = 'attack';
          ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: self.x, y: self.y - 2 });
          fx(self, ctx, 'swing');
        }
        return;
      case 'strike':
        self.anim = 'attack';
        if (s.t === M.impactAt) {
          ctx.emit({ kind: 'shake', trauma: M.shake });
          ctx.emit({ kind: 'cue', id: `${CUE}.impact`, x: self.x + self.facing * M.tip, y: self.y - 0.2 });
          fx(self, ctx, 'strike');
        }
        if (s.t >= M.hitFrom && s.t < M.hitFrom + M.active) strikeBox(self, ctx, M.box);
        if (s.t >= M.impactAt && s.t < M.impactAt + M.crackTicks) strikeBox(self, ctx, M.crack);
        if (s.t >= M.strike) {
          // The cleave is done: the token goes back (another heavy may start in its punish window).
          release(self, ctx);
          enter(s, 'stuck');
          self.anim = 'stuck';
        }
        return;
      case 'stuck':
        self.anim = 'stuck';
        if (s.t % 32 === 16) fx(self, ctx, 'tug');
        if (s.t >= M.stuck) {
          enter(s, 'recover');
          ctx.emit({ kind: 'cue', id: `${CUE}.wrench`, x: self.x + self.facing * M.tip, y: self.y - 0.3 });
          fx(self, ctx, 'wrench');
          self.anim = 'recover';
        }
        return;
      case 'recover':
        self.anim = 'recover';
        if (s.t >= M.recover) {
          enter(s, 'ready');
          s.cooldown = Math.max(0, M.between - M.stuck - M.recover);
        }
        return;
      case 'turn':
        self.anim = 'move';
        // Nil came back round in front: it stays as it was.
        if (dxToNil(self, ctx) * self.facing > M.behind) {
          enter(s, 'ready');
          break;
        }
        if (s.t >= M.turn) {
          self.facing = self.facing > 0 ? -1 : 1;
          enter(s, 'ready');
          fx(self, ctx, 'settle');
        }
        return;
      default:
        break;
    }
    // Ready: a statue until Nil is seen; it turns to face him, and raises the sword when he is in its reach.
    if (s.cooldown > 0) s.cooldown--;
    self.anim = 'idle';
    if (!aware) return;
    const ahead = dxToNil(self, ctx) * self.facing;
    if (ahead < -M.behind) {
      enter(s, 'turn');
      self.anim = 'move';
      ctx.emit({ kind: 'cue', id: `${CUE}.turn`, x: self.x, y: self.y - 1 });
      fx(self, ctx, 'grind');
      return;
    }
    const level = Math.abs(ctx.player.y - self.y) <= M.level;
    if (s.cooldown === 0 && level && ahead > 0 && ahead <= M.trigger && claim(self, ctx, 'melee', windupOf() + M.strike)) {
      enter(s, 'windup');
      ctx.emit({ kind: 'glint', actor: self.uid });
      ctx.emit({ kind: 'cue', id: `${CUE}.tell`, x: self.x, y: self.y - 2.5 });
      fx(self, ctx, 'tell');
      self.anim = 'windup';
    }
  },
  onDeath(self, ctx) {
    self.anim = 'death';
    release(self, ctx);
  },
};

export const MOURNING_ANGEL_DEF: EnemyDef<MourningAngelState> = {
  id: 'mourning-angel',
  name: 'Mourning Angel',
  suit: 'S',
  role: 'sentinel',
  size: 'L',
  hp: 50,
  contactDamage: 1,
  gold: 2,
  hitbox: { x: -10, y: -44, w: 20, h: 44 },
  knockback: 0,
  threat: 2.5,
  brain: MOURNING_ANGEL_BRAIN,
  view: {
    // `assets/spades/grids/spades-mourning-angel.grid.ts`: 128×100 frames, the feet on the bottom row, the body's centre
    // on the frame's centre (the room around is the raised sword, the spread wings and the cleave). The rates fit the
    // brain (120 Hz): the raise's 12 frames reach the glint frame on tick 84 (`glintAt`); the cleave's 6 its 18 ticks
    // (the blade in the cloud on frame 2, tick 6 = `impactAt`); `move` is the 0.8 s turn; the stuck loop tugs; the
    // recovery's 8 fit its 60; the death's 8 the 40.
    sheet: 'spades-mourning-angel',
    anims: {
      idle: { frames: 6, fps: 4 },
      move: { frames: 4, fps: 5 },
      windup: { frames: 12, fps: (11 * TICK_HZ) / 84, loop: false },
      attack: { frames: 6, fps: (5 * TICK_HZ) / 15, loop: false },
      stuck: { frames: 6, fps: 6 },
      recover: { frames: 8, fps: (7 * TICK_HZ) / 56, loop: false },
      hurt: { frames: 3, fps: 14, loop: false },
      death: { frames: 8, fps: 24, loop: false },
    },
    // The violet ink tears.
    glow: { color: SPADES.ramps['violet']![1]!, radius: 1 },
  },
};
