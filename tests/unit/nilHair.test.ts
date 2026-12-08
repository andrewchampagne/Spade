import { describe, expect, it } from 'vitest';
import nilSheet from '../../assets/core/grids/nil.grid.ts';
import { NIL_FRAME, NIL_HAIR, nilAnchors } from '../../src/content/core/nilRig.ts';
import { NIL_CLIPS } from '../../src/sim/tuning.ts';
import { HairTone, NilHair, hairKey, type HairPt } from '../../src/phaser/nilHair.ts';

const anchors = nilAnchors();
type Roots = (readonly [HairPt, HairPt])[];

/** The locks of a frame in screen px for a sprite standing at (sx, feet), facing right. */
function rootsAt(clip: string, frame: number, sx: number, feet: number): Roots {
  return anchors[clip]![frame]!.hair.map(([b, t]) => [[sx + b[0], feet + b[1]], [sx + t[0], feet + t[1]]] as const);
}

const DT = 1 / 60;

describe("Nil's hair (the user, 2026-12-08: flowing, like Mikasa's)", () => {
  it('has one lock (the mass of hair) in every frame, painted in the frame itself and inside it', () => {
    for (const [clip, spec] of Object.entries(NIL_CLIPS)) {
      for (let f = 0; f < spec.frames; f++) {
        const a = anchors[clip]![f]!;
        expect(a.hair.length, `${clip}/${f}`).toBe(NIL_HAIR.length);
        const rows = nilSheet.clips[clip]![f]!;
        a.hair.forEach(([base, tip], i) => {
          for (const [x, y] of [base, tip]) {
            expect(Math.abs(x)).toBeLessThan(NIL_FRAME.w / 2 - 2);
            expect(y + NIL_FRAME.feet).toBeGreaterThan(0);
            expect(y + NIL_FRAME.feet).toBeLessThan(NIL_FRAME.h);
          }
          // The lock is the hair's own axis: it points back from the head and is as long as its spec says.
          expect(Math.hypot(tip[0] - base[0], tip[1] - base[1])).toBeGreaterThan(NIL_HAIR[i]!.len * 0.7);
          expect(Math.hypot(tip[0] - base[0], tip[1] - base[1])).toBeLessThan(NIL_HAIR[i]!.len + 1);
          expect(tip[0]).toBeLessThan(a.skull[0] - 3);
          // The frame paints the lock up to its tip (the live strand takes over there); the dissolve frames scatter it.
          if (a.form >= 1) {
            const px = Math.floor(tip[0] + NIL_FRAME.w / 2 - Math.sign(tip[0] - base[0]) * 0.5);
            const py = Math.floor(tip[1] + NIL_FRAME.feet + 0.5);
            expect(rows[py]![px], `${clip}/${f} lock ${i} at ${px},${py}`).not.toBe('0');
          }
        });
      }
    }
  });

  it('streams back when he runs, lifts when he falls, droops when he stands', () => {
    const run = new NilHair();
    for (let n = 0; n < 120; n++) run.update(rootsAt('run', n % 10, 60 + Math.round(n * 2.4), 60), -1, 1, n * DT, DT, 1.44, false);
    const rx = 60 + Math.round(119 * 2.4);
    run.strands.forEach((s) => {
      const tip = s.points[s.points.length - 1]!;
      expect(rx - tip.x, 'a run trails the hair behind him').toBeGreaterThan(9);
      expect(Math.abs(tip.y - (60 - 30)), 'and streams it level, not hanging').toBeLessThan(11);
    });

    const fall = new NilHair();
    for (let n = 0; n < 60; n++) fall.update(rootsAt('fall', n % 4, 60, 20 + n * 6), -1, 1, n * DT, DT, 6, false);
    const top = fall.strands[0]!;
    const fallRoot = rootsAt('fall', 59 % 4, 60, 20 + 59 * 6)[0]![1][1];
    expect(top.points[top.points.length - 1]!.y - fallRoot, 'a fall lifts the tail').toBeLessThan(2);

    const idle = new NilHair();
    for (let n = 0; n < 240; n++) idle.update(rootsAt('idle', Math.floor((n * 2) / 13) % 8, 60, 60), -1, 1, n * DT, DT, 0, false);
    const low = idle.strands[0]!;
    const idleRoot = rootsAt('idle', 0, 60, 60)[0]![1][1];
    expect(low.points[low.points.length - 1]!.y - idleRoot, 'standing, the tail tip droops below its root').toBeGreaterThan(1);
  });

  it('keeps every link its length and the first two on the lock (flexible, never stretched)', () => {
    const hair = new NilHair();
    for (let n = 0; n < 200; n++) hair.update(rootsAt('run', n % 10, 60 + n * 3, 60), -1, 1, n * DT, DT, 1.8, false);
    hair.strands.forEach((s, i) => {
      const pts = s.points;
      for (let k = 2; k < pts.length; k++) expect(Math.abs(Math.hypot(pts[k]!.x - pts[k - 1]!.x, pts[k]!.y - pts[k - 1]!.y) - NIL_HAIR[i]!.seg)).toBeLessThan(0.25);
      const [, tip] = rootsAt('run', 199 % 10, 60 + 199 * 3, 60)[i]!;
      expect(pts[1]!.x).toBeCloseTo(tip[0], 5);
      expect(pts[1]!.y).toBeCloseTo(tip[1], 5);
    });
  });

  it('holds still in hit-stop and is deterministic', () => {
    const a = new NilHair();
    const b = new NilHair();
    for (let n = 0; n < 90; n++) {
      a.update(rootsAt('run', n % 10, 60 + n * 2, 60), -1, 1, n * DT, DT, 1.4, false);
      b.update(rootsAt('run', n % 10, 60 + n * 2, 60), -1, 1, n * DT, DT, 1.4, false);
    }
    expect(a.strands.map((s) => s.points)).toEqual(b.strands.map((s) => s.points));
    const before = JSON.stringify(a.strands.map((s) => s.points.slice(2)));
    for (let n = 0; n < 30; n++) a.update(rootsAt('run', 3, 60 + 180, 60), -1, 1, (90 + n) * DT, DT, 1.4, true);
    expect(JSON.stringify(a.strands.map((s) => s.points.slice(2)))).toBe(before);
  });

  it('draws ribbons in whole pixels: hair only past the lock, never behind the skull, ink outside the hair', () => {
    const hair = new NilHair();
    const roots = rootsAt('idle', 0, 60, 60);
    for (let n = 0; n < 120; n++) hair.update(roots, -1, 1, n * DT, DT, 0, false);
    const a = anchors['idle']![0]!;
    const hx = 60 + a.skull[0];
    const hy = 60 + a.skull[1];
    const hidden = (x: number, y: number): boolean => (x + 0.5 - hx) ** 2 + (y + 0.5 - hy) ** 2 < 4.5 * 4.5;
    const r = hair.raster(roots, 1, 1, hidden);
    expect(r.hair.size).toBeGreaterThan(8);
    for (const k of r.hair.keys()) {
      const x = Math.floor(k / 65536) - 8192;
      const y = (k % 65536) - 8192;
      expect(hidden(x, y)).toBe(false);
      // Past the lock: not on the head's side of the plane through the tip.
      const past = roots.some(([base, tip]) => ((x + 0.5 - tip[0]) * (tip[0] - base[0]) + (y + 0.5 - tip[1]) * (tip[1] - base[1])) / NIL_HAIR[0]!.len >= -1.6);
      expect(past).toBe(true);
    }
    for (const [x, y] of r.ink) expect(r.hair.has(hairKey(x, y))).toBe(false);
    for (const tone of r.hair.values()) expect([HairTone.Shadow, HairTone.Body, HairTone.Light]).toContain(tone);
  });

  it('never blinks: standing, no hair pixel is on or off for a single frame', () => {
    const hair = new NilHair();
    const frames: Set<number>[] = [];
    for (let n = 0; n < 300; n++) {
      const roots = rootsAt('idle', Math.floor((n * 2) / 13) % 8, 60, 60);
      hair.update(roots, -1, 1, n * DT, DT, 0, false);
      frames.push(new Set(hair.raster(roots, 1, 1, () => false).hair.keys()));
    }
    let blips = 0;
    for (let i = 61; i < 299; i++) {
      for (const k of new Set([...frames[i - 1]!, ...frames[i]!, ...frames[i + 1]!])) {
        const [a, b, c] = [frames[i - 1]!.has(k), frames[i]!.has(k), frames[i + 1]!.has(k)];
        if (a === c && b !== a) blips++;
      }
    }
    expect(blips).toBe(0);
  });
});

