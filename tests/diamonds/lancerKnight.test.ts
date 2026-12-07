/** Lancer Knight (♦ brute, DESIGN_BIBLE §13.4): the charge's tell, speed and reach, heavy hits, the wall embed, the ledge stop, the jouster's wheel, determinism. */
import { describe, expect, it } from 'vitest';
import diamonds from '../../src/content/diamonds/index.ts';
import { LANCER, LANCER_KNIGHT_DEF, type LancerState } from '../../src/content/diamonds/enemies/lancerKnight.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

const WIDE = room(64, 14, 10);
const rig = (nil: { x: number; y: number }, grid = WIDE, seed = 1) => actorRig({ grid, packs: [diamonds], seed, nil });
const st = (a: ActorRecord): LancerState => a.state as LancerState;

/** Charges (start x, end x, top speed) seen over `n` ticks. */
function watch(r: ReturnType<typeof rig>, a: ActorRecord, n: number): { from: number; to: number; speed: number; end: number }[] {
  const out: { from: number; to: number; speed: number; end: number }[] = [];
  let cur: { from: number; to: number; speed: number; end: number } | null = null;
  r.step(n, () => {
    if (st(a).stage === 'charge') {
      cur ??= { from: a.x, to: a.x, speed: 0, end: -1 };
      cur.to = a.x;
      cur.speed = Math.max(cur.speed, Math.abs(a.vx));
    } else if (cur) {
      cur.to = a.x;
      cur.end = r.tick;
      out.push(cur);
      cur = null;
    }
  });
  return out;
}

