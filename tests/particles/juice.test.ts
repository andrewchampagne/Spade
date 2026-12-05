import { describe, expect, it } from 'vitest';
import { CameraRig } from '../../src/phaser/camera.ts';
import { Juice, JUICE, type JuicePass } from '../../src/phaser/juice.ts';

const F = 1 / 60;

function make(reduced = false) {
  const rig = { kicks: [] as [number, number][], trauma: 0, kick(dx: number, dy: number) { this.kicks.push([dx, dy]); }, addTrauma(a: number) { this.trauma += a; } };
  const pass: JuicePass = { active: false, split: 0, desat: 0, impact: 0, flashColor: 0, flash: 0, vig: 0, vigColor: 0 };
  const settings = { reduced, reducedMotion: () => settings.reduced };
  const juice = new Juice(rig, pass, settings);
  return { rig, pass, settings, juice };
}

describe('juice (P3-PX-T03)', () => {
  it('passes kicks and trauma to the rig, halved under reduced motion', () => {
    const a = make();
    a.juice.kick(2, -3);
    a.juice.trauma(0.4);
    expect(a.rig.kicks).toEqual([[2, -3]]);
    expect(a.rig.trauma).toBeCloseTo(0.4);
    const b = make(true);
    b.juice.kick(2, -4);
    b.juice.trauma(0.4);
    expect(b.rig.kicks).toEqual([[1, -2]]);
    expect(b.rig.trauma).toBeCloseTo(0.2);
  });

  it('caps a flash at 0.5 alpha and 3 frames, stepping down, then sleeps the pass', () => {
    const { juice, pass } = make();
    juice.flash(0xff0000, 0.9, 6);
    const seen: number[] = [];
    for (let i = 0; i < 5; i++) {
      juice.update(F);
      seen.push(pass.flash);
    }
    expect(seen[0]).toBeCloseTo(JUICE.flashMax);
    expect(seen[1]).toBeCloseTo(JUICE.flashMax * (2 / 3));
    expect(seen[2]).toBeCloseTo(JUICE.flashMax / 3);
    expect(seen[3]).toBe(0);
    expect(pass.flashColor).toBe(0xff0000);
    expect(pass.active).toBe(false);
  });

  it('starts at most one flash or impact per gap; the same frame shares one start', () => {
    const { juice, pass } = make();
    juice.impact(2);
    juice.flash(0xffffff, 0.3, 2);
    juice.update(F);
    expect(pass.impact).toBeGreaterThan(0);
    // The flash waits for the impact frames, then shows.
    juice.update(F);
    juice.update(F);
    expect(pass.impact).toBe(0);
    expect(pass.flash).toBeCloseTo(0.3);
    // Too soon: a new flash is refused...
    for (let i = 0; i < 10; i++) juice.update(F);
    juice.flash(0xffffff, 0.3, 2);
    juice.update(F);
    expect(pass.flash).toBe(0);
    // ...until the gap has passed.
    for (let i = 0; i < 30; i++) juice.update(F);
    juice.flash(0xffffff, 0.3, 2);
    juice.update(F);
    expect(pass.flash).toBeCloseTo(0.3);
  });

  it('times frames in seconds, so a fast display shows the same beat', () => {
    const { juice, pass } = make();
    juice.impact(2);
    let shown = 0;
    for (let i = 0; i < 20; i++) {
      juice.update(1 / 144);
      if (pass.impact > 0) shown++;
    }
    expect(shown * (1 / 144)).toBeGreaterThan(0.02);
    expect(shown * (1 / 144)).toBeLessThan(0.045);
  });

  it('turns off flashes, impact frames and the split under reduced motion, but keeps the drain', () => {
    const { juice, pass } = make(true);
    juice.flash(0xffffff, 0.4, 2);
    juice.impact(2);
    juice.split(3, 0.3);
    juice.desat(0.8, 1);
    juice.update(F);
    expect(pass.flash).toBe(0);
    expect(pass.impact).toBe(0);
    expect(pass.split).toBe(0);
    expect(pass.desat).toBeCloseTo(0.8);
    expect(pass.active).toBe(true);
  });

  it('eases the split out in whole pixels and the drain back after a hold', () => {
    const { juice, pass } = make();
    juice.split(3, 0.3);
    juice.desat(0.8, 1);
    juice.update(F);
    expect(Math.round(pass.split)).toBe(3);
    for (let i = 0; i < 18; i++) juice.update(F);
    expect(pass.split).toBe(0);
    expect(pass.desat).toBeCloseTo(0.8);
    for (let i = 0; i < 60; i++) juice.update(F);
    expect(pass.desat).toBe(0);
    expect(pass.active).toBe(false);
  });

  it('swells a vignette pulse, then fades it and sleeps the pass', () => {
    const { juice, pass } = make();
    juice.pulse(0x5a1e27, 0.6, 0.5);
    const seen: number[] = [];
    for (let i = 0; i < 40; i++) {
      juice.update(F);
      seen.push(pass.vig);
    }
    const peak = Math.max(...seen);
    expect(peak).toBeGreaterThan(0.5);
    expect(seen.indexOf(peak)).toBeGreaterThan(0);
    expect(seen.at(-1)).toBe(0);
    expect(pass.vigColor).toBe(0x5a1e27);
    expect(pass.active).toBe(false);
  });

  it('keeps the bigger of two overlapping splits or drains', () => {
    const { juice, pass } = make();
    juice.desat(0.8, 1);
    juice.update(F);
    juice.desat(0.2, 0.2);
    juice.update(F);
    expect(pass.desat).toBeCloseTo(0.8);
  });

  it('forwards rumble to the sink', () => {
    const { juice } = make();
    const got: number[][] = [];
    juice.rumble(1, 1, 10);
    juice.rumbleSink = { rumble: (s, w, ms, d) => void got.push([s, w, ms, d ?? 0]) };
    juice.rumble(0.5, 0.25, 80);
    juice.rumble(0.3, 0.2, 60, 140);
    expect(got).toEqual([[0.5, 0.25, 80, 0], [0.3, 0.2, 60, 140]]);
    // Big trauma rumbles in proportion; small trauma leaves the hit's own buzz crisp.
    got.length = 0;
    juice.trauma(0.2);
    expect(got).toEqual([]);
    juice.trauma(1);
    expect(got[0]![0]).toBeCloseTo(JUICE.traumaStrong);
    expect(got[0]![2]).toBeCloseTo(60 + JUICE.traumaMs);
  });
});

