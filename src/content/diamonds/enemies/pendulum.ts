/**
 * Pendulum Axe (`pendulum`, ♦ hazard; DESIGN_BIBLE §12.4, docs/BIOME_KIT.md §4): a crescent blade on an iron haft,
 * hung from the solid tile above its cell (`ceiling: true`), swinging for ever: period 2.4 s, amplitude 70°, 1 heart.
 * Placement props: `length`, tiles from the pivot to the blade's centre (default 4, the length the sheet draws) and
 * `phase`, ticks into the swing (144 = half a period, so two axes alternate). The swing runs on the level clock
 * (`ctx.tick`), so every run of a seed sees the same rhythm, and an axe that wakes late is already in step.
 *
 * The sheet paints the axe at 29 angles (5° steps) and the hurtbox follows the drawn angle, never a finer one: what
 * you see is what hurts. Only the blade hurts (a 14 px square on its centre, a touch inside the art); the haft and the
 * ring don't. The blade glints at each end of its swing (drawn on the end frames) and the chain creaks there (cue
 * `enemy.pendulum.tell`); it whooshes through the bottom (`enemy.pendulum.attack`). Blows glance off (it never dies).
 * Answer: read the rhythm, cross while the blade is high on the far side. Pure.
 */
import type { EnemyBrain, EnemyDef } from '../../../schema/index.ts';
import { propsOf } from './variant.ts';

/** BIOME_KIT §4 numbers (ticks, degrees, tiles, px). The code owns them from here on. */
export const PENDULUM = {
  /** 2.4 s. */
  period: 288,
  amplitude: 70,
  /** The sheet's angle step: the drawn angles are −70 … 70 in 5° steps (`swing0` … `swing28`). */
  step: 5,
  /** Pivot to blade centre, when the placement gives none (the only length the sheet draws). */
  length: 4,
  damage: 1,
  /** The blade's hurtbox, a square on its centre (px). */
  blade: 14,
} as const;

export interface PendulumState {
  /** Tiles from the pivot to the blade's centre. */
  length: number;
  /** Ticks into the swing at tick 0. */
  phase: number;
  /** The drawn angle's index (0 … 28). */
  k: number;
  /** The swing's direction last tick (+1 swinging right), for the end-of-swing creak. */
  dir: number;
  /** Which side of the bottom the blade was on last tick, for the whoosh. */
  side: number;
}

/** The true angle (degrees) at a level tick. */
export const pendulumAngle = (tick: number, phase: number): number =>
  PENDULUM.amplitude * Math.sin((2 * Math.PI * (tick + phase)) / PENDULUM.period);

/** The drawn angle's index for a true angle: the nearest 5° step, −70° → 0 … 70° → 28. */
export const pendulumFrame = (deg: number): number => {
  const n = (2 * PENDULUM.amplitude) / PENDULUM.step;
  return Math.max(0, Math.min(n, Math.round((deg + PENDULUM.amplitude) / PENDULUM.step)));
};

/** The blade's centre relative to the pivot (tiles) for a drawn index. */
export const bladeOffset = (k: number, length: number): { readonly dx: number; readonly dy: number } => {
  const a = ((-PENDULUM.amplitude + k * PENDULUM.step) * Math.PI) / 180;
  return { dx: length * Math.sin(a), dy: length * Math.cos(a) };
};

export const PENDULUM_BRAIN: EnemyBrain<PendulumState> = {
  init(self, ctx) {
    // The pivot: the underside of the nearest solid above the placement's cell (a little slack), its centre column.
    const tx = Math.floor(self.x);
    let top = Math.ceil(self.y - 1e-6) - 1;
    for (let k = 0; k < 3 && !ctx.solid(tx, top - 1); k++) top--;
    self.y = top;
    self.gravity = 0;
    self.collides = false;
    self.facing = 1;
    const p = propsOf(self);
    const length = typeof p['length'] === 'number' && p['length'] > 0 ? p['length'] : PENDULUM.length;
    const phase = typeof p['phase'] === 'number' ? p['phase'] : 0;
    const deg = pendulumAngle(ctx.tick, phase);
    const k = pendulumFrame(deg);
    self.anim = `swing${k}`;
    const c = Math.cos((2 * Math.PI * (ctx.tick + phase)) / PENDULUM.period);
    return { length, phase, k, dir: c >= 0 ? 1 : -1, side: deg >= 0 ? 1 : -1 };
  },
  tick(self, ctx) {
    const s = self.state;
    self.vx = 0;
    self.vy = 0;
    self.facing = 1;
    const deg = pendulumAngle(ctx.tick, s.phase);
    s.k = pendulumFrame(deg);
    self.anim = `swing${s.k}`;
    // The end of a swing: the chain creaks (the end frames carry the blade's glint).
    const dir = Math.cos((2 * Math.PI * (ctx.tick + s.phase)) / PENDULUM.period) >= 0 ? 1 : -1;
    if (dir !== s.dir) ctx.emit({ kind: 'cue', id: 'enemy.pendulum.tell', x: self.x, y: self.y });
    s.dir = dir;
    // Through the bottom: the whoosh.
    const side = deg >= 0 ? 1 : -1;
    if (side !== s.side) ctx.emit({ kind: 'cue', id: 'enemy.pendulum.attack', x: self.x, y: self.y + s.length });
    s.side = side;
    const { dx, dy } = bladeOffset(s.k, s.length);
    const half = PENDULUM.blade / 2;
    ctx.attackBox(self, { x: dx * 16 - half, y: dy * 16 - half, w: PENDULUM.blade, h: PENDULUM.blade }, PENDULUM.damage);
  },
  onHit() {
    // Iron and steel: blows glance off.
    return 0;
  },
};

export const PENDULUM_DEF: EnemyDef<PendulumState> = {
  id: 'pendulum',
  name: 'Pendulum Axe',
  suit: 'D',
  role: 'hazard',
  size: 'M',
  hp: 1,
  contactDamage: 0,
  gold: 0,
  // The ring under the bracket (blows on it glance off); the blade's hurtbox is the brain's `attackBox`.
  hitbox: { x: -4, y: 0, w: 8, h: 6 },
  knockback: 0,
  pogo: false,
  threat: 0,
  brain: PENDULUM_BRAIN,
  view: {
    // `assets/diamonds/grids/diamonds-pendulum.grid.ts`: 152×80 frames, the pivot at the top centre, so the frame hangs
    // below the actor's point (origin y = the frame's height). One clip per drawn angle; `idle` hangs straight.
    sheet: 'diamonds-pendulum',
    origin: { x: 0, y: 80 },
    anims: {
      idle: { frames: 1, fps: 1 },
      ...Object.fromEntries(Array.from({ length: 29 }, (_, k) => [`swing${k}`, { frames: 1, fps: 1 }])),
    },
  },
};
