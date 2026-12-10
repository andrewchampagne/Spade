/**
 * K♥ the Heartwood King (`heartwood-king`) and his room `KH`: the Sovereign rules on him (windups ≥ 54 with glints, no
 * repeats, phase 2 at 50%, the armoured front and the crown's ×1.5, determinism), his signature (the Antler Sweep's
 * reach, the Wild Hunt's spirits: telegraphed at their wall, hitting a standing Nil and missing a jumping one, phase 2's
 * four alternating and faster; the Grove Burns: a creak marker before every bough, the crash on Nil's column, none
 * marked during the hunt), and the floor intact through phase 2 and his defeat. The room is the real footprint.
 */
import { describe, expect, it } from 'vitest';
import court from '../../src/content/court/index.ts';
import { ARENA, INTERIOR } from '../../src/content/court/arenaSpec.ts';
import { HEARTWOOD, HEARTWOOD_KING_DEF } from '../../src/content/court/bosses/heartwood.ts';
import { KING, type KingState } from '../../src/content/court/bosses/kingKit.ts';
import { KH } from '../../src/content/court/levels/kh.ts';
import { Rng } from '../../src/core/rng.ts';
import type { BossDef } from '../../src/schema/index.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { chooseAttack, phaseFor, windupOf, type BossRun } from '../../src/sim/level/boss.ts';
import { BOSS } from '../../src/sim/tuning.ts';
import { actorRig, type ActorRig } from '../helpers/actor.ts';

const ID = 'heartwood-king';
const GRID = Array.from({ length: 28 }, (_, y) => (y <= 2 || y >= ARENA.floorY ? '#'.repeat(52) : `###${'.'.repeat(46)}###`));
const DEF = HEARTWOOD_KING_DEF as unknown as BossDef<unknown>;
const machine = (a: ActorRecord): BossRun => (a as unknown as { boss: BossRun }).boss;
const st = (a: ActorRecord): KingState => a.state as KingState;

function rig(o: { seed?: number; nil?: { x: number; y: number }; invulnerable?: boolean } = {}) {
  const r = actorRig({ grid: GRID, packs: [court], seed: o.seed ?? 5, nil: o.nil ?? { x: 14, y: ARENA.floorY } });
  r.nil.invulnerable = o.invulnerable ?? false;
  const boss = r.spawn(ID, ARENA.bossX + 0.5, ARENA.floorY);
  return { r, boss };
}
function until(r: ActorRig, pred: () => boolean, max = 8000): number {
  let n = 0;
  while (!pred() && n < max) {
    r.step();
    n++;
  }
  return n;
}
const atStage = (boss: ActorRecord, attack: string, stage: string, t = 0) => (): boolean => {
  const m = machine(boss);
  return m.attack?.id === attack && m.stage === stage && m.t >= t;
};
function toPhase2(r: ActorRig, boss: ActorRecord): void {
  r.step(BOSS.introTicks + 2);
  boss.hp = Math.round(boss.maxHp * 0.5) + 1;
  r.hit(boss, { fromX: 50, source: 'melee' });
  r.hit(boss, { fromX: 50, source: 'melee' });
  r.step(BOSS.roarTicks + 4);
}

