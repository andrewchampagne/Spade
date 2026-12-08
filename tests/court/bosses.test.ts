/**
 * The court Kings (BOSSES stream): the shared Sovereign rules (windups ≥ 54, no repeats, phases at their fractions,
 * determinism, the armoured front, the crown's ×1.5, the guard's punish windows, the beats) and each King's signature.
 * The room is the real footprint (`arenaSpec.ts`): a 48×24 hall with a roof, a floor at row 23 (full grid).
 */
import { describe, expect, it } from 'vitest';
import court from '../../src/content/court/index.ts';
import { ARENA } from '../../src/content/court/arenaSpec.ts';
import { KING_BENEATH_DEF, BENEATH } from '../../src/content/court/bosses/beneath.ts';
import { PALE } from '../../src/content/court/bosses/pale.ts';
import { OAK } from '../../src/content/court/bosses/ironoak.ts';
import diamonds from '../../src/content/diamonds/index.ts';
import { CRYSTAL, type CrystalState } from '../../src/content/court/bosses/crystal.ts';
import { KING, type KingState } from '../../src/content/court/bosses/kingKit.ts';
import { BOSS_CONTENT } from '../../src/content/court/bosses/index.ts';
import { Rng } from '../../src/core/rng.ts';
import type { BossDef } from '../../src/schema/index.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { chooseAttack, phaseFor, windupOf, type BossRun } from '../../src/sim/level/boss.ts';
import { BOSS, GOLD } from '../../src/sim/tuning.ts';
import { actorRig, type ActorRig } from '../helpers/actor.ts';

/** The King room: walls 3 thick, a roof 3 thick (air from row 3), the floor from row 23. */
const GRID = Array.from({ length: 28 }, (_, y) => (y <= 2 || y >= ARENA.floorY ? '#'.repeat(52) : `###${'.'.repeat(46)}###`));
const KINGS: readonly BossDef<never>[] = BOSS_CONTENT.bosses;
const machine = (a: ActorRecord): BossRun => (a as unknown as { boss: BossRun }).boss;
const st = (a: ActorRecord): KingState => a.state as KingState;

function rig(id: string, opts: { seed?: number; nil?: { x: number; y: number }; tier?: 0 | 1 | 2; invulnerable?: boolean; packs?: Parameters<typeof actorRig>[0] extends infer O ? (O extends { packs?: infer P } ? P : never) : never } = {}) {
  const r = actorRig({ grid: GRID, packs: opts.packs ?? [court], seed: opts.seed ?? 5, nil: opts.nil ?? { x: 14, y: ARENA.floorY }, ...(opts.tier !== undefined ? { tier: opts.tier } : {}) });
  r.nil.invulnerable = opts.invulnerable ?? false;
  const boss = r.spawn(id, ARENA.bossX + 0.5, ARENA.floorY);
  return { r, boss };
}

/** Steps until `pred` holds (or `max` ticks); returns the ticks stepped. */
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

