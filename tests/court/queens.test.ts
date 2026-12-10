/**
 * The four Queens (the user, 2026-12-10: "make the queen levels a very fast attacking assassin type ... very slashy"):
 * the shared assassin kit (`queenKit.ts`: Dash Slash, Blade Flurry, Shadow Step) and each signature, driven by the real
 * `ActorSystem` over a bare King-footprint room (`actorRig`), plus each Q card's real level in a full level sim.
 */
import { describe, expect, it } from 'vitest';
import clubs from '../../src/content/clubs/index.ts';
import core from '../../src/content/core/index.ts';
import court from '../../src/content/court/index.ts';
import diamonds from '../../src/content/diamonds/index.ts';
import hearts from '../../src/content/hearts/index.ts';
import spades from '../../src/content/spades/index.ts';
import { ARENA, INTERIOR } from '../../src/content/court/arenaSpec.ts';
import { MOURNING } from '../../src/content/court/bosses/mourning.ts';
import { QUEEN, type QueenState } from '../../src/content/court/bosses/queenKit.ts';
import { QUEEN_BOSSES, QUEEN_CONTENT } from '../../src/content/court/bosses/queens.ts';
import { THORNS } from '../../src/content/court/bosses/thorns.ts';
import { QUEEN_LEVELS } from '../../src/content/court/levels/queens.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { RngStreams } from '../../src/core/rng.ts';
import type { BossDef } from '../../src/schema/index.ts';
import { parseCard } from '../../src/sim/cards.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { windupOf, type BossRun } from '../../src/sim/level/boss.ts';
import { buildLevel } from '../../src/sim/level/build.ts';
import { createLevelSim } from '../../src/sim/level/sim.ts';
import { NO_INPUT } from '../../src/sim/platformer/controller.ts';
import { newRun } from '../../src/sim/run.ts';
import { BOSS, GOLD } from '../../src/sim/tuning.ts';
import { actorRig, type ActorRig } from '../helpers/actor.ts';

const GRID = Array.from({ length: 28 }, (_, y) => (y <= 2 || y >= ARENA.floorY ? '#'.repeat(52) : `###${'.'.repeat(46)}###`));
const IDS = Object.values(QUEEN_BOSSES);
const DEFS = QUEEN_CONTENT.bosses as unknown as readonly BossDef<unknown>[];
const machine = (a: ActorRecord): BossRun => (a as unknown as { boss: BossRun }).boss;
const st = (a: ActorRecord): QueenState => a.state as QueenState;

function rig(id: string, o: { seed?: number; x?: number; invulnerable?: boolean } = {}) {
  const r = actorRig({ grid: GRID, packs: [court], seed: o.seed ?? 5, nil: { x: o.x ?? 14, y: ARENA.floorY } });
  r.nil.invulnerable = o.invulnerable ?? false;
  const boss = r.spawn(id, ARENA.bossX + 0.5, ARENA.floorY);
  return { r, boss };
}
function until(r: ActorRig, pred: () => boolean, max = 9000): number {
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
  boss.hp = Math.round(boss.maxHp * 0.5) + 1;
  st(boss).hidden = false;
  r.hit(boss, { fromX: boss.x - 1, source: 'melee', damage: 10 });
  r.step(BOSS.roarTicks + 4);
}