describe('camera kicks (P3-PX-T03)', () => {
  const target = { x: 320, feet: 200, facing: 1 as const, grounded: true, look: 0 as const, still: true };

  it('jumps by the kick, overshoots a little and settles on whole pixels', () => {
    const rig = new CameraRig(640, 360, 2000, 2000);
    const twin = new CameraRig(640, 360, 2000, 2000);
    rig.snap(target);
    twin.snap(target);
    rig.kick(4, 0);
    expect(rig.scroll(1).x - twin.scroll(1).x).toBe(4);
    let min = 0;
    for (let i = 0; i < 60; i++) {
      rig.update(target, F);
      twin.update(target, F);
      min = Math.min(min, rig.kickOffset.x);
    }
    expect(min).toBeLessThan(0);
    expect(min).toBeGreaterThanOrEqual(-2);
    expect(rig.kickOffset).toEqual({ x: 0, y: 0 });
    expect(rig.scroll(1)).toEqual(twin.scroll(1));
  });

  it('clamps big kicks and scales with the Shake setting', () => {
    const rig = new CameraRig(640, 360, 2000, 2000);
    rig.snap(target);
    const base = rig.scroll(1);
    rig.kick(0, 40);
    expect(rig.kickOffset.y).toBeLessThanOrEqual(7);
    expect(rig.scroll(0)).toEqual(base);
    expect(Number.isInteger(rig.scroll(0.5).y)).toBe(true);
  });
});
