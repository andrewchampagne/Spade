/**
 * Ballista (`ballista`, ♦ sentinel, rank 5; DESIGN_BIBLE §13.4, the variant table in progress/P3-DIAMONDS.md): a
 * siege crossbow on a wheeled carriage, worked by a crewman at its windlass (a man in a quilted gambeson, P3-DI-T28). It never moves; with Nil in sight within 13 tiles it swivels to face him and,
 * every 2.6 s (the Weald's tempo, T27; the bible's 3.5), **cranks** (the windlass turns, the string comes back, a bolt drops into the groove: a glint on its
 * head and the ratchet's clatter) → looses a **flat, heavy bolt** at 20 tiles/s (the sword can't cut it: jump it).
 * **Twist: a bolt that reaches a wall sticks in it as a one-way ledge** (`ctx.setTile(…, '=', ticks)`): the shaft
 * juts back out of the wall toward the ballista, so its fire builds a stair you can climb, for a moment. A bolt that
 * hits Nil (or runs out of life) never reaches a wall: no ledge. The brain flies a twin of each bolt alongside the
 * real projectile (the same flat steps, the same wall test) to know where and when it lands. Contact 1.
 * Per-spawn variants (the user, 2026-12-06: "like changing the projectiles"):
 *   - `ballista`: an oak frame; crank 1.0 s → one oak bolt 12 px up (a jump clears it); it sticks 3 s as a
 *     2-tile ledge.
 *   - `repeater`: an iron-bound black frame with a twin rack (a second stock on posts above the first); crank 1.2 s →
 *     two iron bolts 0.25 s apart, each sticking 2 s: **the upper rack first** (28 px up: it passes over a standing
 *     Nil), then the lower one (12 px: jump it): the ledges make a two-step stair (upper 1 tile, lower 2 tiles out).
 * Answer: read the crank, jump the low bolt, climb its ledge while it lasts, and close in between volleys. Pure.
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef } from '../../../schema/index.ts';
import { faceNil, newAwareness, newCycle, sense, startWindup, stepCycle, type AttackCycle, type Awareness, type CycleTiming } from '../../../sim/level/actorsKit.ts';
import { FEEL, secs, TICK_HZ } from '../../../sim/tuning.ts';
import { DIAMONDS } from '../../palettes.ts';
import { WEALD } from './warband.ts';
import { clipOf, variantAnims, variantOf } from './variant.ts';

export const BALLISTA_VARIANTS = ['ballista', 'repeater'] as const;
export type BallistaVariant = (typeof BALLISTA_VARIANTS)[number];

/** One rack's shot: its height over the feet (px), the ledge it leaves (tiles back from the wall). */
interface Rack {
  readonly y: number;
  readonly ledge: number;
}

interface Kit {
  readonly windup: number;
  /** Ticks between the racks' loosings. */
  readonly spacing: number;
  /** Racks in firing order. */
  readonly racks: readonly Rack[];
  /** How long a stuck bolt stays a ledge (ticks). */
  readonly stick: number;
  /** The projectile's sprite base (`-r`/`-l` by direction). */
  readonly sprite: string;
}

/** §13.4 and the variant table (ticks, tiles, tiles/s); BIOME_KIT §5 fills the rest. The code owns them from here on. */
export const BALLISTA = {
  /** §13.4's "every 3.5 s", quickened for the Weald (T27): crank, loose, recovery and cooldown add up to this. */
  period: secs(2.6),
  /** §13.4: 20 tiles/s, flat. */
  speed: 20,
  radius: 3,
  damage: 1,
  life: secs(3),
  /** The bolt leaves the stock's mouth this far in front of the body's centre (px). */
  mouth: 16,
  /** The loose clip, then the recovery (string slack, the groove empty). */
  loose: 10,
  recover: secs(0.5),
  /** A beat after it first notices Nil before the first crank. */
  notice: secs(0.3),
  /** It swivels to Nil during the first part of the crank, then holds its aim. */
  lockAt: 0.6,
  /**
   * Presentational: the windup tick on which the view's glint frame shows (its last; the def's fps), when the brain
   * emits the glint's sparkle on the first rack's bolt tip.
   */
  glintAt: { ballista: 113, repeater: 138 } satisfies Record<BallistaVariant, number>,
  variants: {
    ballista: { windup: secs(1.0), spacing: 0, racks: [{ y: 12, ledge: 2 }], stick: secs(3), sprite: 'diamonds-ballista-bolt' },
    // The upper rack first (28 px: over a standing Nil's 21-px hurtbox), the lower one 0.25 s later (12 px: jump it).
    repeater: { windup: secs(1.2), spacing: secs(0.25), racks: [{ y: 28, ledge: 1 }, { y: 12, ledge: 2 }], stick: secs(2), sprite: 'diamonds-repeater-bolt' },
  } satisfies Record<BallistaVariant, Kit>,
} as const;

