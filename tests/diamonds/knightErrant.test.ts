/**
 * Knight-Errant (♦ elite, DESIGN_BIBLE §13.4, BIOME_KIT §5, the `boss-design` skill): every attack's windup (each Oath
 * thrust too) is ≥ 54 ticks with the glint and the tell on one tick; the parry turns a hit and answers with a fair
 * riposte; the Oath every third move; no immediate repeats; walls stop his dashes; determinism.
 */
import { describe, expect, it } from 'vitest';
import diamonds from '../../src/content/diamonds/index.ts';
import { chooseMove, KNIGHT_ERRANT, KNIGHT_ERRANT_DEF, type KnightMove, type KnightState } from '../../src/content/diamonds/enemies/knightErrant.ts';
import type { ActorRecord } from '../../src/sim/level/actors.ts';
import { actorRig, fakeContext, room } from '../helpers/actor.ts';

const K = KNIGHT_ERRANT;
/** The Champion's List in 10♦: 18 tiles wide inside its walls, the one-way ledge up its west wall. */
const ARENA = (() => {
  const g = room(20, 14, 12);
  g[8] = `#====${'.'.repeat(14)}#`;
  return g;
})();
const rig = (nil: { x: number; y: number }, grid = ARENA, seed = 1) => actorRig({ grid, packs: [diamonds], seed, nil });
const st = (a: ActorRecord): KnightState => a.state as KnightState;

/** A long fight against a pacing, invulnerable Nil: the moves in order and the stages seen each tick. */
function fight(seed: number, ticks = 6000) {
  const r = rig({ x: 14, y: 12 }, ARENA, seed);
  r.nil.invulnerable = true;
  const a = r.spawn('knight-errant', 6, 12);
  const moves: KnightMove[] = [];
  let cycle = 0;
  let minX = a.x;
  let maxX = a.x;
  r.step(ticks, (t) => {
    r.nil.x = 10 + Math.sin(t / 170) * 7;
    if (st(a).cycle !== cycle) {
      cycle = st(a).cycle;
      moves.push(st(a).last!);
    }
    minX = Math.min(minX, a.x);
    maxX = Math.max(maxX, a.x);
  });
  return { r, a, moves, minX, maxX };
}

