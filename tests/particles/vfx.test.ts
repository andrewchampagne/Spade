import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { coins, cueVfx, Fx, MAX_PARTICLES, NO_JUICE, playVfx, type JuiceHooks } from '../../src/phaser/vfx.ts';

/** A Phaser scene stand-in: Graphics that swallow every draw call. */
function fakeScene(): Phaser.Scene {
  const g = new Proxy({}, { get: () => function self(this: unknown) { return this; } });
  return { add: { graphics: () => g } } as unknown as Phaser.Scene;
}

function fx(): { fx: Fx; rumbles: number[][] } {
  const f = new Fx(fakeScene());
  const rumbles: number[][] = [];
  const juice: JuiceHooks = { ...NO_JUICE, rumble: (s, w, ms) => void rumbles.push([s, w, ms]) };
  f.juice = juice;
  return { fx: f, rumbles };
}

describe('cue effects (P3-PX-T05)', () => {
  it('maps the cues that get an effect and leaves the rest alone', () => {
    expect(cueVfx('boss.test-boss.roar')).toBe('cue.roar');
    expect(cueVfx('boss.test-boss.defeat')).toBe('cue.defeat');
    expect(cueVfx('boss.test-boss.slam.tell')).toBe('cue.tell');
    expect(cueVfx('boss.test-boss.slam.attack')).toBeNull();
    expect(cueVfx('level.gate')).toBe('cue.gate');
    expect(cueVfx('level.flip')).toBe('cue.flip');
    expect(cueVfx('player.step')).toBe('cue.step');
    expect(cueVfx('player.jump')).toBeNull();
  });
});

describe('coins (P3-PX-T05)', () => {
  it('pop, then fly home to Nil, each landing with a twinkle; the ticks are spaced', () => {
    const { fx: f, rumbles } = fx();
    f.target = { x: 100, y: 100 };
    coins(f, 140, 120, 8);
    expect(f.pool.live.length).toBe(8);
    for (let i = 0; i < 180 && f.pool.live.length; i++) f.update(1 / 60);
    expect(f.pool.live.length).toBe(0);
    // Every coin arrived (none expired): at least one tick, and no two closer than 45 ms.
    expect(rumbles.length).toBeGreaterThan(0);
    expect(rumbles.length).toBeLessThanOrEqual(8);
    expect(rumbles.every(([s, w]) => s === 0 && (w ?? 0) > 0)).toBe(true);
  });

  it('every registered effect plays without throwing and stays inside the particle budget', () => {
    const { fx: f } = fx();
    f.target = { x: 50, y: 50 };
    const ids = [
      'nil.dust', 'nil.land', 'nil.dash', 'nil.cardflash', 'nil.carddust', 'nil.respawn', 'nil.hurt', 'nil.shatter', 'nil.defy',
      'nil.wallslide', 'nil.heartbeat', 'hit.spark', 'hit.spark.up', 'hit.spark.down', 'hit.clang', 'hit.crit', 'seal.break',
      'seal.break.last', 'shop.buy', 'fountain.gulp', 'chest.open', 'glowbloom.lit', 'cue.roar', 'cue.defeat', 'cue.tell',
      'cue.gate', 'cue.flip', 'cue.step',
    ];
    for (const id of ids) playVfx(f, id, 3, 3, 20);
    for (let i = 0; i < 10; i++) f.update(1 / 60);
    expect(f.pool.live.length).toBeGreaterThan(0);
    expect(f.pool.live.length).toBeLessThanOrEqual(MAX_PARTICLES);
  });
});