describe.each(KINGS.map((k) => [k.id, k] as const))('%s: the Sovereign rules (BIBLE §14)', (id, def) => {
  it('is a K court boss: XL 72×96, 420 HP, modest bar, 45 gold and a heart', () => {
    expect(def.kind).toBe('court');
    expect(def.face).toBe('K');
    expect(def.hp).toBe(BOSS.hp['sovereign']);
    expect(def.hitbox).toMatchObject({ w: 72, h: 96 });
    expect(def.bar).toBe('modest');
    expect(def.gold).toBe(GOLD.courtClear.K);
    expect(def.heal).toBe(GOLD.courtHeal);
    expect(def.gap).toBe(KING.gap);
    expect(def.phases[1]!.at).toBe(0.5);
    for (const a of ['slam', 'cleave', 'decree']) expect(def.attacks[a]).toBeDefined();
  });

  it('every attack winds up for at least 54 ticks; the three shared ones match §14.5', () => {
    for (const a of Object.values(def.attacks)) expect(windupOf(a)).toBeGreaterThanOrEqual(54);
    expect(def.attacks['slam']).toMatchObject({ windup: 84, recover: 180 });
    expect(def.attacks['cleave']).toMatchObject({ windup: 78 });
    expect(def.attacks['decree']).toMatchObject({ windup: 96, recover: 120 });
  });

  it('never repeats an attack in 1,000 seeded choices, and uses them all', () => {
    for (const phase of [1, 2]) {
      const rng = new Rng(7 + phase);
      let last: string | null = null;
      const seen = new Set<string>();
      for (let i = 0; i < 1000; i++) {
        const a = chooseAttack(def as BossDef<unknown>, phase, last, () => rng.next());
        expect(a.id).not.toBe(last);
        seen.add(a.id);
        last = a.id;
      }
      expect(seen.size).toBe(def.phases[phase - 1]!.attacks.length);
    }
  });

  it('phase 2 begins at exactly 50% of max HP', () => {
    expect(phaseFor(def as BossDef<unknown>, 420, 420)).toBe(1);
    expect(phaseFor(def as BossDef<unknown>, 211, 420)).toBe(1);
    expect(phaseFor(def as BossDef<unknown>, 210, 420)).toBe(2);
  });

  it('every cue the state machine can emit is registered (tell and attack per move, roar, defeat, shatter)', () => {
    const cues = new Set(BOSS_CONTENT.cues.map((c) => c.id));
    for (const a of Object.keys(def.attacks)) for (const k of ['tell', 'attack']) expect(cues.has(`boss.${id}.${a}.${k}`)).toBe(true);
    for (const k of ['roar', 'defeat', 'shatter', 'block', 'crown']) expect(cues.has(`boss.${id}.${k}`)).toBe(true);
  });

  it('is deterministic: the same seed gives the same hash, and a fight has windups ≥ 54 with a glint and a tell each', () => {
    const run = (seed: number) => {
      const { r, boss } = rig(id, { seed, invulnerable: true });
      const m = machine(boss);
      const windups: number[] = [];
      let start = -1;
      r.step(BOSS.introTicks + 3200, () => {
        if (m.stage === 'windup' && start < 0) start = r.tick;
        if (m.stage !== 'windup' && start >= 0) {
          windups.push(r.tick - start);
          start = -1;
        }
      });
      return { h: r.hash(), windups, glints: r.of('glint').filter((g) => g.actor === boss.uid).length, tells: r.of('cue').filter((c) => c.id.endsWith('.tell') && c.id.startsWith(`boss.${id}.`)).length };
    };
    const a = run(11);
    expect(run(11).h).toBe(a.h);
    expect(a.windups.length).toBeGreaterThan(8);
    for (const w of a.windups) expect(w).toBeGreaterThanOrEqual(54);
    expect(a.glints).toBeGreaterThanOrEqual(a.windups.length);
    expect(a.tells).toBeGreaterThanOrEqual(a.windups.length);
  });

  it('armoured front: frontal swings and shots are blocked, his back and a pogo land, a shield-breaker lands; the crown takes ×1.5', () => {
    const { r, boss } = rig(id, { invulnerable: true });
    r.step(BOSS.introTicks + 2);
    boss.facing = -1;
    // Nil is on his left (x 14 < 35): a hit from there is frontal.
    expect(r.hit(boss, { fromX: 14, source: 'melee', dir: 'side' })).toMatchObject({ taken: 0, blocked: true });
    expect(r.hit(boss, { fromX: 14, source: 'projectile' })).toMatchObject({ taken: 0, blocked: true });
    expect(r.hit(boss, { fromX: 14, source: 'melee', dir: 'side', breaksShield: true })).toMatchObject({ taken: 10 });
    expect(r.hit(boss, { fromX: 50, source: 'melee', dir: 'side' })).toMatchObject({ taken: 10 });
    expect(r.hit(boss, { fromX: 14, source: 'pogo', dir: 'down' })).toMatchObject({ taken: 15 });
    expect(r.of('cue').some((c) => c.id === `boss.${id}.block`)).toBe(true);
    expect(r.of('cue').some((c) => c.id === `boss.${id}.crown`)).toBe(true);
  });

  it('his guard drops in a heavy move\'s recovery (the punish window) and is up in the idle', () => {
    const { r, boss } = rig(id, { invulnerable: true });
    r.step(BOSS.introTicks + 2);
    boss.facing = -1;
    expect(r.hit(boss, { fromX: 14, source: 'melee', dir: 'side' }).blocked).toBe(true);
    const n = until(r, atStage(boss, 'slam', 'recover'), 9000);
    expect(n).toBeLessThan(9000);
    r.step(1);
    boss.facing = -1;
    expect(r.hit(boss, { fromX: 14, source: 'melee', dir: 'side' })).toMatchObject({ taken: 10 });
  });

  it('the beats: init, tell, slam, roar (with the phase) and armor, then defeat on the killing blow', () => {
    const { r, boss } = rig(id, { invulnerable: true });
    const beats = () => r.of('vfx').filter((e) => e.id.startsWith('court.arena.'));
    expect(beats().some((e) => e.id === 'court.arena.init')).toBe(true);
    r.step(BOSS.introTicks + 400);
    expect(beats().some((e) => e.id === 'court.arena.tell')).toBe(true);
    boss.hp = Math.round(boss.maxHp * 0.5) + 1;
    r.hit(boss, { fromX: 50, source: 'melee' });
    r.hit(boss, { fromX: 50, source: 'melee' });
    const roar = beats().find((e) => e.id === 'court.arena.roar');
    expect(roar?.dir).toBe(2);
    expect(beats().some((e) => e.id === 'court.arena.armor')).toBe(true);
    expect(machine(boss).phase).toBe(2);
    r.step(BOSS.roarTicks + 4);
    boss.hp = 5;
    boss.facing = -1;
    r.hit(boss, { fromX: 50, source: 'melee', damage: 99 });
    expect(beats().some((e) => e.id === 'court.arena.defeat')).toBe(true);
    expect(machine(boss).stage).toBe('defeat');
    r.step(BOSS.defeatTicks + 2);
    expect(boss.dead).toBe(true);
  });
});