describe('the Heartwood King: the Sovereign rules', () => {
  it('registers with the court pack and KH places him at the King spot with the stage manager', () => {
    expect(court.bosses?.some((b) => b.id === ID)).toBe(true);
    expect(DEF.name).toBe('The Heartwood King');
    expect(DEF.view.sheet).toBe('court-king-heartwood');
    expect(KH.biome).toBe('court-kh');
    expect(KH.entities).toContainEqual({ id: ID, x: INTERIOR.boss.x, y: INTERIOR.boss.y });
    expect(KH.entities?.some((e) => e.id === 'court-stage')).toBe(true);
    // The floor line is clear (the shockwaves' and the spirits' lane): row 20 is air from wall to wall but S and E.
    expect(KH.grid[INTERIOR.floorRow - 1]!.slice(1, -1).replace(/[SE]/g, ':')).toBe(':'.repeat(INTERIOR.w - 2));
  });

  it('winds up ≥ 54 ticks on every attack, never repeats, and turns at exactly 50%', () => {
    for (const a of Object.values(DEF.attacks)) expect(windupOf(a)).toBeGreaterThanOrEqual(54);
    for (const phase of [1, 2]) {
      const rng = new Rng(3 + phase);
      let last: string | null = null;
      for (let i = 0; i < 500; i++) {
        const a = chooseAttack(DEF, phase, last, () => rng.next());
        expect(a.id).not.toBe(last);
        last = a.id;
      }
    }
    expect(phaseFor(DEF, 211, 420)).toBe(1);
    expect(phaseFor(DEF, 210, 420)).toBe(2);
  });

  it('blocks frontal swings, takes his back, and the crown takes ×1.5', () => {
    const { r, boss } = rig({ invulnerable: true });
    r.step(BOSS.introTicks + 2);
    boss.facing = -1;
    expect(r.hit(boss, { fromX: 14, source: 'melee', dir: 'side' })).toMatchObject({ taken: 0, blocked: true });
    expect(r.hit(boss, { fromX: 50, source: 'melee', dir: 'side' })).toMatchObject({ taken: 10 });
    expect(r.hit(boss, { fromX: 14, source: 'pogo', dir: 'down' })).toMatchObject({ taken: 15 });
  });

  it('is deterministic through both phases, every windup ≥ 54 with a glint', () => {
    const run = (seed: number) => {
      const { r, boss } = rig({ seed, invulnerable: true });
      const m = machine(boss);
      const windups: number[] = [];
      let start = -1;
      const watch = () => {
        if (m.stage === 'windup' && start < 0) start = r.tick;
        if (m.stage !== 'windup' && start >= 0) {
          windups.push(r.tick - start);
          start = -1;
        }
      };
      r.step(BOSS.introTicks + 2400, watch);
      boss.hp = Math.round(boss.maxHp * 0.5) - 1;
      r.hit(boss, { fromX: 50, source: 'melee' });
      r.step(3000, watch);
      return { h: r.hash(), windups, glints: r.of('glint').filter((g) => g.actor === boss.uid).length };
    };
    const a = run(9);
    expect(run(9).h).toBe(a.h);
    expect(a.windups.length).toBeGreaterThan(10);
    for (const w of a.windups) expect(w).toBeGreaterThanOrEqual(54);
    expect(a.glints).toBeGreaterThanOrEqual(a.windups.length);
  });
});

describe('the Antler Sweep', () => {
  it('hits a grounded Nil in front within its reach and misses one beyond it', () => {
    const run = (gap: number) => {
      const { r, boss } = rig({ invulnerable: true });
      until(r, atStage(boss, 'cleave', 'windup', KING.cleave.windup - 4), 30000);
      r.nil.invulnerable = false;
      r.nil.x = boss.x + boss.facing * gap;
      const t0 = r.tick;
      until(r, () => machine(boss).stage === 'recover', 200);
      return r.nilHits.filter((h) => h.tick >= t0 && h.hearts === 2).length;
    };
    expect(run(3.5)).toBe(1);
    expect(run(HEARTWOOD.sweep[1].b + 2.5)).toBe(0);
  });
});

