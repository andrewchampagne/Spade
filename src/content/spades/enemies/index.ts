/**
 * The ♠ roster as the pack registers it (progress/P3-SPADES.md: the roster and variant table). One file per enemy in
 * this folder (brain + view); add each def to `SPADES_ENEMIES` with `enemy()`. Pure.
 */
import type { EnemyDef } from '../../../schema/index.ts';
import { ACOLYTE_SCYTHE_DEF, SCYTHE_ACOLYTE_DEF } from './acolyte.ts';
import { ARCHANGEL_DEF } from './archangel.ts';
import { BELL_DEF } from './bell.ts';
import { BELL_WARDEN_DEF } from './bellWarden.ts';
import { GLOOM_TOTEM_DEF } from './gloomTotem.ts';
import { GRAVEDIGGER_DEF } from './gravedigger.ts';
import { HOLLOW_REAPER_DEF } from './hollowReaper.ts';
import { INKLET_DEF } from './inklet.ts';
import { INKLING_DEF } from './inkling.ts';
import { MOURNING_ANGEL_DEF } from './mourningAngel.ts';
import { SCYTHEBEARER_DEF } from './scythebearer.ts';
import { WRAITH_DEF } from './wraith.ts';

/** Brains are typed per state; the pack holds them erased (`EnemyDef<never>`). */
export const enemy = <S>(d: EnemyDef<S>): EnemyDef<never> => d as unknown as EnemyDef<never>;

export const SPADES_ENEMIES: readonly EnemyDef<never>[] = [enemy(INKLING_DEF), enemy(INKLET_DEF), enemy(GRAVEDIGGER_DEF), enemy(BELL_DEF), enemy(ARCHANGEL_DEF), enemy(WRAITH_DEF), enemy(SCYTHE_ACOLYTE_DEF), enemy(ACOLYTE_SCYTHE_DEF), enemy(MOURNING_ANGEL_DEF), enemy(GLOOM_TOTEM_DEF), enemy(BELL_WARDEN_DEF), enemy(SCYTHEBEARER_DEF), enemy(HOLLOW_REAPER_DEF)];
