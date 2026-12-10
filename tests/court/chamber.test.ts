/**
 * The 8–10 chambers (the user, 2026-12-10: "i really like the trial chambers and the art style and level making (and the
 * platforms). can you incorporate those type of levels in the higher numbers (8-10) so that they arent as open like
 * that, but they use a lot of those themes"): the ♣ ♠ ♦ 8–10 levels keep their contract with the chamber room
 * (`src/content/court/chamberSpec.ts`), which the view reads only by id: the suit's chamber biome, one stage manager
 * sealed in the stone, rune pillars standing on floors with no slab through them, and both the sky and walls.
 */
import { describe, expect, it } from 'vitest';
import clubs from '../../src/content/clubs/index.ts';
import core from '../../src/content/core/index.ts';
import court from '../../src/content/court/index.ts';
import diamonds from '../../src/content/diamonds/index.ts';
import hearts from '../../src/content/hearts/index.ts';
import spades from '../../src/content/spades/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { CHAMBER_BIOME, CHAMBER_CARDS, CHAMBER_PILLAR, CHAMBER_STAGE } from '../../src/content/court/chamberSpec.ts';
import { parseCard } from '../../src/sim/cards.ts';
import { buildLevel } from '../../src/sim/level/build.ts';
import { T } from '../../src/sim/platformer/tilemap.ts';

const reg = createRegistry([core, clubs, spades, diamonds, hearts, court]);
const TS = 16;

describe('the 8–10 chambers', () => {
  it('the chamber biomes and the rune pillar are registered; the biomes leave the sky to the room', () => {
    for (const id of Object.values(CHAMBER_BIOME)) {
      const b = reg.biome(id);
      expect(b, id).toBeDefined();
      expect(b!.backdrops).toEqual([]);
    }
    expect(reg.prop(CHAMBER_PILLAR)?.sheet).toBe('court-rune-pillar');
  });

  it.each(CHAMBER_CARDS.map((c) => [c]))('%s: its suit\'s chamber biome, one stage manager sealed in the stone', (card) => {
    const def = reg.level(card as never);
    expect(def.biome).toBe(CHAMBER_BIOME[card.slice(-1) as keyof typeof CHAMBER_BIOME]);
    const level = buildLevel(def, parseCard(card));
    const stages = level.entities.filter((e) => e.id === CHAMBER_STAGE);
    expect(stages).toHaveLength(1);
    const { x, y } = stages[0]!;
    expect(level.map.get(x, y)).toBe(T.Empty);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) expect([T.Solid, T.Frame], `${card} (${x + dx},${y + dy})`).toContain(level.map.get(x + dx, y + dy));
  });

  it.each(CHAMBER_CARDS.map((c) => [c]))('%s: rune pillars stand on floors, no slab through them; both sky and walls show', (card) => {
    const level = buildLevel(reg.level(card as never), parseCard(card));
    const pillars = level.entities.filter((e) => e.id === CHAMBER_PILLAR);
    expect(pillars.length).toBeGreaterThan(0);
    for (const p of pillars) {
      expect(level.map.solid(p.x, p.y + 1), `${card} pillar (${p.x},${p.y}) on a floor`).toBe(true);
      const broken = Number((p.props as { broken?: number }).broken ?? 0);
      const top = (p.y + 1) * TS + 4 - (128 - broken);
      for (let y = Math.floor(top / TS); y <= p.y; y++) expect(level.map.oneWay(p.x, y), `${card} pillar (${p.x},${p.y}) crosses a slab at row ${y}`).toBe(false);
    }
    let sky = 0;
    let wall = 0;
    for (let i = 0; i < level.w * level.h; i++) {
      if (level.map.get(i % level.w, Math.floor(i / level.w)) !== T.Empty) continue;
      if (level.backwall[i]) wall++;
      else sky++;
    }
    expect(sky, `${card}: sky`).toBeGreaterThan(80);
    expect(wall, `${card}: inner walls`).toBeGreaterThan(80);
  });
});
