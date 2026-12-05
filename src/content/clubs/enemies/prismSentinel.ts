/**
 * Prism Sentinel (`prism-sentinel`, ♣ sentinel, rank 5; DESIGN_BIBLE §13.2): a stone idol under a violet crystal
 * crown, a faceted prism lens set low in its front. It never moves or turns: its line is the way it was placed
 * facing. Once Nil is in sight within 10 tiles it keeps a 3 s rhythm: a 0.6 s charge (the lens brightens, a glint,
 * a rising hum, a growing light at the lens) → a 1 s laser straight along its line to the first wall (1 heart) →
 * 0.4 s cooling (the lens dark) → 1 s quiet. The beam runs 14 px above its feet: it hits a standing Nil, a jump
 * clears it. Answer: read the line, cross in the quiet, or go round behind it and break it.
 * **Twist (refraction off crystal props):** brains cannot see props yet, so the beam stays straight (Request #7).
 * The laser is a stream of heavy (uncuttable) beam segments (`clubs-prism-beam`, atlas `proj-clubs-prism-beam`),
 * each lighting the dark as it flies. Pure.
 */
import type { EnemyBrain, EnemyDef } from '../../../schema/index.ts';
import { newAwareness, newCycle, sense, startWindup, stepCycle, type AttackCycle, type Awareness } from '../../../sim/level/actorsKit.ts';
import { ACTORS, secs } from '../../../sim/tuning.ts';
import { CLUBS } from '../../palettes.ts';

const bio = CLUBS.ramps['biolume']!;
const crystal = CLUBS.ramps['crystal']!;

/** §13.2 numbers (ticks, tiles, tiles/s); BIOME_KIT §5 fills the rest. The code owns them from here on. */
export const PRISM = {
  aware: ACTORS.aware,
  /** §13.2 "0.6 s charge glint". */
  windup: secs(0.6),
  /** §13.2 "1 s laser". */
  beam: secs(1),
  /** The lens cools (dark) before the quiet. */
  recover: secs(0.4),
  /** Windup + beam + cooling + this = the §13.2 "every 3 s". */
  cooldown: secs(1),
  /** A beat after it first notices Nil before the first charge. */
  notice: secs(0.5),
  /** The lens (px from the feet, facing right): the beam starts here. */
  lens: { x: 9, y: -14 },
  segment: {
    sprite: 'clubs-prism-beam',
    /** Tiles/s; one segment every `every` ticks (≈ 0.67 tiles apart: a continuous, beaded line). */
    speed: 40,
    every: 2,
    /** 12×6 px art; the hit box is 6×6. */
    radius: 3,
    damage: 1,
    /** Longest line (tiles) before a segment fades on its own. */
    range: 16,
    /** Each segment lights the dark around it in flight; its impact leaves a small, short pool. */
    light: { radius: 1, ticks: 10, color: bio[1]! },
  },
  /** The charge light at the lens: re-dropped every `every` ticks, growing from `r0` to `r1` over the windup. */
  charge: { every: 6, r0: 0.5, r1: 1.75, color: crystal[2]! },
} as const;

const CUE = 'enemy.prism-sentinel';
const TIMING = { windup: PRISM.windup, active: PRISM.beam, recover: PRISM.recover, cooldown: PRISM.cooldown };

export interface PrismState {
  mem: Awareness;
  cyc: AttackCycle;
  /** Its line: the facing it was placed with (never changes). */
  dir: 1 | -1;
}

/** Where the beam starts (tiles). */
export const lensAt = (self: { x: number; y: number }, dir: 1 | -1): { x: number; y: number } => ({
  x: self.x + (dir * PRISM.lens.x) / 16,
  y: self.y + PRISM.lens.y / 16,
});

export const PRISM_BRAIN: EnemyBrain<PrismState> = {
  init: (self) => ({ mem: newAwareness(), cyc: newCycle(0), dir: self.facing }),
  tick(self, ctx) {
    const s = self.state;
    self.vx = 0;
    self.facing = s.dir;
    const wasAware = s.mem.aware;
    const aware = sense(self, s.mem, ctx, PRISM.aware, 1.2);
    if (aware && !wasAware) s.cyc.cooldown = Math.max(s.cyc.cooldown, PRISM.notice);
    if (stepCycle(s.cyc, TIMING) === 'fire') {
      const l = lensAt(self, s.dir);
      ctx.emit({ kind: 'cue', id: `${CUE}.attack`, x: l.x, y: l.y });
    }
    const st = s.cyc.stage;
    const l = lensAt(self, s.dir);
    if (st === 'windup') {
      self.anim = 'windup';
      if (s.cyc.t % PRISM.charge.every === 0) {
        const k = s.cyc.t / PRISM.windup;
        const c = PRISM.charge;
        ctx.emit({ kind: 'light', x: l.x, y: l.y, radius: c.r0 + (c.r1 - c.r0) * k, ticks: c.every + 2, color: c.color });
      }
      return;
    }
    if (st === 'active') {
      self.anim = 'attack';
      const g = PRISM.segment;
      if (s.cyc.t % g.every === 0)
        ctx.shoot({
          sprite: g.sprite, x: l.x, y: l.y, vx: s.dir * g.speed, vy: 0, damage: g.damage, radius: g.radius,
          life: Math.ceil((g.range / g.speed) * 120), heavy: true, impactLight: { radius: g.light.radius, ticks: g.light.ticks, color: g.light.color },
        });
      return;
    }
    if (st === 'recover') {
      self.anim = 'recover';
      return;
    }
    self.anim = 'idle';
    if (aware && s.cyc.cooldown === 0) startWindup(s.cyc, self, ctx, CUE);
  },
};

export const PRISM_SENTINEL_DEF: EnemyDef<PrismState> = {
  id: 'prism-sentinel',
  name: 'Prism Sentinel',
  suit: 'C',
  role: 'sentinel',
  size: 'M',
  hp: 40,
  contactDamage: 1,
  gold: 1,
  hitbox: { x: -12, y: -32, w: 24, h: 32 },
  knockback: 0,
  pogo: true,
  threat: 2.5,
  brain: PRISM_BRAIN,
  view: {
    // `assets/clubs/grids/clubs-prism-sentinel.grid.ts` (32×36 frames, feet on the bottom row, facing right). No move
    // clip: it never moves.
    sheet: 'clubs-prism-sentinel',
    anims: {
      idle: { frames: 2, fps: 2 },
      windup: { frames: 2, fps: 3, loop: false },
      attack: { frames: 2, fps: 12 },
      recover: { frames: 2, fps: 4, loop: false },
      hurt: { frames: 1, fps: 1 },
      death: { frames: 4, fps: 10, loop: false },
    },
    // The crown's eye (the view puts `glow` near the top front of the hitbox).
    glow: { color: bio[0]!, radius: 1, flicker: true },
    rim: crystal[2]!,
  },
};
