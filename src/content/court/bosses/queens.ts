/**
 * The four Queens' boss content (the user, 2026-12-10: "make the queen levels a very fast attacking assassin type"): their
 * `BossDef`s (`lanterns.ts`, `mourning.ts`, `thorns.ts`, `wolves.ts`, on `queenKit.ts`) and their cues. `./index.ts`
 * spreads these into the court pack. One builder voices all four (each Queen her own low note, bright note and wave):
 * `<dash|flurry|shadow|sig>[2].tell` and `.attack`, `cut` (every blade stroke: a sharp shing), `vanish`, `appear`,
 * `mark` (a mark or a line locking: a soft high tick), `roar`, `defeat`, `shatter`, plus each signature's own sounds.
 * Pure data.
 */
import type { BossDef, CueDef, CueLayer } from '../../../schema/index.ts';
import { QUEEN_LANTERNS_DEF } from './lanterns.ts';
import { QUEEN_MOURNING_DEF } from './mourning.ts';
import { QUEEN_THORNS_DEF } from './thorns.ts';
import { QUEEN_WOLVES_DEF } from './wolves.ts';

type Wave = CueLayer['wave'];
const tone = (wave: Wave, freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave, freq, attack: 0.004, decay, gain, ...o });
const noise = (freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave: 'noise', freq, attack: 0.002, decay, gain, ...o });
const cue = (id: string, layers: readonly CueLayer[], o: Partial<CueDef> = {}): CueDef => ({ id, bus: 'sfx', layers, jitter: 0.05, ...o });

interface Voice {
  readonly low: number;
  readonly bright: number;
  readonly wave: Wave;
}

/** A blade drawn: steel ringing up, a breath of air. */
const draw = (id: string, v: Voice, len: number): CueDef =>
  cue(id, [
    tone('triangle', v.bright, len, 0.035, { attack: len * 0.6, freqEnd: v.bright * 1.33, vibrato: [9, 20] }),
    noise(3200, len, 0.05, { attack: len * 0.7, q: 1.4, freqEnd: 6400 }),
    tone(v.wave, v.low, len, 0.05, { attack: len * 0.5, freqEnd: v.low * 1.5, cutoff: 900 }),
  ], { jitter: 0.03 });
/** A stroke: a fast whoosh and a bright shing. */
const swish = (id: string, v: Voice, gain = 1): CueDef =>
  cue(id, [
    noise(5200, 0.16, 0.14 * gain, { q: 0.8, freqEnd: 900 }),
    tone('triangle', v.bright * 1.5, 0.18, 0.05 * gain, { at: 0.02, freqEnd: v.bright * 1.2 }),
    tone('sine', v.low * 2, 0.12, 0.06 * gain, { freqEnd: v.low }),
  ], { jitter: 0.08 });

function queenCues(id: string, v: Voice): CueDef[] {
  const b = `boss.${id}`;
  const out: CueDef[] = [
    draw(`${b}.dash.tell`, v, 0.5),
    cue(`${b}.dash.attack`, [noise(2600, 0.3, 0.16, { q: 0.6, freqEnd: 400 }), tone(v.wave, v.low * 2, 0.25, 0.07, { freqEnd: v.low, cutoff: 1400 })], { jitter: 0.06 }),
    cue(`${b}.flurry.tell`, [noise(4200, 0.12, 0.06, { q: 1.6, freqEnd: 7000, repeat: { times: 2, every: 0.16 } }), tone('triangle', v.bright, 0.4, 0.03, { attack: 0.2, vibrato: [11, 16] })], { jitter: 0.04 }),
    swish(`${b}.flurry.attack`, v, 0.7),
    cue(`${b}.shadow.tell`, [tone('sine', v.low, 0.6, 0.08, { attack: 0.3, freqEnd: v.low * 0.7 }), noise(800, 0.6, 0.06, { attack: 0.35, q: 0.7, freqEnd: 300 })], { jitter: 0.03 }),
    swish(`${b}.shadow.attack`, v),
    cue(`${b}.sig.tell`, [
      tone('sine', v.low * 2, 0.9, 0.08, { attack: 0.5, hold: 0.2, freqEnd: v.low * 3, vibrato: [5, 10] }),
      tone(v.wave, v.low * 3, 0.9, 0.05, { attack: 0.6, cutoff: 1200, cutoffEnd: 2600 }),
      tone('triangle', v.bright, 0.7, 0.03, { at: 0.3, attack: 0.3, vibrato: [7, 30] }),
      noise(1200, 0.9, 0.05, { attack: 0.7, q: 0.6, freqEnd: 4000 }),
    ], { jitter: 0.02 }),
    cue(`${b}.sig.attack`, [tone('sine', v.low * 1.5, 0.6, 0.14, { freqEnd: v.low * 0.75 }), tone('triangle', v.bright * 0.75, 0.6, 0.04), noise(2000, 0.4, 0.08, { q: 0.7, freqEnd: 500 })], { duck: [3, 0.25] }),
    swish(`${b}.cut`, v),
    cue(`${b}.vanish`, [noise(2400, 0.3, 0.09, { q: 0.7, freqEnd: 300 }), tone('sine', v.low * 2, 0.3, 0.05, { freqEnd: v.low })], { jitter: 0.08 }),
    cue(`${b}.appear`, [noise(400, 0.22, 0.09, { attack: 0.14, q: 0.7, freqEnd: 3600 }), tone('triangle', v.bright, 0.2, 0.04, { at: 0.12 })], { jitter: 0.08 }),
    cue(`${b}.mark`, [tone('triangle', v.bright * 2, 0.12, 0.04), tone('sine', v.bright, 0.25, 0.03, { at: 0.03 })], { jitter: 0.04 }),
    cue(`${b}.roar`, [
      tone(v.wave, v.low * 4, 0.9, 0.09, { attack: 0.08, freqEnd: v.low * 5, cutoff: 2400, vibrato: [7, 30] }),
      tone('sine', v.low, 1.0, 0.1, { freqEnd: v.low * 0.8 }),
      noise(1600, 0.8, 0.08, { attack: 0.1, q: 0.6, freqEnd: 600 }),
    ], { duck: [5, 0.3], jitter: 0.02 }),
    cue(`${b}.defeat`, [tone(v.wave, v.low * 3, 1.2, 0.08, { freqEnd: v.low, cutoff: 1600 }), tone('triangle', v.bright, 1.4, 0.04, { at: 0.3, freqEnd: v.bright * 0.5 })], { jitter: 0.02 }),
    cue(`${b}.shatter`, [
      noise(6000, 0.3, 0.14, { q: 1.2 }),
      tone('triangle', v.bright * 1.25, 0.9, 0.06, { repeat: { times: 3, every: 0.09 } }),
      tone('sine', v.low * 2, 0.6, 0.1, { freqEnd: v.low }),
    ], { duck: [4, 0.3] }),
  ];
  // Phase 2's moves sound like phase 1's.
  for (const c of [...out]) {
    const m = c.id.match(/^boss\.[^.]+\.(dash|flurry|shadow|sig)\.(tell|attack)$/);
    if (m) out.push({ ...c, id: `${b}.${m[1]}2.${m[2]}` });
  }
  return out;
}