describe('the Queens: the assassin kit', () => {
  it('four Queens register with the court pack, each placed by her Q card at the boss spot with the stage manager', () => {
    expect(QUEEN_LEVELS.map((l) => l.id)).toEqual(['QC', 'QS', 'QD', 'QH']);
    for (const lv of QUEEN_LEVELS) {
      const id = QUEEN_BOSSES[lv.id as keyof typeof QUEEN_BOSSES];
      expect(court.bosses?.some((b) => b.id === id)).toBe(true);
      expect(lv.entities).toContainEqual({ id, x: INTERIOR.boss.x, y: INTERIOR.boss.y });
      expect(lv.entities?.some((e) => e.id === 'court-stage')).toBe(true);
      expect(court.biomes?.some((b) => b.id === lv.biome)).toBe(true);
    }
    for (const d of DEFS) {
      expect(d).toMatchObject({ face: 'Q', hp: QUEEN.hp, gold: GOLD.courtClear.Q, contactDamage: 0 });
      expect(d.view.sheet).toMatch(/^court-queen-/);
      // Every attack: a ≥ 54-tick windup and its audio tell and strike.
      for (const a of Object.values(d.attacks)) {
        expect(windupOf(a)).toBeGreaterThanOrEqual(54);
        for (const k of ['tell', 'attack']) expect(court.cues?.some((c) => c.id === `boss.${d.id}.${a.id}.${k}`), `${d.id}.${a.id}.${k}`).toBe(true);
      }
      for (const k of ['cut', 'vanish', 'appear', 'mark', 'roar', 'defeat', 'shatter']) expect(court.cues?.some((c) => c.id === `boss.${d.id}.${k}`)).toBe(true);
    }
  });

  it.each(IDS)('%s: deterministic through both phases, never the same move twice, every move in each phase, inside the room', (id) => {
    const run = (seed: number) => {
      const { r, boss } = rig(id, { seed, invulnerable: true });
      const m = machine(boss);
      const seen: string[] = [];
      let out = 0;
      const watch = (tick: number) => {
        // Nil drifts back and forth across the room so every move gets its range.
        r.nil.x = 26 + 16 * Math.sin(tick / 260);
        if (m.stage === 'windup' && m.t === 1) seen.push(m.attack!.id);
        if (boss.x < ARENA.minX || boss.x > ARENA.maxX || boss.y < ARENA.ceilY || boss.y > ARENA.floorY + 0.01) out++;
      };
      r.step(BOSS.introTicks + 3600, watch);
      const one = seen.length;
      toPhase2(r, boss);
      r.step(4200, watch);
      return { h: r.hash(), seen, one, out };
    };
    const a = run(9);
    expect(run(9).h).toBe(a.h);
    expect(a.out).toBe(0);
    for (let i = 1; i < a.seen.length; i++) expect(a.seen[i]).not.toBe(a.seen[i - 1]);
    expect(new Set(a.seen.slice(0, a.one))).toEqual(new Set(['dash', 'flurry', 'shadow', 'sig']));
    expect(new Set(a.seen.slice(a.one))).toEqual(new Set(['dash2', 'flurry2', 'shadow2', 'sig2']));
  });

  it.each(IDS)('%s: every move cuts a Nil who stands still', (id) => {
    const { r, boss } = rig(id, { seed: 3 });
    const hitBy = new Set<string>();
    let n = 0;
    r.step(BOSS.introTicks + 9000, () => {
      if (r.nilHits.length > n) {
        n = r.nilHits.length;
        const a = machine(boss).attack;
        if (a) hitBy.add(a.id);
      }
    });
    expect(hitBy).toEqual(new Set(['dash', 'flurry', 'shadow', 'sig']));
  });

  it('melts into shadow: untouchable while hidden, the mark tracks behind Nil and locks, she re-forms on it', () => {
    const { r, boss } = rig('queen-of-mourning', { invulnerable: true });
    r.step(BOSS.introTicks);
    expect(until(r, atStage(boss, 'shadow', 'windup', QUEEN.shadow.hide + 2))).toBeLessThan(9000);
    expect(st(boss).hidden).toBe(true);
    expect(r.hit(boss, { fromX: boss.x - 1, source: 'melee' })).toMatchObject({ taken: 0 });
    // Behind Nil, on the floor.
    expect(boss.x).toBeCloseTo(r.nil.x - r.nil.facing * QUEEN.shadow.behind, 1);
    expect(boss.y).toBeCloseTo(ARENA.floorY, 2);
    expect(until(r, atStage(boss, 'shadow', 'windup', QUEEN.shadow.appear + 1))).toBeLessThan(200);
    expect(st(boss).hidden).toBe(false);
    expect(boss.facing).toBe(r.nil.x >= boss.x ? 1 : -1);
    expect(r.hit(boss, { fromX: boss.x - 1, source: 'melee' }).taken).toBeGreaterThan(0);
  });
});

