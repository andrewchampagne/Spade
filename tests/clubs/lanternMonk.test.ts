/** Lantern Monk, ♣ (DESIGN_BIBLE §13.6; P3-CL-T06): the clubs override, the lob's tell, the light pool, the interrupt, determinism. */
import { describe, expect, it } from 'vitest';
import clubs from '../../src/content/clubs/index.ts';
import core from '../../src/content/core/index.ts';
import { MONK } from '../../src/content/clubs/enemies/lanternMonk.ts';
import { createRegistry } from '../../src/content/registry.ts';
import type { MonkState } from '../../src/content/clubs/enemies/lanternMonk.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(40, 16, 13);
const rig = (seed = 1, nilX = 22) => actorRig({ grid: GRID, packs: [clubs], seed, nil: { x: nilX, y: 13 } });
const st = (a: ActorRecord): MonkState => a.state as MonkState;

describe('lantern-monk (clubs)', () => {
  it('overrides core: the clubs sheet, §13.6 numbers', () => {
    const def = createRegistry([core, clubs]).enemy('lantern-monk')!;
    expect(def.view.sheet).toBe('clubs-lantern-monk');
    expect(def).toMatchObject({ suit: 'C', role: 'ranged', size: 'M', hp: 30, threat: 2, hitbox: { w: 20, h: 30 } });
    expect(MONK).toMatchObject({ windup: 72, recover: 60, cooldown: 336, near: 5, far: 8 });
  });

  it('lobs after a 72-tick tell (glint + chime), 1 heart, and the orb leaves a pool of light (radius 3, 2 s)', () => {
    const r = rig();
    const m = r.spawn('lantern-monk', 15, 13);
    let tellAt = -1;
    let fireAt = -1;
    r.step(900, (t) => {
      if (tellAt < 0 && st(m).cyc.stage === 'windup') tellAt = t;
      if (tellAt >= 0 && fireAt < 0 && st(m).cyc.stage === 'active') fireAt = t;
    });
    expect(fireAt - tellAt).toBeGreaterThanOrEqual(54);
    expect(fireAt - tellAt).toBe(MONK.windup);
    const g = r.of('glint').find((e) => e.actor === m.uid)!;
    expect(r.of('cue').some((c) => c.id === 'enemy.lantern-monk.tell' && c.tick === g.tick)).toBe(true);
    expect(r.nilHits[0]?.hearts).toBe(1);
    expect(r.of('light').find((l) => l.radius === 3)).toMatchObject({ radius: 3, ticks: 240, color: '#ffd98a' });
  });

  it('a hit during the tell cancels the throw (1.2 s before the next)', () => {
    const r = rig();
    const m = r.spawn('lantern-monk', 15, 13);
    r.step(600, () => {
      if (st(m).cyc.stage === 'windup' && st(m).cyc.t === 20) r.hit(m, { damage: 1 });
    });
    const shots = r.of('cue').filter((c) => c.id === 'enemy.lantern-monk.attack').length;
    const tells = r.of('glint').filter((e) => e.actor === m.uid).length;
    expect(tells).toBeGreaterThan(shots);
  });

  it('is deterministic: same seed, same state', () => {
    const go = (): number => {
      const r = rig(3, 24);
      r.spawn('lantern-monk', 12, 13);
      r.spawn('lantern-monk', 32, 13);
      r.step(1500, (t) => (r.nil.x = 22 + Math.sin(t / 70) * 5));
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});
