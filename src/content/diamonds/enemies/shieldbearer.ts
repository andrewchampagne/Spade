/**
 * Shieldbearer (`shieldbearer`, ♦ warden, rank 6; DESIGN_BIBLE §13.4, the variant table in progress/P3-DIAMONDS.md): a
 * man-at-arms behind his shield. He patrols his post; with Nil in sight within 13 tiles (the Weald's band, T27:
 * `warband.ts`) he faces him and **advances** briskly behind the shield, dropping off a ledge to reach a lower Nil;
 * each attack waits for a warband token. He is slow to turn: Nil must stay behind him for a beat before he wheels
 * round (a hit from behind turns him sooner). **Twist: the shield blocks hits from the front** (the weapon clangs
 * off); **the answer:** pogo his helm, hit him from behind, or Maul him (`breaksShield` lands through it). A hit that
 * lands during his windup spoils the attack. Contact 1.
 * Per-spawn variants (the user, 2026-12-06: "slight differences in both appearance and functionality"):
 *   - `tower`: azure tabard, a tower shield from helm to ankle; advances 2.0 tiles/s (T27; the bible's 1.2). **Bash:** with Nil within
 *     1.8 tiles ahead, a 0.6 s brace (the lozenge glints, a grunt and a scrape) → the shield driven forward: 1 heart
 *     and a shove of 2.5 tiles (`ctx.push`) on a body-high box (a crouch doesn't save you: back off or jump him).
 *     The tower blocks every frontal swing (side and up) and frontal shots, even mid-bash; he turns after 0.35 s.
 *   - `pike`: gold tabard, a crimson kite shield and a pike; advances 1.8 tiles/s (T27). **Thrust:** with Nil within
 *     3.2 tiles ahead, a 0.6 s draw (the pike levelled and drawn back, its point glints) → a thrust at chest height
 *     reaching 2.5 tiles past his body (1 heart; a crouch ducks it). The kite covers less: it stops a frontal side
 *     swing only (an up-swing over it or a shot lands), and he swings it aside to thrust, so from the thrust to the
 *     end of its recovery he is open from the front too. He turns after 0.25 s.
 * Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef, HitInfo, PxBox } from '../../../schema/index.ts';
import {
  canStep, dxToNil, interrupt, newAwareness, newCycle, patrol, sense, startWindup, stepCycle,
  type AttackCycle, type Awareness, type CycleTiming,
} from '../../../sim/level/actorsKit.ts';
import { ACTORS, FEEL, secs } from '../../../sim/tuning.ts';
import { DIAMONDS } from '../../palettes.ts';
import { clipOf, propsOf, variantAnims, variantOf } from './variant.ts';
import { canDrop, claim, release, WEALD } from './warband.ts';

export const SHIELDBEARER_VARIANTS = ['tower', 'pike'] as const;
export type ShieldbearerVariant = (typeof SHIELDBEARER_VARIANTS)[number];

interface Kit {
  /** Advance and patrol speed (tiles/s). */
  readonly speed: number;
  readonly windup: number;
  /** Ticks the attack's box is live. */
  readonly active: number;
  readonly recover: number;
  /** The attack's box (px, facing right, from the feet). */
  readonly box: PxBox;
  /** It starts the windup when Nil's centre is this far ahead or nearer (tiles). */
  readonly trigger: number;
  /** A step into the attack (tiles/s, the first ticks of the active stage). */
  readonly lunge: number;
  /** The shove on Nil (tiles, ticks), or none. */
  readonly shove: { readonly tiles: number; readonly ticks: number } | null;
  /** Ticks Nil must stay behind him before he turns. */
  readonly turn: number;
}

/** §13.4 and the variant table (ticks, tiles, tiles/s); BIOME_KIT §5 fills the rest. The code owns them from here on. */
export const SHIELDBEARER = {
  aware: WEALD.aware,
  /** Patrol reach either side of his post (a `patrol` prop overrides); he patrols at 0.8 × his advance. */
  patrolRange: 3,
  patrolScale: 0.8,
  /** Nil's feet must be within this of his own (tiles) for an attack. */
  level: 1.5,
  cooldown: WEALD.cooldown,
  notice: secs(0.25),
  /** A hit that lands during the windup spoils it. */
  interruptCooldown: secs(1),
  /** A hit from behind turns him this soon (ticks), whatever his turn. */
  turnOnHit: secs(0.15),
  /** The block clip after a blocked hit (ticks). */
  block: 12,
  variants: {
    // The bash: a body-high box from the shield's face (15 px) a tile out; shove 2.5 tiles over 0.3 s.
    tower: {
      speed: 2.0, windup: secs(0.6), active: 14, recover: secs(0.45), box: { x: 8, y: -34, w: 24, h: 34 }, trigger: 1.8,
      lunge: 3, shove: { tiles: 2.5, ticks: secs(0.3) }, turn: secs(0.35),
    },
    // The thrust: chest-high (15–21 px over the feet: a 12.8-px crouch ducks it), reaching 2.5 tiles past his 15-px half.
    pike: {
      speed: 1.8, windup: secs(0.6), active: 16, recover: secs(0.4), box: { x: 10, y: -21, w: 45, h: 6 }, trigger: 3.2,
      lunge: 1.5, shove: null, turn: secs(0.25),
    },
  } satisfies Record<ShieldbearerVariant, Kit>,
} as const;

