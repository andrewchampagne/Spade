/**
 * Bell Warden (`bell-warden`, ♠ warden M; DESIGN_BIBLE §13.3, progress/P3-SPADES.md's roster and variant table; the
 * user: "mostly heavy hitters ... fair course design"; P3-SP-T14, the look: "a little more human"): a tall, gaunt
 * bell-ringer, a stern grey face under a grey-violet cowl (crimson eye points), a long ink robe to the floor, a bronze
 * funeral bell carried before him as a shield. He walks his post (1.2 tiles/s); with Nil in sight within 10 tiles (the
 * reaping, `reaping.ts`) he faces him and closes behind the bell to ≈ 1.5 tiles, slow to turn (Nil must stay behind
 * him 0.5 s; a hit from behind turns him sooner). Each attack takes the reaping's one melee token. Contact 1.
 *
 * **The bell shield:** frontal side swings and shots clang off the bronze (`onHit` 0, the bell rings); a pogo from
 * above, a hit from behind, an up-swing at his head over the bell and the Maul (`breaksShield`) land. The bell is off
 * guard while he tolls (the raise, the ring and the hum) and while he hauls it back after a bash: the punish windows.
 * Committed: a hit never cancels a windup. Immovable behind the bell (knockback 0: Request #8's micro-stun would restart
 * his long windup clips).
 *   - **Toll** (his answer to a crowding, flanking or vaulting Nil: Nil's middle within ≈ 1.6 tiles of his, and Nil
 *     behind him, over him, or in front after a bash): a 54-tick raise (the bell lifted high before his face, the mallet
 *     drawn back; the glint on the mallet's head from tick 48) → the mallet strikes, the bell **tolls**: Nil within 2
 *     tiles of his middle is shoved 2 tiles away and **dazed 0.5 s** (no damage) → 0.9 s hum as he lowers the bell.
 *   - **Bell Bash** (Nil in front, about level, within 2.2 tiles): a 72-tick wind (the bell drawn back to his shoulder,
 *     a lean back; the glint on the bell's lip from tick 66) → the bell driven forward with a step: body-high to 2
 *     tiles, 1 heart, a 2-tile shove, shake 0.18 → 0.8 s hauling it back up off the cloud.
 * **The daze** (the bible's "stunned"): the framework has no stun (Request #13), so for its 60 ticks the warden pushes
 * against Nil's own side-to-side motion every tick (`slow.ts`, f 1: his feet are held; he can still jump, swing and
 * pogo; never stacking with a Gloom Totem's slow), skipped while Nil has i-frames (his hurt knockback stays his).
 * Per-spawn variants (one def, `variantOf`, extra camelCase clips in the one sheet):
 *   - `bell`: the great bronze bell and a mallet; the bell stops frontal side swings and shots.
 *   - `censer`: a smaller bell on a chain from his fist, swung like a censer (a violet wisp off it): reach 2.5. He
 *     tolls it whirled overhead (rings out to 2.5 tiles, from ≈ 2 tiles); the bash is **Censer Swing**, the bell swung
 *     on its chain over and down in front out to 2.5 tiles. The little bell stops frontal side swings only (shots get
 *     past it), and is off guard through the swing too. Walks 1.4.
 * Answer: get behind him (vault him or pogo the bell) and strike his back, but leave his 2 tiles as the bell rises;
 * back off his bash, then go in while he hauls the bell up. Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef, HitInfo, PxBox } from '../../../schema/index.ts';
import { canStep, dxToNil, NIL_MID, newAwareness, patrol, sense, type Awareness } from '../../../sim/level/actorsKit.ts';
import { pxBoxToTiles } from '../../../sim/level/hits.ts';
import { ACTORS, secs, TICK_HZ } from '../../../sim/tuning.ts';
import { SPADES } from '../../palettes.ts';
import { claim, REAPING, release } from './reaping.ts';
import { slowNil } from './slow.ts';
import { clipOf, propsOf, variantAnims, variantOf } from './variant.ts';

export const BELL_WARDEN_VARIANTS = ['bell', 'censer'] as const;
export type BellWardenVariant = (typeof BELL_WARDEN_VARIANTS)[number];

interface Kit {
  /** Patrol and advance (tiles/s). */
  readonly speed: number;
  /** He tolls with Nil's middle this near his own (tiles); the toll reaches this far (tiles, middle to middle). */
  readonly tollTrigger: number;
  readonly radius: number;
  /** He bashes with Nil's centre this far ahead or nearer (tiles), about level. */
  readonly bashTrigger: number;
  /** The bash's box (px from the feet, facing right) and its step forward (tiles/s over `BELL_WARDEN.bash.lunge` ticks). */
  readonly box: PxBox;
  readonly lunge: number;
  /** What the bell stops from the front: side swings and shots (`full`), or side swings only (`side`). */
  readonly shield: 'full' | 'side';
}

