/** ♥ sheets vs defs (P3-HE-T03/T04): every view anim names a clip in its sheet with that many frames; clips fit the brains. */
import { describe, expect, it } from 'vitest';
import wolfSheet from '../../assets/hearts/grids/hearts-duskwolf.grid.ts';
import boarSheet from '../../assets/hearts/grids/hearts-tuskboar.grid.ts';
import { DUSKWOLF, DUSKWOLF_DEF } from '../../src/content/hearts/enemies/duskwolf.ts';
import { TUSKBOAR, TUSKBOAR_DEF } from '../../src/content/hearts/enemies/tuskboar.ts';
import type { GridSheet } from '../../src/schema/art.ts';
import type { EnemyDef } from '../../src/schema/index.ts';
import { ACTORS, TICK_HZ } from '../../src/sim/tuning.ts';

const PAIRS: readonly (readonly [EnemyDef<never>, GridSheet])[] = [
  [DUSKWOLF_DEF as EnemyDef<never>, wolfSheet],
  [TUSKBOAR_DEF as EnemyDef<never>, boarSheet],
];

/** Ticks before a clip shows its last frame. */
const lastFrameAt = (frames: number, fps: number): number => ((frames - 1) * TICK_HZ) / fps;
const count = (n: number | readonly number[]): number => (typeof n === 'number' ? n : n.length);

describe('♥ sheets', () => {
  for (const [def, sheet] of PAIRS) {
    it(`${def.id}: every anim is a sheet clip with its frame count; the required clips are there`, () => {
      expect(def.view.sheet).toBe(sheet.id);
      for (const [name, spec] of Object.entries(def.view.anims)) expect(sheet.clips[name]?.length, `${def.id} ${name}`).toBe(count(spec.frames));
      for (const k of ['idle', 'move', 'windup', 'attack', 'hurt', 'death']) expect(def.view.anims[k], k).toBeDefined();
    });

    it(`${def.id}: ≤ 12 colours (outline included), every frame stands on the bottom row`, () => {
      expect(sheet.palette.length - 1).toBeLessThanOrEqual(12);
      for (const clip of ['idle', 'move', 'windup', 'recover']) for (const rows of sheet.clips[clip]!) expect(/[^0]/.test(rows[rows.length - 1]!), clip).toBe(true);
    });

    it(`${def.id}: the windup's last (glint) frame shows on the glint tick, before the release; the death fits its ticks`, () => {
      const a = def.view.anims;
      const w = a['windup']!;
      const k = def.id === 'duskwolf' ? DUSKWOLF : TUSKBOAR;
      const release = Math.max(ACTORS.minWindup, k.windup);
      const at = Math.ceil(lastFrameAt(count(w.frames), w.fps));
      expect(at).toBe(k.glintAt);
      expect(at).toBeLessThan(release);
      const d = a['death']!;
      expect(lastFrameAt(count(d.frames), d.fps)).toBeLessThan(ACTORS.deathTicks);
      const r = a['recover']!;
      expect(lastFrameAt(count(r.frames), r.fps)).toBeLessThan(k.recover);
    });
  }

  it('the wolf has its lope; the boar its daze', () => {
    expect(DUSKWOLF_DEF.view.anims['run']).toBeDefined();
    expect(TUSKBOAR_DEF.view.anims['dazed']).toBeDefined();
    const d = TUSKBOAR_DEF.view.anims['dazed']!;
    expect(d.loop).not.toBe(false);
  });
});
