/** Inkling and inklet (♠ crawler S and its split, P3-SP-T03): every hop a telegraphed attack, the 1.5-tile hop, ledges, the split, the hatchling, determinism. */
import { describe, expect, it } from 'vitest';
import spades from '../../src/content/spades/index.ts';
import { INKLING, type HopState } from '../../src/content/spades/enemies/inkling.ts';
import { INKLET } from '../../src/content/spades/enemies/inklet.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(40, 14, 10);
const rig = (seed = 1, nil = { x: 15, y: 10 }, grid = GRID) => actorRig({ grid, packs: [spades], seed, nil });
const st = (a: ActorRecord): HopState => a.state as HopState;

describe('inkling', () => {
  it('every hop is an attack: a squash ≥ 54 ticks with a glint (and the tell while aware), the eye flare on its last frame', () => {
    const r = rig();
    r.nil.invulnerable = true;
    const a = r.spawn('inkling', 10, 10);
    r.step(600);
    const hops = r.of('cue').filter((c) => c.id === 'enemy.inkling.attack');
    const glints = r.of('glint').filter((g) => g.actor === a.uid);
    expect(hops.length).toBeGreaterThanOrEqual(3);
    for (const h of hops) {
      const g = [...glints].reverse().find((e) => e.tick < h.tick)!;
      expect(h.tick - g.tick).toBe(INKLING.windup);
      expect(h.tick - g.tick).toBeGreaterThanOrEqual(54);
    }
    const tell = r.of('cue').find((c) => c.id === 'enemy.inkling.tell')!;
    expect(tell.tick).toBe(glints.find((g) => g.tick >= tell.tick)!.tick);
    const flare = r.of('vfx').find((v) => v.id === 'spades.inkling.glint')!;
    expect(flare.tick - glints.find((g) => g.tick < flare.tick && flare.tick - g.tick < 60)!.tick).toBe(INKLING.glintAt);
  });

  it('hops 1.5 tiles toward Nil about every 0.8 s while aware, and its body hurts (contact 1)', () => {
    const r = rig(1, { x: 20, y: 10 });
    r.nil.invulnerable = true;
    const a = r.spawn('inkling', 13, 10);
    const lands: number[] = [];
    let was = st(a).stage;
    r.step(500, () => {
      if (st(a).stage === 'land' && was !== 'land') lands.push(a.x);
      was = st(a).stage;
    });
    expect(lands.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < lands.length; i++) expect(lands[i]! - lands[i - 1]!).toBeCloseTo(1.5, 0);
    const hops = r.of('cue').filter((c) => c.id === 'enemy.inkling.attack').map((c) => c.tick);
    for (let i = 2; i < hops.length; i++) {
      expect(hops[i]! - hops[i - 1]!).toBeGreaterThanOrEqual(86);
      expect(hops[i]! - hops[i - 1]!).toBeLessThanOrEqual(106);
    }
    const hit = rig(1, { x: 13, y: 10 });
    hit.spawn('inkling', 13, 10);
    hit.step(5);
    expect(hit.nilHits[0]?.hearts).toBe(1);
  });

  it('never hops off a ledge end: Nil across a gap, it stays on its side, on its floor', () => {
    const gap = room(40, 14, 10).map((row, y) => (y === 10 ? `${row.slice(0, 16)}${'.'.repeat(5)}${row.slice(21)}` : row));
    const r = rig(1, { x: 23, y: 10 }, gap);
    r.nil.invulnerable = true;
    const a = r.spawn('inkling', 13, 10);
    r.step(900);
    expect(a.x).toBeLessThan(16);
    expect(a.y).toBeCloseTo(10, 3);
    expect(a.dead).toBe(false);
  });

  it('a hit in the squash spoils the hop', () => {
    const r = rig();
    r.nil.invulnerable = true;
    const a = r.spawn('inkling', 10, 10, {});
    r.step(400, () => {
      if (st(a).stage === 'squash' && st(a).t === 20 && a.hp > 15) r.hit(a, { damage: 1 });
    });
    const spoiled = r.of('glint').filter((g) => g.actor === a.uid)[0]!;
    const hop = r.of('cue').find((c) => c.id === 'enemy.inkling.attack' && c.tick > spoiled.tick)!;
    expect(hop.tick - spoiled.tick).toBeGreaterThan(INKLING.windup + INKLING.spoil);
  });

  it('bursts into two inklets when it dies (a little apart); a nest hatchling just splats', () => {
    const r = rig();
    const a = r.spawn('inkling', 12, 10);
    r.step(10);
    r.hit(a, { damage: 999 });
    const kids = r.sys.list.filter((l) => l.defId === 'inklet');
    expect(kids.length).toBe(2);
    expect(Math.abs(kids[0]!.x - kids[1]!.x)).toBeGreaterThan(0.5);
    expect(r.of('cue').some((c) => c.id === 'enemy.inkling.split')).toBe(true);
    const h = rig();
    const b = h.spawn('inkling', 12, 10, { hatchling: true });
    h.step(10);
    h.hit(b, { damage: 999 });
    expect(h.sys.list.filter((l) => l.defId === 'inklet').length).toBe(0);
  });

  it('the inklets pop out, land and hop at Nil (54-tick squash with a glint, 1-tile hops); they pay no gold', () => {
    const r = rig(1, { x: 18, y: 10 });
    r.nil.invulnerable = true;
    const a = r.spawn('inkling', 12, 10);
    r.step(5);
    const gold = r.run.gold;
    r.hit(a, { damage: 999 });
    expect(r.run.gold - gold).toBe(1);
    const kids = r.sys.list.filter((l) => l.defId === 'inklet');
    r.step(600);
    const uids = new Set(kids.map((k) => k.uid));
    const glints = r.of('glint').filter((g) => uids.has(g.actor));
    const hops = r.of('cue').filter((c) => c.id === 'enemy.inklet.attack');
    expect(hops.length).toBeGreaterThanOrEqual(4);
    for (const hp of hops) expect(glints.some((g) => hp.tick - g.tick === INKLET.windup)).toBe(true);
    for (const k of kids) expect(k.x).toBeGreaterThan(13.5);
    const g0 = r.run.gold;
    for (const k of kids) r.hit(k, { damage: 999 });
    expect(r.run.gold).toBe(g0);
  });

  it('is deterministic: same seed, same state', () => {
    const go = (): number => {
      const r = rig(7, { x: 18, y: 10 });
      r.nil.invulnerable = true;
      const a = r.spawn('inkling', 8, 10);
      r.spawn('inkling', 28, 10);
      r.step(1200, (t) => {
        r.nil.x = 18 + Math.sin(t / 50) * 6;
        if (t === 600) r.hit(a, { damage: 999 });
      });
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});
