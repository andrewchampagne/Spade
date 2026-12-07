/** ♦ sheets vs defs (P3-DI-T26): every view anim names a clip in its sheet with that many frames; windups fit the brain. */
import { describe, expect, it } from 'vitest';
import squireSheet from '../../assets/diamonds/grids/diamonds-squire.grid.ts';
import { SQUIRE, SQUIRE_DEF } from '../../src/content/diamonds/enemies/squire.ts';
import type { GridSheet } from '../../src/schema/art.ts';
import type { EnemyDef } from '../../src/schema/index.ts';
import { ACTORS, TICK_HZ } from '../../src/sim/tuning.ts';

const PAIRS: readonly (readonly [EnemyDef<never>, GridSheet])[] = [[SQUIRE_DEF as EnemyDef<never>, squireSheet]];

/** Ticks before a clip shows its last frame. */
const lastFrameAt = (frames: number, fps: number): number => ((frames - 1) * TICK_HZ) / fps;

describe('♦ sheets', () => {
  for (const [def, sheet] of PAIRS)
    it(`${def.id}: every anim is a sheet clip with its frame count`, () => {
      expect(def.view.sheet).toBe(sheet.id);
      for (const [name, spec] of Object.entries(def.view.anims)) {
        const n = typeof spec.frames === 'number' ? spec.frames : spec.frames.length;
        expect(sheet.clips[name]?.length, `${def.id} ${name}`).toBe(n);
      }
    });

  it('the squire: the windup shows its last (glint) frame before the release, the death fits its ticks', () => {
    const a = SQUIRE_DEF.view.anims;
    for (const [clip, v] of [['windup', 'sword'], ['windupSpear', 'spear'], ['bareWindupSpear', 'spear']] as const) {
      const spec = a[clip]!;
      const release = Math.max(ACTORS.minWindup, SQUIRE.variants[v].windup);
      expect(lastFrameAt(spec.frames as number, spec.fps)).toBeLessThan(release);
    }
    const d = a['death']!;
    expect(lastFrameAt(d.frames as number, d.fps)).toBeLessThan(ACTORS.deathTicks);
  });
});
