import { describe, expect, it } from 'vitest';
import { LANTERN_MONK, MONK, type MonkState } from '../../src/content/core/lanternMonk.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { ACTORS, COMBAT, DECK } from '../../src/sim/tuning.ts';
import { actorRig, fakeContext, room } from '../helpers/actor.ts';

const monkState = (a: ActorRecord): MonkState => a.state as MonkState;

/** A rig with a Monk at x = 10 and Nil standing `dx` tiles to its right, in sight. */
function monkRig(dx: number, seed = 1) {
  const rig = actorRig({ seed, nil: { x: 10 + dx, y: 10 } });
  const monk = rig.spawn('lantern-monk', 10, 10);
  return { rig, monk };
}

describe('the Lantern Monk (DESIGN_BIBLE §13.6)', () => {
  it('is registered by core with §13.6 stats', () => {
    expect(LANTERN_MONK).toMatchObject({ id: 'lantern-monk', role: 'ranged', size: 'M', hp: 30, threat: 2, contactDamage: 1 });
    expect(LANTERN_MONK.hitbox).toMatchObject({ w: 20, h: 30 });
    const { monk } = monkRig(6.5);
    expect(monk.placeholder).toBe(false);
    expect(monk.maxHp).toBe(30);
  });

  it('winds up for 72 ticks with a glint, then lobs one orb that arcs ≥ 2 tiles above and lands in ≈ 1.0 s', () => {
    const { rig, monk } = monkRig(6.5);
    let fired = -1;
    let minY = Infinity;
    let y0 = 0;
    let landed = -1;
    for (let i = 0; i < 600 && landed < 0; i++) {
      rig.step();
      const orb = rig.sys.projectiles.list[0];
      if (orb && fired < 0) {
        fired = rig.tick - 1;
        y0 = orb.prevY;
      }
      if (orb) minY = Math.min(minY, orb.y);
      if (fired >= 0 && !orb) landed = rig.tick - 1;
    }
    const glints = rig.of('glint').filter((g) => g.actor === monk.uid);
    expect(glints.length).toBeGreaterThan(0);
    expect(fired - glints[0]!.tick).toBe(MONK.windup);
    expect(MONK.windup).toBe(72);
    expect(rig.of('cue').some((c) => c.id === 'enemy.lantern-monk.tell' && c.tick === glints[0]!.tick)).toBe(true);
    // Apex ≥ 2 tiles above the higher of release and target; flight ≈ 1.0 s.
    const target = 10 - 0.66;
    expect(minY).toBeLessThanOrEqual(Math.min(y0, target) - 2 + 1e-6);
    const flight = (landed - fired) / 120;
    expect(flight).toBeGreaterThan(0.8);
    expect(flight).toBeLessThan(1.15);
    // It hit Nil (he stood still) for 1 heart, and burst into a harmless pool of light: radius 3, 2 s.
    expect(rig.nilHits.map((h) => h.hearts)).toEqual([1]);
    const light = rig.of('light')[0];
    expect(light).toMatchObject({ radius: 3, ticks: 240 });
  });

  it('a hit during the windup cancels the throw and resets the cooldown to 1.2 s', () => {
    const { rig, monk } = monkRig(6.5);
    for (let i = 0; i < 600 && monkState(monk).cyc.stage !== 'windup'; i++) rig.step();
    rig.step(20);
    expect(monkState(monk).cyc.stage).toBe('windup');
    const r = rig.hit(monk);
    expect(r).toMatchObject({ taken: 10, killed: false });
    expect(monkState(monk).cyc.stage).toBe('ready');
    expect(monkState(monk).cyc.cooldown).toBe(144);
    const glintsBefore = rig.of('glint').length;
    rig.step(143);
    expect(rig.sys.projectiles.list.length).toBe(0);
    expect(rig.of('glint').length).toBe(glintsBefore);
    rig.step(3);
    expect(rig.of('glint').length).toBe(glintsBefore + 1);
  });

  it('keeps 5–8 tiles from Nil: backs off at 1.6 when closer, approaches at 1.2 when farther', () => {
    const near = monkRig(2.5);
    near.rig.nil.invulnerable = true; // no orb knock-on, only spacing
    near.rig.step(30);
    expect(near.monk.vx).toBeCloseTo(-MONK.backOff, 5);
    near.rig.step(600);
    const dNear = Math.abs(near.rig.nil.x - near.monk.x);
    expect(dNear).toBeGreaterThanOrEqual(5 - 0.05);
    expect(dNear).toBeLessThanOrEqual(8);

    const far = monkRig(9.5);
    far.rig.nil.invulnerable = true;
    far.rig.step(30);
    expect(far.monk.vx).toBeCloseTo(MONK.approach, 5);
    far.rig.step(600);
    const dFar = Math.abs(far.rig.nil.x - far.monk.x);
    expect(dFar).toBeGreaterThanOrEqual(5);
    expect(dFar).toBeLessThanOrEqual(8 + 0.05);
  });

  it('never walks off a ledge, even while backing off', () => {
    // A 9-wide shelf over a pit: the Monk spawns near its left end and Nil stands close on its right.
    const grid = room(30, 14, 12).map((r, y) => (y === 10 ? `#${'.'.repeat(5)}${'#'.repeat(9)}${'.'.repeat(14)}#` : r));
    const rig = actorRig({ grid, nil: { x: 15.5, y: 10 } });
    rig.nil.invulnerable = true;
    const monk = rig.spawn('lantern-monk', 8, 10);
    rig.step(900);
    expect(monk.y).toBe(10);
    expect(monk.x).toBeGreaterThanOrEqual(6 + 10 / 16 - 0.01);
  });

  it('patrols at 1.2 tiles/s when unaware, turning inside its range', () => {
    const rig = actorRig({ nil: { x: 37, y: 2 } }); // far away and above: unseen
    const monk = rig.spawn('lantern-monk', 10, 10);
    rig.step(10);
    expect(Math.abs(monk.vx)).toBeCloseTo(MONK.patrolSpeed, 5);
    let minX = monk.x;
    let maxX = monk.x;
    rig.step(1200, () => {
      minX = Math.min(minX, monk.x);
      maxX = Math.max(maxX, monk.x);
    });
    expect(maxX - minX).toBeLessThanOrEqual(2 * MONK.patrolRange + 0.1);
    expect(maxX - minX).toBeGreaterThan(MONK.patrolRange);
  });

  it('dies at 0 HP: death clip, 1 gold, a kill, then it is removed; tier scales its HP', () => {
    const { rig, monk } = monkRig(6.5);
    const gold = rig.run.gold;
    expect(rig.hit(monk)).toMatchObject({ killed: false });
    expect(monk.flash).toBe(COMBAT.flashTicks);
    rig.hit(monk);
    expect(rig.hit(monk)).toMatchObject({ killed: true });
    expect(monk.anim).toBe('death');
    expect(rig.run.gold).toBe(gold + 1);
    expect(rig.run.stats.kills).toBe(1);
    expect(rig.of('vfx').some((v) => v.id === 'enemy.lantern-monk.death')).toBe(true);
    expect(rig.hits.get(monk.uid)?.alive?.()).toBe(false);
    rig.step(ACTORS.deathTicks + 1);
    expect(rig.sys.list.length).toBe(0);
    const t2 = actorRig({ tier: 2 }).spawn('lantern-monk', 10, 10);
    expect(t2.maxHp).toBe(30 * DECK.hpMults[2]);
  });

  it('its hood is a pogo target', () => {
    const { rig, monk } = monkRig(6.5);
    const hood = { x0: monk.x - 0.2, y0: monk.y - 30 / 16 - 0.1, x1: monk.x + 0.2, y1: monk.y - 30 / 16 + 0.1 };
    expect(rig.hits.pogoAt(hood)?.uid).toBe(monk.uid);
  });

  it('is deterministic: the same seed and script give the same hash', () => {
    const run = (seed: number): number => {
      const { rig } = monkRig(6.5, seed);
      rig.step(900, (t) => {
        rig.nil.x = 16.5 + Math.sin(t / 40) * 3;
      });
      return rig.hash();
    };
    expect(run(7)).toBe(run(7));
  });
});

