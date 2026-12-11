/**
 * The Ace halls (the user, 2026-12-10: "can you alter the aces room so they are truly magnificent? you can use a lot of
 * similar textures that are in some of the later cards or the cards that are the king/queen/jack"): COURT paints the
 * four sanctums by card id (`src/content/court/sanctumSpec.ts`); the layout, fountain, chest and keeper stay BAZAAR's.
 * The contract, both ways by id: the hall biomes are registered and leave the walls and the sky to the room; the Aces
 * stand in them once both packs are loaded; the keeper announces the room; the layout keeps the lines the room reads.
 */
import { afterEach, describe, expect, it } from 'vitest';
import bazaar from '../../src/content/bazaar/index.ts';
import core from '../../src/content/core/index.ts';
import court from '../../src/content/court/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { keeper } from '../../src/content/bazaar/sanctum/keeper.ts';
import { setSanctumBiomeProbe } from '../../src/content/bazaar/sanctum/levels.ts';
import { SANCTUM_BIOME, SANCTUM_CARDS, SANCTUM_INSTALL } from '../../src/content/court/sanctumSpec.ts';
import type { Actor, Suit } from '../../src/schema/index.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { buildLevel } from '../../src/sim/level/build.ts';
import { T } from '../../src/sim/platformer/tilemap.ts';
import { fakeContext } from '../helpers/actor.ts';

const reg = createRegistry([core, bazaar, court]);

afterEach(() => setSanctumBiomeProbe(() => false));

describe('the Ace halls', () => {
  it('registers a hall biome per suit that leaves the walls and the sky to the room', () => {
    for (const id of Object.values(SANCTUM_BIOME)) {
      const b = reg.biome(id);
      expect(b?.id, id).toBe(id);
      expect(b!.backdrops).toEqual([]);
      expect(b!.songs.explore).toBe('fountain');
    }
  });

  it('stands every Ace in its hall once the hall is registered (before any suit skin)', () => {
    setSanctumBiomeProbe((id) => reg.biome(id)?.id === id || id.startsWith('sanctum-'));
    for (const id of SANCTUM_CARDS) expect(reg.level(id).biome).toBe(SANCTUM_BIOME[id.slice(-1) as Suit]);
  });

  it('has the keeper announce the room on its first tick, and again now and then', () => {
    const def = keeper('S');
    const { ctx, log } = fakeContext();
    const self = { x: 10, y: 3, hp: 999, maxHp: 999, vx: 0, vy: 0, gravity: 1, collides: true } as unknown as Actor<{ t: number }>;
    (self as { state: { t: number } }).state = def.brain.init(self, ctx);
    def.brain.tick(self, ctx);
    expect(log.events.filter((e) => e.kind === 'vfx' && e.id === SANCTUM_INSTALL)).toHaveLength(1);
    for (let i = 0; i < 480; i++) def.brain.tick(self, ctx);
    expect(log.events.filter((e) => e.kind === 'vfx' && e.id === SANCTUM_INSTALL)).toHaveLength(3);
  });

  it('keeps the lines the room reads: a ceiling, a dais and a pit floor down the axis; the exit sill on a balcony; chains', () => {
    for (const id of SANCTUM_CARDS) {
      const level = buildLevel(reg.level(id), parseCard(id));
      const ax = Math.floor(level.w / 2);
      const runs: boolean[] = [];
      for (let y = 0; y < level.h; y++) {
        const solid = level.map.solid(ax, y);
        if (runs[runs.length - 1] !== solid) runs.push(solid);
      }
      // Stone, air (the nave), the dais, air (the pit), stone.
      expect(runs, id).toEqual([true, false, true, false, true]);
      const e = level.exit;
      for (let x = e.x; x < e.x + e.w; x++) expect(level.map.solid(x, e.y + e.h), `${id} sill`).toBe(true);
      let vines = 0;
      for (let y = 0; y < level.h; y++) for (let x = 0; x < level.w; x++) if (level.map.get(x, y) === T.Vine) vines++;
      expect(vines, id).toBeGreaterThan(0);
    }
  });
});
