/** Hornowl (♥ flitter L, P3-HE-T05): the glide, the flare's tell and shadow, the curved dive through Nil's mark, the slow climb, terrain, dodges, determinism. */
import { describe, expect, it } from 'vitest';
import hearts from '../../src/content/hearts/index.ts';
import { HORNOWL, HORNOWL_DEF, type HornowlState } from '../../src/content/hearts/enemies/hornowl.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { pxBoxToTiles } from '../../src/sim/level/hits.ts';
import { actorRig, room, type ActorRig } from '../helpers/actor.ts';

const GRID = room(40, 14, 10);
const rig = (seed = 1, nil = { x: 18, y: 10 }, grid = GRID) => actorRig({ grid, packs: [hearts], seed, nil });
const st = (a: ActorRecord): HornowlState => a.state as HornowlState;

/** Does its body overlap a solid tile? */
function inSolid(r: ActorRig, a: ActorRecord): boolean {
  const b = pxBoxToTiles(a.x, a.y, a.facing, HORNOWL_DEF.hitbox, { x0: 0, y0: 0, x1: 0, y1: 0 });
  for (let ty = Math.floor(b.y0 + 0.01); ty <= Math.floor(b.y1 - 0.01); ty++)
    for (let tx = Math.floor(b.x0 + 0.01); tx <= Math.floor(b.x1 - 0.01); tx++) if (r.map.solid(tx, ty)) return true;
  return false;
}