describe('the actor framework', () => {
  it('unregistered roster ids play as placeholders of their role and size', () => {
    const rig = actorRig({ nil: { x: 20, y: 10 } });
    const mite = rig.spawn('glowmite', 10, 10);
    expect(mite).toMatchObject({ placeholder: true, role: 'crawler', size: 'S', maxHp: 20 });
    const hulk = rig.spawn('quartz-hulk', 14, 10);
    expect(hulk).toMatchObject({ role: 'brute', size: 'L', maxHp: 80 });
    const odd = rig.spawn('no-such-thing', 6, 10, { role: 'flitter' });
    expect(odd).toMatchObject({ role: 'flitter', gravity: 0 });
    rig.step(240);
    expect(mite.y).toBe(10);
  });

  it('contact damage hurts Nil once per i-frames window', () => {
    const rig = actorRig({ nil: { x: 10, y: 10 } });
    const mite = rig.spawn('glowmite', 10, 10);
    rig.step(130, () => {
      rig.nil.x = mite.x; // Nil stays on it
    });
    expect(rig.nilHits.length).toBe(2);
    expect(rig.nilHits[1]!.tick - rig.nilHits[0]!.tick).toBe(120);
  });

  it('knockback pushes S enemies away and staggers them (§7.1)', () => {
    const rig = actorRig({ nil: { x: 8, y: 10 } });
    const mite = rig.spawn('glowmite', 10, 10);
    rig.hit(mite, { damage: 1, knockback: 6, fromX: 8 });
    expect(mite.vx).toBeGreaterThan(0);
    expect(mite.stun).toBe(COMBAT.staggerTicks);
  });

  it('setTile changes a cell and restores it', () => {
    const rig = actorRig();
    rig.ctx.setTile(5, 9, '^', 10);
    expect(rig.map.isHazard(5, 9)).toBe(true);
    rig.step(11);
    expect(rig.map.isHazard(5, 9)).toBe(false);
    expect(rig.sys.tileVersion).toBe(2);
  });

  it('fakeContext records a brain-only tick', () => {
    const { ctx, player, log } = fakeContext({ player: { x: 16, y: 10 } });
    const self = {
      uid: 1, defId: 'lantern-monk', x: 10, y: 10, vx: 0, vy: 0, gravity: 1, collides: true, facing: 1 as const, hp: 30, maxHp: 30,
      onGround: true, anim: 'idle', stun: 0, dead: false, state: undefined as unknown as MonkState,
    };
    self.state = LANTERN_MONK.brain.init(self, ctx);
    for (let i = 0; i < 300; i++) LANTERN_MONK.brain.tick(self, ctx);
    expect(log.events.some((e) => e.kind === 'glint')).toBe(true);
    expect(log.shots.length).toBe(1);
    expect(player.x).toBe(16);
  });
});
