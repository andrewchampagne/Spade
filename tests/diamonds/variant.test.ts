/** ♦ per-spawn variants (`src/content/diamonds/enemies/variant.ts`): forced by prop, else seeded by spawn cell. */
import { describe, expect, it } from 'vitest';
import { clipOf, variantAnims, variantOf } from '../../src/content/diamonds/enemies/variant.ts';
import type { Actor, ActorContext } from '../../src/schema/index.ts';
import { fakeContext } from '../helpers/actor.ts';

const LIST = ['sword', 'spear'] as const;
const actor = (x: number, y: number, props: Record<string, unknown> = {}): Actor<unknown> & { props: Record<string, unknown> } =>
  ({ uid: 1, defId: 'squire', x, y, vx: 0, vy: 0, gravity: 1, collides: true, facing: 1, hp: 1, maxHp: 1, onGround: true, anim: 'idle', stun: 0, dead: false, state: undefined, props }) as never;
const ctxFor = (seed: number): ActorContext => {
  const { ctx } = fakeContext({ seed });
  return { ...ctx, run: { ...ctx.run, seed } } as ActorContext;
};

describe('diamonds variants', () => {
  it('honours a forced variant prop and ignores unknown ones', () => {
    const ctx = ctxFor(7);
    expect(variantOf(actor(5, 9, { variant: 'spear' }), ctx, LIST)).toBe('spear');
    expect(LIST).toContain(variantOf(actor(5, 9, { variant: 'halberd' }), ctx, LIST));
  });

  it('is the same for the same seed and spawn cell, and mixes across cells', () => {
    const a = variantOf(actor(12, 9), ctxFor(3), LIST);
    expect(variantOf(actor(12, 9), ctxFor(3), LIST)).toBe(a);
    const seen = new Set<string>();
    for (let x = 2; x < 40; x++) seen.add(variantOf(actor(x, 9), ctxFor(3), LIST));
    expect(seen.size).toBe(2);
  });

  it('names clips camelCase per variant and lists them all', () => {
    expect(clipOf('sword', 'sword', 'idle')).toBe('idle');
    expect(clipOf('spear', 'sword', 'windup')).toBe('windupSpear');
    const anims = variantAnims('sword', LIST, { idle: { frames: 2, fps: 4 }, attack: { frames: 3, fps: 12, loop: false } });
    expect(Object.keys(anims).sort()).toEqual(['attack', 'attackSpear', 'idle', 'idleSpear']);
  });
});
