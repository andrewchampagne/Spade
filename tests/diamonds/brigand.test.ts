/** Brigand (♦ crawler M, P3-DI-T29): the crouch's tell, the crossing dash (he ends up behind you), the footpad's hop-smash, walls, determinism. */
import { describe, expect, it } from 'vitest';
import diamonds from '../../src/content/diamonds/index.ts';
import { BRIGAND, BRIGAND_DEF, type BrigandState } from '../../src/content/diamonds/enemies/brigand.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(40, 14, 10);
const rig = (seed = 1, nil = { x: 14, y: 10 }, grid = GRID) => actorRig({ grid, packs: [diamonds], seed, nil });
const st = (a: ActorRecord): BrigandState => a.state as BrigandState;

describe('brigand', () => {
  it('crouches ≥ 54 ticks with a glint and the tell on one tick, the sparkle on the glint frame tick, then rushes', () => {
    for (const variant of ['cutthroat', 'footpad'] as const) {
      const r = rig();
      r.nil.invulnerable = true;
      const a = r.spawn('brigand', 11, 10, { variant });
      r.step(400);
      const rushAt = r.of('cue').find((c) => c.id === 'enemy.brigand.attack')!.tick;
      const glint = r.of('glint').find((g) => g.actor === a.uid)!;
      const tell = r.of('cue').find((c) => c.id === 'enemy.brigand.tell')!;
      expect(tell.tick).toBe(glint.tick);
      expect(rushAt - glint.tick).toBeGreaterThanOrEqual(54);
      expect(rushAt - glint.tick).toBe(Math.max(54, BRIGAND.variants[variant].windup));
      const sparkle = r.of('vfx').find((v) => v.id.startsWith('diamonds.brigand.glint'))!;
      expect(sparkle.tick - glint.tick).toBe(BRIGAND.glintAt[variant]);
      expect(sparkle.id).toBe(variant === 'footpad' ? 'diamonds.brigand.glint.footpad' : 'diamonds.brigand.glint');
    }
  });

  it('the cutthroat dashes through Nil and ends 2–3 tiles past his mark, behind him (one heart), then turns to face him', () => {
    const r = rig(1, { x: 14, y: 10 });
    const a = r.spawn('brigand', 11, 10, { variant: 'cutthroat' });
    let end = -1;
    let turned = -1;
    r.step(400, () => {
      if (end < 0 && st(a).stage === 'recover') end = a.x;
      if (end >= 0 && turned < 0 && a.facing === -1) turned = r.tick;
    });
    expect(end).toBeGreaterThan(14 + 2);
    expect(end).toBeLessThan(14 + 3);
    expect(r.nilHits.length).toBeGreaterThanOrEqual(1);
    expect(r.nilHits[0]!.hearts).toBe(1);
    expect(turned).toBeGreaterThan(0);
  });

  it('a jump clears the rush: Nil in the air as he passes takes nothing (his contact is his own, the low slash in the rush)', () => {
    const r = rig(1, { x: 14, y: 10 });
    const a = r.spawn('brigand', 11, 10, { variant: 'cutthroat' });
    let passed = false;
    r.step(240, () => {
      const s = st(a);
      // Nil hops as the rush starts: 2 tiles up while it runs (his feet over the 12-px slash and the 24-px body).
      r.nil.y = s.stage === 'dash' || (s.stage === 'recover' && s.t < 4) ? 8 : 10;
      r.nil.onGround = r.nil.y === 10;
      if (a.x > 14.5) passed = true;
    });
    expect(passed).toBe(true);
    expect(r.nilHits.length).toBe(0);
  });

  it('stops at a wall and at a ledge end', () => {
    const wall = room(40, 14, 10).map((row, y) => (y < 10 && y > 0 ? `${row.slice(0, 17)}#${row.slice(18)}` : row));
    const r = rig(1, { x: 14, y: 10 }, wall);
    r.nil.invulnerable = true;
    const a = r.spawn('brigand', 11, 10, { variant: 'cutthroat' });
    r.step(300);
    expect(a.x).toBeLessThan(17);
    const gap = room(40, 14, 10).map((row, y) => (y === 10 ? `${row.slice(0, 18)}${'.'.repeat(6)}${row.slice(24)}` : row));
    const g = rig(1, { x: 14, y: 10 }, gap);
    g.nil.invulnerable = true;
    const b = g.spawn('brigand', 11, 10, { variant: 'cutthroat' });
    g.step(300);
    expect(b.x).toBeLessThan(18);
    expect(b.y).toBeCloseTo(10, 3);
  });

  it('the footpad pulls up short, hops onto Nil’s mark and smashes a low shockwave there (a jump clears it)', () => {
    const r = rig(1, { x: 15, y: 10 });
    const a = r.spawn('brigand', 11, 10, { variant: 'footpad' });
    let hopX = -1;
    let rose = false;
    r.step(400, () => {
      const s = st(a);
      if (hopX < 0 && s.stage === 'hop') hopX = a.x;
      if (s.stage === 'hop' && a.y < 9.6) rose = true;
    });
    expect(hopX).toBeGreaterThan(11);
    expect(hopX).toBeLessThan(15 - 0.8);
    expect(rose).toBe(true);
    const smash = r.of('cue').find((c) => c.id === 'enemy.brigand.smash')!;
    expect(smash).toBeDefined();
    expect(Math.abs(smash.x! - 15)).toBeLessThan(1.4);
    expect(r.nilHits.some((h) => h.tick >= smash.tick && h.tick <= smash.tick + BRIGAND.smash.ticks)).toBe(true);
    // Airborne over the landing: no hit.
    const j = rig(1, { x: 15, y: 10 });
    const b = j.spawn('brigand', 11, 10, { variant: 'footpad' });
    j.step(400, () => {
      const s = st(b);
      j.nil.y = s.stage === 'hop' || s.stage === 'recover' ? 7.5 : 10;
      j.nil.onGround = j.nil.y === 10;
    });
    const landed = j.of('cue').find((c) => c.id === 'enemy.brigand.smash')!;
    expect(landed).toBeDefined();
    // (Once he stands up on Nil's spot, his body's contact is a different matter.)
    expect(j.nilHits.filter((h) => h.tick <= landed.tick + BRIGAND.smash.ticks + 1).length).toBe(0);
  });

  it('forced variants play their own clips; every clip has a view anim; each dies in its own clip', () => {
    for (const variant of ['cutthroat', 'footpad'] as const) {
      const r = rig();
      const a = r.spawn('brigand', 11, 10, { variant });
      r.step(30);
      expect(a.anim.endsWith('Footpad')).toBe(variant === 'footpad');
      r.hit(a, { damage: 999 });
      expect(a.anim).toBe(variant === 'footpad' ? 'deathFootpad' : 'death');
    }
    for (const k of ['idle', 'move', 'windup', 'attack', 'hop', 'recover', 'hurt', 'death', 'idleFootpad', 'hopFootpad', 'deathFootpad'])
      expect(BRIGAND_DEF.view.anims[k]).toBeDefined();
  });

  it('is deterministic: same seed, same state (variants rolled by the seed)', () => {
    const go = (): number => {
      const r = rig(7, { x: 18, y: 10 });
      r.nil.invulnerable = true;
      r.spawn('brigand', 8, 10);
      r.spawn('brigand', 28, 10);
      r.step(1500, (t) => (r.nil.x = 18 + Math.sin(t / 50) * 6));
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});