/** Starting values (ticks, tiles, tiles/s; P3-SP-T14, BIBLE §13.3: the toll after 0.45 s, 2 tiles, 0.5 s). The code owns them. */
export const BELL_WARDEN = {
  aware: REAPING.aware,
  /** His eyes this far over his feet (tiles), for sight. */
  eye: 1.9,
  patrolRange: 3,
  /** He stops this far from Nil (tiles). */
  keep: 1.5,
  /** Nil's feet within this of his own (tiles) for a bash; this far over his feet counts as over him (a toll). */
  level: 1.5,
  above: 1,
  /** Nil this far behind his centre (tiles) is behind him; he turns after `turn` ticks of it (`turnOnHit` once struck there). */
  behind: 0.25,
  turn: secs(0.5),
  turnOnHit: secs(0.15),
  notice: secs(0.3),
  cooldown: REAPING.cooldown,
  /** The block clip after a clang (ticks). */
  block: 12,
  /** A footfall's dust while he walks (every this many ticks: half his stride at the move clip's rate). */
  stepEvery: 50,
  toll: {
    /** The raise (≥ 54: the bible's 0.45 s) and its glint tick (the clip's last frame, 6 before the ring). */
    windup: 54,
    glintAt: 48,
    /** The ring clip; the toll reaches Nil on its first `active` ticks. */
    ring: 18,
    active: 6,
    /** The shove (tiles over `pushTicks`, away from his middle), the daze (ticks), the camera's trauma. */
    push: 2,
    pushTicks: 30,
    daze: secs(0.5),
    shake: 0.15,
    /** The hum: the bell lowered back to guard (the punish). */
    recover: secs(0.9),
  },
  bash: {
    /** The wind (≥ 54) and its glint tick (the clip's last frame, 6 before the bash). */
    windup: 72,
    glintAt: 66,
    /** The bash: its length, the box live from `hitFrom` for `active` ticks, the step forward over the first `lunge`. */
    strike: 18,
    hitFrom: 3,
    active: 8,
    lunge: 8,
    push: 2,
    pushTicks: 30,
    shake: 0.18,
    /** Hauling the bell back up (the punish). */
    recover: secs(0.8),
  },
  variants: {
    // The great bell: the bash body-high from the bell's face to 2 tiles from his centre.
    bell: { speed: 1.2, tollTrigger: 1.6, radius: 2, bashTrigger: 2.2, box: { x: 6, y: -30, w: 26, h: 30 }, lunge: 2.5, shield: 'full' },
    // The chain bell (reach 2.5): the swing comes over and down in front, out to 2.5 tiles.
    censer: { speed: 1.4, tollTrigger: 2, radius: 2.5, bashTrigger: 2.5, box: { x: 6, y: -34, w: 34, h: 34 }, lunge: 1.5, shield: 'side' },
  } satisfies Record<BellWardenVariant, Kit>,
} as const;

const HALF_W = 14 / 16;
/** His middle over his feet (tiles): the toll's centre. */
const MID = 1.1;
const CUE = 'enemy.bell-warden';
/** Nil's hurtbox (px, bottom-centre), for the shove: the bash only pushes him when its box overlaps him. */
const NIL: PxBox = { x: -5.5, y: -21, w: 11, h: 21 };

export type BellWardenStage = 'ready' | 'toll' | 'ring' | 'hum' | 'windup' | 'strike' | 'recover';

export interface BellWardenState {
  variant: BellWardenVariant;
  mem: Awareness;
  stage: BellWardenStage;
  t: number;
  cooldown: number;
  homeX: number;
  range: number;
  /** Ticks Nil has been behind him; ticks left of the block clip; ticks left of the daze he put on Nil. */
  behind: number;
  blocked: number;
  daze: number;
  /** This attack's shove given; the last attack (he alternates at close range). */
  pushed: boolean;
  last: 'toll' | 'bash' | null;
  walked: number;
}

