/**
 * Inkling (`inkling`, ♠ crawler S; progress/P3-SPADES.md's roster table): a fallen cherub (redrawn P3-SP-T10), a plump
 * grey-porcelain infant crouched on its hands, crimson eye points, stubby ink wings, a tilted tarnished halo. Light support for the heavy hitters (it never takes a reaping token). It gets about by
 * hops, and every hop is an attack (BIOME_KIT §5): a squash (≥ 54 ticks; its eye flares with the glint on the last
 * frame) → the hop, aimed at Nil's mark at the end of the squash (1.5 tiles toward him, every ≈ 0.8 s while aware;
 * short patrol hops with a rest between while not) → a splat on landing. Never off a ledge end or into a wall: a hop
 * that would land short of ground shortens, or becomes a hop in place. Contact 1. A hit in the squash spoils it.
 * **The twist:** it bursts into two `inklet`s when it dies (`inklet.ts`), unless it is a nest's hatchling
 * (`props.hatchling`), which just splats. Answer: hit it between hops, then mop up the two little ones. Pure.
 *
 * `hopper()` is the shared brain (the inklet, the winged cherub head, hops the same way).
 */
import type { Actor, ActorContext, EnemyBrain, EnemyDef } from '../../../schema/index.ts';
import { dxToNil, faceNil, newAwareness, sense, type Awareness } from '../../../sim/level/actorsKit.ts';
import { ACTORS, TICK_HZ } from '../../../sim/tuning.ts';
import { SPADES } from '../../palettes.ts';
import { REAPING } from './reaping.ts';
import { propsOf } from './variant.ts';

/** One hopper's numbers (ticks, tiles, tiles/s). */
export interface HopKit {
  /** Cue and vfx prefixes: `enemy.<id>.*`, `spades.<id>.*`. */
  readonly id: string;
  readonly aware: number;
  /** The squash (≥ 54) and the tick of it on which the eye flares (the clip's last frame). */
  readonly windup: number;
  readonly glintAt: number;
  /** Hop lengths (tiles): toward Nil, and on patrol. */
  readonly hop: number;
  readonly stroll: number;
  /** Launch speeds (tiles/s up): toward Nil, and on patrol. */
  readonly vy: number;
  readonly vyStroll: number;
  /** The landing splat, then the rest before the next squash (aware, unaware). */
  readonly land: number;
  readonly rest: number;
  readonly restIdle: number;
  readonly patrolRange: number;
  /** Half the body's width (tiles) for the ledge and wall checks. */
  readonly halfW: number;
  /** After a spoiled squash. */
  readonly spoil: number;
}

/** Starting values (P3-SP-T03). The code owns them from here on; tuning goes in the progress file. */
export const INKLING: HopKit = {
  id: 'inkling', aware: REAPING.awareCrawler, windup: 56, glintAt: 52, hop: 1.5, stroll: 0.75, vy: 7.5, vyStroll: 5,
  land: 10, rest: 0, restIdle: 70, patrolRange: 2.5, halfW: 7 / 16, spoil: 40,
};

export type HopStage = 'born' | 'rest' | 'squash' | 'air' | 'land';

export interface HopState {
  mem: Awareness;
  stage: HopStage;
  t: number;
  /** Ticks of rest left before the next squash. */
  wait: number;
  homeX: number;
  /** Was this squash aimed at Nil (aware) or a patrol hop? */
  hunting: boolean;
}

const airtime = (vy: number): number => (2 * vy) / ACTORS.gravity;

/** Can a hop of `d` tiles along `dir` land on ground at this height, with no wall in the way? */
function clearHop(self: Actor<unknown>, ctx: ActorContext, k: HopKit, dir: 1 | -1, d: number): boolean {
  const feet = Math.floor(self.y + 0.05);
  for (let s = 0.2; s <= d + k.halfW + 1e-6; s += 0.2) {
    const tx = Math.floor(self.x + dir * s);
    if (ctx.solid(tx, Math.floor(self.y - 0.4)) || ctx.solid(tx, Math.floor(self.y - 1.1))) return false;
  }
  const land = self.x + dir * d;
  return ctx.ground(Math.floor(land), feet) && ctx.ground(Math.floor(land + dir * k.halfW), feet) && ctx.ground(Math.floor(land - dir * k.halfW), feet);
}

/** The longest safe hop of up to `want` tiles along `dir` (0: a hop in place). */
function safeHop(self: Actor<unknown>, ctx: ActorContext, k: HopKit, dir: 1 | -1, want: number): number {
  for (const f of [1, 0.66, 0.33]) if (clearHop(self, ctx, k, dir, want * f)) return want * f;
  return 0;
}

function enter(s: HopState, stage: HopStage): void {
  s.stage = stage;
  s.t = 0;
}

