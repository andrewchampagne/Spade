/**
 * Enemy attack effects (P3-AN; the user, 2026-12-06: "more cool particles on attacks ... make it visually amazing"):
 * one module per enemy in `enemyFx/` registers its effects by id (the hooks: `enemyFx/kit.ts`). Imported for its side
 * effects by `actorView.ts`, which also emits the shot trails.
 */
import { TRAILS as candlewarden } from './enemyFx/candlewarden.ts';
import { TRAILS as glowmite } from './enemyFx/glowmite.ts';
import type { ShotTrail } from './enemyFx/kit.ts';
import { TRAILS as lanternMonk } from './enemyFx/lanternMonk.ts';
import { TRAILS as lanternRevenant } from './enemyFx/lanternRevenant.ts';
import { TRAILS as mossback } from './enemyFx/mossback.ts';
import { TRAILS as quartzHulk } from './enemyFx/quartzHulk.ts';
import { TRAILS as sporeling } from './enemyFx/sporeling.ts';
import { TRAILS as stalactite } from './enemyFx/stalactite.ts';
import { TRAILS as wisp } from './enemyFx/wisp.ts';

export type { ShotTrail } from './enemyFx/kit.ts';

/** Shot trails by projectile sprite. */
export const SHOT_TRAILS: Readonly<Record<string, ShotTrail>> = {
  ...mossback, ...glowmite, ...wisp, ...lanternMonk, ...candlewarden, ...quartzHulk, ...lanternRevenant, ...stalactite, ...sporeling,
};
