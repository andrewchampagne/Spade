/** Longbow Archer (♦ ranged, DESIGN_BIBLE §13.4): spacing, the draw (≥ 54 ticks, glint, cue), each variant's shot, sight, the duck, determinism. */
import { describe, expect, it } from 'vitest';
import diamonds from '../../src/content/diamonds/index.ts';
import { ARCHER, type ArcherState, type ArcherVariant } from '../../src/content/diamonds/enemies/longbowArcher.ts';
import type { ProjectileSpec } from '../../src/schema/index.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { T } from '../../src/sim/platformer/tilemap.ts';
import { FEEL } from '../../src/sim/tuning.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(40, 14, 10);
const rig = (seed = 1, nil = { x: 18, y: 10 }, grid = GRID) => actorRig({ grid, packs: [diamonds], seed, nil });
const st = (a: ActorRecord): ArcherState => a.state as ArcherState;

/** Runs an archer against a still Nil; records every shot (spec and tick) and the stages. */
function shoot(variant: ArcherVariant, opts: { nilX?: number; ticks?: number; invulnerable?: boolean } = {}) {
  const r = rig(1, { x: opts.nilX ?? 18, y: 10 });
  r.nil.invulnerable = opts.invulnerable ?? true;
  const a = r.spawn('longbow-archer', 10, 10, { variant });
  const shots: { spec: ProjectileSpec; tick: number }[] = [];
  const seen = new Set<number>();
  let tellAt = -1;
  let fireAt = -1;
  let ducked = false;
  r.step(opts.ticks ?? 400, (t) => {
    for (const p of r.sys.projectiles.list) if (!seen.has(p.uid)) (seen.add(p.uid), shots.push({ spec: p.spec, tick: t }));
    if (tellAt < 0 && st(a).cyc.stage === 'windup') tellAt = t;
    if (tellAt >= 0 && fireAt < 0 && st(a).cyc.stage === 'active') fireAt = t;
    ducked ||= a.anim.startsWith('duck');
  });
  return { r, a, shots, tellAt, fireAt, ducked };
}

