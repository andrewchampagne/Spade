/** Bell Warden (♠ warden M, P3-SP-T14): the toll and the bash (windups ≥ 54 with their glints), the toll's shove and daze (no damage, never stacking), the bell shield (frontal clang; pogo, behind, up-swings and the Maul land; the punish windows), committed windups, the slow turn, the variants, determinism. */
import { describe, expect, it } from 'vitest';
import spades from '../../src/content/spades/index.ts';
import { BELL_WARDEN, BELL_WARDEN_DEF, type BellWardenState } from '../../src/content/spades/enemies/bellWarden.ts';
import { slowNil } from '../../src/content/spades/enemies/slow.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, fakeContext, room } from '../helpers/actor.ts';

const GRID = room(40, 14, 10);
const rig = (seed = 1, nil = { x: 14, y: 10 }) => actorRig({ grid: GRID, packs: [spades], seed, nil });
const st = (a: ActorRecord): BellWardenState => a.state as BellWardenState;
const B = BELL_WARDEN;
const T = B.toll;
const W = B.bash;
const shoves = (r: ReturnType<typeof rig>) => r.pushes.filter((p) => p.ticks > 1);
const holds = (r: ReturnType<typeof rig>) => r.pushes.filter((p) => p.ticks === 1);

describe('bell-warden', () => {
  it('tolls a flanking Nil: a 54-tick raise, the glint and the tell on one tick, the mallet’s sparkle 6 ticks before the ring', () => {
    const r = rig(1, { x: 8.6, y: 10 });
    const a = r.spawn('bell-warden', 10, 10, { facing: 1, variant: 'bell' });
    r.step(200);
    const glint = r.of('glint').find((g) => g.actor === a.uid)!;
    const tell = r.of('cue').find((c) => c.id === 'enemy.bell-warden.tell')!;
    const toll = r.of('cue').find((c) => c.id === 'enemy.bell-warden.toll')!;
    expect(tell.tick).toBe(glint.tick);
    expect(T.windup).toBeGreaterThanOrEqual(54);
    expect(toll.tick - glint.tick).toBe(T.windup);
    const sparkle = r.of('vfx').find((v) => v.id === 'spades.bell-warden.glint')!;
    expect(sparkle.tick - glint.tick).toBe(T.glintAt);
    expect(T.windup - T.glintAt).toBe(6);
  });

  it('the toll shoves Nil 2 tiles away and dazes him 0.5 s (his own walking held), with no damage', () => {
    const r = rig(1, { x: 8.6, y: 10 });
    r.nil.vx = 3;
    r.spawn('bell-warden', 10, 10, { facing: 1, variant: 'bell' });
    r.step(300);
    expect(r.nilHits.length).toBe(0);
    expect(shoves(r).length).toBe(1);
    const s = shoves(r)[0]!;
    expect(s.vx).toBeLessThan(0);
    expect((s.vx * s.ticks) / 120).toBeCloseTo(-T.push, 5);
    expect(holds(r).length).toBe(T.daze);
    for (const p of holds(r)) expect(p.vx).toBeCloseTo(-3, 9);
    expect(r.of('cue').some((c) => c.id === 'enemy.bell-warden.daze')).toBe(true);
    expect(r.of('shake').some((e) => e.trauma === T.shake)).toBe(true);
  });

  it('reaches 2 tiles (the censer 2.5) from his middle; i-frames shrug it off', () => {
    const shoved = (variant: string, away: number, invulnerable = false): number => {
      const r = rig(1, { x: 8.6, y: 10 });
      const a = r.spawn('bell-warden', 10, 10, { facing: 1, variant });
      r.step(300, () => {
        if (st(a).stage === 'toll' && st(a).t >= T.windup - 2) {
          r.nil.x = 10 - away;
          r.nil.invulnerable = invulnerable;
        }
      });
      return shoves(r).length;
    };
    expect(shoved('bell', 1.8)).toBe(1);
    expect(shoved('bell', 2.2)).toBe(0);
    expect(shoved('censer', 2.3)).toBe(1);
    expect(shoved('censer', 2.7)).toBe(0);
    expect(shoved('bell', 1.2, true)).toBe(0);
  });

  it('the daze never stacks with a Gloom Totem’s slow: the stronger one holds, never the sum', () => {
    const { ctx, log } = fakeContext({ player: { vx: 5 } });
    expect(slowNil(ctx, 0.4)).toBe(true);
    expect(slowNil(ctx, 1)).toBe(true);
    expect(slowNil(ctx, 0.4)).toBe(false);
    expect(log.pushes.reduce((n, p) => n + p.vx, 0)).toBeCloseTo(-5, 9);
    ctx.tick++;
    expect(slowNil(ctx, 1)).toBe(true);
    expect(slowNil(ctx, 0.4)).toBe(false);
    expect(log.pushes.length).toBe(3);
  });

  it('bashes Nil in front: a 72-tick wind (the lip’s sparkle on tick 66), one heart, a 2-tile shove, shake; then 0.8 s hauling the bell back', () => {
    const r = rig(1, { x: 11.8, y: 10 });
    const a = r.spawn('bell-warden', 10, 10, { facing: 1, variant: 'bell' });
    let hauled = 0;
    r.step(300, () => {
      if (st(a).stage === 'recover') hauled++;
    });
    const glint = r.of('glint').find((g) => g.actor === a.uid)!;
    expect(r.of('cue').find((c) => c.id === 'enemy.bell-warden.tell.bash')!.tick).toBe(glint.tick);
    expect(r.of('cue').find((c) => c.id === 'enemy.bell-warden.attack')!.tick - glint.tick).toBe(W.windup);
    expect(r.of('vfx').find((v) => v.id === 'spades.bell-warden.glint.bash')!.tick - glint.tick).toBe(W.glintAt);
    expect(W.windup - W.glintAt).toBe(6);
    expect(r.nilHits.length).toBe(1);
    expect(r.nilHits[0]!.hearts).toBe(1);
    expect(shoves(r).length).toBe(1);
    expect((shoves(r)[0]!.vx * shoves(r)[0]!.ticks) / 120).toBeCloseTo(W.push, 5);
    expect(r.of('shake').some((e) => e.trauma === W.shake)).toBe(true);
    expect(hauled).toBe(W.recover);
  });

  it('alternates at close range: after a bash, a Nil still at his bell gets the toll', () => {
    const r = rig(1, { x: 11.5, y: 10 });
    r.nil.invulnerable = true;
    r.spawn('bell-warden', 10, 10, { facing: 1, variant: 'bell' });
    r.step(1000);
    const tells = r.of('cue').filter((c) => c.id.startsWith('enemy.bell-warden.tell')).map((c) => c.id);
    expect(tells.slice(0, 3)).toEqual(['enemy.bell-warden.tell.bash', 'enemy.bell-warden.tell', 'enemy.bell-warden.tell.bash']);
  });

  it('the bell clangs frontal side swings and shots; pogo, behind, up-swings and the Maul land; it is off guard while he tolls', () => {
    const r = rig(1, { x: 30, y: 10 });
    const a = r.spawn('bell-warden', 10, 10, { facing: 1, variant: 'bell' });
    const front = 11.5;
    expect(r.hit(a, { damage: 4, fromX: front })).toMatchObject({ taken: 0, blocked: true });
    expect(r.hit(a, { damage: 4, fromX: front, source: 'projectile' }).taken).toBe(0);
    expect(r.of('cue').some((c) => c.id === 'enemy.bell-warden.block')).toBe(true);
    expect(r.hit(a, { damage: 4, fromX: front, dir: 'up' }).taken).toBe(4);
    expect(r.hit(a, { damage: 4, fromX: front, source: 'pogo', dir: 'down' }).taken).toBe(4);
    expect(r.hit(a, { damage: 4, fromX: 8.5 }).taken).toBe(4);
    expect(r.hit(a, { damage: 4, fromX: front, breaksShield: true }).taken).toBe(4);
    expect(BELL_WARDEN_DEF.pogo ?? true).toBe(true);
    // Off guard: the toll's raise, ring and hum.
    const q = rig(1, { x: 8.6, y: 10 });
    q.nil.invulnerable = true;
    const b = q.spawn('bell-warden', 10, 10, { facing: 1, variant: 'bell' });
    const taken: number[] = [];
    q.step(300, () => {
      if ((st(b).stage === 'toll' || st(b).stage === 'hum') && st(b).t === 20) taken.push(q.hit(b, { damage: 2, fromX: 11.5 }).taken);
    });
    expect(taken).toEqual([2, 2]);
  });

  it('the censer’s little bell stops frontal side swings only, and is off guard through its swing', () => {
    const r = rig(1, { x: 30, y: 10 });
    const a = r.spawn('bell-warden', 10, 10, { facing: 1, variant: 'censer' });
    expect(st(a).variant).toBe('censer');
    expect(r.hit(a, { damage: 4, fromX: 11.5 }).taken).toBe(0);
    expect(r.hit(a, { damage: 4, fromX: 11.5, source: 'projectile' }).taken).toBe(4);
    const q = rig(1, { x: 12.2, y: 10 });
    q.nil.invulnerable = true;
    const b = q.spawn('bell-warden', 10, 10, { facing: 1, variant: 'censer' });
    const taken: number[] = [];
    q.step(300, () => {
      if ((st(b).stage === 'windup' || st(b).stage === 'strike' || st(b).stage === 'recover') && st(b).t === 4) taken.push(q.hit(b, { damage: 2, fromX: 12.2 }).taken);
    });
    expect(taken).toEqual([0, 2, 2]);
  });

  it('committed: a hit never cancels a windup; he never moves off his feet (no knockback)', () => {
    const r = rig(1, { x: 11.8, y: 10 });
    r.nil.invulnerable = true;
    const a = r.spawn('bell-warden', 10, 10, { facing: 1, variant: 'bell' });
    let x0 = 0;
    r.step(300, () => {
      if (st(a).stage === 'windup' && st(a).t === 30) {
        x0 = a.x;
        r.hit(a, { damage: 1, fromX: 8, knockback: 8 });
      }
      if (st(a).stage === 'windup' && st(a).t === 40) expect(a.x).toBe(x0);
    });
    const glint = r.of('glint').find((g) => g.actor === a.uid)!;
    expect(r.of('cue').find((c) => c.id === 'enemy.bell-warden.attack')!.tick - glint.tick).toBe(W.windup);
  });

  it('is slow to turn: Nil behind him (out of the toll’s reach) for 0.5 s before he wheels round', () => {
    const r = rig(1, { x: 6.5, y: 10 });
    r.nil.invulnerable = true;
    const a = r.spawn('bell-warden', 10, 10, { facing: 1, variant: 'bell' });
    let turnedAt = -1;
    r.step(120, () => {
      if (turnedAt < 0 && a.facing === -1) turnedAt = r.tick;
    });
    expect(turnedAt).toBe(B.turn);
    expect(r.of('vfx').some((v) => v.id === 'spades.bell-warden.turn')).toBe(true);
  });

  it('is deterministic: same seed, same state (variants by the seed’s hash)', () => {
    const go = (): number => {
      const r = rig(7, { x: 12, y: 10 });
      r.spawn('bell-warden', 8, 10, { facing: 1 });
      r.spawn('bell-warden', 28, 10, { facing: -1 });
      r.step(1500, (t) => {
        r.nil.x = 18 + Math.sin(t / 70) * 11;
        r.nil.vx = Math.cos(t / 70) * 4;
      });
      return r.hash() + r.pushes.length;
    };
    expect(go()).toBe(go());
  });
});
