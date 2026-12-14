/**
 * Boss sounds (P4-SFX; the user, 2026-12-12: "make sound effects for the boss fights (7, queen, king, and the void
 * cultist, horror, and final boss"; the Void Bishop added). Every cue a boss fight emits has its own sound under that
 * boss's prefix: never the generic `boss.*` fallback, never silence. Each fight runs headless in god mode, the boss
 * struck down in steps so both phases, the roar, the defeat and the shatter all play.
 */
import { describe, expect, it } from 'vitest';
import { cueCandidates } from '../../src/audio/registry.ts';
import { registry as reg } from '../../src/content/packs.ts';
import { RngStreams } from '../../src/core/rng.ts';
import type { HitInfo } from '../../src/schema/index.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { buildLevel } from '../../src/sim/level/build.ts';
import { createLevelSim } from '../../src/sim/level/sim.ts';
import { NO_INPUT } from '../../src/sim/platformer/controller.ts';
import { newRun } from '../../src/sim/run.ts';

const FIGHTS = ['7S', 'QC', 'QS', 'QD', 'QH', 'KC', 'KS', 'KD', 'KH', 'V-CULTIST', 'V-HORROR', 'V-BISHOP', 'GOD'] as const;
/** The bosses in scope (the Bishop's trial never starts headless, so his pillars are checked from his `BossDef`). */
const BOSSES = ['limbo-shade', 'queen-of-lanterns', 'queen-of-mourning', 'queen-of-thorns', 'queen-of-wolves', 'king-beneath', 'king-of-the-pale-throne', 'iron-oak-king', 'heartwood-king', 'v-cultist', 'v-horror', 'v-bishop', 'god'] as const;

/** The cue an id plays (the registry's fallback chain), or null for silence. */
function resolve(id: string): string | null {
  const role = (d: string, x: string): string | undefined => (d === 'enemy' ? (reg.entityInfo(x) as { role?: string }).role : d === 'weapon' ? 'edge' : undefined);
  for (const c of cueCandidates(id, role)) if (reg.cue(c)) return c;
  return null;
}

/** The `boss.*` cue ids one fight emits. */
function fight(card: string): Set<string> {
  const run = newRun(1, new RngStreams(1), {});
  const sim = createLevelSim(buildLevel(reg.level(card as never), parseCard(card)), run, reg, 1);
  sim.setGod(true);
  const ids = new Set<string>();
  for (let t = 0; t < 30000; t++) {
    sim.step(NO_INPUT);
    for (const e of sim.drainEvents()) if (e.kind === 'cue' && e.id.startsWith('boss.')) ids.add(e.id);
    if (t > 600 && t % 300 === 0) {
      const boss = sim.actors.list.find((a) => a.kind === 'boss' && !a.dead);
      if (boss) {
        const hit: HitInfo = { damage: Math.ceil((boss.maxHp ?? 100) * 0.07), source: 'melee', fromX: boss.x - 1, crit: false, stagger: false, breaksShield: true };
        sim.hits.get(boss.uid)?.onHit(hit);
      }
    }
  }
  return ids;
}

describe('boss sounds (P4-SFX)', () => {
  it('every boss has its own tell and blow for each move, its defeat, its shatter and (with phases) its roar', () => {
    for (const id of BOSSES) {
      const def = reg.boss(id);
      expect(def, id).toBeTruthy();
      const want = [...Object.keys(def!.attacks).flatMap((a) => [`${a}.tell`, `${a}.attack`]), 'defeat', 'shatter', ...(def!.phases.length > 1 ? ['roar'] : [])];
      for (const w of want) expect(reg.cue(`boss.${id}.${w}`), `boss.${id}.${w}`).toBeTruthy();
    }
  });
  for (const card of FIGHTS) {
    it(`${card}: every boss cue has its own sound`, () => {
      const ids = [...fight(card)];
      expect(ids.length).toBeGreaterThan(1);
      for (const id of ids) {
        const own = `${id.split('.').slice(0, 2).join('.')}.`;
        expect(resolve(id), id).toMatch(new RegExp(`^${own.replace(/[.-]/g, '\\$&')}`));
      }
    });
  }
});
