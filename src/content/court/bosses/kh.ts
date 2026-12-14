/**
 * K♥'s boss content: the Heartwood King's `BossDef` (`./heartwood.ts`) and his cues. `./index.ts` spreads these lists
 * into the court pack. The cues are the Kings' shared set (`./cues.ts`) in his voice (P4-SFX: old wood in E flat, a
 * driven triangle, quartal chords), except the decree's tell, which is a horn-call (the Wild Hunt) instead of the bell;
 * plus the hunt's spirits (a howl as each runs) and the Grove's boughs (a creak, then the crash). Pure data.
 */
import type { BossDef, CueDef, EnemyDef } from '../../../schema/index.ts';
import { bossCue, noise, semi, slam, tone, type BossVoice } from '../../core/bossKit.ts';
import { kingCues } from './cues.ts';
import { HEARTWOOD_KING_DEF } from './heartwood.ts';

const VOICE: BossVoice = { id: 'heartwood-king', root: 77.8, chord: [0, 5, 10], growl: 'triangle', grit: 0.5, hall: 0.4, air: 2200 };
const R = VOICE.root;

/** The horn-call: two long blasts of a hunting horn, each rising a fourth, over his growl. */
const horn = (event: string): CueDef => bossCue(VOICE, event, [
  tone('saw', R * 2, 0.5, 0.09, { attack: 0.12, hold: 0.25, freqEnd: semi(R * 2, 5), cutoff: 900, cutoffEnd: 1800, vibrato: [5, 12], drive: 0.3, repeat: { times: 2, every: 0.62 } }),
  tone('triangle', R * 4, 0.45, 0.05, { attack: 0.1, hold: 0.25, freqEnd: semi(R * 4, 5), repeat: { times: 2, every: 0.62 } }),
  tone('saw', R * 0.63, 1.4, 0.07, { attack: 0.6, cutoff: 500 }),
  noise(700, 1.2, 0.04, { attack: 0.8, q: 0.7, freqEnd: 2000 }),
], { jitter: 0.02, room: 0.5 }, 0.8);

const CUES: CueDef[] = [
  ...kingCues(VOICE).filter((c) => !/\.decree2?\.tell$/.test(c.id)),
  horn('decree.tell'),
  horn('decree2.tell'),
  // A wolf-spirit bursts from the wall: a short rising howl and a whoosh of embers.
  bossCue(VOICE, 'spirit', [
    tone('triangle', semi(R * 4, 5), 0.55, 0.06, { attack: 0.06, freqEnd: semi(R * 8, 0), vibrato: [6, 18] }),
    tone('sine', semi(R * 8, 5), 0.4, 0.025, { at: 0.05, freqEnd: semi(R * 16, 0) }),
    noise(2400, 0.4, 0.06, { q: 0.6, freqEnd: 900 }),
  ], { jitter: 0.08 }, 2),
  // A burning bough creaks overhead; then it crashes down in sparks.
  bossCue(VOICE, 'creak', [
    tone('saw', R * 1.2, 0.6, 0.06, { attack: 0.2, freqEnd: R * 0.9, cutoff: 600, vibrato: [14, 8], drive: 0.3 }),
    noise(600, 0.6, 0.05, { attack: 0.3, q: 2.2, freqEnd: 420 }),
    noise(3200, 0.5, 0.025, { at: 0.2, q: 0.8 }),
  ], { jitter: 0.06 }, 1.4),
  bossCue(VOICE, 'bough', [
    ...slam(VOICE, 0.9),
    noise(1200, 0.45, 0.14, { q: 0.6, freqEnd: 240 }),
    noise(4200, 0.25, 0.06, { at: 0.05, q: 1.2 }),
  ], { jitter: 0.08, duck: [4, 0.3] }, 0.8),
];

export const KH_CONTENT: {
  readonly bosses: readonly BossDef<never>[];
  readonly enemies: readonly EnemyDef<never>[];
  readonly cues: readonly CueDef[];
} = { bosses: [HEARTWOOD_KING_DEF as unknown as BossDef<never>], enemies: [], cues: CUES };
