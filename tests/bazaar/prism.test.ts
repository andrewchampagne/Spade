import { describe, expect, it } from 'vitest';
import { MASKS, PRISM_ICONS, PRISM_WINDOW } from '../../src/content/bazaar/icons.ts';
import { PRISM, WEAPON_SIGIL, prismOffset, prismStrip } from '../../src/content/bazaar/reels.ts';
import type { WeaponId } from '../../src/schema/index.ts';

const WEAPONS: WeaponId[] = ['edge', 'hammer', 'shotgun', 'staff', 'cards'];

describe('the Prism Reel (P3-BZ-T03, BIBLE §7.3)', () => {
  it('times fast 1.0 s, slowing 1.1 s, settle 0.3 s (2.4 s), shatter 0.6 s, then closes', () => {
    expect(PRISM.fast).toBe(1.0);
    expect(PRISM.slow - PRISM.fast).toBeCloseTo(1.1);
    expect(PRISM.land - PRISM.slow).toBeCloseTo(0.3);
    expect(PRISM.shatter).toBe(0.6);
    expect(PRISM.close).toBeGreaterThanOrEqual(PRISM.land + PRISM.shatter);
    expect(PRISM.hold).toBe(2);
  });

  it('cycles the four suit sigils and the Joker\'s mask (the Razor Deck\'s); the Shotgun holds the diamond', () => {
    expect(WEAPON_SIGIL.shotgun).toBe('diamond');
    expect(WEAPON_SIGIL.cards).toBe('joker');
    expect(new Set(prismStrip('edge'))).toEqual(new Set(['spade', 'club', 'diamond', 'heart', 'joker']));
    expect(PRISM_ICONS['sigil-joker']).toMatchObject({ w: 32, h: 32 });
  });

  it('lands on the given weapon’s suit sigil for every weapon', () => {
    for (const w of WEAPONS) {
      const strip = prismStrip(w);
      expect(strip).toHaveLength(PRISM.len);
      expect(strip[Math.round(prismOffset(PRISM.land))]).toBe(WEAPON_SIGIL[w]);
      expect(strip[PRISM.len - 2]).toBe(WEAPON_SIGIL[w]);
    }
  });

  it('runs smoothly: no jumps, slowing after 1 s, coasting just past the result and settling back onto it', () => {
    const dt = 1 / 120;
    let prev = 0;
    let maxStep = 0;
    for (let t = dt; t <= PRISM.land + 0.2; t += dt) {
      const p = prismOffset(t);
      maxStep = Math.max(maxStep, Math.abs(p - prev));
      if (t < PRISM.slow) expect(p).toBeGreaterThanOrEqual(prev);
      prev = p;
    }
    expect(maxStep).toBeLessThan(0.2); // ≤ 24 symbols/s at 120 Hz
    const speed = (t: number): number => (prismOffset(t + 0.005) - prismOffset(t - 0.005)) / 0.01;
    expect(speed(0.5)).toBeCloseTo(speed(0.95), 3);
    expect(speed(1.6)).toBeLessThan(speed(0.95) * 0.6);
    expect(prismOffset(PRISM.slow)).toBeCloseTo(PRISM.len - 2 + PRISM.overshoot, 5);
    expect(prismOffset(PRISM.land)).toBe(PRISM.len - 2);
    expect(prismOffset(9)).toBe(PRISM.len - 2);
  });

  it('has its art: four 32×32 sigils, a 96×176 prism (drawn at display size, T01c) with a clear window, a card shard', () => {
    for (const s of ['spade', 'club', 'diamond', 'heart']) expect(PRISM_ICONS[`sigil-${s}`]).toMatchObject({ w: 32, h: 32 });
    const prism = PRISM_ICONS['prism']!;
    expect(prism).toMatchObject({ w: 96, h: 176 });
    const w = PRISM_WINDOW;
    expect(prism.px[(w.y + 5) * prism.w + w.x + 5]).toBe('');
    expect(prism.px[(w.y - 6) * prism.w + w.x + 5]).not.toBe('');
  });

  it('has Motley’s two masks at the Fortune’s display size (30×26), each a different face', () => {
    expect(MASKS.comedy).toMatchObject({ w: 30, h: 26 });
    expect(MASKS.tragedy).toMatchObject({ w: 30, h: 26 });
    expect(MASKS.comedy.px.join()).not.toBe(MASKS.tragedy.px.join());
  });
});