/** The hopping brain over a kit; `onDeath` adds the split (the Inkling's). */
export function hopper(k: HopKit, onDeath?: (self: Actor<HopState>, ctx: ActorContext) => void): EnemyBrain<HopState> {
  const cue = `enemy.${k.id}`;
  const fx = (self: Actor<HopState>, ctx: ActorContext, what: string): void =>
    ctx.emit({ kind: 'vfx', id: `spades.${k.id}.${what}`, x: self.x, y: self.y, dir: self.facing });
  return {
    init(self) {
      const born = propsOf(self)['born'] === true || self.defId === 'inklet';
      if (born) self.vy = -4;
      return { mem: newAwareness(), stage: born ? 'born' : 'rest', t: 0, wait: born ? 0 : 30, homeX: self.x, hunting: false };
    },
    tick(self, ctx) {
      const s = self.state;
      const aware = sense(self, s.mem, ctx, k.aware, 0.4);
      s.t++;
      switch (s.stage) {
        case 'born':
          self.anim = 'land';
          if (s.t > 2 && self.onGround) self.vx = 0;
          if (s.t >= 30 && self.onGround) enter(s, 'rest');
          return;
        case 'squash':
          self.vx = 0;
          self.anim = 'windup';
          if (s.t === k.glintAt) fx(self, ctx, 'glint');
          if (s.t >= k.windup) {
            // Aim at Nil's mark at the end of the tell (BIOME_KIT §5); a patrol hop keeps its heading.
            let want = k.stroll;
            if (s.hunting) {
              faceNil(self, ctx);
              want = Math.min(k.hop, Math.max(0.5, Math.abs(dxToNil(self, ctx))));
            }
            const d = safeHop(self, ctx, k, self.facing, want);
            const vy = s.hunting ? k.vy : k.vyStroll;
            enter(s, 'air');
            self.vy = -vy;
            self.vx = (self.facing * d) / airtime(vy);
            self.anim = 'attack';
            ctx.emit({ kind: 'cue', id: `${cue}.attack`, x: self.x, y: self.y - 0.4 });
            fx(self, ctx, 'hop');
          }
          return;
        case 'air':
          self.anim = 'attack';
          if (s.t > 2 && self.onGround) {
            self.vx = 0;
            enter(s, 'land');
            self.anim = 'land';
            ctx.emit({ kind: 'cue', id: `${cue}.impact`, x: self.x, y: self.y - 0.2 });
            fx(self, ctx, 'land');
          } else if (s.t > TICK_HZ * 3) {
            enter(s, 'land');
          }
          return;
        case 'land':
          self.vx = 0;
          self.anim = 'land';
          if (s.t >= k.land) {
            enter(s, 'rest');
            s.wait = aware ? k.rest : k.restIdle;
          }
          return;
        default:
          break;
      }
      // Rest: wobble in place, then squash for the next hop (at Nil while aware, along the patrol otherwise).
      self.vx = 0;
      self.anim = 'idle';
      if (aware) faceNil(self, ctx);
      if (s.wait > 0) {
        s.wait--;
        return;
      }
      if (!self.onGround) return;
      s.hunting = aware;
      if (!aware) {
        const out = (self.x - s.homeX) * self.facing >= k.patrolRange;
        if (out || safeHop(self, ctx, k, self.facing, k.stroll) === 0) self.facing = self.facing > 0 ? -1 : 1;
      }
      enter(s, 'squash');
      self.anim = 'windup';
      ctx.emit({ kind: 'glint', actor: self.uid });
      if (aware) ctx.emit({ kind: 'cue', id: `${cue}.tell`, x: self.x, y: self.y - 0.5 });
    },
    onHit(self, hit) {
      const s = self.state;
      // A hit in the squash spoils the hop (a light foe).
      if (s.stage === 'squash') {
        enter(s, 'rest');
        s.wait = k.spoil;
      }
      return hit.damage;
    },
    onDeath(self, ctx) {
      self.vx = 0;
      onDeath?.(self, ctx);
    },
  };
}

/** The split: two inklets a little apart (each where there is room), unless this is a nest's hatchling. */
function split(self: Actor<HopState>, ctx: ActorContext): void {
  if (propsOf(self)['hatchling'] === true) return;
  for (const d of [-0.35, 0.35]) {
    const x = self.x + d;
    ctx.spawn('inklet', ctx.solid(Math.floor(x), Math.floor(self.y - 0.3)) ? self.x : x, self.y);
  }
  ctx.emit({ kind: 'vfx', id: 'spades.inkling.split', x: self.x, y: self.y, dir: self.facing });
  ctx.emit({ kind: 'cue', id: 'enemy.inkling.split', x: self.x, y: self.y - 0.4 });
}

export const INKLING_BRAIN: EnemyBrain<HopState> = hopper(INKLING, split);

/**
 * The blot's clips (both sheets share the names; the rates fit the brain at 120 Hz): the squash's 8 frames span its
 * ticks with the eye-flare frame from `glintAt`; the hop's 4 its ≈ 30 airborne ticks; the splat's 4 its `land`
 * ticks; the death's 6 the framework's 40.
 */
export const blotAnims = (k: HopKit): EnemyDef['view']['anims'] => ({
  idle: { frames: 6, fps: 8 },
  move: { frames: 4, fps: 10 },
  windup: { frames: 8, fps: (7 * TICK_HZ) / k.glintAt, loop: false },
  attack: { frames: 4, fps: (3 * TICK_HZ) / (airtime(k.vy) * TICK_HZ * 0.8), loop: false },
  land: { frames: 4, fps: (3 * TICK_HZ) / k.land, loop: false },
  hurt: { frames: 2, fps: 12, loop: false },
  death: { frames: 6, fps: 16, loop: false },
});

export const INKLING_DEF: EnemyDef<HopState> = {
  id: 'inkling',
  name: 'Inkling',
  suit: 'S',
  role: 'crawler',
  size: 'S',
  hp: 20,
  contactDamage: 1,
  gold: 1,
  hitbox: { x: -7, y: -12, w: 14, h: 12 },
  knockback: 1,
  threat: 1,
  brain: INKLING_BRAIN,
  view: {
    // `assets/spades/grids/spades-inkling.grid.ts`: 24×24 frames, the feet on the bottom row, the blot on the centre
    // column; squash and stretch on every hop.
    sheet: 'spades-inkling',
    anims: blotAnims(INKLING),
    // The crimson eye (§12.7 accent).
    glow: { color: SPADES.ramps['crimson']![1]!, radius: 1 },
  },
};
