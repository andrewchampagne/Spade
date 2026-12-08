/**
 * A falling crystal (`court-falling-crystal`, ♣ hazard; the King Beneath's slam shakes it loose from the ceiling):
 * born hanging from the first air row under the roof at the spot the slam picked, a 60-tick shiver with a glint, the
 * tell and a marker glowing on the floor where it will land, then it drops at the max fall speed: 1 heart on a hit,
 * pogo-able (a down-strike on it bounces Nil and spares him for a beat), and it shatters on landing and is gone for good
 * (so the King's three-alive cap frees up). Answer: step off the marker; or pogo it on the way down. Pure.
 */
import type { Actor, EnemyBrain, EnemyDef, PxBox } from '../../../schema/index.ts';
import { ACTORS } from '../../../sim/tuning.ts';
import { CLUBS } from '../../palettes.ts';

const bio = CLUBS.ramps['biolume']!;

export const CRYSTAL = {
  /** The shiver before the fall (≥ 54, the boss law). */
  tell: 60,
  fallSpeed: ACTORS.maxFall,
  damage: 1,
  pogoGrace: 20,
  /** The shatter clip's length. */
  shatter: 28,
  /** A fall that never lands ends here. */
  maxFall: 360,
  /** The marker's cadence on the floor (ticks). */
  markEvery: 8,
} as const;

const FALL_BOX: PxBox = { x: -6, y: -16, w: 12, h: 16 };

export type CrystalStage = 'tell' | 'fall' | 'shatter';

export interface CrystalState {
  stage: CrystalStage;
  t: number;
  grace: number;
  /** The floor row it will land on (for the marker). */
  landY: number;
}

export const CRYSTAL_BRAIN: EnemyBrain<CrystalState> = {
  init(self, ctx) {
    self.gravity = 0;
    let y = Math.floor(self.y);
    const tx = Math.floor(self.x);
    while (y < 80 && !ctx.ground(tx, y)) y++;
    ctx.emit({ kind: 'glint', actor: self.uid });
    ctx.emit({ kind: 'cue', id: 'enemy.court-falling-crystal.tell', x: self.x, y: self.y });
    self.anim = 'windup';
    return { stage: 'tell', t: 0, grace: 0, landY: y };
  },
  tick(self: Actor<CrystalState>, ctx) {
    const s = self.state;
    s.t++;
    if (s.grace > 0) s.grace--;
    self.vx = 0;
    switch (s.stage) {
      case 'tell':
        self.gravity = 0;
        self.vy = 0;
        self.anim = 'windup';
        if (s.t % CRYSTAL.markEvery === 1) ctx.emit({ kind: 'vfx', id: 'court.beneath.mark', x: self.x, y: s.landY, dir: s.t });
        if (s.t >= CRYSTAL.tell) {
          s.stage = 'fall';
          s.t = 0;
          self.gravity = 1;
          self.vy = CRYSTAL.fallSpeed;
          ctx.emit({ kind: 'cue', id: 'enemy.court-falling-crystal.attack', x: self.x, y: self.y });
        }
        return;
      case 'fall':
        if ((s.t > 1 && self.onGround) || s.t > CRYSTAL.maxFall) {
          s.stage = 'shatter';
          s.t = 0;
          self.gravity = 0;
          self.vy = 0;
          self.anim = 'shatter';
          ctx.emit({ kind: 'cue', id: 'enemy.court-falling-crystal.impact', x: self.x, y: self.y });
          ctx.emit({ kind: 'vfx', id: 'court.beneath.crystalHit', x: self.x, y: self.y, dir: 1 });
          ctx.emit({ kind: 'shake', trauma: 0.2 });
          ctx.emit({ kind: 'light', x: self.x, y: self.y - 0.5, radius: 2.2, ticks: 36, color: bio[0]! });
          return;
        }
        self.gravity = 1;
        self.vy = CRYSTAL.fallSpeed;
        self.anim = 'attack';
        if (s.grace === 0) ctx.attackBox(self as Actor<unknown>, FALL_BOX, CRYSTAL.damage);
        return;
      case 'shatter':
        self.vy = 0;
        self.anim = 'shatter';
        if (s.t >= CRYSTAL.shatter) self.dead = true;
    }
  },
  onHit(self, hit) {
    // A down-strike (a pogo) on the falling crystal bounces Nil and spares him for a beat; blows never break it.
    if (self.state.stage === 'fall' && (hit.source === 'pogo' || hit.dir === 'down')) self.state.grace = CRYSTAL.pogoGrace;
    return 0;
  },
};

export const CRYSTAL_DEF: EnemyDef<CrystalState> = {
  id: 'court-falling-crystal',
  name: 'Falling Crystal',
  suit: 'C',
  role: 'hazard',
  size: 'S',
  hp: 1,
  contactDamage: 0,
  gold: 0,
  hitbox: { x: -6, y: -16, w: 12, h: 16 },
  knockback: 0,
  pogo: true,
  threat: 0,
  brain: CRYSTAL_BRAIN,
  view: {
    // `assets/court/grids/court-crystal-fall.grid.ts` (24×48, the tip on the bottom row, the root in the roof). idle and
    // windup hang and shiver, attack falls, shatter bursts.
    sheet: 'court-crystal-fall',
    anims: {
      idle: { frames: 1, fps: 1 },
      move: { frames: 1, fps: 1 },
      windup: { frames: 4, fps: 24 },
      attack: { frames: 1, fps: 1 },
      hurt: { frames: 1, fps: 1 },
      death: { frames: 5, fps: 12, loop: false },
      shatter: { frames: 5, fps: 12, loop: false },
    },
    glow: { color: bio[0]!, radius: 1 },
    light: { color: bio[0]!, radius: 1.5 },
  },
};
