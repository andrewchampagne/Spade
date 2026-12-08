/**
 * The stage manager (ARENAS stream): an invisible, untouchable hazard actor each King room places in a sealed pocket of
 * its ceiling cap. It does nothing but announce the room (`court.arena.install`, every 2 s, harmlessly repeated), which
 * is how the room's view layer attaches without any change to the framework or any help from the boss. Pure.
 */
import type { EnemyDef } from '../../../schema/index.ts';
import { beatId } from '../beats.ts';

export const COURT_STAGE: EnemyDef<null> = {
  id: 'court-stage',
  name: 'Stage',
  suit: 'S',
  role: 'hazard',
  size: 'S',
  hp: 99999,
  contactDamage: 0,
  gold: 0,
  hitbox: { x: -1, y: -2, w: 2, h: 2 },
  knockback: 0,
  pogo: false,
  threat: 0,
  brain: {
    init: () => null,
    tick(self, ctx) {
      self.gravity = 0;
      self.vx = 0;
      self.vy = 0;
      if (ctx.tick % 120 === 1) ctx.emit({ kind: 'vfx', id: beatId('install'), x: self.x, y: self.y });
    },
  },
  view: { sheet: 'court-stage', anims: { idle: { frames: 1, fps: 1 } } },
};
