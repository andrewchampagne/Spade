/**
 * Sporeling (♣ crawler, P3-AN-T08): it wanders its ledge, waddles at Nil once aware, winds up 60 ticks (≥ 54) with a
 * glint and the tell, hops at him (never past its ledge), lands in a spore shock (1 heart, wider than its body), then
 * lies splatted (punish). A windup hit cancels the hop; a mid-hop hit spends it. It rolls in ♣ crawler slots.
 * Deterministic.
 */
import { describe, expect, it } from 'vitest';
import clubs from '../../src/content/clubs/index.ts';
import { SPORELING, type SporelingState } from '../../src/content/clubs/enemies/sporeling.ts';
import { Rng } from '../../src/core/rng.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { rollEnemy } from '../../src/sim/level/roll.ts';
import { actorRig } from '../helpers/actor.ts';

/** A walled room: a floor at row 10 and a ledge (cols 6–14) at row 6, open air under it. */
const GRID = [
  '##############################',
  '#............................#',
  '#............................#',
  '#............................#',
  '#............................#',
  '#............................#',
  '#.....#########..............#',
  '#............................#',
  '#............................#',
  '#............................#',
  '##############################',
];
const rig = (seed = 1, nil = { x: 27, y: 2 }) => actorRig({ grid: GRID, packs: [clubs], seed, nil });
const st = (a: ActorRecord): SporelingState => a.state as SporelingState;
const HALF = 8 / 16;