const CUE = 'enemy.ballista';
const DT = 1 / TICK_HZ;

/** A bolt in flight, flown alongside the real projectile to find where it lands. */
export interface BoltTwin {
  x: number;
  y: number;
  vx: number;
  /** The tick it was loosed on, and the flat steps flown so far (-1 once it has landed or gone). */
  t0: number;
  age: number;
  /** Ledge length (tiles) and how long it lasts (ticks). */
  ledge: number;
  stick: number;
}

export interface BallistaState {
  variant: BallistaVariant;
  mem: Awareness;
  cyc: AttackCycle;
  /** Racks loosed in this volley. */
  shot: number;
  bolts: BoltTwin[];
}

const kitOf = (s: BallistaState): Kit => BALLISTA.variants[s.variant];
const active = (k: Kit): number => BALLISTA.loose + (k.racks.length - 1) * k.spacing;
const timing = (k: Kit): CycleTiming => ({ windup: k.windup, active: active(k), recover: BALLISTA.recover, cooldown: BALLISTA.period - k.windup - active(k) - BALLISTA.recover });
const clip = (s: BallistaState, name: string): string => clipOf(s.variant, 'ballista', name);

/** Nil's standing hurtbox (the projectile's own test is the real one; a crouch only matters under the high rack). */
function touchesNil(ctx: ActorContext, x: number, y: number): boolean {
  const p = ctx.player;
  if (p.invulnerable) return false;
  const r = BALLISTA.radius / 16;
  return x + r > p.x - FEEL.hitboxW / 2 && x - r < p.x + FEEL.hitboxW / 2 && y + r > p.y - FEEL.hitboxH && y - r < p.y;
}

/** Sticks a bolt in the wall at column `wx`, row `ty`: the shaft juts back toward where it came from. */
function stick(ctx: ActorContext, b: BoltTwin, wx: number, ty: number): void {
  const back = b.vx > 0 ? -1 : 1;
  for (let i = 1; i <= b.ledge; i++) {
    const tx = wx + back * i;
    if (ctx.solid(tx, ty)) break;
    ctx.setTile(tx, ty, '=', b.stick);
  }
  ctx.emit({ kind: 'cue', id: `${CUE}.stick`, x: wx + (back > 0 ? 1 : 0), y: ty + 0.5 });
  ctx.emit({ kind: 'shake', trauma: 0.12 });
}

/**
 * Flies every bolt twin up to this tick, one flat step per tick since its loosing (the projectile's own order: move,
 * wall, then Nil), so a stagger that skips the brain's ticks only delays the ledge, never moves it.
 */
function flyBolts(s: BallistaState, ctx: ActorContext): void {
  for (const b of s.bolts) {
    while (b.age >= 0 && b.age < ctx.tick - b.t0 + 1) {
      b.age++;
      const nx = b.x + b.vx * DT;
      if (ctx.solid(Math.floor(nx), Math.floor(b.y))) {
        stick(ctx, b, Math.floor(nx), Math.floor(b.y));
        b.age = -1;
        break;
      }
      b.x = nx;
      if (touchesNil(ctx, b.x, b.y) || b.age >= BALLISTA.life) b.age = -1;
    }
  }
  s.bolts = s.bolts.filter((b) => b.age >= 0);
}

/** Looses rack `i` of the volley. */
function loose(self: Actor<BallistaState>, ctx: ActorContext, i: number): void {
  const s = self.state;
  const k = kitOf(s);
  const rack = k.racks[i]!;
  const x = self.x + (self.facing * BALLISTA.mouth) / 16;
  const y = self.y - rack.y / 16;
  const vx = self.facing * BALLISTA.speed;
  ctx.shoot({
    sprite: `${k.sprite}-${vx >= 0 ? 'r' : 'l'}`, x, y, vx, vy: 0, damage: BALLISTA.damage, radius: BALLISTA.radius,
    life: BALLISTA.life, gravity: 0, heavy: true,
  });
  s.bolts.push({ x, y, vx, t0: ctx.tick, age: 0, ledge: rack.ledge, stick: k.stick });
  ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x, y });
  // Presentational: the release (twang, slap, dust, splinters) at the engine, per variant and rack (`fx/ballista.view.ts`).
  ctx.emit({ kind: 'vfx', id: `diamonds.${s.variant}.loose${i > 0 || k.racks.length === 1 ? '' : 'High'}`, x: self.x, y: self.y, dir: self.facing });
}