describe('hornowl', () => {
  it('glides ≈ 4.5 tiles over Nil’s floor, off to its own side, until it swoops', () => {
    const r = rig(1, { x: 18, y: 10 });
    r.nil.invulnerable = true;
    const a = r.spawn('hornowl', 26, 10);
    let glide: { x: number; y: number } | null = null;
    r.step(400, () => {
      if (!glide && st(a).stage === 'windup') glide = { x: a.x, y: a.y };
    });
    expect(glide).not.toBeNull();
    expect(10 - glide!.y).toBeGreaterThan(HORNOWL.glide.up - HORNOWL.glide.bob - 0.3);
    expect(10 - glide!.y).toBeLessThan(HORNOWL.glide.up + HORNOWL.glide.bob + 0.3);
    expect(glide!.x).toBeGreaterThan(18);
  });

  it('a spawn on the floor soars over its post at its glide height', () => {
    const r = rig(1, { x: 37, y: 2 }, room(40, 14, 10).map((row, y) => (y === 3 ? `${row.slice(0, 30)}${'#'.repeat(10)}` : row)));
    const a = r.spawn('hornowl', 8, 10);
    r.step(600);
    expect(st(a).mem.aware).toBe(false);
    expect(10 - a.y).toBeGreaterThan(HORNOWL.glide.up - 1);
  });

  it('flares ≥ 54 ticks: the glint and the tell on one tick, the sparkle on the glint frame tick, then the dive cue', () => {
    const r = rig();
    r.nil.invulnerable = true;
    const a = r.spawn('hornowl', 22, 6);
    r.step(400);
    const glint = r.of('glint').find((g) => g.actor === a.uid)!;
    const tell = r.of('cue').find((c) => c.id === 'enemy.hornowl.tell')!;
    const dive = r.of('cue').find((c) => c.id === 'enemy.hornowl.attack')!;
    expect(tell.tick).toBe(glint.tick);
    expect(dive.tick - glint.tick).toBeGreaterThanOrEqual(54);
    expect(dive.tick - glint.tick).toBe(Math.max(54, HORNOWL.windup));
    const sparkle = r.of('vfx').find((v) => v.id === 'hearts.hornowl.glint')!;
    expect(sparkle.tick - glint.tick).toBe(HORNOWL.glintAt);
  });

  it('its shadow grows on the floor under the mark through the flare, the mark sliding after Nil', () => {
    const r = rig(1, { x: 18, y: 10 });
    r.nil.invulnerable = true;
    const a = r.spawn('hornowl', 22, 6);
    let tellAt = -1;
    r.step(400, (t) => {
      if (tellAt < 0 && st(a).stage === 'windup') tellAt = t;
      if (tellAt >= 0 && st(a).stage === 'windup') r.nil.x = 18 - (t - tellAt) * 0.02;
    });
    const shadows = r.of('vfx').filter((v) => v.id === 'hearts.hornowl.shadow' && v.tick <= tellAt + HORNOWL.windup);
    expect(shadows.length).toBeGreaterThanOrEqual(10);
    for (const sh of shadows) expect(sh.y).toBe(10);
    for (let i = 1; i < shadows.length; i++) expect(shadows[i]!.dir!).toBeGreaterThan(shadows[i - 1]!.dir!);
    expect(shadows[0]!.x).toBeGreaterThan(shadows[shadows.length - 1]!.x);
  });

  it('dives on a curve through Nil’s mark, skimming low, and out the far side; the talons strike once', () => {
    const r = rig(1, { x: 18, y: 10 });
    const a = r.spawn('hornowl', 22, 6);
    let lowest = 99;
    let lowX = 0;
    let endX = 0;
    let dived = false;
    r.step(500, () => {
      const s = st(a);
      if (s.stage === 'dive') {
        dived = true;
        if (10 - a.y < lowest) (lowest = 10 - a.y), (lowX = a.x);
      } else if (dived && s.stage === 'recover' && endX === 0) endX = a.x;
    });
    expect(dived).toBe(true);
    expect(lowest).toBeCloseTo(HORNOWL.skim, 1);
    expect(Math.abs(lowX - 18)).toBeLessThan(1.2);
    expect(endX).toBeLessThan(18 - HORNOWL.exit + 0.5);
    expect(r.nilHits.length).toBeGreaterThanOrEqual(1);
    expect(r.nilHits[0]!.hearts).toBe(1);
    const first = r.nilHits[0]!.tick;
    const diveAt = r.of('cue').find((c) => c.id === 'enemy.hornowl.attack')!.tick;
    expect(first).toBeGreaterThan(diveAt);
  });

  it('only the talons in the dive hurt: Nil inside its body as it glides and climbs is safe', () => {
    const r = rig(1, { x: 18, y: 10 });
    const a = r.spawn('hornowl', 22, 6);
    let dived = false;
    let climbed = 0;
    r.step(700, () => {
      const s = st(a);
      // Nil waits for the swoop, steps far off as it dives, then rides along inside its body through the climb.
      if (s.stage === 'dive') (dived = true), (r.nil.x = 34), (r.nil.y = 10);
      else if (dived) (r.nil.x = a.x), (r.nil.y = a.y - 0.2);
      if (s.stage === 'recover') climbed++;
    });
    expect(climbed).toBeGreaterThan(0);
    expect(r.nilHits.length).toBe(0);
  });

  it('a step toward it, or a jump, as it dives is safe', () => {
    for (const dodge of ['step', 'jump'] as const) {
      const r = rig(1, { x: 18, y: 10 });
      const a = r.spawn('hornowl', 23, 6);
      let dove = false;
      r.step(260, () => {
        const s = st(a);
        if (s.stage === 'dive') {
          dove = true;
          if (dodge === 'step') r.nil.x = 20.5;
          else r.nil.y = s.t < 12 ? 10 : 6;
        } else if (dove) (r.nil.x = 34), (r.nil.y = 10);
      });
      expect(dove, dodge).toBe(true);
      expect(r.nilHits.length, dodge).toBe(0);
    }
  });

  it('the climb is slow and long (the punish), and it takes hits and pogoes', () => {
    const r = rig(1, { x: 18, y: 10 });
    r.nil.invulnerable = true;
    const a = r.spawn('hornowl', 22, 6);
    let ticks = 0;
    let fastest = 0;
    let hit = false;
    r.step(700, () => {
      if (st(a).stage !== 'recover') return;
      ticks++;
      fastest = Math.max(fastest, Math.hypot(a.vx, a.vy));
      if (!hit && ticks === 20) {
        expect(r.hit(a, { damage: 1, source: 'pogo', dir: 'down' }).taken).toBe(1);
        hit = true;
      }
    });
    expect(hit).toBe(true);
    expect(ticks).toBeGreaterThanOrEqual(HORNOWL.climb);
    expect(fastest).toBeLessThanOrEqual(Math.hypot(HORNOWL.rise.to, HORNOWL.drift) + 0.01);
    expect(HORNOWL_DEF.pogo).toBe(true);
  });

  it('never flies through terrain: a wall raised in the dive’s path ends it in the climb', () => {
    const r = rig(1, { x: 16, y: 10 });
    r.nil.invulnerable = true;
    const a = r.spawn('hornowl', 22, 6);
    let walled = false;
    let struck = false;
    let solid = 0;
    r.step(500, () => {
      if (!walled && st(a).stage === 'windup' && st(a).t > 30) {
        for (const y of [2, 3, 4, 5, 6, 7, 8, 9]) r.ctx.setTile(18, y, '#');
        walled = true;
      }
      if (st(a).stage === 'recover' && r.of('vfx').some((v) => v.id === 'hearts.hornowl.strike')) struck = true;
      if (inSolid(r, a)) solid++;
    });
    expect(walled).toBe(true);
    expect(struck).toBe(true);
    expect(a.x).toBeGreaterThan(19);
    expect(r.nilHits.length).toBe(0);
    expect(solid).toBe(0);
  });

  it('keeps out of the ceiling and the walls over a long hunt in a low room', () => {
    const low = room(40, 14, 10).map((row, y) => (y <= 5 ? '#'.repeat(40) : row));
    const r = rig(5, { x: 12, y: 10 }, low);
    r.nil.invulnerable = true;
    const a = r.spawn('hornowl', 30, 9);
    let solid = 0;
    let swoops = 0;
    r.step(2400, (t) => {
      r.nil.x = 20 + Math.sin(t / 90) * 16;
      if (inSolid(r, a)) solid++;
      if (st(a).stage === 'dive' && st(a).t === 1) swoops++;
    });
    expect(solid).toBe(0);
    expect(swoops).toBeGreaterThanOrEqual(2);
  });

  it('a hit in the flare spoils the swoop; it falls out of the air when it dies', () => {
    const r = rig();
    r.nil.invulnerable = true;
    const a = r.spawn('hornowl', 22, 6);
    r.step(300, () => {
      if (st(a).stage === 'windup' && st(a).t === 20) r.hit(a, { damage: 1 });
    });
    const tell = r.of('cue').find((c) => c.id === 'enemy.hornowl.tell')!;
    const dive = r.of('cue').find((c) => c.id === 'enemy.hornowl.attack');
    expect(tell).toBeDefined();
    expect(!dive || dive.tick - tell.tick > 100).toBe(true);
    const y0 = a.y;
    r.hit(a, { damage: 999 });
    r.step(30);
    expect(a.y).toBeGreaterThan(y0 + 0.5);
  });

  it('is deterministic: same seed, same state', () => {
    const go = (): number => {
      const r = rig(7, { x: 18, y: 10 });
      r.nil.invulnerable = true;
      r.spawn('hornowl', 8, 6);
      r.spawn('hornowl', 28, 6);
      r.step(1500, (t) => (r.nil.x = 18 + Math.sin(t / 50) * 6));
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});
