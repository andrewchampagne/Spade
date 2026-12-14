/**
 * BOSSES stream entry: everything the court bosses register (BossDefs, their minions, cues). Owned by the BOSSES stream.
 * The three Kings (`king-beneath`, `king-of-the-pale-throne`, `iron-oak-king`) are three `BossDef`s placed by their own
 * rooms (`KC`, `KS`, `KD`); the framework ignores `BossDef.variants`. The Jacks' trials each place a Trial Seal (`trial.ts`);
 * the four Queens (the assassins, `queens.ts` on `queenKit.ts`) are placed by their rooms (`QC`, `QS`, `QD`, `QH`).
 */
import type { BossDef, CueDef, EnemyDef } from '../../../schema/index.ts';
import { KING_BENEATH_DEF } from './beneath.ts';
import { IRON_OAK_DEF } from './ironoak.ts';
import { KING_PALE_DEF } from './pale.ts';
import { CRYSTAL_DEF } from './crystal.ts';
import { kingCues } from './cues.ts';
import { KH_CONTENT } from './kh.ts';
import { QUEEN_CONTENT } from './queens.ts';
import { SHADE_CUES, SHADE_DEF } from './shade.ts';
import { TRIAL_CUES, TRIAL_SEALS } from './trial.ts';

export const BOSS_CONTENT: {
  readonly bosses: readonly BossDef<never>[];
  readonly enemies: readonly EnemyDef<never>[];
  readonly cues: readonly CueDef[];
} = {
  bosses: [KING_BENEATH_DEF as unknown as BossDef<never>, KING_PALE_DEF as unknown as BossDef<never>, IRON_OAK_DEF as unknown as BossDef<never>, ...KH_CONTENT.bosses, ...(TRIAL_SEALS as unknown as BossDef<never>[]), ...QUEEN_CONTENT.bosses, SHADE_DEF as unknown as BossDef<never>],
  enemies: [CRYSTAL_DEF as unknown as EnemyDef<never>, ...KH_CONTENT.enemies],
  cues: [
    ...KH_CONTENT.cues,
    ...TRIAL_CUES,
    ...QUEEN_CONTENT.cues,
    ...SHADE_CUES,
    // The Kings' voices (P4-SFX): K♣ stone in E minor under the earth; K♠ a cold ghost in open fifths, a long hall; K♦ iron in D minor.
    ...kingCues({ id: 'king-beneath', root: 82.4, chord: [0, 3, 7], growl: 'triangle', grit: 0.55, hall: 0.45, air: 1800 }),
    ...kingCues({ id: 'king-of-the-pale-throne', root: 92.5, chord: [0, 7, 14], growl: 'sine', grit: 0.3, hall: 0.55, air: 3000 }),
    ...kingCues({ id: 'iron-oak-king', root: 73.4, chord: [0, 3, 7], growl: 'saw', grit: 0.7, hall: 0.35, air: 2000 }, ['charge']),
    { id: 'enemy.court-falling-crystal.tell', bus: 'sfx', jitter: 0.04, layers: [
      { wave: 'triangle', freq: 1760, attack: 0.3, decay: 0.3, hold: 0.2, gain: 0.04, freqEnd: 2093, vibrato: [18, 30] },
      { wave: 'noise', freq: 1400, attack: 0.4, decay: 0.2, gain: 0.05, filter: 'highpass', q: 0.7 },
    ] },
    { id: 'enemy.court-falling-crystal.attack', bus: 'sfx', jitter: 0.06, layers: [{ wave: 'noise', freq: 4200, attack: 0.002, decay: 0.3, gain: 0.1, freqEnd: 1200, q: 0.8 }] },
    { id: 'enemy.court-falling-crystal.impact', bus: 'sfx', jitter: 0.1, layers: [
      { wave: 'noise', freq: 5200, attack: 0.002, decay: 0.2, gain: 0.16, q: 1.2 },
      { wave: 'triangle', freq: 2093, attack: 0.002, decay: 0.5, gain: 0.07, freqEnd: 1568 },
      { wave: 'sine', freq: 130, attack: 0.002, decay: 0.2, gain: 0.1, freqEnd: 60 },
    ] },
  ],
};