describe('sporeling', () => {
  it('wanders its ledge at 1.4 tiles/s, never off it, and keeps to a `patrol` reach', () => {
    const r = rig();
    const m = r.spawn('sporeling', 10, 6);
    const p = r.spawn('sporeling', 20, 10, { patrol: 2 });
    let lo = m.x;
    let hi = m.x;
    let plo = p.x;
    let phi = p.x;
    r.step(2400, () => {
      lo = Math.min(lo, m.x);
      hi = Math.max(hi, m.x);
      plo = Math.min(plo, p.x);
      phi = Math.max(phi, p.x);
    });
    expect(lo).toBeGreaterThanOrEqual(6 + HALF - 0.05);
    expect(hi).toBeLessThanOrEqual(15 - HALF + 0.05);
    expect(hi - lo).toBeGreaterThan(6);
    expect(m.y).toBe(6);
    expect(plo).toBeGreaterThanOrEqual(18 - 0.1);
    expect(phi).toBeLessThanOrEqual(22 + 0.1);
    expect(r.of('glint')).toEqual([]);
    const x0 = m.x;
    r.step(12);
    expect(Math.abs(m.x - x0)).toBeCloseTo((SPORELING.walk * 12) / 120, 1);
  });

  it('waddles at Nil, winds up 60 ticks (≥ 54) with a glint and the tell, hops, and lands in a spore shock', () => {
    const r = rig(1, { x: 22, y: 10 });
    const m = r.spawn('sporeling', 14, 10, { facing: 1 });
    let tellAt = -1;
    let fireAt = -1;
    let landAt = -1;
    let x0 = 0;
    let landX = 0;
    let landY = 0;
    let air = false;
    r.step(900, (t) => {
      const s = st(m);
      if (tellAt < 0 && s.cyc.stage === 'windup') {
        tellAt = t;
        x0 = m.x;
      }
      if (tellAt >= 0 && fireAt < 0 && s.cyc.stage === 'active') {
        fireAt = t;
        // Nil steps one tile past where it will land: clear of its body, inside the shock.
        r.nil.x = x0 + Math.min(4, 22 - x0) + 1.1;
      }
      if (fireAt >= 0 && landAt < 0) {
        if (!m.onGround) air = true;
        if (s.cyc.stage === 'recover') ((landAt = t), (landX = m.x), (landY = m.y));
      }
    });
    expect(SPORELING.windup).toBeGreaterThanOrEqual(54);
    expect(22 - x0).toBeLessThanOrEqual(SPORELING.reach + 1e-6);
    expect(fireAt - tellAt).toBe(SPORELING.windup);
    const g = r.of('glint').find((e) => e.actor === m.uid)!;
    expect(r.of('cue').some((c) => c.id === 'enemy.sporeling.tell' && c.tick === g.tick)).toBe(true);
    expect(r.of('cue').some((c) => c.id === 'enemy.sporeling.attack' && c.tick === fireAt - 1)).toBe(true);
    expect(air).toBe(true);
    expect(landAt - fireAt).toBeGreaterThanOrEqual(SPORELING.hop.ticks - 4);
    expect(landAt - fireAt).toBeLessThanOrEqual(SPORELING.hop.ticks + 4);
    expect(Math.abs(landX - (x0 + Math.min(4, 22 - x0)))).toBeLessThan(0.3);
    expect(landY).toBe(10);
    const impact = r.of('cue').find((c) => c.id === 'enemy.sporeling.impact')!;
    expect(impact.tick).toBe(landAt - 1);
    expect(r.nilHits.length).toBeGreaterThanOrEqual(1);
    expect(r.nilHits[0]!).toMatchObject({ hearts: SPORELING.land.damage, tick: impact.tick });
    const vfx = new Set(r.of('vfx').map((v) => v.id));
    for (const id of ['sporeling.charge', 'sporeling.trail', 'sporeling.land']) expect(vfx.has(id)).toBe(true);
  });

  it('lies splatted through the recovery, then waits out its cooldown', () => {
    const r = rig(1, { x: 18, y: 10 });
    const m = r.spawn('sporeling', 15, 10, { facing: 1 });
    let landAt = -1;
    let readyAt = -1;
    let cool = 0;
    r.step(900, (t) => {
      const s = st(m);
      if (landAt < 0 && s.cyc.stage === 'recover') landAt = t;
      if (landAt >= 0 && readyAt < 0 && s.cyc.stage === 'ready') ((readyAt = t), (cool = s.cyc.cooldown));
      if (landAt >= 0 && readyAt < 0) expect(m.vx).toBe(0);
    });
    expect(readyAt - landAt).toBe(SPORELING.recover);
    expect(cool).toBe(SPORELING.cooldown);
  });

  it('never hops past its ledge end', () => {
    // Nil hangs level with the ledge, past its end: it closes to the edge, then hops in place.
    const r = rig(1, { x: 18, y: 6 });
    const m = r.spawn('sporeling', 11, 6, { facing: 1 });
    let hops = 0;
    r.step(1500, () => {
      if (st(m).cyc.stage === 'active') hops++;
      expect(m.x).toBeLessThanOrEqual(15 - HALF + 0.3);
    });
    expect(hops).toBeGreaterThan(0);
    expect(m.y).toBe(6);
    expect(m.onGround).toBe(true);
  });

  it('a hit during the windup cancels the hop; a hit mid-hop spends it (no shock)', () => {
    const r = rig(1, { x: 18, y: 10 });
    const m = r.spawn('sporeling', 15, 10, { facing: 1 });
    r.step(400, () => {
      if (st(m).cyc.stage === 'windup' && st(m).cyc.t === 20 && r.of('cue').filter((c) => c.id === 'enemy.sporeling.attack').length === 0)
        r.hit(m, { damage: 1 });
    });
    const first = r.of('glint')[0]!;
    expect(r.of('cue').some((c) => c.id === 'enemy.sporeling.attack' && c.tick < first.tick + SPORELING.windup)).toBe(false);

    const q = rig(1, { x: 18, y: 10 });
    const n = q.spawn('sporeling', 15, 10, { facing: 1 });
    let hit = false;
    q.step(600, () => {
      if (!hit && st(n).cyc.stage === 'active' && st(n).cyc.t === 8) {
        q.hit(n, { damage: 1 });
        hit = true;
      }
    });
    expect(hit).toBe(true);
    expect(q.of('vfx').some((v) => v.id === 'sporeling.land.soft')).toBe(true);
    const soft = q.of('vfx').find((v) => v.id === 'sporeling.land.soft')!;
    expect(q.of('cue').some((c) => c.id === 'enemy.sporeling.impact' && c.tick === soft.tick)).toBe(false);
  });

  it('dies in a puff of light; 20 HP; a pogo target', () => {
    const r = rig();
    const m = r.spawn('sporeling', 10, 10);
    expect(r.hit(m, { damage: 10 })).toMatchObject({ killed: false });
    expect(r.hit(m, { damage: 10 })).toMatchObject({ killed: true });
    r.step(60);
    expect(r.of('light').some((l) => l.radius === SPORELING.light.radius && l.color === SPORELING.light.color)).toBe(true);
    expect(r.of('cue').some((c) => c.id === 'enemy.sporeling.die')).toBe(true);
    expect(clubs.enemies?.find((e) => e.id === 'sporeling')?.pogo).toBe(true);
  });

  it('rolls in ♣ crawler slots beside the Glowmite (and the Tallow Pilgrim)', () => {
    const rng = new Rng(5);
    const ids = new Set<string>();
    for (let i = 0; i < 200; i++) ids.add(rollEnemy(rng, ['crawler'], 'C').id);
    expect([...ids].sort()).toEqual(['glowmite', 'sporeling', 'tallow-pilgrim']);
  });

  it('is deterministic: same seed, same state', () => {
    const run = (): number => {
      const r = rig(7, { x: 20, y: 10 });
      r.spawn('sporeling', 14, 10);
      r.spawn('sporeling', 9, 6, { patrol: 3 });
      r.step(1200);
      return r.hash();
    };
    expect(run()).toBe(run());
  });
});