const kitOf = (s: BellWardenState): Kit => BELL_WARDEN.variants[s.variant];
const clip = (s: BellWardenState, name: string): string => clipOf(s.variant, 'bell', name);
const lenOf = (windup: number): number => Math.max(windup, ACTORS.minWindup);
const over = (a: { x0: number; y0: number; x1: number; y1: number }, b: typeof a): boolean => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/** A presentational effect at the feet: `spades.bell-warden.<what>` (`.censer` for the censer). */
function fx(self: Actor<BellWardenState>, ctx: ActorContext, what: string, x = self.x, y = self.y): void {
  ctx.emit({ kind: 'vfx', id: `spades.bell-warden.${what}${self.state.variant === 'censer' ? '.censer' : ''}`, x, y, dir: self.facing });
}

function cue(self: Actor<BellWardenState>, ctx: ActorContext, what: string, dy = 1.2): void {
  ctx.emit({ kind: 'cue', id: `${CUE}.${what}${self.state.variant === 'censer' && (what === 'tell' || what === 'toll') ? '.censer' : ''}`, x: self.x, y: self.y - dy });
}

function enter(s: BellWardenState, stage: BellWardenStage): void {
  s.stage = stage;
  s.t = 0;
}

/** Distance (tiles) from his middle to Nil's. */
export function tollDistance(self: Actor<unknown>, ctx: ActorContext): number {
  const p = ctx.player;
  return Math.hypot(p.x - self.x, p.y - NIL_MID - (self.y - MID));
}

/** Is the bell off guard (raised to toll, or being hauled back; the censer's through its swing too)? */
const open = (s: BellWardenState): boolean =>
  s.stage === 'toll' || s.stage === 'ring' || s.stage === 'hum' || s.stage === 'recover' || (s.variant === 'censer' && s.stage === 'strike');

/**
 * Does the bell stop this hit? Only from the front, only while it guards, never the Maul; pogo, abilities and up-swings
 * land. The great bell stops side swings and shots; the censer's little bell side swings only.
 */
export function bellBlocks(self: Actor<BellWardenState>, hit: HitInfo): boolean {
  const s = self.state;
  if (hit.breaksShield || hit.source === 'pogo' || hit.source === 'ability' || hit.source === 'hazard') return false;
  if ((hit.fromX - self.x) * self.facing <= 0 || open(s)) return false;
  if (hit.source === 'melee') return hit.dir === 'side';
  return hit.source === 'projectile' && kitOf(s).shield === 'full';
}

/** The toll reaches Nil: shoved away from his middle and dazed (no damage). */
function toll(self: Actor<BellWardenState>, ctx: ActorContext): void {
  const s = self.state;
  const T = BELL_WARDEN.toll;
  const p = ctx.player;
  if (s.pushed || p.invulnerable || tollDistance(self, ctx) > kitOf(s).radius) return;
  s.pushed = true;
  const dir = p.x === self.x ? self.facing : p.x > self.x ? 1 : -1;
  ctx.push((dir * T.push * TICK_HZ) / T.pushTicks, 0, T.pushTicks);
  s.daze = T.daze;
  ctx.emit({ kind: 'cue', id: `${CUE}.daze`, x: p.x, y: p.y - 1.4 });
  fx(self, ctx, 'daze', p.x, p.y);
}

