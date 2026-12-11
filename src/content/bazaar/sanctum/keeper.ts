/**
 * The sanctum keeper (P3-BZ-T08): an unseen stage hand, like Motley's dressing duty in the tent. The framework draws
 * the fountain and the chest as plain placeholders and has no prop drawing yet (Requests #1, #7), so the keeper's
 * first tick emits `bazaar.sanctum` (dir = the suit: 1 ♣, 2 ♦, 3 ♥, 4 ♠) and `sanctum.view.ts` dresses the hall: the
 * pouring statues, the basin (a pack's `fountain-basin-<S>` prop by id, else BAZAAR's own), the chest, the god-rays.
 * It floats under the dais (no gravity, through walls), has no hurtbox, deals nothing, is never counted; its light
 * (the suit's water-light, 8 tiles) is the hall's warm glow over the fountain and the dais (BIBLE §10).
 * It also raises COURT's sanctum room by id (`court.arena.install` on its first tick and every 2 s after, harmlessly
 * repeated, as COURT's stage manager does; `../../court/sanctumSpec.ts`): the hall's sky, apse, stone and light.
 * Pure.
 */
import type { EnemyDef, Suit } from '../../../schema/index.ts';

/** COURT's room beat, by id: the hall is painted by the court's sanctum room when its pack is loaded. */
const HALL_INSTALL = 'court.arena.install';

/** The suit's light-water colour (the hall's glow, the statues' water, the god-rays). */
export const SUIT_LIGHT: Readonly<Record<Suit, string>> = { C: '#5fe3d2', D: '#ffd2a8', H: '#ffc04a', S: '#dfe8f5' };

export const SUIT_DIR: Readonly<Record<Suit, number>> = { C: 1, D: 2, H: 3, S: 4 };

export function keeper(suit: Suit): EnemyDef<{ t: number }> {
  return {
    id: `bazaar-keeper-${suit}`,
    name: 'Sanctum keeper',
    suit,
    role: 'hazard',
    size: 'S',
    hp: 999,
    contactDamage: 0,
    gold: 0,
    hitbox: { x: 0, y: 0, w: 0, h: 0 },
    knockback: 0,
    pogo: false,
    threat: 0,
    brain: {
      init(self) {
        self.gravity = 0;
        self.collides = false;
        return { t: 0 };
      },
      tick(self, ctx) {
        self.vx = 0;
        self.vy = 0;
        if (self.state.t === 0) ctx.emit({ kind: 'vfx', id: 'bazaar.sanctum', x: self.x, y: self.y, dir: SUIT_DIR[suit] });
        if (self.state.t++ % 240 === 0) ctx.emit({ kind: 'vfx', id: HALL_INSTALL, x: self.x, y: self.y });
        self.hp = self.maxHp;
      },
      onHit() {
        return 0;
      },
    },
    view: { sheet: 'bazaar-keeper', anims: { idle: { frames: 1, fps: 1 } }, light: { color: SUIT_LIGHT[suit], radius: 8 } },
  };
}

export const KEEPERS: readonly EnemyDef<{ t: number }>[] = (['C', 'D', 'H', 'S'] as const).map(keeper);