const HALF_W = 15 / 16;
const CUE = 'enemy.shieldbearer';

export interface ShieldbearerState {
  variant: ShieldbearerVariant;
  mem: Awareness;
  cyc: AttackCycle;
  homeX: number;
  range: number;
  /** Ticks Nil has been behind him. */
  behind: number;
  /** Ticks left of the block clip. */
  blocked: number;
  /** The shove already landed in this attack. */
  shoved: boolean;
}

const kitOf = (s: ShieldbearerState): Kit => SHIELDBEARER.variants[s.variant];
const timing = (k: Kit): CycleTiming => ({ windup: k.windup, active: k.active, recover: k.recover, cooldown: SHIELDBEARER.cooldown });
const clip = (s: ShieldbearerState, name: string): string => clipOf(s.variant, 'tower', name);

/** Is Nil's (standing) hurtbox inside `box` (px, relative to the actor)? */
function nilInBox(self: Actor<unknown>, ctx: ActorContext, box: PxBox): boolean {
  const p = ctx.player;
  const x0 = self.facing > 0 ? self.x + box.x / 16 : self.x - (box.x + box.w) / 16;
  const x1 = x0 + box.w / 16;
  const y0 = self.y + box.y / 16;
  const y1 = y0 + box.h / 16;
  return p.x + FEEL.hitboxW / 2 > x0 && p.x - FEEL.hitboxW / 2 < x1 && p.y > y0 && p.y - FEEL.hitboxH < y1;
}

/**
 * Does the shield stop this hit? Only from the front and never the Maul; pogo always lands. The tower stops side and
 * up swings and shots; the kite only side swings, and not while it is swung aside (the thrust and its recovery).
 */
export function shieldBlocks(self: Actor<ShieldbearerState>, hit: HitInfo): boolean {
  const s = self.state;
  if (hit.breaksShield || hit.source === 'pogo' || hit.source === 'ability' || hit.source === 'hazard') return false;
  if ((hit.fromX - self.x) * self.facing <= 0) return false;
  if (s.variant === 'tower') return hit.source === 'projectile' || (hit.source === 'melee' && hit.dir !== 'down');
  if (s.cyc.stage === 'active' || s.cyc.stage === 'recover') return false;
  return hit.source === 'melee' && hit.dir === 'side';
}