describe('the Queens: signatures', () => {
  it('Q♣ Lights Out: every light dies, and each flare kindles where Nil stands before she cuts it', () => {
    const { r, boss } = rig('queen-of-lanterns', { invulnerable: true });
    r.step(BOSS.introTicks);
    expect(until(r, atStage(boss, 'sig', 'active', 1))).toBeLessThan(9000);
    expect(r.of('lightsOut').length).toBe(1);
    expect(r.of('playerLight').length).toBe(1);
    r.step(30);
    const flares = r.of('vfx').filter((e) => e.id === 'court.queen.c.flare');
    expect(flares.length).toBeGreaterThan(3);
    for (const f of flares) expect(Math.abs(f.x - r.nil.x)).toBeLessThan(0.01);
  });

  it('Q♠ Crescent Requiem: crescents alternate low and high, low first; the high ones pass over a standing Nil', () => {
    const { r, boss } = rig('queen-of-mourning', { invulnerable: true });
    r.step(BOSS.introTicks);
    expect(until(r, atStage(boss, 'sig', 'active'))).toBeLessThan(9000);
    const heights: number[] = [];
    r.step(MOURNING.at[0][2] + 4, () => {
      for (const h of st(boss).haz) if (h.at === 1) heights.push(Math.round((boss.y - h.y) * 10) / 10);
    });
    expect(heights).toEqual([MOURNING.low, MOURNING.high, MOURNING.low]);
    // Nil is 1.3 tiles tall: the high crescent's box starts above his head.
    expect(MOURNING.high - MOURNING.halfH).toBeGreaterThan(1.5);
  });

  it('Q♦ Thousand Thorns: three marks, the one on Nil erupts last, with gaps to stand in', () => {
    const { r, boss } = rig('queen-of-thorns', { invulnerable: true, x: 20 });
    r.step(BOSS.introTicks);
    expect(until(r, () => st(boss).haz.length === 3)).toBeLessThan(9000);
    const zones = [...st(boss).haz].sort((a, b) => a.at - b.at);
    expect(Math.abs(zones[2]!.x - r.nil.x)).toBeLessThan(0.01);
    const xs = zones.map((z) => z.x).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) expect(xs[i]! - xs[i - 1]! - 2 * THORNS.half).toBeGreaterThanOrEqual(1.6);
    // Standing in a gap, Nil is never cut by the eruptions.
    r.nil.invulnerable = false;
    r.nil.x = xs[0]! + THORNS.spread / 2;
    const t0 = r.tick;
    r.step(THORNS.lead + THORNS.every * 2 + THORNS.len + 4);
    expect(r.nilHits.filter((h) => h.tick >= t0)).toHaveLength(0);
  });

  it('Q♥ Moonlit Pounce: each pounce lands where Nil stood when the line locked, and she ends on the floor', () => {
    const { r, boss } = rig('queen-of-wolves', { invulnerable: true });
    r.step(BOSS.introTicks);
    expect(until(r, atStage(boss, 'sig', 'active'))).toBeLessThan(9000);
    const lands: number[] = [];
    r.step(machine(boss).attack!.active, (tick) => {
      if (boss.anim === 'land' && lands.length === 0) lands.push(boss.x);
      r.nil.x = 20 + (tick % 2);
    });
    expect(lands.length).toBe(1);
    expect(Math.abs(lands[0]! - 20.5)).toBeLessThan(1.2);
    r.step(QUEEN.sig.recover + 40);
    expect(boss.y).toBeCloseTo(ARENA.floorY, 2);
  });
});

describe('the Queens: the Q cards', () => {
  const reg = createRegistry([core, clubs, spades, diamonds, hearts, court]);
  it.each(QUEEN_LEVELS.map((l) => l.id))('%s: the level places its Queen; her fall opens the gate and pays', (card) => {
    const run = newRun(1, new RngStreams(1), {});
    const sim = createLevelSim(buildLevel(reg.level(card as never), parseCard(card)), run, reg, 1);
    sim.setGod(true);
    const boss = sim.actors.list.find((a) => a.kind === 'boss')!;
    expect(boss.defId).toBe(QUEEN_BOSSES[card as keyof typeof QUEEN_BOSSES]);
    for (let i = 0; i < BOSS.introTicks + 10; i++) sim.step(NO_INPUT);
    expect(sim.state.objective.exitOpen).toBe(false);
    const gold = run.gold;
    (boss.state as QueenState).hidden = false;
    sim.hits.get(boss.uid)!.onHit({ damage: 9999, source: 'melee', fromX: boss.x - 1, crit: false, stagger: false, breaksShield: true });
    for (let i = 0; i < 240; i++) sim.step(NO_INPUT);
    expect(sim.state.objective.exitOpen).toBe(true);
    expect(run.gold - gold).toBeGreaterThanOrEqual(GOLD.courtClear.Q);
  });
});
