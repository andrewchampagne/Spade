/**
 * The ♠ number levels (free layout; DESIGN_BIBLE §5, the theme table in progress/P3-SPADES.md). Session 1 built
 * 2♠–4♠; session 2 (the user: "make the rest of the spade levels", combat first) adds 5♠–10♠ as they are authored.
 */
import type { LevelDef } from '../../../schema/index.ts';
import L2S from './2S.ts';
import L3S from './3S.ts';
import L4S from './4S.ts';
import L5S from './5S.ts';
import L6S from './6S.ts';
import L8S from './8S.ts';
import L9S from './9S.ts';
import L10S from './10S.ts';

// 7♠ is the Shade's limbo now (the court pack, `court/levels/limbo.ts`; the user, 2026-12-12).
export const SPADES_LEVELS: readonly LevelDef[] = [L2S, L3S, L4S, L5S, L6S, L8S, L9S, L10S];
