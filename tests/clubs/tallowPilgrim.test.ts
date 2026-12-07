/**
 * Tallow Pilgrim (♣ crawler, P3-CL-T25): he shuffles his ledge, winds up 66 ticks (≥ 54) with a glint and the tell,
 * melts (10 ticks) and slides at Nil's mark (9 tiles/s, ≤ 6 tiles, 2 past the mark), stopping at walls and ledge
 * ends, never off his ledge; the slide's box is low (a jump clears it); he reforms (the punish). Melted, side swings
 * splash through him (0) while a down hit, a shot and the Maul land; a windup hit cancels. His sheet fits his def.
 * Deterministic; rolls in ♣ crawler slots.
 */
import { describe, expect, it } from 'vitest';
import sheet from '../../assets/clubs/grids/clubs-tallow-pilgrim.grid.ts';
import clubs from '../../src/content/clubs/index.ts';
import { TALLOW_PILGRIM, TALLOW_PILGRIM_DEF, type TallowPilgrimState } from '../../src/content/clubs/enemies/tallowPilgrim.ts';
import { Rng } from '../../src/core/rng.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { rollEnemy } from '../../src/sim/level/roll.ts';
import { ACTORS, TICK_HZ } from '../../src/sim/tuning.ts';
import { actorRig } from '../helpers/actor.ts';

/** A walled room: a floor at row 10 and a ledge (cols 6–14) at row 6, open air under it. */
const GRID = [
  '##############################',
  '#............................#',
  '#............................#',
  '#............................#',
  '#............................#',
  '#............................#',
  '#.....#########..............#',
  '#............................#',
  '#............................#',
  '#............................#',
  '##############################',
];
const rig = (seed = 1, nil = { x: 27, y: 2 }) => actorRig({ grid: GRID, packs: [clubs], seed, nil });
const st = (a: ActorRecord): TallowPilgrimState => a.state as TallowPilgrimState;
const K = TALLOW_PILGRIM;
const HALF = 7 / 16;
const PUDDLE = 11 / 16;

/** Runs until the first slide stops; records the windup's start, the fire, the slide's span and its stop. */
function firstSlide(r: ReturnType<typeof rig>, a: ActorRecord, max = 1200) {
  const o = { tell: -1, fire: -1, slideAt: -1, stopAt: -1, x0: 0, xs: [] as number[], ys: [] as number[], nilX: 0 };
  r.step(max, (t) => {
    const s = st(a);
    if (o.tell < 0 && s.cyc.stage === 'windup') o.tell = t;
    if (o.tell >= 0 && o.fire < 0 && s.cyc.stage === 'active') ((o.fire = t), (o.x0 = a.x), (o.nilX = r.nil.x));
    if (o.fire >= 0 && o.stopAt < 0) {
      if (s.sliding && o.slideAt < 0) o.slideAt = t;
      o.xs.push(a.x);
      o.ys.push(a.y);
      if (s.cyc.stage === 'recover') o.stopAt = t;
    }
  });
  return o;
}

