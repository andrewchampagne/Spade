/** Squire (♦ crawler, DESIGN_BIBLE §13.4): patrol, the jab's tell (≥ 54 ticks, glint, cue), the variants' reach, the buckler, determinism. */
import { describe, expect, it } from 'vitest';
import diamonds from '../../src/content/diamonds/index.ts';
import { SQUIRE, SQUIRE_DEF, type SquireState } from '../../src/content/diamonds/enemies/squire.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(40, 14, 10);
/** A 12-wide ledge (x 6–17) over a pit: the patrol must turn at its ends. */
const LEDGE = GRID.map((row, y) => (y === 10 ? `#${'.'.repeat(5)}${'#'.repeat(12)}${'.'.repeat(21)}#` : y > 10 ? `#${'.'.repeat(38)}#` : row));
LEDGE[13] = '#'.repeat(40);
const rig = (seed = 1, nil = { x: 37, y: 10 }, grid = GRID) => actorRig({ grid, packs: [diamonds], seed, nil });
const st = (a: ActorRecord): SquireState => a.state as SquireState;

describe('squire', () => {
  it('patrols at its variant speed and never walks off its ledge', () => {
    for (const variant of ['sword', 'spear'] as const) {
      const r = rig(1, { x: 37, y: 10 }, LEDGE);
      const a = r.spawn('squire', 12, 10, { variant, patrol: 8 });
      let lo = 99;
      let hi = 0;
      let fastest = 0;
      r.step(1200, () => {
        lo = Math.min(lo, a.x);
        hi = Math.max(hi, a.x);
        fastest = Math.max(fastest, Math.abs(a.vx));
      });
      expect(fastest).toBeCloseTo(SQUIRE.variants[variant].speed, 5);
      expect(lo).toBeGreaterThan(6);
      expect(hi).toBeLessThan(18);
      expect(a.y).toBeCloseTo(10, 3);
      expect(hi - lo).toBeGreaterThan(6);
    }
  });

  it('jabs after a ≥ 54-tick windup with a glint and the tell, and the thrust hurts', () => {
    for (const variant of ['sword', 'spear'] as const) {
      const r = rig(1, { x: 11.2, y: 10 });
      const a = r.spawn('squire', 10, 10, { variant });
      let tellAt = -1;
      let fireAt = -1;
      r.step(400, (t) => {
        if (tellAt < 0 && st(a).cyc.stage === 'windup') tellAt = t;
        if (tellAt >= 0 && fireAt < 0 && st(a).cyc.stage === 'active') fireAt = t;
      });
      expect(fireAt - tellAt).toBeGreaterThanOrEqual(54);
      expect(fireAt - tellAt).toBe(SQUIRE.variants[variant].windup);
      const glint = r.of('glint').find((g) => g.actor === a.uid)!;
      expect(glint).toBeDefined();
      expect(r.of('cue').some((c) => c.id === 'enemy.squire.tell' && c.tick === glint.tick)).toBe(true);
      expect(r.of('cue').some((c) => c.id === 'enemy.squire.attack')).toBe(true);
      expect(r.nilHits.some((h) => h.tick >= fireAt - 1 && h.hearts === 1)).toBe(true);
    }
    expect(SQUIRE.variants.spear.windup).toBeGreaterThan(SQUIRE.variants.sword.windup);
  });

  it('the spear reaches farther: from 1.9 tiles it thrusts where it stands; the sword must close in first', () => {
    const reach = (variant: 'sword' | 'spear'): { moved: number; hit: boolean } => {
      const r = rig(1, { x: 11.9, y: 10 });
      const a = r.spawn('squire', 10, 10, { variant });
      let at = -1;
      r.step(400, () => {
        if (at < 0 && st(a).cyc.stage === 'windup') at = a.x;
      });
      return { moved: Math.abs(at - 10), hit: r.nilHits.length > 0 };
    };
    const spear = reach('spear');
    const sword = reach('sword');
    expect(spear.moved).toBeLessThan(0.05);
    expect(spear.hit).toBe(true);
    expect(sword.moved).toBeGreaterThan(0.3);
    const box = (v: 'sword' | 'spear'): number => SQUIRE.variants[v].box.x + SQUIRE.variants[v].box.w;
    expect(box('sword') / 16).toBeCloseTo(7 / 16 + 1, 1);
    expect(box('spear') / 16).toBeCloseTo(7 / 16 + 1.75, 1);
  });

  it('its buckler eats exactly the first hit (a clang and a break), then it takes damage; the Maul breaks it and lands', () => {
    const r = rig();
    const a = r.spawn('squire', 10, 10, { variant: 'sword' });
    const hp = a.hp;
    const first = r.hit(a);
    expect(first.taken).toBe(0);
    expect(first.blocked).toBe(true);
    expect(a.hp).toBe(hp);
    expect(st(a).buckler).toBe(false);
    expect(r.of('cue').some((c) => c.id === 'enemy.squire.break')).toBe(true);
    expect(r.of('vfx').some((v) => v.id === 'hit.clang')).toBe(true);
    r.step(1);
    expect(a.anim).toBe('block');
    r.step(SQUIRE.block.ticks + 2);
    expect(a.anim.startsWith('bare')).toBe(true);
    expect(r.hit(a).taken).toBe(10);
    expect(a.hp).toBe(hp - 10);

    const rm = rig();
    const b = rm.spawn('squire', 10, 10, { variant: 'spear' });
    expect(rm.hit(b, { breaksShield: true }).taken).toBe(10);
    expect(st(b).buckler).toBe(false);
    expect(st(b).variant).toBe('spear');
  });

  it('a nest hatchling has no buckler', () => {
    const r = rig();
    const a = r.spawn('squire', 10, 10, { hatchling: true });
    expect(st(a).buckler).toBe(false);
    expect(r.hit(a).taken).toBe(10);
  });

  it('forced variants play their own clips; every clip has a view anim', () => {
    const r = rig();
    const a = r.spawn('squire', 10, 10, { variant: 'spear' });
    const b = r.spawn('squire', 20, 10, { variant: 'sword' });
    r.step(30);
    expect(a.anim).toMatch(/Spear$/);
    expect(b.anim).not.toMatch(/Spear$/);
    for (const k of ['idle', 'moveSpear', 'windupSpear', 'bareAttackSpear', 'block', 'deathSpear']) expect(SQUIRE_DEF.view.anims[k]).toBeDefined();
  });

  it('is deterministic: same seed, same state (variants rolled by the seed)', () => {
    const go = (): number => {
      const r = rig(5, { x: 16, y: 10 });
      r.spawn('squire', 8, 10);
      r.spawn('squire', 24, 10);
      r.step(1200, (t) => (r.nil.x = 16 + Math.sin(t / 50) * 6));
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});
