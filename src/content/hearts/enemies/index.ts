/**
 * The ♥ roster as the pack registers it (progress/P3-HEARTS.md: the roster). One file per beast in this folder (brain +
 * view); add each def to `HEARTS_ENEMIES` with `enemy()`. Pure.
 */
import type { EnemyDef } from '../../../schema/index.ts';
import { CINDERBACK_DEF } from './cinderback.ts';
import { DUSKWOLF_DEF } from './duskwolf.ts';
import { HORNOWL_DEF } from './hornowl.ts';
import { TUSKBOAR_DEF } from './tuskboar.ts';

/** Brains are typed per state; the pack holds them erased (`EnemyDef<never>`). */
export const enemy = <S>(d: EnemyDef<S>): EnemyDef<never> => d as unknown as EnemyDef<never>;

export const HEARTS_ENEMIES: readonly EnemyDef<never>[] = [enemy(DUSKWOLF_DEF), enemy(TUSKBOAR_DEF), enemy(HORNOWL_DEF), enemy(CINDERBACK_DEF)];
