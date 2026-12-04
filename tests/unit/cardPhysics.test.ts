// Ported from the demo's tests/unit/cardPhysics.test.ts (ARCHITECTURE §13): paths renamed, assertions unchanged.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { CardPhysics, initRapier } from '../../src/table/physics/cardPhysics.ts';
import { spillLayout } from '../../src/table/shuffle/spill.ts';

beforeAll(async () => {
  await initRapier();
});

function lcg(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

describe('card physics (Rapier, cm units)', () => {
  it('a single card rests on the felt', () => {
    const ph = new CardPhysics(2);
    ph.setMode(1, 'script');
    ph.setPoseImmediate(0, new THREE.Vector3(0, 0.035, 0), new THREE.Quaternion());
    for (let k = 0; k < 240; k++) ph.step();
    expect(ph.bodies[0]!.translation().y).toBeGreaterThan(0.0);
    expect(ph.bodies[0]!.translation().y).toBeLessThan(0.05);
    ph.dispose();
  });

  it('spilled cards settle and survive a palm wash without tunnelling', () => {
    const ph = new CardPhysics(55);
    const spots = spillLayout(54, lcg(7));
    for (let i = 0; i < 54; i++) {
      const s = spots[i]!;
      ph.setPoseImmediate(i, new THREE.Vector3(s.x, s.y, s.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.yaw));
    }
    ph.setMode(54, 'script');
    for (let k = 0; k < 240; k++) ph.step();
    ph.setPalmTarget(-20, 0);
    ph.enablePalm(true);
    for (let k = 0; k < 600; k++) {
      const a = (k / 600) * Math.PI * 6;
      ph.setPalmTarget(Math.cos(a) * 18, 2 + Math.sin(a) * 14);
      ph.step();
    }
    ph.enablePalm(false);
    for (let k = 0; k < 600; k++) ph.step();
    const ys = ph.bodies.slice(0, 54).map((b) => b.translation().y);
    expect(ph.rescued).toBe(0);
    expect(Math.min(...ys)).toBeGreaterThan(-0.05);
    expect(ph.awakeCount()).toBe(0);
    ph.dispose();
  });

  it('tossed discards freeze into a pile', () => {
    const ph = new CardPhysics(12);
    for (let i = 0; i < 12; i++) ph.setMode(i, 'script');
    for (let d = 0; d < 12; d++) {
      ph.setPoseImmediate(d, new THREE.Vector3(1.5, 0.5, 9.5), new THREE.Quaternion());
      ph.setMode(d, 'dynamic');
      ph.autoFreeze.add(d);
      ph.bodies[d]!.setLinvel({ x: 30, y: 150, z: -30 }, true);
      for (let k = 0; k < 360; k++) ph.step();
      expect(ph.modes[d]).toBe('frozen');
    }
    expect(ph.rescued).toBe(0);
    ph.dispose();
  });
});
