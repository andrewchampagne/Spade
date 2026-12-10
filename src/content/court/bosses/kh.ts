/**
 * K♥'s boss content: the Heartwood King's `BossDef` (`./heartwood.ts`) and his cues. `./index.ts` spreads these lists
 * into the court pack. The cues are the Kings' shared set (`./cues.ts`) in his voice (a deep, woody saw), except the
 * decree's tell, which is a horn-call (the Wild Hunt) instead of the bell; plus the hunt's spirits (a howl as each runs)
 * and the Grove's boughs (a creak, then the crash). Pure data.
 */
import type { BossDef, CueDef, CueLayer, EnemyDef } from '../../../schema/index.ts';
import { kingCues } from './cues.ts';
import { HEARTWOOD_KING_DEF } from './heartwood.ts';

const ID = 'boss.heartwood-king';
const tone = (wave: CueLayer['wave'], freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave, freq, attack: 0.004, decay, gain, ...o });
const noise = (freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave: 'noise', freq, attack: 0.002, decay, gain, ...o });

/** The horn-call: two long rising blasts of a hunting horn over his growl. */
const horn = (id: string): CueDef => ({
  id, bus: 'sfx', jitter: 0.02,
  layers: [
    tone('saw', 147, 0.5, 0.09, { attack: 0.12, hold: 0.25, freqEnd: 196, cutoff: 900, cutoffEnd: 1800, vibrato: [5, 12], repeat: { times: 2, every: 0.62 } }),
    tone('triangle', 294, 0.45, 0.05, { attack: 0.1, hold: 0.25, freqEnd: 392, repeat: { times: 2, every: 0.62 } }),
    tone('saw', 49, 1.4, 0.07, { attack: 0.6, cutoff: 500 }),
    noise(700, 1.2, 0.04, { attack: 0.8, q: 0.7, freqEnd: 2000 }),
  ],
});

const VOICE = { low: 58, bright: 988, growl: 'saw' } as const;

const CUES: CueDef[] = [
  ...kingCues('heartwood-king', VOICE, []).filter((c) => !/\.decree2?\.tell$/.test(c.id)),
  horn(`${ID}.decree.tell`),
  horn(`${ID}.decree2.tell`),
  // A wolf-spirit bursts from the wall: a short rising howl and a whoosh of embers.
  { id: `${ID}.spirit`, bus: 'sfx', jitter: 0.08, layers: [
    tone('triangle', 440, 0.55, 0.06, { attack: 0.06, freqEnd: 660, vibrato: [6, 18] }),
    tone('sine', 880, 0.4, 0.025, { at: 0.05, freqEnd: 1175 }),
    noise(2400, 0.4, 0.06, { q: 0.6, freqEnd: 900 }),
  ] },
  // A burning bough creaks overhead; then it crashes.
  { id: `${ID}.creak`, bus: 'sfx', jitter: 0.06, layers: [
    tone('saw', 92, 0.6, 0.06, { attack: 0.2, freqEnd: 70, cutoff: 600, vibrato: [14, 8] }),
    noise(600, 0.6, 0.05, { attack: 0.3, q: 2.2, freqEnd: 420 }),
    noise(3200, 0.5, 0.025, { at: 0.2, q: 0.8 }),
  ] },
  { id: `${ID}.bough`, bus: 'sfx', jitter: 0.08, layers: [
    noise(1200, 0.45, 0.18, { q: 0.6, freqEnd: 240 }),
    tone('sine', 110, 0.4, 0.16, { freqEnd: 48 }),
    noise(4200, 0.25, 0.07, { at: 0.05, q: 1.2 }),
  ], duck: [4, 0.3] },
];

export const KH_CONTENT: {
  readonly bosses: readonly BossDef<never>[];
  readonly enemies: readonly EnemyDef<never>[];
  readonly cues: readonly CueDef[];
} = { bosses: [HEARTWOOD_KING_DEF as unknown as BossDef<never>], enemies: [], cues: CUES };