describe("Nil's head is a setting (the user, 2026-12-08: \"make the hair and hood an adjustable change in the settings\")", () => {
  it('has both looks: a sheet, anchors with one root inside the frame, and a ribbon that steps, for each', () => {
    for (const look of ['hood', 'hair'] as const) {
      const a = nilAnchors(look);
      for (const [clip, spec] of Object.entries(NIL_CLIPS)) {
        for (let f = 0; f < spec.frames; f++) {
          expect(a[clip]![f]!.hair, `${look} ${clip}/${f}`).toHaveLength(1);
          const [base, tip] = a[clip]![f]!.hair[0]!;
          for (const [x, y] of [base, tip]) {
            expect(Math.abs(x)).toBeLessThan(NIL_FRAME.w / 2 - 2);
            expect(y + NIL_FRAME.feet).toBeGreaterThan(0);
          }
        }
      }
      const hair = new NilHair(look);
      for (let n = 0; n < 60; n++) hair.update(a['run']![n % 10]!.hair.map(([b, t]) => [[60 + b[0], 60 + b[1]], [60 + t[0], 60 + t[1]]] as const), -1, 1, n * DT, DT, 1.4, false);
      for (const p of hair.strands[0]!.points) expect(Number.isFinite(p.x + p.y)).toBe(true);
    }
    expect(nilAnchors('hood')).not.toBe(nilAnchors('hair'));
  });

  it('defaults to the hood', async () => {
    const { DEFAULT_SETTINGS } = await import('../../src/ui/store.ts');
    expect(DEFAULT_SETTINGS.hair).toBe(false);
    expect(nilSheet.id).toBe('nil');
  });
});
