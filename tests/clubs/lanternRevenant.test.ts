/** Lantern Revenant (♣ Elite, DESIGN_BIBLE §13.2, BIOME_KIT §5): no-repeat weighted choice, every windup ≥ 54 ticks with a glint and its tell, Lights Out (gutter, the dark, eye-tell lunges), the heavy slam, the thrown lantern, determinism. */
import { describe, expect, it } from 'vitest';
import clubs from '../../src/content/clubs/index.ts';
import { pickMove, REVENANT, windupOf, type RevenantState, type RevMove } from '../../src/content/clubs/enemies/lanternRevenant.ts';
import { RngStreams } from '../../src/core/rng.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, room } from '../helpers/actor.ts';

const GRID = room(40, 16, 13);
const rig = (seed = 1, nil = { x: 16, y: 13 }, iframes = 120) => actorRig({ grid: GRID, packs: [clubs], seed, nil, iframes });
const st = (a: ActorRecord): RevenantState => a.state as RevenantState;

interface Windup {
  readonly move: RevMove;
  readonly start: number;
  end: number;
}

/** Runs n ticks, recording every windup (move, first tick, the tick it ended). */
function windups(r: ReturnType<typeof rig>, a: ActorRecord, n: number, each?: (t: number) => void): Windup[] {
  const out: Windup[] = [];
  let prev = st(a).stage;
  r.step(n, (t) => {
    const s = st(a);
    if (s.stage === 'windup' && prev !== 'windup') out.push({ move: s.move, start: t, end: -1 });
    if (s.stage !== 'windup' && prev === 'windup') out.at(-1)!.end = t;
    prev = s.stage;
    each?.(t);
  });
  return out;
}