describe('the Wild Hunt (his Royal Decree)', () => {
  const toHunt = (boss: ActorRecord, r: ActorRig, id = 'decree'): void => void until(r, atStage(boss, id, 'windup', HEARTWOOD.hunt.mark + 1), 40000);

  it('calls two spirits to the wall far from Nil; each wall glows ≥ 54 ticks before its spirit runs', () => {
    const { r, boss } = rig({ invulnerable: true });
    toHunt(boss, r);
    const cols = st(boss).cols;
    expect(cols.length).toBe(2);
    // Nil is left of centre: both burst from the right wall and run left at phase 1's speed.
    for (const c of cols) {
      expect(c.x).toBeGreaterThan(ARENA.maxX - 1);
      expect(c.k).toBe(-HEARTWOOD.hunt.speed[0]);
    }
    const t0 = r.tick;
    r.step(400);
    const howl = r.of('vfx').filter((e) => e.tick >= t0 && e.id === 'court.heartwood.howl');
    const loose = r.of('vfx').filter((e) => e.tick >= t0 && e.id === 'court.heartwood.loose');
    expect(loose.length).toBe(2);
    expect(loose[0]!.tick - howl[0]!.tick).toBeGreaterThanOrEqual(54);
    expect(r.of('cue').filter((e) => e.tick >= t0 && e.id === `boss.${ID}.spirit`).length).toBe(2);
    expect(r.of('vfx').filter((e) => e.tick >= t0 && e.id === 'court.heartwood.spirit').length).toBeGreaterThan(40);
  });

  it('a spirit hurts a standing Nil (1 heart) and passes under a jumping one', () => {
    const run = (y: number) => {
      const { r, boss } = rig({ invulnerable: true, nil: { x: 14, y } });
      toHunt(boss, r);
      r.nil.invulnerable = false;
      const t0 = r.tick;
      until(r, () => st(boss).cols.length === 0, 900);
      return r.nilHits.filter((h) => h.tick >= t0 && h.hearts === HEARTWOOD.hunt.damage).length;
    };
    expect(run(ARENA.floorY)).toBeGreaterThanOrEqual(1);
    expect(run(ARENA.floorY - 3)).toBe(0);
  });

  it('phase 2 calls four, alternating walls, faster', () => {
    const { r, boss } = rig({ invulnerable: true });
    toPhase2(r, boss);
    toHunt(boss, r, 'decree2');
    const cols = st(boss).cols;
    expect(cols.length).toBe(4);
    cols.forEach((c, i) => {
      expect(Math.abs(c.k)).toBe(HEARTWOOD.hunt.speed[1]);
      if (i > 0) expect(Math.sign(c.k)).toBe(-Math.sign(cols[i - 1]!.k));
    });
    expect(HEARTWOOD.hunt.speed[1]).toBeGreaterThan(HEARTWOOD.hunt.speed[0]);
  });
});

describe('phase 2: the Grove Burns', () => {
  it('marks a bough over Nil, creaks ≥ 54 ticks, then it crashes on his column for 1 heart', () => {
    const { r, boss } = rig({ invulnerable: true });
    toPhase2(r, boss);
    const t0 = r.tick;
    until(r, () => r.of('vfx').some((e) => e.tick >= t0 && e.id === 'court.heartwood.creak'), 2000);
    const creak = r.of('vfx').find((e) => e.tick >= t0 && e.id === 'court.heartwood.creak')!;
    expect(Math.abs(creak.x - r.nil.x)).toBeLessThan(1);
    r.step(HEARTWOOD.bough.lead - 14);
    r.nil.invulnerable = false;
    until(r, () => r.of('vfx').some((e) => e.tick >= t0 && e.id === 'court.heartwood.bough'), 200);
    const crash = r.of('vfx').find((e) => e.tick >= t0 && e.id === 'court.heartwood.bough')!;
    expect(crash.tick - creak.tick).toBeGreaterThanOrEqual(54);
    r.step(HEARTWOOD.bough.hold + 2);
    expect(r.nilHits.filter((h) => h.tick >= crash.tick && h.tick <= crash.tick + HEARTWOOD.bough.hold && h.hearts === 1).length).toBe(1);
  });

  it('never marks a bough during the Wild Hunt, and never in phase 1', () => {
    const { r, boss } = rig({ invulnerable: true });
    r.step(BOSS.introTicks + 3000);
    expect(r.of('cue').some((e) => e.id === `boss.${ID}.creak`)).toBe(false);
    toPhase2(r, boss);
    const attackAt = new Map<number, string>();
    r.step(6000, (tick) => attackAt.set(tick, machine(boss).attack?.id ?? ''));
    const creaks = r.of('cue').filter((e) => e.id === `boss.${ID}.creak`);
    expect(creaks.length).toBeGreaterThan(5);
    for (const c of creaks) expect(attackAt.get(c.tick) ?? '').not.toMatch(/^decree/);
  });

  it('changes no terrain: the floor is whole through phase 2 and after his defeat', () => {
    const { r, boss } = rig({ invulnerable: true });
    toPhase2(r, boss);
    r.step(1500);
    boss.hp = 5;
    r.hit(boss, { fromX: 50, source: 'melee', damage: 99 });
    r.step(BOSS.defeatTicks + 2);
    expect(boss.dead).toBe(true);
    for (let x = ARENA.minX; x < ARENA.maxX; x++) expect(r.map.solid(x, ARENA.floorY)).toBe(true);
    expect(r.of('vfx').some((e) => e.id === 'court.arena.defeat')).toBe(true);
  });
});