const CUES: CueDef[] = [
  ...queenCues('queen-of-lanterns', { low: 110, bright: 1760, wave: 'triangle' }),
  ...queenCues('queen-of-mourning', { low: 131, bright: 1568, wave: 'sine' }),
  ...queenCues('queen-of-thorns', { low: 165, bright: 2093, wave: 'triangle' }),
  ...queenCues('queen-of-wolves', { low: 98, bright: 1319, wave: 'saw' }),
  // Q♣ Lights Out: the air sucked out of every flame, then a low drone; a lantern flare kindling.
  cue('boss.queen-of-lanterns.dark', [noise(3000, 0.7, 0.12, { q: 0.6, freqEnd: 150 }), tone('sine', 55, 2.4, 0.08, { attack: 0.4 }), tone('triangle', 880, 1.2, 0.02, { at: 0.3, freqEnd: 440, vibrato: [4, 20] })], { duck: [4, 0.4] }),
  cue('boss.queen-of-lanterns.flare', [noise(1800, 0.35, 0.07, { attack: 0.05, q: 1.1, freqEnd: 3800 }), tone('sine', 440, 0.4, 0.04, { attack: 0.1, freqEnd: 660 })], { jitter: 0.1 }),
  // Q♠ a crescent of ink: a long heavy swoosh over a hum.
  cue('boss.queen-of-mourning.crescent', [noise(1800, 0.45, 0.15, { q: 0.7, freqEnd: 320 }), tone('sine', 196, 0.5, 0.08, { freqEnd: 98 }), tone('triangle', 1568, 0.3, 0.03, { at: 0.04 })], { jitter: 0.06 }),
  // Q♦ the thorns erupt: a burst of many quick cuts.
  cue('boss.queen-of-thorns.thorns', [noise(5600, 0.07, 0.1, { q: 1.0, repeat: { times: 5, every: 0.035 } }), tone('triangle', 2637, 0.25, 0.04, { freqEnd: 2093 }), tone('sine', 220, 0.2, 0.08, { freqEnd: 110 })], { jitter: 0.06 }),
  // Q♥ the howl rising; the pounce, a snarl and a rush of air.
  cue('boss.queen-of-wolves.howl', [tone('triangle', 392, 1.1, 0.08, { attack: 0.15, hold: 0.3, freqEnd: 587, vibrato: [6, 16] }), tone('sine', 784, 0.9, 0.03, { attack: 0.2, freqEnd: 1175 }), noise(900, 0.8, 0.03, { attack: 0.4, q: 0.6 })], { jitter: 0.03 }),
  cue('boss.queen-of-wolves.pounce', [tone('saw', 82, 0.3, 0.07, { freqEnd: 65, cutoff: 700, vibrato: [24, 10] }), noise(3000, 0.3, 0.12, { q: 0.6, freqEnd: 700 })], { jitter: 0.08 }),
];

export const QUEEN_CONTENT: { readonly bosses: readonly BossDef<never>[]; readonly cues: readonly CueDef[] } = {
  bosses: [QUEEN_LANTERNS_DEF, QUEEN_MOURNING_DEF, QUEEN_THORNS_DEF, QUEEN_WOLVES_DEF] as unknown as BossDef<never>[],
  cues: CUES,
};

/** The Queen rooms: card id → the boss each places (the arenas read this; `../levels/queens.ts`). */
export const QUEEN_BOSSES = { QC: 'queen-of-lanterns', QS: 'queen-of-mourning', QD: 'queen-of-thorns', QH: 'queen-of-wolves' } as const;