export const BELL_WARDEN_BRAIN: EnemyBrain<BellWardenState> = {
  init(self, ctx) {
    const p = propsOf(self)['patrol'];
    return {
      variant: variantOf(self, ctx, BELL_WARDEN_VARIANTS), mem: newAwareness(), stage: 'ready', t: 0, cooldown: 0, homeX: self.x,
      range: typeof p === 'number' && p > 0 ? p : BELL_WARDEN.patrolRange, behind: 0, blocked: 0, daze: 0, pushed: false, last: null, walked: 0,
    };
  },
  tick(self, ctx) {
    const s = self.state;
    const k = kitOf(s);
    const B = BELL_WARDEN;
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, B.aware, B.eye);
    if (aware && !wasAware) s.cooldown = Math.max(s.cooldown, B.notice);
    if (s.blocked > 0) s.blocked--;
    // The daze: Nil's feet held (a counter-push on his own motion, `slow.ts`), unless he has i-frames.
    if (s.daze > 0) {
      s.daze--;
      if (!ctx.player.invulnerable) slowNil(ctx, 1);
    }
    s.t++;
    switch (s.stage) {
      case 'toll': {
        const T = B.toll;
        self.vx = 0;
        self.anim = clip(s, 'toll');
        if (s.t === T.glintAt) fx(self, ctx, 'glint');
        if (s.t >= lenOf(T.windup)) {
          enter(s, 'ring');
          s.pushed = false;
          self.anim = clip(s, 'ring');
          cue(self, ctx, 'toll', 2);
          ctx.emit({ kind: 'shake', trauma: T.shake });
          fx(self, ctx, 'ring');
          toll(self, ctx);
        }
        return;
      }
      case 'ring':
        self.vx = 0;
        self.anim = clip(s, 'ring');
        if (s.t < B.toll.active) toll(self, ctx);
        if (s.t >= B.toll.ring) {
          // The toll is done: the token goes back (another heavy may start in his hum).
          release(self, ctx);
          enter(s, 'hum');
          self.anim = clip(s, 'hum');
        }
        return;
      case 'hum':
        self.vx = 0;
        self.anim = clip(s, 'hum');
        if (s.t % 24 === 12) fx(self, ctx, 'hum');
        if (s.t >= B.toll.recover) {
          enter(s, 'ready');
          s.cooldown = B.cooldown;
        }
        return;
      case 'windup': {
        const W = B.bash;
        self.vx = 0;
        self.anim = clip(s, 'windup');
        if (s.t === W.glintAt) fx(self, ctx, 'glint.bash');
        if (s.t >= lenOf(W.windup)) {
          enter(s, 'strike');
          s.pushed = false;
          self.anim = clip(s, 'attack');
          cue(self, ctx, 'attack');
          fx(self, ctx, 'swing');
        }
        return;
      }
      case 'strike': {
        const W = B.bash;
        self.anim = clip(s, 'attack');
        self.vx = s.t <= W.lunge && canStep(self, ctx, HALF_W, self.facing) ? self.facing * k.lunge : 0;
        if (s.t === W.hitFrom) {
          ctx.emit({ kind: 'shake', trauma: W.shake });
          cue(self, ctx, 'impact', 1);
          fx(self, ctx, 'strike');
        }
        if (s.t >= W.hitFrom && s.t < W.hitFrom + W.active) {
          const p = ctx.player;
          if (!s.pushed && !p.invulnerable && over(pxBoxToTiles(self.x, self.y, self.facing, k.box), pxBoxToTiles(p.x, p.y, 1, NIL))) {
            s.pushed = true;
            ctx.push((self.facing * W.push * TICK_HZ) / W.pushTicks, 0, W.pushTicks);
          }
          ctx.attackBox(self, k.box, 1);
        }
        if (s.t >= W.strike) {
          release(self, ctx);
          enter(s, 'recover');
          self.vx = 0;
          self.anim = clip(s, 'recover');
        }
        return;
      }
      case 'recover':
        self.vx = 0;
        self.anim = clip(s, 'recover');
        if (s.t === 24) fx(self, ctx, 'haul');
        if (s.t >= B.bash.recover) {
          enter(s, 'ready');
          s.cooldown = B.cooldown;
        }
        return;
      default:
        break;
    }
    // Ready: walk his post; aware, face Nil (slowly) and close behind the bell, then toll or bash in his turn.
    if (s.cooldown > 0) s.cooldown--;
    if (!aware) {
      s.behind = 0;
      patrol(self, ctx, { homeX: s.homeX, range: s.range }, HALF_W, k.speed);
    } else {
      if (dxToNil(self, ctx) * self.facing < -B.behind) {
        if (++s.behind >= B.turn) {
          self.facing = self.facing > 0 ? -1 : 1;
          s.behind = 0;
          fx(self, ctx, 'turn');
        }
      } else s.behind = 0;
      const ahead = dxToNil(self, ctx) * self.facing;
      const p = ctx.player;
      self.vx = ahead > B.keep + 0.15 && canStep(self, ctx, HALF_W, self.facing) ? self.facing * k.speed : 0;
      if (s.cooldown === 0 && self.onGround) {
        const near = tollDistance(self, ctx) <= k.tollTrigger;
        const flanked = ahead < -B.behind || self.y - p.y >= B.above;
        if (near && (flanked || s.last === 'bash') && claim(self, ctx, 'melee', lenOf(B.toll.windup) + B.toll.ring)) {
          self.vx = 0;
          s.last = 'toll';
          enter(s, 'toll');
          ctx.emit({ kind: 'glint', actor: self.uid });
          cue(self, ctx, 'tell', 2);
          fx(self, ctx, 'tell');
          self.anim = clip(s, 'toll');
          return;
        }
        const level = Math.abs(p.y - self.y) <= B.level;
        if (level && ahead > 0.2 && ahead <= k.bashTrigger && claim(self, ctx, 'melee', lenOf(B.bash.windup) + B.bash.strike)) {
          self.vx = 0;
          s.last = 'bash';
          enter(s, 'windup');
          ctx.emit({ kind: 'glint', actor: self.uid });
          ctx.emit({ kind: 'cue', id: `${CUE}.tell.bash`, x: self.x, y: self.y - 1.2 });
          fx(self, ctx, 'tell.bash');
          self.anim = clip(s, 'windup');
          return;
        }
      }
    }
    if (self.vx !== 0 && ++s.walked % B.stepEvery === 0) fx(self, ctx, 'step');
    self.anim = clip(s, s.blocked > 0 ? 'block' : self.vx !== 0 ? 'move' : 'idle');
  },
  onHit(self, hit, ctx) {
    const s = self.state;
    if (bellBlocks(self, hit)) {
      s.blocked = BELL_WARDEN.block;
      ctx.emit({ kind: 'cue', id: `${CUE}.block`, x: self.x + self.facing * 0.7, y: self.y - 1.3 });
      fx(self, ctx, 'clang');
      return 0;
    }
    // Struck from behind: he wheels round sooner. Committed: a hit never cancels a windup.
    if ((hit.fromX - self.x) * self.facing < 0) s.behind = Math.max(s.behind, BELL_WARDEN.turn - BELL_WARDEN.turnOnHit);
    return hit.damage;
  },
  onDeath(self, ctx) {
    self.anim = clip(self.state, 'death');
    self.state.daze = 0;
    release(self, ctx);
  },
};

