/** Shieldbearer (♦ warden, DESIGN_BIBLE §13.4): the advance, the attacks' tells, the shove, the pike's reach, the shield's cover, the slow turn, determinism. */
import { describe, expect, it } from 'vitest';
import diamonds from '../../src/content/diamonds/index.ts';
import { SHIELDBEARER, SHIELDBEARER_DEF, type ShieldbearerState } from '../../src/content/diamonds/enemies/shieldbearer.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { FEEL } from '../../src/sim/tuning.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(40, 14, 10);
const rig = (seed = 1, nil = { x: 37, y: 10 }) => actorRig({ grid: GRID, packs: [diamonds], seed, nil });
const st = (a: ActorRecord): ShieldbearerState => a.state as ShieldbearerState;
type V = 'tower' | 'pike';

describe('shieldbearer', () => {
  it('advances on Nil at its variant speed, then attacks after a ≥ 54-tick windup with a glint and the tell', () => {
    for (const variant of ['tower', 'pike'] as const) {
      const r = rig(1, { x: 18, y: 10 });
      r.nil.invulnerable = true;
      const a = r.spawn('shieldbearer', 10, 10, { variant });
      let fastest = 0;
      r.step(900, () => {
        if (st(a).cyc.stage === 'ready') fastest = Math.max(fastest, a.vx * a.facing);
      });
      expect(fastest).toBeCloseTo(SHIELDBEARER.variants[variant].speed, 5);
      expect(a.facing).toBe(1);
      const glint = r.of('glint').find((g) => g.actor === a.uid)!;
      expect(glint).toBeDefined();
      expect(r.of('cue').some((c) => c.id === 'enemy.shieldbearer.tell' && c.tick === glint.tick)).toBe(true);
      const attack = r.of('cue').find((c) => c.id === 'enemy.shieldbearer.attack')!;
      expect(attack.tick - glint.tick).toBe(SHIELDBEARER.variants[variant].windup);
      expect(attack.tick - glint.tick).toBeGreaterThanOrEqual(54);
      // It stopped within its trigger before winding up.
      expect(18 - a.x).toBeLessThanOrEqual(SHIELDBEARER.variants[variant].trigger + 0.3);
    }
  });

  it('the tower bash hurts and shoves Nil 2.5 tiles; the pike thrust hurts and never shoves', () => {
    const tower = rig(1, { x: 11.5, y: 10 });
    const a = tower.spawn('shieldbearer', 10, 10, { variant: 'tower' });
    tower.step(300);
    expect(st(a).variant).toBe('tower');
    expect(tower.nilHits.some((h) => h.hearts === 1)).toBe(true);
    expect(tower.pushes.length).toBe(1);
    const p = tower.pushes[0]!;
    expect(p.vx).toBeGreaterThan(0);
    expect((p.vx * p.ticks) / 120).toBeCloseTo(2.5, 5);
    expect(tower.of('cue').some((c) => c.id === 'enemy.shieldbearer.impact')).toBe(true);

    const pk = rig(1, { x: 11.5, y: 10 });
    pk.spawn('shieldbearer', 10, 10, { variant: 'pike' });
    pk.step(300);
    expect(pk.nilHits.some((h) => h.hearts === 1)).toBe(true);
    expect(pk.pushes.length).toBe(0);
  });

  it('the pike reaches 2.5 tiles past its body from where it stands; the tower must close in; a crouch ducks the pike', () => {
    const at = (variant: V): { moved: number; hit: boolean } => {
      const r = rig(1, { x: 12.6, y: 10 });
      const a = r.spawn('shieldbearer', 10, 10, { variant });
      let x = -1;
      r.step(400, () => {
        if (x < 0 && st(a).cyc.stage === 'windup') x = a.x;
      });
      return { moved: Math.abs(x - 10), hit: r.nilHits.length > 0 };
    };
    const pike = at('pike');
    expect(pike.moved).toBeLessThan(0.05);
    expect(pike.hit).toBe(true);
    expect(at('tower').moved).toBeGreaterThan(0.5);
    const b = SHIELDBEARER.variants.pike.box;
    expect((b.x + b.w - 15) / 16).toBeCloseTo(2.5, 1);
    // The thrust's lowest edge clears a crouched Nil; the bash's box reaches the floor (no ducking it).
    expect(-(b.y + b.h) / 16).toBeGreaterThan(FEEL.crouchH);
    const t = SHIELDBEARER.variants.tower.box;
    expect(t.y + t.h).toBe(0);
  });

  it('the tower shield blocks frontal swings and shots; pogo, a hit from behind and the Maul land', () => {
    const r = rig(1, { x: 14, y: 10 });
    r.nil.invulnerable = true;
    const a = r.spawn('shieldbearer', 10, 10, { variant: 'tower' });
    r.step(2);
    expect(a.facing).toBe(1);
    const hp = a.hp;
    expect(r.hit(a, { fromX: 12 }).blocked).toBe(true);
    expect(r.hit(a, { fromX: 12, dir: 'up' }).blocked).toBe(true);
    expect(r.hit(a, { fromX: 12, source: 'projectile' }).blocked).toBe(true);
    expect(a.hp).toBe(hp);
    expect(r.of('cue').some((c) => c.id === 'enemy.shieldbearer.block')).toBe(true);
    expect(r.hit(a, { fromX: 10.2, source: 'pogo', dir: 'down' }).taken).toBe(10);
    expect(r.hit(a, { fromX: 12, breaksShield: true }).taken).toBe(10);
    expect(r.hit(a, { fromX: 8 }).taken).toBe(10);
    expect(a.hp).toBe(hp - 30);
  });

  it('the kite shield covers less: frontal side swings only, and none while the pike is thrust', () => {
    const r = rig(1, { x: 14, y: 10 });
    r.nil.invulnerable = true;
    const a = r.spawn('shieldbearer', 10, 10, { variant: 'pike' });
    r.step(2);
    expect(r.hit(a, { fromX: 12 }).blocked).toBe(true);
    expect(r.hit(a, { fromX: 12, dir: 'up' }).taken).toBe(10);
    expect(r.hit(a, { fromX: 12, source: 'projectile' }).taken).toBe(10);
    r.nil.x = 12.5;
    r.step(400, () => {
      if (st(a).cyc.stage === 'active') {
        expect(r.hit(a, { fromX: 12 }).taken).toBe(10);
      }
    });
  });

  it('is slow to turn: Nil behind him for less than its turn is safe from his facing', () => {
    for (const variant of ['tower', 'pike'] as const) {
      const r = rig(1, { x: 16, y: 10 });
      r.nil.invulnerable = true;
      const a = r.spawn('shieldbearer', 10, 10, { variant });
      r.step(30);
      expect(a.facing).toBe(1);
      r.nil.x = 7;
      const turn = SHIELDBEARER.variants[variant].turn;
      r.step(turn - 2);
      expect(a.facing).toBe(1);
      r.step(4);
      expect(a.facing).toBe(-1);
    }
    expect(SHIELDBEARER.variants.pike.turn).toBeLessThan(SHIELDBEARER.variants.tower.turn);
  });

  it('forced variants play their own clips; every clip has a view anim', () => {
    const r = rig();
    const a = r.spawn('shieldbearer', 10, 10, { variant: 'pike' });
    const b = r.spawn('shieldbearer', 20, 10, { variant: 'tower' });
    r.step(30);
    expect(a.anim).toMatch(/Pike$/);
    expect(b.anim).not.toMatch(/Pike$/);
    for (const k of ['idle', 'move', 'windup', 'attack', 'recover', 'block', 'hurt', 'death', 'idlePike', 'attackPike', 'blockPike', 'deathPike'])
      expect(SHIELDBEARER_DEF.view.anims[k]).toBeDefined();
  });

  it('is deterministic: same seed, same state (variants rolled by the seed)', () => {
    const go = (): number => {
      const r = rig(9, { x: 18, y: 10 });
      r.spawn('shieldbearer', 8, 10);
      r.spawn('shieldbearer', 28, 10);
      r.step(1500, (t) => (r.nil.x = 18 + Math.sin(t / 70) * 8));
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});
