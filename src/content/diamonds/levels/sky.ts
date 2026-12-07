/**
 * Open sky through the Weald's glyphs (P3-DI-T24). The levels are out of doors: their air is ':' (no backwall), so
 * the dusk, the castle and the forest planes show behind them. But the level builder gives every glyph cell that is
 * not ':' a backwall (`src/sim/level/build.ts`), so a torch, a mob slot, a seal or an urn standing in open air would
 * show a dark square of wall around it. `openSky` lifts each such glyph out of the grid into the level's `entities`
 * (same id, props and cell), leaving ':' behind; the level files keep their glyphs, so they still read as maps.
 *
 * A glyph is in open air when more of its four neighbours are ':' than '.' (indoors, the backwall is right). 'S' and
 * 'E' stay in the grid (the builder reads them there only). Mechanics glyphs (vines, one-ways, brambles, the bog,
 * gates, ladders) are terrain and keep their backwall until the framework lets the sky through them (Request #12).
 * Pure data.
 */
import type { EntityPlacement, LegendEntry, LevelDef } from '../../../schema/index.ts';
import { GLYPH_TILE } from '../../../sim/level/build.ts';

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** The level with its open-air glyphs moved into `entities` (the same object when there are none). */
export function openSky(def: LevelDef): LevelDef {
  const lifted: EntityPlacement[] = [];
  const grid = def.grid.map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (ch === 'S' || ch === 'E' || GLYPH_TILE[ch] !== undefined) return ch;
        const entry: LegendEntry | undefined = ch === 'P' ? 'seal' : def.legend?.[ch];
        if (entry === undefined) return ch;
        let open = 0;
        for (const [dx, dy] of SIDES) {
          const n = def.grid[y + dy]?.[x + dx];
          if (n === ':') open++;
          else if (n === '.') open--;
        }
        if (open <= 0) return ch;
        lifted.push(typeof entry === 'string' ? { id: entry, x, y } : { id: entry.id, x, y, ...(entry.props ? { props: entry.props } : {}) });
        return ':';
      })
      .join(''),
  );
  return lifted.length ? { ...def, grid, entities: [...(def.entities ?? []), ...lifted] } : def;
}