describe('lantern-revenant', () => {
  it('chooses weighted and seeded, never the same move twice in 1,000 picks', () => {
    for (const near of [true, false]) {
      const rng = new RngStreams(7).get('test:revenant');
      const count: Record<string, number> = { combo: 0, slam: 0, throw: 0 };
      let last: RevMove | null = null;
      for (let i = 0; i < 1000; i++) {
        const m = pickMove(last, near, rng.next());
        expect(m).not.toBe(last);
        count[m]!++;
        last = m;
      }
      for (const m of ['combo', 'slam', 'throw']) expect(count[m]).toBeGreaterThan(50);
      if (near) expect(count['combo']).toBeGreaterThan(count['throw']!);
      else expect(count['throw']).toBeGreaterThan(count['combo']!);
    }
  });

  it('every windup is ≥ 54 ticks with a glint and its own tell; no move repeats; every third cycle is Lights Out', () => {
    const r = rig();
    const a = r.spawn('lantern-revenant', 12, 13, { facing: 1 });
    const ws = windups(r, a, 120 * 60);
    expect(ws.length).toBeGreaterThanOrEqual(9);
    const glints = r.of('glint').filter((g) => g.actor === a.uid);
    ws.filter((w) => w.end > 0).forEach((w, i) => {
      expect(w.end - w.start).toBe(windupOf(w.move));
      expect(w.end - w.start).toBeGreaterThanOrEqual(54);
      expect(glints.some((g) => g.tick === w.start - 1)).toBe(true);
      expect(r.of('cue').some((c) => c.id === `enemy.lantern-revenant.${w.move}.tell` && c.tick === w.start - 1)).toBe(true);
      if (i > 0) expect(w.move).not.toBe(ws[i - 1]!.move);
      expect(w.move === 'lightsOut').toBe(i % 3 === 2);
    });
    const kinds = new Set(ws.map((w) => w.move));
    expect([...kinds].sort()).toEqual(['combo', 'lightsOut', 'slam', 'throw']);
  });

  it('Lights Out: a 0.8 s gutter, then the lights die for 4 s (Nil’s light 1.25); each lunge in the dark has a ≥ 54-tick eye tell', () => {
    const r = rig();
    const a = r.spawn('lantern-revenant', 12, 13, { facing: 1 });
    const ws = windups(r, a, 120 * 20);
    const lo = ws.find((w) => w.move === 'lightsOut')!;
    expect(lo.end - lo.start).toBe(REVENANT.lightsOut.windup);
    const out = r.of('lightsOut');
    expect(out.length).toBeGreaterThanOrEqual(1);
    expect(out[0]).toMatchObject({ ticks: secs4() });
    expect(out[0]!.tick).toBe(lo.end - 1);
    expect(r.of('playerLight').find((e) => e.tick === out[0]!.tick)).toMatchObject({ radius: REVENANT.lightsOut.nilLight, ticks: secs4() });
    // The lunges inside the dark: a glint and the lunge tell each, ≥ 54 ticks before the rush, all over before the lights return.
    const t0 = out[0]!.tick;
    const t1 = t0 + REVENANT.lightsOut.dark;
    const tells = r.of('cue').filter((c) => c.id === 'enemy.lantern-revenant.lunge.tell' && c.tick > t0 && c.tick < t1);
    const rushes = r.of('cue').filter((c) => c.id === 'enemy.lantern-revenant.lunge' && c.tick > t0 && c.tick < t1);
    expect(tells.length).toBeGreaterThanOrEqual(2);
    expect(rushes.length).toBe(tells.length);
    tells.forEach((tell, i) => {
      expect(r.of('glint').some((g) => g.actor === a.uid && g.tick === tell.tick)).toBe(true);
      expect(rushes[i]!.tick - tell.tick).toBeGreaterThanOrEqual(54);
      expect(rushes[i]!.tick + REVENANT.lightsOut.lunge).toBeLessThan(t1);
    });
    // The lights come back on time and it stands spent (the punish).
    const back = r.of('cue').find((c) => c.id === 'enemy.lantern-revenant.lightsBack')!;
    expect(back.tick - t0).toBe(REVENANT.lightsOut.dark);
  });

  it('the overhead slam is heavy (2 hearts); the combo and the lantern deal 1', () => {
    const r = rig(1, { x: 16, y: 13 }, 1);
    const a = r.spawn('lantern-revenant', 12, 13, { facing: 1 });
    const byMove: Record<string, number[]> = {};
    let seen = 0;
    r.step(120 * 60, () => {
      while (seen < r.nilHits.length) {
        const h = r.nilHits[seen++]!;
        const s = st(a);
        // Attribute a hit to the move whose box is live (a lantern still in flight or the body can land in other stages).
        const key = s.stage === 'dark' && s.dark.phase === 'lunge' ? 'lunge' : s.stage === 'active' && s.move === 'slam' && s.t < REVENANT.slam.hitTicks ? 'slam' : s.stage === 'active' && s.move === 'combo' ? 'combo' : 'other';
        (byMove[key] ??= []).push(h.hearts);
      }
    });
    expect(byMove['slam']?.length).toBeGreaterThan(0);
    expect(new Set(byMove['slam'])).toEqual(new Set([2]));
    expect(new Set(byMove['combo'] ?? [1])).toEqual(new Set([1]));
    expect(new Set(byMove['lunge'] ?? [1])).toEqual(new Set([1]));
  });

  it('throws its lantern on a lob to where Nil stood at the end of the tell; it leaves a pool of light', () => {
    const r = rig(2, { x: 20, y: 13 });
    const a = r.spawn('lantern-revenant', 12, 13, { facing: 1 });
    let shot: { x: number; spec: { sprite: string; damage: number; gravity?: number; impactLight?: unknown }; uid: number } | null = null;
    let lastX = 0;
    let aimX = 0;
    r.step(120 * 30, () => {
      const p = r.sys.projectiles.list.find((q) => q.spec.sprite === REVENANT.throw.sprite);
      if (p && !shot) {
        shot = p;
        aimX = r.nil.x;
      }
      if (p && shot && p.uid === shot.uid) lastX = p.x;
      // Nil stays out of melee reach so the choice favours the throw.
      if (!shot) r.nil.x = Math.min(37, Math.max(r.nil.x, a.x + 6));
    });
    expect(shot).not.toBeNull();
    expect(shot!.spec).toMatchObject({ damage: 1, gravity: 1, impactLight: REVENANT.throw.pool });
    expect(Math.abs(lastX - aimX)).toBeLessThan(1);
  });

  it('T21 idle beat: holds Nil at its spacing, gliding back when he closes; crowded, it cuts the idle short', () => {
    const r = rig(3, { x: 20, y: 13 });
    const a = r.spawn('lantern-revenant', 16, 13, { facing: 1 });
    // Wake it and let the first move play out, then watch an idle with Nil pressed close.
    let backed = false;
    let crowdedPick = -1;
    let idleStart = -1;
    r.step(120 * 12, (t) => {
      const s = st(a);
      if (s.stage === 'idle' && idleStart < 0 && s.cycles > 0) idleStart = t;
      if (idleStart >= 0 && crowdedPick < 0) {
        r.nil.x = a.x + 1.8 * a.facing;
        if (s.stage === 'idle' && a.vx * a.facing < 0) backed = true;
        if (s.stage === 'windup') crowdedPick = t - idleStart;
      }
    });
    expect(backed).toBe(true);
    expect(crowdedPick).toBeGreaterThanOrEqual(REVENANT.crowd.after);
    expect(crowdedPick).toBeLessThan(REVENANT.idle[0]);
  });

  it('T21 Lights Out lunge leaps to where Nil stood at the end of the eye tell and lands there', () => {
    const r = rig(1, { x: 17, y: 13 });
    const a = r.spawn('lantern-revenant', 12, 13, { facing: 1 });
    let aim = NaN;
    let rose = false;
    let landX = NaN;
    let prev = '';
    r.step(120 * 20, () => {
      const s = st(a);
      const ph = s.stage === 'dark' ? s.dark.phase : s.stage;
      if (ph === 'lunge' && prev !== 'lunge' && Number.isNaN(aim)) aim = r.nil.x;
      if (ph === 'lunge' && a.vy < 0) rose = true;
      if (prev === 'lunge' && ph === 'rest' && Number.isNaN(landX)) landX = a.x;
      prev = ph;
    });
    expect(rose).toBe(true);
    expect(Math.abs(landX - aim)).toBeLessThan(0.75);
  });

  it('is deterministic: same seed, same state', () => {
    const go = (): number => {
      const r = rig(5);
      r.spawn('lantern-revenant', 10, 13, { facing: 1 });
      r.step(120 * 30, (t) => (r.nil.x = 18 + Math.sin(t / 90) * 7));
      return r.hash();
    };
    expect(go()).toBe(go());
  });
});

function secs4(): number {
  return REVENANT.lightsOut.dark;
}