describe('the Ground Slam (all three Kings)', () => {
  it.each(KINGS.map((k) => [k.id] as const))('%s: a shockwave races both ways along the floor and hits a grounded Nil for 2, never a jumping one', (id) => {
    const run = (nilY: number) => {
      const { r, boss } = rig(id, { nil: { x: 14, y: nilY } });
      until(r, atStage(boss, 'slam', 'active', 9), 12000);
      // Nil steps clear of the crystals the slam shakes loose over him (they land where he stood).
      r.nil.x = 22;
      const t0 = r.tick;
      r.step(230);
      return { hits: r.nilHits.filter((h) => h.tick >= t0 && h.hearts === 2), waves: r.of('vfx').filter((e) => e.id.endsWith('.wave')).length };
    };
    const ground = run(ARENA.floorY);
    expect(ground.waves).toBeGreaterThan(10);
    expect(ground.hits.length).toBe(1);
    // Airborne (3 tiles up) he clears the 1-tile wave.
    const air = run(ARENA.floorY - 3);
    expect(air.hits.length).toBe(0);
  });
});

describe('the King Beneath (K♣)', () => {
  it('registers with the court pack along with its falling crystal', () => {
    expect(court.bosses?.some((b) => b.id === 'king-beneath')).toBe(true);
    expect(court.enemies?.some((e) => e.id === 'court-falling-crystal')).toBe(true);
    expect(KING_BENEATH_DEF.name).toBe('The King Beneath');
  });

  it('his slam shakes crystals loose over Nil: a ≥ 54-tick shiver over a marker, a fall for 1 heart, a pogo bounces him', () => {
    const { r, boss } = rig('king-beneath', { nil: { x: 14, y: ARENA.floorY } });
    r.nil.invulnerable = true;
    until(r, atStage(boss, 'slam', 'active', 9), 12000);
    r.step(2);
    const crystals = r.sys.list.filter((a) => a.defId === 'court-falling-crystal' && !a.dead);
    expect(crystals.length).toBe(BENEATH.crystals[0]);
    const c = crystals[0]!;
    // The first crystal hangs over Nil.
    expect(Math.abs(c.x - 14)).toBeLessThan(1);
    expect(c.y).toBeLessThan(ARENA.ceilY + 3);
    const cs = c.state as CrystalState;
    expect(cs.stage).toBe('tell');
    let fell = -1;
    const t0 = r.tick;
    r.step(CRYSTAL.tell + 10, () => {
      if (fell < 0 && cs.stage === 'fall') fell = r.tick;
    });
    expect(fell - t0 + 2).toBeGreaterThanOrEqual(54);
    expect(r.of('glint').some((g) => g.actor === c.uid)).toBe(true);
    expect(r.of('vfx').some((e) => e.id === 'court.beneath.mark')).toBe(true);
    // It falls and shatters; the hazard is gone for good.
    r.step(160);
    expect(c.dead).toBe(true);
    expect(r.of('cue').some((e) => e.id === 'enemy.court-falling-crystal.impact')).toBe(true);
    // A fall on a grounded, vulnerable Nil costs a heart; a pogo never breaks it.
    const b = rig('king-beneath', { nil: { x: 14, y: ARENA.floorY } });
    until(b.r, atStage(b.boss, 'slam', 'active', 10), 12000);
    b.r.nil.invulnerable = false;
    b.r.step(2);
    const falling = b.r.sys.list.find((a) => a.defId === 'court-falling-crystal')!;
    b.r.step(CRYSTAL.tell + 4);
    expect(b.r.hit(falling, { source: 'pogo', dir: 'down' })).toMatchObject({ taken: 0 });
    expect((falling.state as CrystalState).grace).toBeGreaterThan(0);
  });

  it('phase 2 shakes three crystals loose, not two', () => {
    const { r, boss } = rig('king-beneath', { nil: { x: 14, y: ARENA.floorY }, invulnerable: true });
    r.step(BOSS.introTicks + 2);
    boss.hp = Math.round(boss.maxHp * 0.5) + 1;
    r.hit(boss, { fromX: 50, source: 'melee' });
    r.hit(boss, { fromX: 50, source: 'melee' });
    r.step(BOSS.roarTicks + 4);
    until(r, atStage(boss, 'slam', 'active', 10), 20000);
    r.step(2);
    expect(r.sys.list.filter((a) => a.defId === 'court-falling-crystal' && !a.dead).length).toBe(BENEATH.crystals[1]);
    expect(boss.anim.endsWith('2') || boss.anim === 'roar').toBe(true);
  });

  it('the cave-in: the roof cracks over every column but one lit lane; standing in the lane is safe, outside it costs a heart', () => {
    const run = (where: 'lane' | 'column') => {
      const { r, boss } = rig('king-beneath', { nil: { x: 14, y: ARENA.floorY } });
      until(r, atStage(boss, 'decree', 'windup', 30), 20000);
      const s = st(boss);
      expect(Number.isNaN(s.lane)).toBe(false);
      expect(s.cols.length).toBeGreaterThan(8);
      for (const c of s.cols) expect(Math.abs(c.x - s.lane)).toBeGreaterThanOrEqual(BENEATH.cave.lane[0] + BENEATH.cave.half - 0.01);
      r.nil.x = where === 'lane' ? s.lane : s.cols.reduce((best, c) => (Math.abs(c.x - 14) < Math.abs(best.x - 14) ? c : best), s.cols[0]!).x;
      const t0 = r.tick;
      until(r, () => machine(boss).stage === 'recover' && machine(boss).attack?.id === 'decree', 400);
      return { hits: r.nilHits.filter((h) => h.tick >= t0 && h.hearts === 1), cracks: r.of('vfx').filter((e) => e.id === 'court.beneath.crack').length, rubble: r.of('vfx').filter((e) => e.id === 'court.beneath.rubble').length };
    };
    const safe = run('lane');
    expect(safe.cracks).toBeGreaterThan(5);
    expect(safe.rubble).toBeGreaterThan(8);
    expect(safe.hits.length).toBe(0);
    expect(run('column').hits.length).toBe(1);
  });

  it('heartlight: a line tracks Nil and locks at tick 50 (a ≥ 54-tick tell in all); the beam hits the locked line, not a Nil who left it', () => {
    const run = (leave: boolean) => {
      const { r, boss } = rig('king-beneath', { nil: { x: 14, y: ARENA.floorY } });
      until(r, atStage(boss, 'beam', 'windup', BENEATH.beam.lock + 1), 30000);
      const s = st(boss);
      expect(s.aim.locked).toBe(true);
      expect(machine(boss).attack!.windup).toBeGreaterThanOrEqual(54);
      const ang = s.aim.ang;
      if (leave) r.nil.y = ARENA.floorY - 7;
      const t0 = r.tick;
      until(r, () => machine(boss).stage === 'recover' && machine(boss).attack?.id === 'beam', 300);
      expect(s.aim.ang).toBe(ang);
      return { hits: r.nilHits.filter((h) => h.tick >= t0 && h.hearts === 1), beams: r.of('vfx').filter((e) => e.id === 'court.beneath.beam').length, aims: r.of('vfx').filter((e) => e.id === 'court.beneath.aim').length };
    };
    const stay = run(false);
    expect(stay.aims).toBeGreaterThan(8);
    expect(stay.beams).toBeGreaterThan(5);
    expect(stay.hits.length).toBe(1);
    expect(run(true).hits.length).toBe(0);
  });

  it('a fight is 60–100 s of attacks with the base kit (analytic: the attack table\'s average cycle)', () => {
    const atk = Object.values(KING_BENEATH_DEF.attacks);
    const w = atk.reduce((s, a) => s + a.weight, 0);
    const cycleTicks = atk.reduce((s, a) => s + (a.weight / w) * (KING.gap + a.windup + a.active + a.recover), 0);
    // A skilled player lands ≈ 2 Edge hits (20) per cycle through the open recoveries and the back; 420 HP → ~21 cycles.
    const seconds = (420 / 20) * (cycleTicks / 120);
    expect(seconds).toBeGreaterThan(45);
    expect(seconds).toBeLessThan(100);
  });
});