describe('tallow-pilgrim', () => {
  it('shuffles his ledge at 1.3 tiles/s and never walks off it', () => {
    const r = rig();
    const m = r.spawn('tallow-pilgrim', 10, 6);
    let lo = m.x;
    let hi = m.x;
    r.step(2400, () => ((lo = Math.min(lo, m.x)), (hi = Math.max(hi, m.x))));
    expect(lo).toBeGreaterThanOrEqual(6 + HALF - 0.05);
    expect(hi).toBeLessThanOrEqual(15 - HALF + 0.05);
    expect(hi - lo).toBeGreaterThan(6);
    expect(m.y).toBe(6);
    expect(r.of('glint')).toEqual([]);
    const x0 = m.x;
    r.step(12);
    expect(Math.abs(m.x - x0)).toBeCloseTo((K.walk * 12) / TICK_HZ, 1);
  });

  it('winds up 66 ticks (≥ 54) with a glint and the tell, melts 10, then slides 2 tiles past Nil and hits him low', () => {
    const r = rig(1, { x: 20, y: 10 });
    const m = r.spawn('tallow-pilgrim', 14, 10, { facing: 1 });
    const o = firstSlide(r, m);
    expect(K.windup).toBeGreaterThanOrEqual(54);
    expect(o.fire - o.tell).toBe(K.windup);
    const g = r.of('glint').find((e) => e.actor === m.uid)!;
    expect(g.tick).toBe(o.tell - 1);
    expect(r.of('cue').some((c) => c.id === 'enemy.tallow-pilgrim.tell' && c.tick === g.tick)).toBe(true);
    expect(r.of('vfx').some((v) => v.id === 'clubs.tallow.flare' && v.tick === g.tick + K.flareAt)).toBe(true);
    expect(o.slideAt - o.fire).toBe(K.melt);
    const end = Math.min(o.x0 + K.slide.max, o.nilX + K.slide.past);
    expect(Math.abs(o.xs[o.xs.length - 1]! - end)).toBeLessThan(0.1);
    // 9 tiles/s: the distance over the slide's ticks.
    const ticks = o.stopAt - o.slideAt;
    expect(ticks).toBeLessThanOrEqual(Math.ceil(((end - o.x0) / K.slide.speed) * TICK_HZ) + 2);
    expect(r.nilHits.some((h) => h.tick >= o.slideAt && h.tick < o.stopAt)).toBe(true);
    for (const c of ['melt', 'attack', 'impact']) expect(r.of('cue').some((e) => e.id === `enemy.tallow-pilgrim.${c}`)).toBe(true);
    expect(r.of('vfx').some((v) => v.id === 'clubs.tallow.trail')).toBe(true);
  });

  it('a jump clears the slide: Nil a tile up as it passes takes nothing', () => {
    const r = rig(1, { x: 20, y: 10 });
    const m = r.spawn('tallow-pilgrim', 14, 10, { facing: 1 });
    r.step(1200, () => {
      const s = st(m).cyc;
      // Through the melt, the slide and the reform's low half, Nil hangs 1 tile over the floor where it passes.
      const low = s.stage === 'active' || (s.stage === 'recover' && s.t < K.reform / 2);
      r.nil.y = low ? 9 : 10;
      if (s.stage === 'recover' && s.t > K.reform / 2) r.nil.x = 27;
    });
    const hits = r.nilHits.filter((h) => h.hearts > 0);
    const slides = r.of('cue').filter((c) => c.id === 'enemy.tallow-pilgrim.attack');
    expect(slides.length).toBeGreaterThan(0);
    for (const s of slides) expect(hits.some((h) => h.tick >= s.tick && h.tick < s.tick + 60)).toBe(false);
  });

  it('the slide stops at a ledge end and never leaves the ledge', () => {
    // Nil hangs level with the ledge past its east end (col 15+).
    const r = rig(1, { x: 17.5, y: 6 });
    const m = r.spawn('tallow-pilgrim', 9, 6, { facing: 1 });
    const o = firstSlide(r, m);
    expect(o.stopAt).toBeGreaterThan(0);
    expect(Math.max(...o.xs)).toBeLessThanOrEqual(15 - PUDDLE + 0.01);
    expect(Math.max(...o.xs)).toBeGreaterThan(15 - PUDDLE - 0.2);
    expect(o.ys.every((y) => y === 6)).toBe(true);
    expect(m.onGround).toBe(true);
    r.step(2000);
    expect(m.y).toBe(6);
  });

  it('the slide stops at a wall', () => {
    const r = rig(1, { x: 27.5, y: 10 });
    const m = r.spawn('tallow-pilgrim', 24, 10, { facing: 1 });
    const o = firstSlide(r, m);
    expect(o.stopAt).toBeGreaterThan(0);
    expect(Math.max(...o.xs)).toBeLessThanOrEqual(29 - PUDDLE + 0.01);
    expect(Math.max(...o.xs)).toBeGreaterThan(29 - PUDDLE - 0.2);
  });

  it('melted, side and up swings splash through him (0) while a down hit, a shot and the Maul land; he reforms 60, then cools 2.2 s', () => {
    const r = rig(1, { x: 20, y: 10 });
    const m = r.spawn('tallow-pilgrim', 14, 10, { facing: 1 });
    const got: Record<string, number> = {};
    let reformAt = -1;
    let readyAt = -1;
    let cool = 0;
    r.step(1200, (t) => {
      const s = st(m).cyc;
      if (s.stage === 'active' && s.t === 4 && got['side'] === undefined) {
        got['side'] = r.hit(m, { damage: 1, dir: 'side' }).taken;
        got['up'] = r.hit(m, { damage: 1, dir: 'up' }).taken;
      }
      if (s.stage === 'active' && s.t === K.melt + 2 && got['down'] === undefined) {
        got['down'] = r.hit(m, { damage: 1, dir: 'down', source: 'pogo' }).taken;
        got['shot'] = r.hit(m, { damage: 1, source: 'projectile', dir: undefined }).taken;
        got['maul'] = r.hit(m, { damage: 1, dir: 'side', stagger: true, breaksShield: true }).taken;
      }
      if (reformAt < 0 && s.stage === 'recover') reformAt = t;
      if (reformAt >= 0 && readyAt < 0 && s.stage === 'ready') ((readyAt = t), (cool = s.cooldown));
    });
    expect(got).toEqual({ side: 0, up: 0, down: 1, shot: 1, maul: 1 });
    expect(r.of('vfx').filter((v) => v.id === 'clubs.tallow.splash')).toHaveLength(2);
    expect(readyAt - reformAt).toBe(K.reform);
    expect(cool).toBe(K.cooldown);
    // Reforming, a side swing lands (the punish).
    const q = rig(1, { x: 20, y: 10 });
    const n = q.spawn('tallow-pilgrim', 14, 10, { facing: 1 });
    let punished = -1;
    q.step(1200, () => {
      if (punished < 0 && st(n).cyc.stage === 'recover' && st(n).cyc.t === 20) punished = q.hit(n, { damage: 1 }).taken;
    });
    expect(punished).toBe(1);
  });

  it('a hit during the windup cancels the melt', () => {
    const r = rig(1, { x: 18, y: 10 });
    const m = r.spawn('tallow-pilgrim', 14, 10, { facing: 1 });
    let hitAt = -1;
    let after = '';
    r.step(300, (t) => {
      if (hitAt < 0 && st(m).cyc.stage === 'windup' && st(m).cyc.t === 30) {
        hitAt = t;
        r.hit(m, { damage: 1 });
        after = st(m).cyc.stage;
      }
    });
    expect(hitAt).toBeGreaterThan(0);
    expect(after).toBe('ready');
    expect(r.of('cue').some((c) => c.id === 'enemy.tallow-pilgrim.melt' && c.tick < hitAt + K.windup)).toBe(false);
  });

  it('dies in a guttering flare; 20 HP; a pogo target; his contact is the brain’s', () => {
    const r = rig();
    const m = r.spawn('tallow-pilgrim', 10, 10);
    expect(r.hit(m, { damage: 10 })).toMatchObject({ killed: false });
    expect(r.hit(m, { damage: 10 })).toMatchObject({ killed: true });
    r.step(60);
    expect(r.of('light').some((l) => l.radius === K.light.radius && l.color === K.light.color)).toBe(true);
    expect(r.of('cue').some((c) => c.id === 'enemy.tallow-pilgrim.die')).toBe(true);
    expect(TALLOW_PILGRIM_DEF).toMatchObject({ hp: 20, threat: 1, gold: 1, knockback: 1, pogo: true, size: 'M', contactDamage: 0 });
    // Standing, he still hurts on touch (1 heart).
    const q = rig(1, { x: 3, y: 2 });
    q.spawn('tallow-pilgrim', 10, 10, { facing: 1 });
    q.nil.x = 10.2;
    q.nil.y = 10;
    q.step(2);
    expect(q.nilHits[0]).toMatchObject({ hearts: K.contact });
  });

  it('his sheet fits his def: every clip, its frames, ≤ 12 colours; the windup shows its glint frame before the melt', () => {
    expect(TALLOW_PILGRIM_DEF.view.sheet).toBe(sheet.id);
    for (const req of ['idle', 'move', 'windup', 'attack', 'hurt', 'death']) expect(TALLOW_PILGRIM_DEF.view.anims[req]).toBeDefined();
    for (const [name, spec] of Object.entries(TALLOW_PILGRIM_DEF.view.anims)) expect(sheet.clips[name]?.length, name).toBe(spec.frames as number);
    expect(sheet.palette.length - 1).toBeLessThanOrEqual(12);
    const last = (name: string): number => {
      const a = TALLOW_PILGRIM_DEF.view.anims[name]!;
      return (((a.frames as number) - 1) * TICK_HZ) / a.fps;
    };
    expect(last('windup')).toBeLessThan(K.windup);
    expect(last('windup')).toBeGreaterThanOrEqual(K.flareAt - 1);
    expect(last('melt')).toBeLessThan(K.melt);
    expect(last('reform')).toBeLessThan(K.reform);
    expect(last('death')).toBeLessThan(ACTORS.deathTicks);
  });

  it('rolls in ♣ crawler slots beside the Glowmite and the Sporeling', () => {
    const rng = new Rng(5);
    const ids = new Set<string>();
    for (let i = 0; i < 300; i++) ids.add(rollEnemy(rng, ['crawler'], 'C').id);
    expect([...ids].sort()).toEqual(['glowmite', 'sporeling', 'tallow-pilgrim']);
  });

  it('is deterministic: same seed, same state', () => {
    const run = (): number => {
      const r = rig(7, { x: 20, y: 10 });
      r.spawn('tallow-pilgrim', 14, 10);
      r.spawn('tallow-pilgrim', 9, 6, { patrol: 3 });
      r.step(1500, (t) => {
        if (t % 200 === 100) r.nil.x = 16 + ((t / 100) % 5);
      });
      return r.hash();
    };
    expect(run()).toBe(run());
  });
});
