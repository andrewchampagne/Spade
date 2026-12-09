import { describe, expect, it } from 'vitest';
import core from '../../src/content/core/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { RngStreams } from '../../src/core/rng.ts';
import { CameraRig } from '../../src/phaser/camera.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { buildLevel, FRAME } from '../../src/sim/level/build.ts';
import { createLevelSim } from '../../src/sim/level/sim.ts';
import { NO_INPUT } from '../../src/sim/platformer/controller.ts';
import { newRun } from '../../src/sim/run.ts';

const reg = createRegistry([core]);

function play(seed: number, script: (t: number) => Partial<typeof NO_INPUT>): number {
  const card = parseCard('4C');
  const sim = createLevelSim(buildLevel(reg.level('4C'), card), newRun(1, new RngStreams(1)), reg, seed);
  for (let t = 0; t < 1200; t++) sim.step({ ...NO_INPUT, ...script(t) });
  return sim.hash();
}

describe('level sim (ARCHITECTURE §4.2)', () => {
  it('is deterministic: same level, seed and inputs → same state hash', () => {
    const s = (t: number) => ({ right: t % 200 < 150, jumpPressed: t % 90 === 0, jumpHeld: t % 90 < 20 });
    expect(play(7, s)).toBe(play(7, s));
    expect(play(7, s)).not.toBe(play(7, (t) => ({ left: t % 200 < 150 })));
  });

  it('opens the exit when the seals are gone; standing in it is not enough, W in it clears', () => {
    const card = parseCard('2C');
    const sim = createLevelSim(buildLevel(reg.level('2C'), card), newRun(1, new RngStreams(1)), reg, 1);
    expect(sim.state.objective.exitOpen).toBe(false);
    sim.clearSeals();
    expect(sim.state.objective.exitOpen).toBe(true);
    // The exit (P2-T16.3: the graybox's index gate at the far end of its last corridor).
    const e = sim.level.exit;
    sim.teleport(e.x - FRAME + 1.5, e.y - FRAME + e.h);
    for (let t = 0; t < 120 && !sim.result; t++) sim.step(NO_INPUT);
    // The user, 2026-12-09: the gate waits for W; held W (no fresh press) does not leave either.
    expect(sim.result).toBeNull();
    expect(sim.state.atExit).toBe(true);
    sim.step({ ...NO_INPUT, up: true });
    expect(sim.result).toBeNull();
    sim.step({ ...NO_INPUT, up: true, upPressed: true });
    expect(sim.result).toBe('clear');
  });

  it('W outside the gate does nothing', () => {
    const sim = createLevelSim(buildLevel(reg.level('2C'), parseCard('2C')), newRun(1, new RngStreams(1)), reg, 1);
    sim.clearSeals();
    for (let t = 0; t < 30; t++) sim.step({ ...NO_INPUT, up: true, upPressed: t % 2 === 0 });
    expect(sim.state.atExit).toBe(false);
    expect(sim.result).toBeNull();
  });
});

describe('camera rig (DESIGN_BIBLE §3.2)', () => {
  it('centres a card smaller than the view and clamps 3 tiles past a big one', () => {
    const small = new CameraRig(640, 360, 15 * 16, 21 * 16);
    small.snap({ x: 100, feet: 100, facing: 1, grounded: true, look: 0, still: true });
    expect(small.scroll(0).x).toBe(Math.round((15 * 16 - 640) / 2));
    const big = new CameraRig(640, 360, 70 * 16, 50 * 16);
    big.snap({ x: 0, feet: 0, facing: 1, grounded: true, look: 0, still: true });
    expect(big.scroll(0)).toEqual({ x: -48, y: -48 });
  });

  it('clamps a free level to its bound: at most 1 tile of it shows (P2-T16.3)', () => {
    const W = 52 * 16;
    const H = 32 * 16;
    const rig = new CameraRig(640, 360, W, H, -16);
    rig.snap({ x: 0, feet: 0, facing: 1, grounded: true, look: 0, still: true });
    expect(rig.scroll(0)).toEqual({ x: 16, y: 16 });
    rig.snap({ x: W, feet: H + 100, facing: 1, grounded: true, look: 0, still: true });
    expect(rig.scroll(0)).toEqual({ x: W - 16 - 640, y: H - 16 - 360 });
    // Smaller than the view (with the margin): centred.
    const small = new CameraRig(640, 360, 28 * 16, 20 * 16, -16);
    small.snap({ x: 0, feet: 0, facing: 1, grounded: true, look: 0, still: true });
    expect(small.scroll(0)).toEqual({ x: Math.round((28 * 16 - 640) / 2), y: Math.round((20 * 16 - 360) / 2) });
  });

  it('follows with critical damping (no overshoot) and shake decays', () => {
    const rig = new CameraRig(640, 360, 2000, 2000);
    rig.snap({ x: 500, feet: 500, facing: 1, grounded: true, look: 0, still: true });
    const target = { x: 900, feet: 500, facing: 1 as const, grounded: true, look: 0 as const, still: false };
    let max = 0;
    for (let i = 0; i < 240; i++) {
      rig.update(target, 1 / 120);
      max = Math.max(max, rig.cx);
    }
    expect(max).toBeLessThanOrEqual(900 + 2.5 * 16 + 0.5);
    expect(rig.cx).toBeGreaterThan(900 + 2.5 * 16 - 2);
    rig.addTrauma(0.5);
    for (let i = 0; i < 120; i++) rig.update(target, 1 / 120);
    expect(rig.trauma).toBe(0);
  });
});