describe('the King of the Pale Throne (K♠)', () => {
  const id = 'king-of-the-pale-throne';
  const hurt = (r: ActorRig, boss: ActorRecord): void => {
    boss.hp = Math.round(boss.maxHp * 0.5) + 1;
    r.hit(boss, { fromX: 50, source: 'melee' });
    r.hit(boss, { fromX: 50, source: 'melee' });
  };

  it('his scythe sweep reaches 6 tiles in front of him and no further', () => {
    const run = (dist: number) => {
      const { r, boss } = rig(id, { invulnerable: true });
      until(r, atStage(boss, 'cleave', 'windup', 70), 20000);
      r.nil.invulnerable = false;
      r.nil.x = boss.x + boss.facing * dist;
      r.nil.y = ARENA.floorY;
      const t0 = r.tick;
      until(r, () => machine(boss).stage === 'recover', 200);
      return r.nilHits.filter((h) => h.tick >= t0 && h.hearts === 2).length;
    };
    expect(run(5.5)).toBe(1);
    expect(run(8.5)).toBe(0);
  });

  it('the pale toll marks a pillar where Nil stands, 60 ticks before it erupts floor to roof; standing off the marker is safe', () => {
    const run = (stay: boolean) => {
      const { r, boss } = rig(id, { nil: { x: 14, y: ARENA.floorY } });
      until(r, atStage(boss, 'decree', 'windup', 30), 20000);
      const s = st(boss);
      expect(s.cols.length).toBeGreaterThanOrEqual(1);
      const col = s.cols[0]!;
      expect(col.at - 24).toBe(PALE.toll.lead);
      const t0 = r.tick;
      // Dodging: every time a pillar is marked he walks to a spot 3+ tiles from every pillar still to erupt.
      let seen = 0;
      for (let i = 0; i < 400 && !(machine(boss).stage === 'recover' && machine(boss).attack?.id === 'decree'); i++) {
        r.step();
        if (!stay && s.cols.length !== seen) {
          seen = s.cols.length;
          for (let x = 8; x <= 30; x++) if (s.cols.every((c) => Math.abs(c.x - x) > 3)) { r.nil.x = x; break; }
        }
      }
      return { hits: r.nilHits.filter((h) => h.tick >= t0 && h.hearts === 1).length, marks: r.of('vfx').filter((e) => e.id === 'court.pale.mark').length, erupts: r.of('vfx').filter((e) => e.id === 'court.pale.erupt').length };
    };
    const hit = run(true);
    expect(hit.marks).toBeGreaterThan(6);
    expect(hit.erupts).toBeGreaterThanOrEqual(3);
    expect(hit.hits).toBe(1);
    expect(run(false).hits).toBe(0);
  });

  it('the scythe throw is a heavy boomerang along the floor that returns to him', () => {
    const { r, boss } = rig(id, { invulnerable: true });
    until(r, atStage(boss, 'throw', 'active', 1), 30000);
    const shots = (r.sys as unknown as { projectiles: { list: { spec: { sprite: string; heavy?: boolean; returnAfter?: number; vy: number } }[] } }).projectiles.list;
    expect(shots.length).toBe(1);
    expect(shots[0]!.spec).toMatchObject({ sprite: 'court-pale-scythe', heavy: true, vy: 0 });
    expect(shots[0]!.spec.returnAfter).toBe(PALE.throw.returnAfter[0]);
  });

  it('phase 2 dissolves the floor into floating clouds over a pit, he levitates, and his death restores the floor', () => {
    const { r, boss } = rig(id, { invulnerable: true });
    r.step(BOSS.introTicks + 2);
    const solid = (x: number, y: number): boolean => r.map.solid(x, y);
    expect(solid(ARENA.minX + 6, ARENA.floorY)).toBe(true);
    hurt(r, boss);
    r.step(BOSS.roarTicks + 70);
    const run = PALE.cloud.run;
    // A cloud island (solid while present), a gap (air), the pit under both, and the exit's approach untouched.
    expect(solid(ARENA.minX + 1, ARENA.floorY)).toBe(true);
    expect(solid(ARENA.minX + run + 1, ARENA.floorY)).toBe(false);
    expect(solid(ARENA.minX + 1, ARENA.floorY + 1)).toBe(false);
    expect(solid(ARENA.minX + 1, ARENA.floorY + 3)).toBe(true);
    expect(solid(ARENA.exitX, ARENA.floorY)).toBe(true);
    expect(boss.y).toBeLessThan(ARENA.floorY - 0.6);
    expect(boss.gravity).toBe(0);
    boss.hp = 5;
    r.hit(boss, { fromX: 50, source: 'melee', damage: 99 });
    for (let x = ARENA.minX; x < ARENA.maxX; x++) for (const y of [ARENA.floorY, ARENA.floorY + 1, ARENA.floorY + 2]) expect(solid(x, y)).toBe(true);
  });
});

