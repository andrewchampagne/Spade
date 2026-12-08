/** The reaping's token board (P3-SP-T03): one melee and one ranged attack at a time, starts 40 ticks apart, force, release. */
import { describe, expect, it } from 'vitest';
import { claim, holding, REAPING, release } from '../../src/content/spades/enemies/reaping.ts';
import type { Actor } from '../../src/schema/index.ts';
import { fakeContext } from '../helpers/actor.ts';

const foe = (uid: number): Actor<unknown> => ({ uid }) as Actor<unknown>;

describe('the reaping', () => {
  it('one melee token at a time; the holder keeps it; another waits until it is released and the stagger has passed', () => {
    const { ctx } = fakeContext();
    const a = foe(1);
    const b = foe(2);
    expect(claim(a, ctx, 'melee', 100)).toBe(true);
    expect(claim(b, ctx, 'melee', 100)).toBe(false);
    expect(claim(a, ctx, 'melee', 100)).toBe(true);
    expect(holding(a, ctx)).toBe(true);
    ctx.tick = 10;
    release(a, ctx);
    expect(holding(a, ctx)).toBe(false);
    // Free, but within the stagger of the last start.
    expect(claim(b, ctx, 'melee', 100)).toBe(false);
    ctx.tick = REAPING.stagger;
    expect(claim(b, ctx, 'melee', 100)).toBe(true);
  });

  it('a hold runs out by itself; the pools are separate; the Elite claims by right', () => {
    const { ctx } = fakeContext();
    const a = foe(1);
    const b = foe(2);
    const c = foe(3);
    expect(claim(a, ctx, 'melee', 50)).toBe(true);
    expect(claim(b, ctx, 'ranged', 50)).toBe(true);
    expect(claim(c, ctx, 'melee', 50, true)).toBe(true);
    ctx.tick = 50;
    expect(holding(a, ctx)).toBe(false);
    ctx.tick = 200;
    expect(claim(a, ctx, 'melee', 50)).toBe(true);
  });

  it('boards are per level (per context)', () => {
    const one = fakeContext().ctx;
    const two = fakeContext().ctx;
    expect(claim(foe(1), one, 'melee', 100)).toBe(true);
    expect(claim(foe(2), two, 'melee', 100)).toBe(true);
  });
});
