/** ♠ sheets vs defs (P3-SP-T03): every view anim names a clip in its sheet with that many frames; the clips fit the brains' ticks. */
import { describe, expect, it } from 'vitest';
import inkletSheet from '../../assets/spades/grids/spades-inklet.grid.ts';
import inklingSheet from '../../assets/spades/grids/spades-inkling.grid.ts';
import { INKLET, INKLET_DEF } from '../../src/content/spades/enemies/inklet.ts';
import { INKLING, INKLING_DEF, type HopKit } from '../../src/content/spades/enemies/inkling.ts';
import type { GridSheet } from '../../src/schema/art.ts';
import type { EnemyDef } from '../../src/schema/index.ts';
import { ACTORS, TICK_HZ } from '../../src/sim/tuning.ts';

const PAIRS: readonly (readonly [EnemyDef<never>, GridSheet])[] = [
  [INKLING_DEF as EnemyDef<never>, inklingSheet],
  [INKLET_DEF as EnemyDef<never>, inkletSheet],
];

/** Ticks before a clip shows its last frame. */
const lastFrameAt = (frames: number, fps: number): number => ((frames - 1) * TICK_HZ) / fps;
const last = (def: EnemyDef<never>, name: string): number => {
  const a = def.view.anims[name]!;
  return lastFrameAt(a.frames as number, a.fps);
};

describe('♠ sheets', () => {
  for (const [def, sheet] of PAIRS)
    it(`${def.id}: every anim is a sheet clip with its frame count; the required clips are there`, () => {
      expect(def.view.sheet).toBe(sheet.id);
      for (const [name, spec] of Object.entries(def.view.anims)) {
        const n = typeof spec.frames === 'number' ? spec.frames : spec.frames.length;
        expect(sheet.clips[name]?.length, `${def.id} ${name}`).toBe(n);
      }
      for (const k of ['idle', 'move', 'windup', 'attack', 'hurt', 'death']) expect(def.view.anims[k], `${def.id} ${k}`).toBeDefined();
    });

  it('the blots: the squash shows its eye-flare frame on the brain glint tick; the hop, the splat and the death fit', () => {
    for (const [def, k] of [[INKLING_DEF, INKLING], [INKLET_DEF, INKLET]] as const) {
      const d = def as EnemyDef<never>;
      const kit: HopKit = k;
      expect(Math.round(last(d, 'windup'))).toBe(kit.glintAt);
      expect(last(d, 'windup')).toBeLessThan(kit.windup);
      expect(last(d, 'attack')).toBeLessThan(((2 * kit.vy) / ACTORS.gravity) * TICK_HZ);
      expect(last(d, 'land')).toBeLessThanOrEqual(kit.land);
      expect(last(d, 'death')).toBeLessThan(ACTORS.deathTicks);
    }
  });
});
