/** Prism Sentinel (♣ sentinel, DESIGN_BIBLE §13.2): the 3 s rhythm, the charge (≥ 54 ticks, glint, cue, light), the fixed line, the beam, determinism. */
import { describe, expect, it } from 'vitest';
import clubs from '../../src/content/clubs/index.ts';
import { lensAt, PRISM, type PrismState } from '../../src/content/clubs/enemies/prismSentinel.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(40, 16, 13);
const rig = (seed = 1, nil = { x: 20, y: 13 }) => actorRig({ grid: GRID, packs: [clubs], seed, nil });
const st = (a: ActorRecord): PrismState => a.state as PrismState;

/** Ticks on which the sentinel entered `stage`. */
function entries(a: ActorRecord, stage: PrismState['cyc']['stage'], r: ReturnType<typeof rig>, n: number): number[] {
  const out: number[] = [];
  let last = st(a).cyc.stage;
  r.step(n, (t) => {
    const now = st(a).cyc.stage;
    if (now === stage && last !== stage) out.push(t);
    last = now;
  });
  return out;
}

describe('prism-sentinel', () => {
  it('sleeps until Nil is in sight within 10, then charges every 3 s (0.6 s charge, 1 s beam)', () => {
    const r = rig(1, { x: 37, y: 13 });
    const a = r.spawn('prism-sentinel', 12, 13, { facing: 1 });
    r.step(300);
    expect(r.of('glint')).toEqual([]);
    r.nil.x = 20;
    const charges = entries(a, 'windup', r, 1200);
    expect(charges.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < charges.length; i++) expect(charges[i]! - charges[i - 1]!).toBe(360);
    expect(PRISM.windup + PRISM.beam + PRISM.recover + PRISM.cooldown).toBe(360);
  });

  it('charges for 72 ticks (≥ 54) with a glint, the hum cue and a growing light at the lens, then fires', () => {
    const r = rig();
    const a = r.spawn('prism-sentinel', 12, 13, { facing: 1 });
    let tellAt = -1;
    let fireAt = -1;
    r.step(600, (t) => {
      if (tellAt < 0 && st(a).cyc.stage === 'windup') tellAt = t;
      if (tellAt >= 0 && fireAt < 0 && st(a).cyc.stage === 'active') fireAt = t;
    });
    expect(fireAt - tellAt).toBeGreaterThanOrEqual(54);
    expect(fireAt - tellAt).toBe(PRISM.windup);
    const g = r.of('glint').find((e) => e.actor === a.uid)!;
    expect(r.of('cue').some((c) => c.id === 'enemy.prism-sentinel.tell' && c.tick === g.tick)).toBe(true);
    expect(r.of('cue').some((c) => c.id === 'enemy.prism-sentinel.attack' && c.tick === fireAt - 1)).toBe(true);
    const lens = lensAt(a, 1);
    const charge = r.of('light').filter((l) => l.tick >= g.tick && l.tick < fireAt && l.color === PRISM.charge.color);
    expect(charge.length).toBeGreaterThanOrEqual(10);
    expect(charge[0]).toMatchObject({ x: lens.x, y: lens.y });
    expect(charge.at(-1)!.radius).toBeGreaterThan(charge[0]!.radius);
  });

  it('fires along its fixed line only: a beam to the first wall that hits a standing Nil in line (1 heart), not one behind', () => {
    const front = rig(1, { x: 21, y: 13 });
    const a = front.spawn('prism-sentinel', 12, 13, { facing: 1 });
    let maxX = 0;
    let shots = 0;
    front.step(400, () => {
      for (const p of front.sys.projectiles.list) {
        if (p.spec.sprite !== PRISM.segment.sprite) continue;
        maxX = Math.max(maxX, p.x);
        expect(p.vy).toBe(0);
        expect(p.spec.heavy).toBe(true);
        expect(p.y).toBeCloseTo(13 - 14 / 16, 6);
      }
      if (st(a).cyc.stage === 'active' && st(a).cyc.t % PRISM.segment.every === 0) shots++;
    });
    expect(shots).toBeGreaterThanOrEqual(PRISM.beam / PRISM.segment.every - 1);
    // Standing in it the whole second can cost a second heart once the i-frames end (in play, knockback lifts him out).
    expect(front.nilHits.length).toBeGreaterThanOrEqual(1);
    expect(front.nilHits.every((h) => h.hearts === 1)).toBe(true);
    expect(a.facing).toBe(1);
    // Nil behind it: it never turns, so the beam goes the other way and he is safe.
    const back = rig(1, { x: 6, y: 13 });
    const b = back.spawn('prism-sentinel', 12, 13, { facing: 1 });
    back.step(600);
    expect(back.of('glint').some((g) => g.actor === b.uid)).toBe(true);
    expect(back.nilHits).toEqual([]);
    expect(b.facing).toBe(1);
    // The beam stops at the wall (x = 39 is solid) and leaves a light pool there.
    const clear = rig(1, { x: 28, y: 8 });
    clear.nil.invulnerable = true;
    clear.spawn('prism-sentinel', 26, 13, { facing: 1 });
    let far = 0;
    clear.step(500, () => clear.sys.projectiles.list.forEach((p) => (far = Math.max(far, p.x))));
    expect(far).toBeLessThan(39);
    expect(clear.of('light').some((l) => l.x > 37 && l.color === PRISM.segment.light.color)).toBe(true);
    expect(maxX).toBeGreaterThan(20);
  });

  it('a jump clears the beam: Nil 1 tile up takes no hit', () => {
    const r = rig(1, { x: 20, y: 11.9 });
    r.spawn('prism-sentinel', 12, 13, { facing: 1 });
    r.step(500);
    expect(r.of('cue').some((c) => c.id === 'enemy.prism-sentinel.attack')).toBe(true);
    expect(r.nilHits).toEqual([]);
  });

  it('is deterministic: same seed, same state', () => {
    const go = (): number => {
      const r = rig(7, { x: 20, y: 13 });
      r.spawn('prism-sentinel', 10, 13, { facing: 1 });
      r.spawn('prism-sentinel', 30, 13, { facing: -1 });
      r.step(1200, (t) => (r.nil.y = 13 - Math.max(0, Math.sin(t / 40)) * 2));
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});