export const BELL_WARDEN_DEF: EnemyDef<BellWardenState> = {
  id: 'bell-warden',
  name: 'Bell Warden',
  suit: 'S',
  role: 'warden',
  size: 'M',
  hp: 60,
  contactDamage: 1,
  gold: 2,
  hitbox: { x: -14, y: -36, w: 28, h: 36 },
  knockback: 0,
  threat: 3,
  brain: BELL_WARDEN_BRAIN,
  view: {
    // `assets/spades/grids/spades-bell-warden.grid.ts`: 96×64 frames, the soles on the bottom row, the body's centre on
    // the frame's centre column (the room around is the raised bell, the whirled chain and the bash). `…Censer` clips
    // are the censer (`onDeath` picks the death clip; `hurt` is gear-free). The rates fit the brain (120 Hz): the
    // raise's 8 frames reach the glint frame on tick 48 (`toll.glintAt`), the wind's 8 on tick 66 (`bash.glintAt`); the
    // ring's 4 inside its 18; the bash's 5 (the impact frame by `hitFrom`) inside its 18; the hum's 6 inside its 108,
    // the haul's 6 inside its 96; the block's 3 its 12; the death's 6 the 40; the walk's feet keep pace (1.2 / 1.4).
    sheet: 'spades-bell-warden',
    anims: {
      ...variantAnims('bell', BELL_WARDEN_VARIANTS, {
        idle: { frames: 4, fps: 4 },
        move: { frames: 6, fps: 7 },
        block: { frames: 3, fps: 30, loop: false },
        toll: { frames: 8, fps: (7 * TICK_HZ) / 48, loop: false },
        ring: { frames: 4, fps: (3 * TICK_HZ) / 15, loop: false },
        hum: { frames: 6, fps: (5 * TICK_HZ) / 100, loop: false },
        windup: { frames: 8, fps: (7 * TICK_HZ) / 66, loop: false },
        attack: { frames: 5, fps: 40, loop: false },
        recover: { frames: 6, fps: (5 * TICK_HZ) / 90, loop: false },
        death: { frames: 6, fps: 18, loop: false },
      }, { censer: { move: { frames: 6, fps: 8 } } }),
      hurt: { frames: 2, fps: 14, loop: false },
    },
    // The crimson eye points under the cowl (§12.7 accent).
    glow: { color: SPADES.ramps['crimson']![1]!, radius: 1 },
  },
};