describe('lancer knight', () => {
  it('lowers his lance for 0.8 s (glint and tell on one tick), then charges at his speed for at most his reach and reins in', () => {
    const L = LANCER.variants.lancer;
    const r = rig({ x: 22, y: 10 });
    r.nil.invulnerable = true;
    const a = r.spawn('lancer-knight', 12, 10, { variant: 'lancer' });
    const charges = watch(r, a, 500);
    const glint = r.of('glint').find((g) => g.actor === a.uid)!;
    expect(r.of('cue').some((c) => c.id === 'enemy.lancer-knight.tell' && c.tick === glint.tick)).toBe(true);
    const attack = r.of('cue').find((c) => c.id === 'enemy.lancer-knight.attack')!;
    expect(attack.tick - glint.tick).toBe(LANCER.windup);
    expect(LANCER.windup).toBeGreaterThanOrEqual(54);
    expect(charges.length).toBe(1);
    expect(charges[0]!.speed).toBe(L.speed);
    expect(charges[0]!.to - charges[0]!.from).toBeGreaterThan(L.reach - 0.5);
    expect(charges[0]!.to - charges[0]!.from).toBeLessThan(L.reach + 0.3);
    expect(r.of('cue').some((c) => c.id === 'enemy.lancer-knight.impact')).toBe(false);
  });

  it('the charge is heavy: 2 hearts', () => {
    const r = rig({ x: 20, y: 10 });
    r.spawn('lancer-knight', 10, 10, { variant: 'lancer' });
    r.step(300);
    expect(r.nilHits.some((h) => h.hearts === 2)).toBe(true);
  });

  it('a wall embeds the lance: stuck exactly 1 s, with an impact and a shake; then the cooldown', () => {
    const r = rig({ x: 33, y: 10 }, room(40, 14, 10));
    r.nil.invulnerable = true;
    const a = r.spawn('lancer-knight', 25, 10, { variant: 'lancer' });
    let stuck = 0;
    let first = -1;
    r.step(400, () => {
      if (st(a).stage === 'stuck') {
        if (first < 0) first = r.tick;
        stuck++;
      }
    });
    expect(stuck).toBe(LANCER.stuck);
    expect(r.of('cue').some((c) => c.id === 'enemy.lancer-knight.impact')).toBe(true);
    expect(r.of('shake').length).toBeGreaterThan(0);
    // The lance's point is in the wall (column 39); the horse stopped short of it.
    expect(a.x + (LANCER.lance.x + 1) / 16).toBeGreaterThanOrEqual(39);
    expect(a.x + 28 / 16).toBeLessThan(39);
  });

  it('reins in at a ledge instead of riding off it', () => {
    const grid = WIDE.map((row, y) => (y === 10 ? `#${'#'.repeat(29)}${'.'.repeat(33)}#` : y > 10 ? `#${'#'.repeat(29)}${'.'.repeat(33)}#` : row));
    grid[13] = '#'.repeat(64);
    const r = rig({ x: 26, y: 10 }, grid);
    r.nil.invulnerable = true;
    const a = r.spawn('lancer-knight', 16, 10, { variant: 'lancer' });
    r.step(500);
    expect(a.y).toBeCloseTo(10, 3);
    expect(a.x).toBeLessThan(30);
    expect(r.of('cue').some((c) => c.id === 'enemy.lancer-knight.attack')).toBe(true);
  });

  it('the jouster charges at his speed for at most his reach, wheels (a 54-tick glint and tell) and charges back once', () => {
    const J = LANCER.variants.jouster;
    const r = rig({ x: 20, y: 10 });
    r.nil.invulnerable = true;
    const a = r.spawn('lancer-knight', 14, 10, { variant: 'jouster' });
    const charges = watch(r, a, 520);
    expect(charges.length).toBe(2);
    expect(charges[0]!.speed).toBe(J.speed);
    expect(charges[0]!.to - charges[0]!.from).toBeGreaterThan(J.reach - 0.5);
    expect(charges[0]!.to - charges[0]!.from).toBeLessThan(J.reach + 0.3);
    // Back the other way, toward Nil.
    expect(charges[1]!.to).toBeLessThan(charges[1]!.from - (J.reach - 0.5));
    const glints = r.of('glint').filter((g) => g.actor === a.uid);
    const tells = r.of('cue').filter((c) => c.id === 'enemy.lancer-knight.tell');
    const attacks = r.of('cue').filter((c) => c.id === 'enemy.lancer-knight.attack');
    expect(glints.length).toBe(2);
    expect(tells.map((t) => t.tick)).toEqual(glints.map((g) => g.tick));
    expect(attacks[1]!.tick - glints[1]!.tick).toBe(LANCER.wheel);
    expect(LANCER.wheel).toBeGreaterThanOrEqual(54);
    expect(glints[1]!.tick).toBe(charges[0]!.end - 1);
  });

  it('a wall still embeds the jouster, and then there is no second pass', () => {
    const r = rig({ x: 34, y: 10 }, room(40, 14, 10));
    r.nil.invulnerable = true;
    const a = r.spawn('lancer-knight', 30, 10, { variant: 'jouster' });
    let stuck = 0;
    r.step(420, () => (stuck += st(a).stage === 'stuck' ? 1 : 0));
    expect(stuck).toBe(LANCER.stuck);
    expect(r.of('glint').filter((g) => g.actor === a.uid).length).toBe(1);
    expect(r.of('cue').filter((c) => c.id === 'enemy.lancer-knight.attack').length).toBe(1);
  });

  it('forced variants play their own clips; every clip has a view anim', () => {
    const r = rig({ x: 60, y: 10 });
    const a = r.spawn('lancer-knight', 10, 10, { variant: 'jouster' });
    const b = r.spawn('lancer-knight', 30, 10, { variant: 'lancer' });
    r.step(30);
    expect(a.anim).toMatch(/Jouster$/);
    expect(b.anim).not.toMatch(/Jouster$/);
    for (const k of ['idle', 'move', 'windup', 'attack', 'stuck', 'wheel', 'recover', 'hurt', 'death', 'wheelJouster', 'stuckJouster', 'deathJouster'])
      expect(LANCER_KNIGHT_DEF.view.anims[k]).toBeDefined();
  });

  it('is deterministic: same seed, same state (variants rolled by the seed)', () => {
    const go = (): number => {
      const r = rig({ x: 30, y: 10 }, WIDE, 11);
      r.spawn('lancer-knight', 10, 10);
      r.spawn('lancer-knight', 50, 10);
      r.step(1500, (t) => (r.nil.x = 30 + Math.sin(t / 90) * 10));
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});