export const BALLISTA_BRAIN: EnemyBrain<BallistaState> = {
  init(self, ctx) {
    return { variant: variantOf(self, ctx, BALLISTA_VARIANTS), mem: newAwareness(), cyc: newCycle(0), shot: 0, bolts: [] };
  },
  tick(self, ctx) {
    const s = self.state;
    const k = kitOf(s);
    self.vx = 0;
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, WEALD.aware, 0.9);
    if (aware && !wasAware) s.cyc.cooldown = Math.max(s.cyc.cooldown, BALLISTA.notice);
    if (stepCycle(s.cyc, timing(k)) === 'fire') {
      s.shot = 0;
      loose(self, ctx, s.shot++);
    } else if (s.cyc.stage === 'active' && s.shot < k.racks.length && s.cyc.t === s.shot * k.spacing) loose(self, ctx, s.shot++);
    // Every bolt this ballista loosed this tick or before flies one step (this tick's projectile step follows).
    flyBolts(s, ctx);
    const st = s.cyc.stage;
    if (st === 'windup') {
      if (s.cyc.t < k.windup * BALLISTA.lockAt) faceNil(self, ctx);
      self.anim = clip(s, 'windup');
      if (s.cyc.t === BALLISTA.glintAt[s.variant]) ctx.emit({ kind: 'vfx', id: 'diamonds.ballista.glint', x: self.x + (self.facing * BALLISTA.mouth) / 16, y: self.y - k.racks[0]!.y / 16, dir: self.facing });
      return;
    }
    if (st === 'active' || st === 'recover') {
      self.anim = clip(s, st === 'active' ? 'attack' : 'recover');
      return;
    }
    self.anim = clip(s, 'idle');
    if (!aware) return;
    faceNil(self, ctx);
    if (s.cyc.cooldown === 0 && self.onGround) {
      startWindup(s.cyc, self, ctx, CUE);
      self.anim = clip(s, 'windup');
    }
  },
  onDeath(self) {
    self.anim = clip(self.state, 'death');
  },
};

export const BALLISTA_DEF: EnemyDef<BallistaState> = {
  id: 'ballista',
  name: 'Ballista',
  suit: 'D',
  role: 'sentinel',
  size: 'M',
  hp: 40,
  contactDamage: 1,
  gold: 1,
  hitbox: { x: -16, y: -24, w: 32, h: 24 },
  // A siege engine on its carriage: hits don't shove it.
  knockback: 0,
  pogo: true,
  threat: 2.5,
  brain: BALLISTA_BRAIN,
  view: {
    // `assets/diamonds/grids/diamonds-ballista.grid.ts` (P3-DI-T28, on the animation kit, with its crewman): 64×44
    // frames, the wheels on the bottom row, the body centred. `…Repeater` clips are the twin-rack variant (`onDeath`
    // picks the death clip). The rates fit the brain (120 Hz): the windup's 9 frames span the crank (the glint frame
    // from tick 113 of 120 / 138 of 144, `glintAt`); the ballista's loose 3 frames in its 10 live ticks, the repeater's
    // 4 in its 40 (its last, the lower rack's shot, at tick 30 = `spacing`); the recovery's 6 its 60, the death's 6 the 40.
    // Shots: `proj-diamonds-{ballista,repeater}-bolt-{r,l}`.
    sheet: 'diamonds-ballista',
    anims: variantAnims(
      'ballista',
      BALLISTA_VARIANTS,
      {
        idle: { frames: 6, fps: 5 },
        move: { frames: 6, fps: 5 },
        windup: { frames: 9, fps: 8.5, loop: false },
        attack: { frames: 3, fps: 30, loop: false },
        recover: { frames: 6, fps: 12, loop: false },
        hurt: { frames: 1, fps: 1 },
        death: { frames: 6, fps: 18, loop: false },
      },
      { repeater: { windup: { frames: 9, fps: 7, loop: false }, attack: { frames: 4, fps: 12, loop: false } } },
    ),
    // The bolt's steel head catches the torchlight (§12.7 accent).
    glow: { color: DIAMONDS.ramps['steel']![4]!, radius: 1 },
  },
};
