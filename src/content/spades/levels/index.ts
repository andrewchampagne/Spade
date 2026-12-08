/**
 * The ♠ number levels (free layout; DESIGN_BIBLE §5, the theme table in progress/P3-SPADES.md). Session 1 builds
 * 2♠–4♠; the rest fall back to graybox levels until they are authored.
 */
import type { LevelDef } from '../../../schema/index.ts';
import L2S from './2S.ts';
import L3S from './3S.ts';
import L4S from './4S.ts';

export const SPADES_LEVELS: readonly LevelDef[] = [L2S, L3S, L4S];