export const SHIELDBEARER_BRAIN: EnemyBrain<ShieldbearerState> = {
  init(self, ctx) {
    const p = propsOf(self)['patrol'];
    const range = typeof p === 'number' && p > 0 ? p : SHIELDBEARER.patrolRange;
    return { variant: variantOf(self, ctx, SHIELDBEARER_VARIANTS), mem: newAwareness(), cyc: newCycle(0), homeX: self.x, range, behind: 0, blocked: 0, shoved: false };
  },
  tick(self, ctx) {
    const s = self.state;
    const k = kitOf(s);
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, SHIELDBEARER.aware, 2);
    if (aware && !wasAware) s.cyc.cooldown = Math.max(s.cyc.cooldown, SHIELDBEARER.notice);
    if (s.blocked > 0) s.blocked--;
    if (stepCycle(s.cyc, timing(k)) === 'fire') {
      s.shoved = false;
      ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: self.x + self.facing, y: self.y - 1.2 });
      ctx.emit({ kind: 'vfx', id: `diamonds.shieldbearer.${s.variant === 'pike' ? 'thrust' : 'bash'}`, x: self.x, y: self.y, dir: self.facing });
    }
    const st = s.cyc.stage;
    if (st === 'windup') {
      self.vx = 0;
      self.anim = clip(s, 'windup');
      return;
    }
    if (st === 'active') {
      ctx.attackBox(self, k.box, 1);
      if (k.shove && !s.shoved && nilInBox(self, ctx, k.box)) {
        // The shove: Nil is driven back `tiles` over `ticks` (BIOME_KIT §4's push rule), hurt or not.
        s.shoved = true;
        ctx.push((self.facing * k.shove.tiles) / (k.shove.ticks / 120), 0, k.shove.ticks);
        ctx.emit({ kind: 'cue', id: `${CUE}.impact`, x: self.x + self.facing * 1.4, y: self.y - 1 });
      }
      self.vx = s.cyc.t < 8 && canStep(self, ctx, HALF_W, self.facing) ? self.facing * k.lunge : 0;
      self.anim = clip(s, 'attack');
      return;
    }
    if (st === 'recover') {
      self.vx = 0;
      self.anim = clip(s, 'recover');
      return;
    }
    if (!aware) {
      s.behind = 0;
      patrol(self, ctx, { homeX: s.homeX, range: s.range }, HALF_W, k.speed * SHIELDBEARER.patrolScale);
      self.anim = clip(s, s.blocked > 0 ? 'block' : self.vx !== 0 ? 'move' : 'idle');
      return;
    }
    // Slow to turn: Nil must stay behind him for a beat.
    const ahead = dxToNil(self, ctx) * self.facing;
    if (ahead < -0.25) {
      if (++s.behind >= k.turn) {
        self.facing = self.facing > 0 ? -1 : 1;
        s.behind = 0;
      }
    } else s.behind = 0;
    const level = Math.abs(ctx.player.y - self.y) <= SHIELDBEARER.level;
    const inReach = level && ahead > -0.25 && ahead <= k.trigger;
    const go = canStep(self, ctx, HALF_W, self.facing) || canDrop(self, ctx, HALF_W, self.facing);
    self.vx = ahead > k.trigger * 0.85 && go ? self.facing * k.speed : 0;
    self.anim = clip(s, s.blocked > 0 ? 'block' : self.vx !== 0 ? 'move' : 'idle');
    if (s.cyc.cooldown === 0 && inReach && self.onGround && claim(self, ctx, 'melee', Math.max(k.windup, ACTORS.minWindup) + k.active)) {
      self.vx = 0;
      startWindup(s.cyc, self, ctx, CUE);
      self.anim = clip(s, 'windup');
    }
  },
  onHit(self, hit, ctx) {
    const s = self.state;
    if (shieldBlocks(self, hit)) {
      s.blocked = SHIELDBEARER.block;
      ctx.emit({ kind: 'cue', id: `${CUE}.block`, x: self.x + self.facing * 0.8, y: self.y - 1.2 });
      return 0;
    }
    if ((hit.fromX - self.x) * self.facing < 0) s.behind = Math.max(s.behind, kitOf(s).turn - SHIELDBEARER.turnOnHit);
    if (s.cyc.stage === 'windup') {
      interrupt(s.cyc, SHIELDBEARER.interruptCooldown);
      release(self, ctx);
    }
    return hit.damage;
  },
  onDeath(self, ctx) {
    self.anim = clip(self.state, 'death');
    release(self, ctx);
  },
};

export const SHIELDBEARER_DEF: EnemyDef<ShieldbearerState> = {
  id: 'shieldbearer',
  name: 'Shieldbearer',
  suit: 'D',
  role: 'warden',
  size: 'M',
  hp: 60,
  contactDamage: 1,
  gold: 1,
  hitbox: { x: -15, y: -38, w: 30, h: 38 },
  knockback: 0.4,
  pogo: true,
  threat: 3,
  brain: SHIELDBEARER_BRAIN,
  view: {
    // `assets/diamonds/grids/diamonds-shieldbearer.grid.ts` (P3-DI-T28, on the animation kit): 80×44 frames, the soles on
    // the bottom row, the body's centre on column 22 (18 px behind the frame's centre: the room in front is the pike's).
    // `…Pike` clips are the pike variant (`onDeath` picks the death clip; `hurt` is gear-free). The rates fit the brain
    // (120 Hz): the windup's 9 frames span its 72 ticks (the glint frame from tick 64), the drive's 4 its 14 / 16 live
    // ticks, the recovery's 6 its 54 / 48, the block's 3 its 12, the death's 6 the 40; the march's feet keep pace
    // with the advance (2.0 / 1.8 tiles/s).
    sheet: 'diamonds-shieldbearer',
    origin: { x: 18, y: 0 },
    anims: {
      ...variantAnims('tower', SHIELDBEARER_VARIANTS, {
        idle: { frames: 6, fps: 6 },
        move: { frames: 8, fps: 18 },
        windup: { frames: 9, fps: 15, loop: false },
        attack: { frames: 4, fps: 30, loop: false },
        recover: { frames: 6, fps: 15, loop: false },
        block: { frames: 3, fps: 30, loop: false },
        death: { frames: 6, fps: 18, loop: false },
      }, { pike: { move: { frames: 8, fps: 17 } } }),
      hurt: { frames: 3, fps: 24, loop: false },
    },
    // The bascinet's polished crown catches the torchlight: the pogo target (§12.7 accent).
    glow: { color: DIAMONDS.ramps['steel']![4]!, radius: 1 },
  },
};