describe('longbow archer', () => {
  it('keeps 6–9 tiles: backs off when Nil is close', () => {
    const r = rig(1, { x: 13, y: 10 });
    const a = r.spawn('longbow-archer', 10, 10, { variant: 'longbow' });
    r.step(60);
    expect(a.x).toBeLessThan(9.6);
  });

  it('draws for ≥ 54 ticks with a glint and the tell before every shot (each variant its own draw)', () => {
    for (const variant of ['longbow', 'crossbow', 'fire'] as const) {
      const { r, a, tellAt, fireAt, shots } = shoot(variant);
      expect(fireAt - tellAt).toBeGreaterThanOrEqual(54);
      expect(fireAt - tellAt).toBe(ARCHER.variants[variant].windup);
      const glint = r.of('glint').find((g) => g.actor === a.uid)!;
      expect(r.of('cue').some((c) => c.id === 'enemy.longbow-archer.tell' && c.tick === glint.tick)).toBe(true);
      expect(shots.length).toBeGreaterThan(0);
    }
  });

  it('longbow: an arcing volley of 3 light arrows, 6 ticks apart, short of, on and past Nil', () => {
    const { shots, fireAt } = shoot('longbow', { ticks: 200 });
    const volley = shots.filter((s) => s.tick <= fireAt + 20);
    expect(volley.length).toBe(3);
    expect(volley[1]!.tick - volley[0]!.tick).toBe(6);
    expect(volley[2]!.tick - volley[1]!.tick).toBe(6);
    for (const { spec } of volley) {
      expect(spec.heavy).toBeFalsy();
      expect(spec.gravity).toBe(1);
      expect(spec.vy).toBeLessThan(0);
      expect(spec.sprite).toBe('diamonds-arrow-r');
    }
    expect(volley[0]!.spec.vx).toBeLessThan(volley[1]!.spec.vx);
    expect(volley[1]!.spec.vx).toBeLessThan(volley[2]!.spec.vx);
    // Facing left it looses left-flying arrows.
    const left = rig(1, { x: 2, y: 10 });
    left.nil.invulnerable = true;
    left.spawn('longbow-archer', 10, 10, { variant: 'longbow' });
    const sprites = new Set<string>();
    left.step(250, () => left.sys.projectiles.list.forEach((p) => sprites.add(p.spec.sprite)));
    expect([...sprites]).toEqual(['diamonds-arrow-l']);
  });

  it('crossbow: one flat, fast, heavy bolt, chest-high (a crouch passes under it), and a slower reload', () => {
    const { a, shots, fireAt } = shoot('crossbow', { ticks: 200 });
    const volley = shots.filter((s) => s.tick <= fireAt + 20);
    expect(volley.length).toBe(1);
    const b = volley[0]!.spec;
    expect(b.heavy).toBe(true);
    expect(b.gravity).toBe(0);
    expect(b.vy).toBe(0);
    expect(Math.abs(b.vx)).toBe(ARCHER.bolt.speed);
    expect(b.sprite).toBe('diamonds-bolt-r');
    const bottom = a.y - b.y - b.radius / 16;
    const top = a.y - b.y + b.radius / 16;
    expect(bottom).toBeGreaterThan(FEEL.crouchH);
    expect(top).toBeLessThan(FEEL.hitboxH);
    expect(ARCHER.variants.crossbow.cooldown).toBeGreaterThan(ARCHER.variants.longbow.cooldown);
  });

  it('fire: one arcing fire arrow that burns a plank (ignite 240) and leaves an ember glow; it carries its ember', () => {
    const { r, shots, fireAt } = shoot('fire', { ticks: 200 });
    const volley = shots.filter((s) => s.tick <= fireAt + 20);
    expect(volley.length).toBe(1);
    const f = volley[0]!.spec;
    expect(f.ignite).toBe(240);
    expect(f.impactLight).toBeDefined();
    expect(f.impactLight!.ticks).toBe(240);
    expect(f.gravity).toBe(1);
    expect(f.sprite).toBe('diamonds-fire-arrow-r');
    expect(f.heavy).toBeFalsy();
    expect(r.of('light').length).toBeGreaterThan(10);
    expect(r.of('cue').some((c) => c.id === 'enemy.longbow-archer.fire')).toBe(true);
  });

  it('the fire arrow sets a one-way plank burning where it lands', () => {
    const grid = GRID.map((row, y) => (y === 9 ? `#${'.'.repeat(15)}${'='.repeat(6)}${'.'.repeat(17)}#` : row));
    const r = rig(1, { x: 18, y: 9 }, grid);
    r.nil.invulnerable = true;
    r.spawn('longbow-archer', 10, 10, { variant: 'fire' });
    let burned = false;
    r.step(400, () => {
      for (let x = 16; x <= 21; x++) burned ||= r.map.get(x, 9) !== T.OneWay;
    });
    expect(burned).toBe(true);
    expect(r.of('light').some((l) => l.radius === ARCHER.fire.light.radius && l.ticks === ARCHER.fire.light.ticks)).toBe(true);
  });

  it('needs sight to fire: a wall between them, no draw', () => {
    const grid = GRID.map((row, y) => (y < 10 ? `${row.slice(0, 14)}#${row.slice(15)}` : row));
    const r = rig(1, { x: 18, y: 10 }, grid);
    const a = r.spawn('longbow-archer', 10, 10, { variant: 'longbow' });
    r.step(500);
    expect(r.of('glint').filter((g) => g.actor === a.uid).length).toBe(0);
    expect(r.sys.projectiles.list.length).toBe(0);
  });

  it('ducks behind cover to reload after a shot, and a hit during the draw spoils it', () => {
    expect(shoot('longbow').ducked).toBe(true);
    const r = rig(1, { x: 18, y: 10 });
    r.nil.invulnerable = true;
    const a = r.spawn('longbow-archer', 10, 10, { variant: 'crossbow' });
    r.step(300, () => {
      if (st(a).cyc.stage === 'windup' && st(a).cyc.t === 20) r.hit(a, { damage: 1 });
    });
    expect(r.of('cue').some((c) => c.id === 'enemy.longbow-archer.crossbow' && c.tick < 300)).toBe(false);
  });

  it('is deterministic: same seed, same state', () => {
    const go = (): number => {
      const r = rig(5, { x: 20, y: 10 });
      r.spawn('longbow-archer', 8, 10);
      r.spawn('longbow-archer', 32, 10);
      r.step(1500, (t) => (r.nil.x = 20 + Math.sin(t / 70) * 6));
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});
