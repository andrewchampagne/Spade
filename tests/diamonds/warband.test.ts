/** The Weald's warband (P3-DI-T27): attack tokens keep a crowd's attacks in a quick rhythm; foot soldiers drop to Nil. */
import { describe, expect, it } from 'vitest';
import diamonds from '../../src/content/diamonds/index.ts';
import { claim, holding, release, WEALD } from '../../src/content/diamonds/enemies/warband.ts';
import type { SquireState } from '../../src/content/diamonds/enemies/squire.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

const sq = (a: ActorRecord): SquireState => a.state as SquireState;

describe('warband', () => {
  it('a crowd of squires never has more than two jabs in flight, and no two start within the stagger', () => {
    const r = actorRig({ grid: room(40, 14, 10), packs: [diamonds], seed: 3, nil: { x: 20, y: 10 } });
    r.nil.invulnerable = true;
    const band = [14, 16, 18, 22, 24, 26].map((x) => r.spawn('squire', x, 10, { variant: x % 4 === 0 ? 'sword' : 'spear' }));
    let most = 0;
    r.step(1200, () => {
      const n = band.filter((a) => sq(a).cyc.stage === 'windup' || sq(a).cyc.stage === 'active').length;
      most = Math.max(most, n);
    });
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(WEALD.melee);
    const starts = r.of('glint').filter((g) => band.some((a) => a.uid === g.actor)).map((g) => g.tick);
    expect(starts.length).toBeGreaterThanOrEqual(6);
    for (let i = 1; i < starts.length; i++) expect(starts[i]! - starts[i - 1]!).toBeGreaterThanOrEqual(WEALD.stagger);
  });

  it('tokens: two per pool, the stagger between starts, an early release, and the Elite by right', () => {
    const r = actorRig({ grid: room(40, 14, 10), packs: [diamonds], seed: 1, nil: { x: 38, y: 10 } });
    const [a, b, c, e] = [4, 8, 12, 16].map((x) => r.spawn('squire', x, 10));
    expect(claim(a!, r.ctx, 'melee', 100)).toBe(true);
    expect(claim(b!, r.ctx, 'melee', 100)).toBe(false); // the stagger
    r.step(WEALD.stagger);
    expect(claim(b!, r.ctx, 'melee', 100)).toBe(true);
    r.step(WEALD.stagger);
    expect(claim(c!, r.ctx, 'melee', 100)).toBe(false); // two in flight
    expect(claim(c!, r.ctx, 'ranged', 100)).toBe(true); // another pool
    expect(claim(e!, r.ctx, 'melee', 100, true)).toBe(true); // by right
    release(a!, r.ctx);
    expect(holding(a!, r.ctx)).toBe(false);
    expect(holding(b!, r.ctx)).toBe(true);
    r.step(120);
    expect(holding(b!, r.ctx)).toBe(false); // expired
  });

  it('a squire on a ledge drops down to a lower Nil instead of waiting at its lip', () => {
    // A 6-tile shelf at row 5 over the floor at row 10.
    const grid = room(40, 14, 10).map((row, y) => (y === 5 ? `#${'#'.repeat(14)}${row.slice(15)}` : row));
    const r = actorRig({ grid, packs: [diamonds], seed: 1, nil: { x: 21, y: 10 } });
    r.nil.invulnerable = true;
    const a = r.spawn('squire', 11, 5, { variant: 'sword' });
    r.step(360);
    expect(a.y).toBeCloseTo(10, 3);
    expect(Math.abs(a.x - 21)).toBeLessThan(3);
  });

  it('is deterministic: the same seed, the same fight', () => {
    const run = (): number => {
      const r = actorRig({ grid: room(40, 14, 10), packs: [diamonds], seed: 9, nil: { x: 20, y: 10 } });
      for (const x of [13, 17, 23, 27]) r.spawn('squire', x, 10);
      r.step(900);
      return r.hash();
    };
    expect(run()).toBe(run());
  });
});
