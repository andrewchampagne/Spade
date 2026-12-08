/** Gravedigger (♠ crawler M, P3-SP-T03): the heave's tell, the slam (waist to floor, a shove, stuck) vs the low sweep (jump it), the reaping token, spoiling, variants, determinism. */
import { describe, expect, it } from 'vitest';
import spades from '../../src/content/spades/index.ts';
import { GRAVEDIGGER, GRAVEDIGGER_DEF, GRAVEDIGGER_VARIANTS, type GravediggerState } from '../../src/content/spades/enemies/gravedigger.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(40, 14, 10);
const rig = (seed = 1, nil = { x: 12, y: 10 }) => actorRig({ grid: GRID, packs: [spades], seed, nil });
const st = (a: ActorRecord): GravediggerState => a.state as GravediggerState;

describe('gravedigger', () => {
  it('heaves ≥ 54 ticks with a glint and the tell on one tick, the blade’s sparkle on the glint frame tick, then strikes', () => {
    for (const variant of GRAVEDIGGER_VARIANTS) {
      const r = rig();
      r.nil.invulnerable = true;
      const a = r.spawn('gravedigger', 10, 10, { variant });
      r.step(400);
      const k = GRAVEDIGGER.variants[variant];
      const glint = r.of('glint').find((g) => g.actor === a.uid)!;
      const tell = r.of('cue').find((c) => c.id === 'enemy.gravedigger.tell')!;
      const strike = r.of('cue').find((c) => c.id === (variant === 'sexton' ? 'enemy.gravedigger.sweep' : 'enemy.gravedigger.attack'))!;
      expect(tell.tick).toBe(glint.tick);
      expect(strike.tick - glint.tick).toBe(k.windup);
      expect(strike.tick - glint.tick).toBeGreaterThanOrEqual(54);
      const sparkle = r.of('vfx').find((v) => v.id.startsWith('spades.gravedigger.glint'))!;
      expect(sparkle.tick - glint.tick).toBe(k.glintAt);
      expect(k.windup - k.glintAt).toBe(6);
      expect(sparkle.id).toBe(variant === 'sexton' ? 'spades.gravedigger.glint.sexton' : 'spades.gravedigger.glint');
    }
  });

  it('the digger’s slam: one heart and a shove at 2 tiles, a camera kick, then the spade stuck 0.8 s before he wrenches it free', () => {
    const r = rig(1, { x: 12, y: 10 });
    const a = r.spawn('gravedigger', 10, 10, { variant: 'digger' });
    let stuckFor = 0;
    r.step(500, () => {
      if (st(a).stage === 'stuck') stuckFor++;
    });
    expect(r.nilHits.length).toBeGreaterThanOrEqual(1);
    expect(r.nilHits[0]!.hearts).toBe(1);
    expect(r.pushes.length).toBe(1);
    expect(r.pushes[0]!.vx).toBeGreaterThan(0);
    expect(r.of('shake').some((s) => s.trauma === GRAVEDIGGER.variants.digger.shake)).toBe(true);
    expect(stuckFor).toBe(GRAVEDIGGER.variants.digger.stuck);
    expect(r.of('cue').some((c) => c.id === 'enemy.gravedigger.wrench')).toBe(true);
  });

  it('the slam reaches waist-high; the sexton’s sweep is knee-high: Nil hopping 0.8 tiles clears the sweep but not the slam', () => {
    const hop = (variant: 'digger' | 'sexton'): number => {
      const r = rig(1, { x: 12, y: 10 });
      const a = r.spawn('gravedigger', 10, 10, { variant });
      r.step(400, () => {
        const s = st(a);
        r.nil.y = s.stage === 'strike' ? 9.2 : 10;
        r.nil.onGround = r.nil.y === 10;
      });
      return r.nilHits.length;
    };
    expect(hop('digger')).toBeGreaterThanOrEqual(1);
    expect(hop('sexton')).toBe(0);
    // Standing, the sweep reaches 2.3 tiles out.
    const r = rig(1, { x: 12.3, y: 10 });
    r.spawn('gravedigger', 10, 10, { variant: 'sexton' });
    r.step(400);
    expect(r.nilHits.length).toBeGreaterThanOrEqual(1);
  });

  it('one heavy at a time: two Gravediggers either side of Nil never wind up together (the reaping token)', () => {
    const r = rig(3, { x: 15, y: 10 });
    r.nil.invulnerable = true;
    const a = r.spawn('gravedigger', 13, 10, { variant: 'digger' });
    const b = r.spawn('gravedigger', 17, 10, { variant: 'sexton' });
    r.step(1500);
    const starts = r.of('glint').filter((g) => g.actor === a.uid || g.actor === b.uid);
    expect(new Set(starts.map((g) => g.actor)).size).toBe(2);
    for (let i = 1; i < starts.length; i++) {
      const prev = starts[i - 1]!;
      if (prev.actor === starts[i]!.actor) continue;
      const k = GRAVEDIGGER.variants[prev.actor === a.uid ? 'digger' : 'sexton'];
      expect(starts[i]!.tick - prev.tick).toBeGreaterThanOrEqual(k.windup + k.strike);
    }
  });

  it('a hit in the heave spoils it: no strike, a pause, then he tries again', () => {
    const r = rig();
    r.nil.invulnerable = true;
    const a = r.spawn('gravedigger', 10, 10, { variant: 'digger' });
    let spoiled = -1;
    r.step(600, () => {
      if (spoiled < 0 && st(a).stage === 'windup' && st(a).t === 30) {
        r.hit(a, { damage: 1 });
        spoiled = r.tick;
      }
    });
    const strikes = r.of('cue').filter((c) => c.id === 'enemy.gravedigger.attack');
    expect(strikes[0]!.tick - spoiled).toBeGreaterThanOrEqual(GRAVEDIGGER.interruptCooldown + GRAVEDIGGER.variants.digger.windup - 1);
  });

  it('lumbers his patrol at 1.0 tiles/s, closes at 1.6 and stops about 1.6 tiles off', () => {
    const r = rig(1, { x: 36, y: 10 });
    const a = r.spawn('gravedigger', 10, 10, { variant: 'digger' });
    let max = 0;
    r.step(200, () => (max = Math.max(max, Math.abs(a.vx))));
    expect(max).toBeCloseTo(GRAVEDIGGER.patrol, 5);
    r.nil.x = 15;
    r.nil.invulnerable = true;
    max = 0;
    let stopAt = -1;
    r.step(300, () => {
      max = Math.max(max, Math.abs(a.vx));
      if (stopAt < 0 && st(a).stage === 'windup') stopAt = 15 - a.x;
    });
    expect(max).toBeCloseTo(GRAVEDIGGER.walk, 5);
    expect(stopAt).toBeGreaterThan(1.4);
    expect(stopAt).toBeLessThan(2.1);
  });

  it('forced variants play their own clips; every clip has a view anim; each dies in its own clip', () => {
    for (const variant of GRAVEDIGGER_VARIANTS) {
      const r = rig(1, { x: 30, y: 10 });
      const a = r.spawn('gravedigger', 10, 10, { variant });
      r.step(30);
      expect(a.anim.endsWith('Sexton')).toBe(variant === 'sexton');
      r.hit(a, { damage: 999 });
      expect(a.anim).toBe(variant === 'sexton' ? 'deathSexton' : 'death');
    }
    for (const k of ['idle', 'move', 'windup', 'attack', 'stuck', 'recover', 'hurt', 'death', 'idleSexton', 'attackSexton', 'recoverSexton', 'deathSexton'])
      expect(GRAVEDIGGER_DEF.view.anims[k]).toBeDefined();
  });

  it('is deterministic: same seed, same state (variants rolled by the seed)', () => {
    const go = (): number => {
      const r = rig(7, { x: 18, y: 10 });
      r.nil.invulnerable = true;
      r.spawn('gravedigger', 12, 10);
      r.spawn('gravedigger', 25, 10);
      r.step(1500, (t) => (r.nil.x = 18 + Math.sin(t / 60) * 5));
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});
