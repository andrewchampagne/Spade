/**
 * ARENAS stream entry: the King rooms (`KC`, `KS`, `KD`, `KH`), the Jacks' swarm trials (`JC`, `JS`, `JD`, `JH`) and the Queens'
 * duelling halls (`QC`, `QS`, `QD`, `QH`). Each is a free level in the
 * court bucket with its own boss placed by id (`ROOMS` in `arenaSpec.ts`), its own biome (`court-k*`, `biomes.ts`) and
 * an arena view (`arena/`) that paints its backdrop and light. A level's own id wins over the `K*` template.
 */
import type { LevelDef } from '../../../schema/index.ts';
import { INTERIOR, ROOMS } from '../arenaSpec.ts';
import { buriedThrone, ironOakHall, paleThrone, STAGE_X } from './rooms.ts';
import { KH } from './kh.ts';
import { JC, JD, JH, JS } from './trials.ts';
import { QC, QD, QH, QS } from './queens.ts';
import { LIMBO_LEVELS } from './limbo.ts';

const place = (boss: string) => [{ id: boss, x: INTERIOR.boss.x, y: INTERIOR.boss.y }, { id: 'court-stage', x: STAGE_X, y: 0 }] as const;

const KC: LevelDef = {
  id: 'KC',
  name: ROOMS.KC.name,
  biome: 'court-kc',
  grid: buriedThrone(),
  legend: { l: 'lantern' },
  entities: [...place(ROOMS.KC.boss)],
  notes:
    'K♣, the King Beneath. Landmark: the buried throne carved into the cavern wall under a vast crystal heart. ' +
    'Signature: the room is black but for crystal glow and the king\'s crown; phase 2 douses everything but the crown. ' +
    'Flat floor for shockwaves, perches stepping up the left, a high shelf on the right.',
};

const KS: LevelDef = {
  id: 'KS',
  name: ROOMS.KS.name,
  biome: 'court-ks',
  grid: paleThrone(),
  legend: { l: 'lantern' },
  entities: [...place(ROOMS.KS.boss)],
  notes:
    'K♠, the King of the Pale Throne. Landmark: a storm-lit sky, a colossal pale moon and a drifting sea of cloud under ' +
    'the floor. Signature: cloud-step perches; phase 2 dissolves the floor into floating clouds.',
};

const KD: LevelDef = {
  id: 'KD',
  name: ROOMS.KD.name,
  biome: 'court-kd',
  grid: ironOakHall(),
  legend: { l: 'lantern' },
  entities: [...place(ROOMS.KD.boss)],
  notes:
    'K♦, the Iron Oak King. Landmark: a vast torchlit hall of oak columns, banners and braziers. Signature: a long clear ' +
    'lane for the cavalry charge (its glow telegraphs the lane), balconies at both ends, a gallery overhead.',
};

/** The Kings, the Jacks' swarm trials (`trials.ts`), the Queens' halls (`queens.ts`), the 7s' limbo (`limbo.ts`). */
export const LEVELS: readonly LevelDef[] = [KC, KS, KD, KH, JC, JS, JD, JH, QC, QS, QD, QH, ...LIMBO_LEVELS];
