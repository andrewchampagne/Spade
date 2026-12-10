/**
 * The three King rooms (ARENAS stream): one footprint (`arenaSpec.ts`), a boss placed by id, a sealed stage-manager
 * pocket, a clear exit doorway, solid floors and walls, and the beat seam the bosses fire (`beats.ts`).
 */
import { describe, expect, it } from 'vitest';
import court from '../../src/content/court/index.ts';
import { ARENA, FRAME, INTERIOR, ROOMS, type RoomId } from '../../src/content/court/arenaSpec.ts';
import { beat, beatId } from '../../src/content/court/beats.ts';
import { COURT_STAGE } from '../../src/content/court/arena/stage.ts';
import { STAGE_X } from '../../src/content/court/levels/rooms.ts';
import { LEVELS } from '../../src/content/court/levels/index.ts';
import core from '../../src/content/core/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { buildLevel } from '../../src/sim/level/build.ts';
import { SIZE_BUCKETS } from '../../src/sim/level/size.ts';
import type { SimEvent } from '../../src/schema/index.ts';

const reg = createRegistry([core, court]);
const IDS = Object.keys(ROOMS) as RoomId[];

describe('the King rooms', () => {
  it('registers KC, KS and KD, each on its own court biome', () => {
    expect(LEVELS.map((l) => l.id)).toEqual(expect.arrayContaining(IDS));
    for (const id of IDS) {
      const def = reg.level(id);
      expect(def.test).toBeUndefined();
      expect(def.biome).toBe(`court-k${id[1]!.toLowerCase()}`);
      expect(reg.biome(def.biome!)?.id).toBe(def.biome);
    }
  });

  it('shares one footprint inside the court bucket, with solid floor, walls and cap', () => {
    for (const id of IDS) {
      const grid = reg.level(id).grid;
      expect(grid.length).toBe(INTERIOR.h);
      expect(grid.every((r) => r.length === INTERIOR.w)).toBe(true);
      const air = grid.join('').split('').filter((c) => c !== '#' && c !== '%').length;
      expect(air).toBeGreaterThanOrEqual(SIZE_BUCKETS.court.minAir);
      expect(air).toBeLessThanOrEqual(SIZE_BUCKETS.court.maxAir);
      for (let x = 0; x < INTERIOR.w; x++) {
        expect(grid[INTERIOR.floorRow]![x]).toBe('#');
        expect(grid[0]![x] === '#' || x === STAGE_X).toBe(true);
      }
      for (let y = 0; y < INTERIOR.h; y++) expect(`${grid[y]![0]}${grid[y]![INTERIOR.w - 1]}`).toBe('##');
      // The floor line is clear of perches and teeth, so shockwaves and charges have a lane.
      for (let x = 1; x < INTERIOR.w - 1; x++) expect(grid[INTERIOR.floorRow - 1]![x]).not.toBe('#');
    }
  });

  it('builds with S, E and the boss where the spec says, and the doorway clear', () => {
    for (const id of IDS) {
      const card = parseCard(id);
      const built = buildLevel(reg.level(id), card);
      expect(built.iw).toBe(INTERIOR.w);
      expect(built.ih).toBe(INTERIOR.h);
      const boss = built.entities.find((e) => e.id === ROOMS[id].boss);
      expect(boss).toBeDefined();
      expect(boss!.x).toBe(ARENA.bossX);
      expect(built.map.solid(ARENA.bossX, ARENA.floorY)).toBe(true);
      expect(built.map.solid(ARENA.bossX, ARENA.floorY - 1)).toBe(false);
      expect(built.exit.x + 1).toBe(ARENA.exitX);
      for (let x = built.exit.x; x < built.exit.x + 3; x++) expect(built.map.solid(x, built.exit.y + 4)).toBe(true);
    }
  });

  it('places the invisible stage manager once, in the sealed ceiling pocket, harmless and out of reach', () => {
    for (const id of IDS) {
      const built = buildLevel(reg.level(id), parseCard(id));
      const stage = built.entities.filter((e) => e.id === 'court-stage');
      expect(stage).toHaveLength(1);
      expect(stage[0]!.x).toBe(FRAME + STAGE_X);
      expect(stage[0]!.y).toBe(FRAME);
    }
    expect(COURT_STAGE.role).toBe('hazard');
    expect(COURT_STAGE.threat).toBe(0);
    expect(COURT_STAGE.contactDamage).toBe(0);
    expect(COURT_STAGE.pogo).toBe(false);
  });

  it('the stage manager announces the room every two seconds and never moves', () => {
    const events: SimEvent[] = [];
    const self = { x: 24.5, y: 3, vx: 3, vy: 3, gravity: 1 } as never;
    const ctxAt = (tick: number): never => ({ tick, emit: (e: SimEvent) => events.push(e) }) as never;
    COURT_STAGE.brain.tick(self, ctxAt(1));
    COURT_STAGE.brain.tick(self, ctxAt(2));
    COURT_STAGE.brain.tick(self, ctxAt(121));
    expect(events.map((e) => (e.kind === 'vfx' ? e.id : ''))).toEqual([beatId('install'), beatId('install')]);
    expect((self as { vx: number; vy: number; gravity: number }).vx).toBe(0);
    expect((self as { gravity: number }).gravity).toBe(0);
  });

  it('beats are plain vfx events under court.arena.<kind>, carrying strength in dir', () => {
    const events: SimEvent[] = [];
    beat({ emit: (e) => events.push(e) }, 'slam', 10, 20, 1.5);
    beat({ emit: (e) => events.push(e) }, 'roar', 11, 21, 2);
    expect(events).toEqual([
      { kind: 'vfx', id: 'court.arena.slam', x: 10, y: 20, dir: 1.5 },
      { kind: 'vfx', id: 'court.arena.roar', x: 11, y: 21, dir: 2 },
    ]);
  });
});
