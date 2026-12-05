/** Glowmite (♣ crawler, DESIGN_BIBLE §13.2): patrol, contact, no attack, the death pulse, determinism. */
import { describe, expect, it } from 'vitest';
import clubs from '../../src/content/clubs/index.ts';
import { GLOWMITE } from '../../src/content/clubs/enemies/glowmite.ts';
import { actorRig } from '../helpers/actor.ts';

/** A walled room: a floor at row 10 and a ledge (cols 6–14) at row 6, open air under it. */
const GRID = [
  '########################',
  '#......................#',
  '#......................#',
  '#......................#',
  '#......................#',
  '#......................#',
  '#.....#########........#',
  '#......................#',
  '#......................#',
  '#......................#',
  '########################',
];
const rig = (seed = 1) => actorRig({ grid: GRID, packs: [clubs], seed, nil: { x: 22, y: 2 } });
const HALF = 7 / 16;

describe('glowmite', () => {
  it('patrols its ledge at 2.5 tiles/s and turns at both ledge ends', () => {
    const r = rig();
    const m = r.spawn('glowmite', 10, 6);
    let lo = m.x;
    let hi = m.x;
    let turns = 0;
    let facing = m.facing;
    r.step(2000, () => {
      lo = Math.min(lo, m.x);
      hi = Math.max(hi, m.x);
      if (m.facing !== facing) (turns++, (facing = m.facing));
    });
    expect(lo).toBeGreaterThanOrEqual(6 + HALF - 0.05);
    expect(hi).toBeLessThanOrEqual(15 - HALF + 0.05);
    expect(m.y).toBe(6);
    expect(turns).toBeGreaterThanOrEqual(4);
    const x0 = m.x;
    r.step(12);
    expect(Math.abs(m.x - x0)).toBeCloseTo((GLOWMITE.speed * 12) / 120, 1);
  });

  it('turns at walls on the floor', () => {
    const r = rig();
    const m = r.spawn('glowmite', 3, 10);
    let lo = m.x;
    let hi = m.x;
    r.step(2400, () => ((lo = Math.min(lo, m.x)), (hi = Math.max(hi, m.x))));
    expect(lo).toBeGreaterThanOrEqual(1 + HALF - 0.05);
    expect(hi).toBeLessThanOrEqual(23 - HALF + 0.05);
    expect(hi - lo).toBeGreaterThan(18);
  });

  it('keeps to its `patrol` reach when the level sets one', () => {
    const r = rig();
    const m = r.spawn('glowmite', 12, 10, { patrol: 2 });
    let lo = m.x;
    let hi = m.x;
    r.step(1200, () => ((lo = Math.min(lo, m.x)), (hi = Math.max(hi, m.x))));
    expect(lo).toBeGreaterThanOrEqual(10 - 0.1);
    expect(hi).toBeLessThanOrEqual(14 + 0.1);
  });

  it('is contact only: 1 heart on touch, never a windup or an attack', () => {
    const r = rig();
    const m = r.spawn('glowmite', 10, 10);
    r.step(600);
    expect(r.of('glint').filter((g) => g.actor === m.uid)).toEqual([]);
    expect(r.nilHits).toEqual([]);
    r.step(1, () => ((r.nil.x = m.x), (r.nil.y = m.y)));
    r.step(2);
    expect(r.nilHits.map((h) => h.hearts)).toEqual([1]);
  });

  it('dies in a light pulse: 5 tiles for 3 s, cyan', () => {
    const r = rig();
    const m = r.spawn('glowmite', 10, 10);
    expect(r.hit(m, { damage: 20 })).toMatchObject({ killed: true });
    r.step(60);
    const pulse = r.of('light').find((l) => l.radius === GLOWMITE.pulse.radius);
    expect(pulse).toMatchObject({ radius: 5, ticks: 360, color: '#5fe3d2' });
    expect(r.of('cue').some((c) => c.id === 'enemy.glowmite.die')).toBe(true);
  });

  it('is deterministic: same seed, same state', () => {
    const run = (): number => {
      const r = rig(7);
      r.spawn('glowmite', 4, 10);
      r.spawn('glowmite', 9, 6, { patrol: 3 });
      r.step(900);
      return r.hash();
    };
    expect(run()).toBe(run());
  });
});