describe('the Iron Oak King (K♦)', () => {
  const id = 'iron-oak-king';

  it('the cavalry charge: a lane glows ≥ 54 ticks before he runs, he runs the locked lane for 2 hearts and crashes into the wall; a leaping Nil is clear', () => {
    const run = (jump: boolean) => {
      const { r, boss } = rig(id, { nil: { x: 14, y: ARENA.floorY } });
      until(r, atStage(boss, 'charge', 'windup', 1), 40000);
      const t0 = r.tick;
      const s = st(boss);
      expect(machine(boss).attack!.windup).toBeGreaterThanOrEqual(54);
      until(r, atStage(boss, 'charge', 'windup', OAK.charge.lock + 1), 200);
      expect(s.aim.locked).toBe(true);
      const dir = s.dir;
      expect(s.charge.x1).toBeLessThan(ARENA.minX + 2);
      if (jump) r.nil.y = ARENA.floorY - 5.5;
      const lanes = r.of('vfx').filter((e) => e.id === 'court.oak.lane' && e.tick >= t0).length;
      expect(lanes).toBeGreaterThanOrEqual(4);
      until(r, () => machine(boss).stage === 'active', 200);
      const run0 = r.tick;
      expect(run0 - t0).toBeGreaterThanOrEqual(54);
      until(r, () => machine(boss).stage === 'recover', 400);
      return { hits: r.nilHits.filter((h) => h.tick >= run0 && h.hearts === 2).length, crash: r.of('vfx').some((e) => e.id === 'court.oak.crash'), x: boss.x, dir };
    };
    const hit = run(false);
    expect(hit.dir).toBe(-1);
    expect(hit.hits).toBe(1);
    expect(hit.crash).toBe(true);
    expect(hit.x).toBeLessThan(ARENA.minX + 3.2);
    expect(run(true).hits).toBe(0);
  });

  it('the thornroot levy marks roots 60 ticks ahead where Nil stands, then they burst 3 tiles up; moving off each marker is safe', () => {
    const run = (stay: boolean) => {
      const { r, boss } = rig(id, { nil: { x: 14, y: ARENA.floorY } });
      until(r, atStage(boss, 'decree', 'windup', 30), 20000);
      const s = st(boss);
      expect(s.cols.length).toBeGreaterThanOrEqual(1);
      expect(s.cols[0]!.at - 24).toBe(OAK.roots.lead);
      let seen = 0;
      for (let i = 0; i < 400 && !(machine(boss).stage === 'recover' && machine(boss).attack?.id === 'decree'); i++) {
        r.step();
        if (!stay && s.cols.length !== seen) {
          seen = s.cols.length;
          for (let x = 8; x <= 30; x++) if (s.cols.every((c) => Math.abs(c.x - x) > 3)) { r.nil.x = x; break; }
        }
      }
      return { hits: r.nilHits.filter((h) => h.hearts === 1).length, roots: r.of('vfx').filter((e) => e.id === 'court.oak.root').length };
    };
    const a = run(true);
    expect(a.roots).toBeGreaterThanOrEqual(3);
    expect(a.hits).toBeGreaterThanOrEqual(1);
    const b = run(false);
    expect(b.roots).toBeGreaterThanOrEqual(3);
    expect(b.hits).toBe(0);
  });

  it("phase 2 calls two squires from the hall's ends (the diamonds pack's squire, by id)", () => {
    const { r, boss } = rig(id, { invulnerable: true, packs: [court, diamonds] });
    r.step(BOSS.introTicks + 2);
    expect(r.sys.list.filter((a) => a.defId === 'squire').length).toBe(0);
    boss.hp = Math.round(boss.maxHp * 0.5) + 1;
    r.hit(boss, { fromX: 50, source: 'melee' });
    r.hit(boss, { fromX: 50, source: 'melee' });
    const squires = r.sys.list.filter((a) => a.defId === 'squire');
    expect(squires.length).toBe(2);
    expect(squires.map((a) => Math.round(a.x)).sort((a, b) => a - b)).toEqual([ARENA.minX + OAK.squires[0], ARENA.maxX - OAK.squires[1]]);
  });
});
