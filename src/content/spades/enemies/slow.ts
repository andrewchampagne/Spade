/**
 * The ♠ slow (P3-SP-T14; Request #13 until the framework has a real one): the framework has no slow or stun an enemy
 * can put on Nil, so a ♠ foe pushes against his own motion. `ctx.push` moves him after his own step (the level sim
 * applies pushes after `nil.step`) and `ctx.player.vx` is his own speed (wind and pushes left out), so a one-tick push
 * of `−f × vx` nets him `(1 − f)` of his walk: the Gloom Totem's gloom (f 0.4) and the Bell Warden's daze (f 1, his
 * feet held). Side to side only: his jumps keep their height.
 *
 * **Never stacking:** one record per level and tick (keyed weakly by the level's `ActorContext`, as the reaping's
 * board): every caller asks for its fraction and only the part above what this tick already took is pushed, so two
 * totems slow him 40%, not 80%, and a daze inside a gloom holds him still, never throws him backwards. Deterministic
 * (the runtime's fixed actor order). Pure.
 */
import type { ActorContext } from '../../../schema/index.ts';

const taken = new WeakMap<ActorContext, { tick: number; f: number }>();

/**
 * Slows Nil's own side-to-side motion this tick to `(1 − f)` of it (f clamped to 0–1), on top of any slow already
 * taken this tick (the stronger one wins, never the sum). True when it pushed.
 */
export function slowNil(ctx: ActorContext, f: number): boolean {
  const vx = ctx.player.vx;
  if (vx === 0 || f <= 0) return false;
  let m = taken.get(ctx);
  if (!m || m.tick !== ctx.tick) {
    m = { tick: ctx.tick, f: 0 };
    taken.set(ctx, m);
  }
  const extra = Math.min(1, f) - m.f;
  if (extra <= 1e-9) return false;
  m.f += extra;
  ctx.push(-extra * vx, 0, 1);
  return true;
}
