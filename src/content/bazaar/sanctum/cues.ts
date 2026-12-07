/**
 * The Ace sanctum's cues (DESIGN_BIBLE §10, §16.3 `sanctum`; P3-BZ-T10). The two sips must be unmistakable (the
 * user asked for the wimpy one specifically):
 * - `sanctum.fountain.gulp` (a drink below max): three deep, throaty gulps with bubbles, then a warm choir swell
 *   (F major with an added 9th) rising under a descending-then-rising chime and a shimmer. Big, low, generous.
 * - `sanctum.fountain.sip` (at full): a thin, high, tiny slurp, a squeak, then a deflating slide whistle that
 *   wobbles down and sputters out. Small, high, sad; no chime, no choir.
 * - `sanctum.fountain.drain`: the basin gurgling empty (the view plays it as the water sinks).
 * - `sanctum.chest`: a wooden creak, the latch, a spill of coins and one bright bell.
 * The framework plays `fountain.gulp` / `fountain.sip` (`src/sim/level/interact.ts`), so the two are registered
 * under those ids too, overriding core's (Request #13 asks to play the `sanctum.` names). Synth only. Pure data.
 */
import type { CueDef, CueLayer } from '../../../schema/index.ts';
import { hz } from '../cues.ts';

type Opt = Partial<Omit<CueLayer, 'wave' | 'freq' | 'decay' | 'gain'>>;
const tone = (wave: CueLayer['wave'], freq: number, decay: number, gain: number, o: Opt = {}): CueLayer => ({ wave, freq, attack: 0.005, decay, gain, ...o });
const noise = (freq: number, decay: number, gain: number, o: Opt = {}): CueLayer => ({ wave: 'noise', freq, attack: 0.002, decay, gain, ...o });
const cue = (id: string, layers: readonly CueLayer[], o: Partial<Omit<CueDef, 'id' | 'layers'>> = {}): CueDef => ({ id, bus: 'sfx', layers, ...o });

/** A choir "aah": two detuned saws through vowel formants and a soft fundamental, per note. */
const choir = (notes: readonly string[], at: number, attack: number, hold: number, decay: number, gain: number): CueLayer[] =>
  notes.flatMap((n) => [
    tone('saw', hz(n), decay, gain, { at, attack, hold, detune: -7, vibrato: [5.1, 14], filter: 'bandpass', cutoff: 800, q: 1.4 }),
    tone('saw', hz(n), decay, gain * 0.8, { at, attack, hold, detune: 8, vibrato: [4.6, 12], filter: 'bandpass', cutoff: 1150, q: 2 }),
    tone('triangle', hz(n), decay, gain * 0.35, { at, attack, hold, vibrato: [5, 9] }),
  ]);
const bells = (notes: readonly string[], at: number, step: number, decay: number, gain: number): CueLayer[] =>
  notes.map((n, i) => tone('sine', hz(n), decay, gain, { at: at + i * step, attack: 0.002 }));

const gulp = (id: string): CueDef =>
  cue(id, [
    // Three deep gulps: a falling throat thump, a lowpassed glug, a bubble pop after each.
    ...[118, 104, 90].flatMap((f, i) => [
      tone('sine', f, 0.18, 0.62, { at: i * 0.19, attack: 0.012, freqEnd: f * 0.5 }),
      noise(420, 0.12, 0.26, { at: i * 0.19 + 0.02, filter: 'lowpass', q: 1.6, freqEnd: 180 }),
      tone('sine', 380 + i * 60, 0.05, 0.08, { at: i * 0.19 + 0.13, freqEnd: 900 + i * 120 }),
    ]),
    // The swell: the fountain's choir opens over the last gulp…
    ...choir(['F3', 'C4', 'F4', 'A4', 'G5'], 0.5, 0.55, 0.55, 1.5, 0.065),
    tone('sine', hz('F2'), 1.6, 0.18, { at: 0.5, attack: 0.4, hold: 0.4 }),
    // …a chime falls and rises (F A C F | C F A), and a high shimmer.
    ...bells(['F6', 'C6', 'A5', 'F5'], 0.62, 0.07, 1.1, 0.045),
    ...bells(['C6', 'F6', 'A6'], 0.98, 0.09, 1.4, 0.05),
    noise(7200, 1.3, 0.035, { at: 0.6, attack: 0.5, filter: 'highpass' }),
  ], { duck: [6, 2.4] });

const sip = (id: string): CueDef =>
  cue(id, [
    // A thin, high slurp (a quick whistle of air through teeth) and a squeak.
    noise(3600, 0.1, 0.12, { q: 4, freqEnd: 5200 }),
    tone('sine', 2300, 0.05, 0.045, { at: 0.03, freqEnd: 2750 }),
    tone('square', 1900, 0.025, 0.012, { at: 0.13, freqEnd: 2200, filter: 'lowpass', cutoff: 3000 }),
    // The deflating slide whistle: down from high, wobbling wider, then a little sputter.
    tone('sine', 1500, 0.72, 0.105, { at: 0.2, attack: 0.03, hold: 0.12, freqEnd: 420, vibrato: [6.5, 45] }),
    tone('triangle', 1520, 0.6, 0.035, { at: 0.22, attack: 0.03, hold: 0.1, freqEnd: 440, vibrato: [7, 60] }),
    noise(900, 0.04, 0.07, { at: 0.95, q: 1.2, repeat: { times: 3, every: 0.06 } }),
  ]);

export const SANCTUM_CUES: readonly CueDef[] = [
  gulp('sanctum.fountain.gulp'),
  gulp('fountain.gulp'),
  sip('sanctum.fountain.sip'),
  sip('fountain.sip'),
  // The basin gurgles empty: bubbly noise sinking in pitch, a last plop.
  cue('sanctum.fountain.drain', [
    noise(700, 0.07, 0.12, { filter: 'lowpass', q: 3, repeat: { times: 7, every: 0.08 } }),
    tone('sine', 240, 0.6, 0.12, { attack: 0.05, freqEnd: 90, vibrato: [11, 40] }),
    tone('sine', 520, 0.05, 0.06, { at: 0.62, freqEnd: 260 }),
  ]),
  // The chest: a wooden creak, the latch, coins spilling, one bright bell.
  cue('sanctum.chest', [
    tone('triangle', 150, 0.32, 0.08, { attack: 0.06, freqEnd: 230, vibrato: [22, 70] }),
    noise(650, 0.26, 0.08, { attack: 0.05, q: 3, freqEnd: 1100 }),
    tone('sine', 110, 0.12, 0.34, { at: 0.3, freqEnd: 65 }),
    noise(2100, 0.05, 0.13, { at: 0.3, q: 1 }),
    tone('square', hz('E7'), 0.04, 0.025, { at: 0.36, repeat: { times: 6, every: 0.045 } }),
    tone('square', hz('B6'), 0.04, 0.02, { at: 0.38, repeat: { times: 5, every: 0.055 } }),
    noise(6000, 0.03, 0.05, { at: 0.36, q: 2, repeat: { times: 6, every: 0.05 } }),
    ...bells(['A5', 'E6', 'A6'], 0.42, 0.06, 1.0, 0.045),
  ]),
];