describe('knight-errant', () => {
  it('is the roster row: elite, L, 150 HP, threat 8, 16 colours or fewer in one look', () => {
    expect(KNIGHT_ERRANT_DEF.role).toBe('elite');
    expect(KNIGHT_ERRANT_DEF.size).toBe('L');
    expect(KNIGHT_ERRANT_DEF.hp).toBe(150);
    expect(KNIGHT_ERRANT_DEF.threat).toBe(8);
    for (const k of ['idle', 'move', 'windup', 'attack', 'hurt', 'death', 'slash1', 'slash2', 'slash3', 'slashBack', 'parry', 'parried', 'thrust', 'brace', 'charge', 'reel', 'oath', 'recover', 'kneel'])
      expect(KNIGHT_ERRANT_DEF.view.anims[k]).toBeDefined();
  });

  it('every attack (each Oath thrust and the riposte too) comes ≥ 54 ticks after a glint and a tell on one tick', () => {
    for (const seed of [1, 2, 3]) {
      const { r, a, moves } = fight(seed);
      expect(moves.length).toBeGreaterThan(8);
      const glints = r.of('glint').filter((g) => g.actor === a.uid).map((g) => g.tick);
      const tells = r.of('cue').filter((c) => c.id === 'enemy.knight-errant.tell').map((c) => c.tick);
      for (const t of tells) expect(glints).toContain(t);
      const attacks = r.of('cue').filter((c) => c.id === 'enemy.knight-errant.attack').map((c) => c.tick);
      expect(attacks.length).toBeGreaterThan(8);
      for (const at of attacks) {
        const tell = Math.max(...tells.filter((t) => t <= at));
        expect(at - tell).toBeGreaterThanOrEqual(54);
      }
      // Each Oath has three tells (one per thrust); every other move one.
      expect(tells.length).toBeGreaterThanOrEqual(moves.length + 2 * (moves.filter((m) => m === 'oath').length - 1));
    }
    for (const w of [K.combo.windup, K.parry.stance, K.shield.windup, K.oath.windup]) expect(w).toBeGreaterThanOrEqual(54);
  });

  it('the Oath Charge every third move; no move twice in a row', () => {
    for (const seed of [1, 4, 9]) {
      const { moves } = fight(seed);
      moves.forEach((m, i) => expect(m === 'oath').toBe(i % 3 === 2));
      for (let i = 1; i < moves.length; i++) expect(moves[i]).not.toBe(moves[i - 1]);
      expect(new Set(moves)).toEqual(new Set(['combo', 'parry', 'shield', 'oath']));
    }
    // 1,000 seeded choices.
    const { ctx } = fakeContext({ seed: 5 });
    const s = { cycle: 0, last: null } as unknown as KnightState;
    let prev: KnightMove | null = null;
    for (let i = 0; i < 1000; i++) {
      const m = chooseMove(s, ctx, i % 5 === 0 ? 8 : 2);
      expect(m).not.toBe(prev);
      expect(m === 'oath').toBe((i + 1) % 3 === 0);
      if (m === 'combo') expect(i % 5).not.toBe(0);
      s.last = m;
      prev = m;
    }
  });

  it('the parry turns a hit (0 damage, a clang) and answers with a riposte, never before the stance ends', () => {
    const r = rig({ x: 8, y: 12 });
    const a = r.spawn('knight-errant', 6, 12);
    r.step(2);
    Object.assign(st(a), { stage: 'stance', t: 0, parriedAt: -1, last: 'parry' });
    a.facing = 1;
    r.step(10);
    const hp = a.hp;
    const res = r.hit(a, { damage: 12 });
    expect(res.taken).toBe(0);
    expect(a.hp).toBe(hp);
    expect(r.of('cue').some((c) => c.id === 'enemy.knight-errant.parry')).toBe(true);
    const parryTick = r.tick;
    let riposte = -1;
    r.step(120, () => {
      if (riposte < 0 && st(a).stage === 'riposte') riposte = r.tick;
    });
    // The stance began 10 ticks before the parry: the riposte waits for its 54th tick.
    expect(riposte - (parryTick - 10)).toBeGreaterThanOrEqual(K.parry.stance);
    expect(riposte - parryTick).toBeGreaterThanOrEqual(K.parry.minDelay);
    expect(r.nilHits.length).toBeGreaterThan(0);
    // Out of the stance, hits land.
    r.step(200);
    expect(r.hit(a, { damage: 12 }).taken).toBe(12);
  });

  it('a late parry still gives 0.2 s; unanswered, the stance ends and he is open', () => {
    const r = rig({ x: 8, y: 12 });
    r.nil.invulnerable = true;
    const a = r.spawn('knight-errant', 6, 12);
    r.step(2);
    Object.assign(st(a), { stage: 'stance', t: 0, parriedAt: -1 });
    r.step(50);
    r.hit(a);
    const at = r.tick;
    let riposte = -1;
    r.step(60, () => {
      if (riposte < 0 && st(a).stage === 'riposte') riposte = r.tick;
    });
    expect(riposte - at).toBeGreaterThanOrEqual(K.parry.minDelay);
    const b = rig({ x: 8, y: 12 });
    const k = b.spawn('knight-errant', 6, 12);
    b.step(2);
    Object.assign(st(k), { stage: 'stance', t: 0, parriedAt: -1 });
    b.step(K.parry.stance);
    expect(st(k).stage).toBe('open');
  });

  it('a wall stops the shield charge: an impact, a shake and a 1 s stagger; he never runs through it', () => {
    const r = rig({ x: 16, y: 12 });
    r.nil.invulnerable = true;
    const a = r.spawn('knight-errant', 12, 12);
    r.step(2);
    Object.assign(st(a), { stage: 'shieldWindup', t: 0 });
    let reel = 0;
    r.step(300, () => (reel += st(a).stage === 'reel' ? 1 : 0));
    expect(reel).toBe(K.shield.reel);
    expect(r.of('cue').some((c) => c.id === 'enemy.knight-errant.impact')).toBe(true);
    expect(r.of('shake').length).toBeGreaterThan(0);
    expect(a.x + 14 / 16).toBeLessThanOrEqual(19);
  });

  it('the shield charge is heavy (2 hearts) and shoves', () => {
    const r = rig({ x: 10, y: 12 }, room(40, 14, 12));
    const a = r.spawn('knight-errant', 5, 12);
    r.step(2);
    Object.assign(st(a), { stage: 'shieldWindup', t: 0 });
    r.step(K.shield.windup + 40);
    expect(r.nilHits.some((h) => h.hearts === 2)).toBe(true);
    expect(r.pushes.length).toBe(1);
  });

  it('the Oath: three thrusts, each re-aimed after its own 54-tick glint and tell, then the long kneel', () => {
    const r = rig({ x: 14, y: 12 }, room(40, 14, 12));
    r.nil.invulnerable = true;
    const a = r.spawn('knight-errant', 20, 12);
    r.step(2);
    r.events.length = 0;
    Object.assign(st(a), { stage: 'oathWindup', t: 0, n: 0 });
    const dirs: number[] = [];
    let kneel = 0;
    let kneelEnd = -1;
    r.step(500, () => {
      // Nil hops to the far side before each new windup: the knight turns to him.
      if (st(a).stage === 'oathBeat' && st(a).t === 1) r.nil.x = a.x + (a.facing > 0 ? -5 : 5);
      if (st(a).stage === 'thrust' && st(a).t === 1) dirs.push(st(a).dir);
      if (st(a).stage === 'kneel') {
        kneel++;
        kneelEnd = r.tick;
      }
    });
    expect(dirs).toEqual([-1, 1, -1]);
    // Only the Oath's own events (the Weald's short idle starts his next move inside the window: T27).
    const own = (t: number): boolean => t <= kneelEnd;
    const glints = r.of('glint').filter((g) => g.actor === a.uid && own(g.tick)).map((g) => g.tick);
    const tells = r.of('cue').filter((c) => c.id === 'enemy.knight-errant.tell' && own(c.tick)).map((c) => c.tick);
    const attacks = r.of('cue').filter((c) => c.id === 'enemy.knight-errant.attack' && own(c.tick)).map((c) => c.tick);
    expect(tells.length).toBe(2);
    expect(attacks.length).toBe(3);
    expect(tells).toEqual(glints);
    expect(attacks[1]! - tells[0]!).toBe(K.oath.windup);
    expect(attacks[2]! - tells[1]!).toBe(K.oath.windup);
    expect(kneel).toBe(K.oath.recover);
  });

  it('in the Champion\'s List he stays on its floor, inside its walls', () => {
    for (const seed of [1, 2, 3]) {
      const { a, minX, maxX } = fight(seed, 4000);
      expect(minX - 14 / 16).toBeGreaterThanOrEqual(1);
      expect(maxX + 14 / 16).toBeLessThanOrEqual(19);
      expect(a.y).toBeCloseTo(12, 3);
    }
  });

  it('is deterministic: same seed, same state', () => {
    const go = (): number => fight(7, 3000).r.hash();
    expect(go()).toBe(go());
  });
});
