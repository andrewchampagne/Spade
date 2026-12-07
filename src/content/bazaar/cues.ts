/**
 * BAZAAR's cues (DESIGN_BIBLE §16.3 `shop`, `reel`; P3-BZ-T01): Motley's voice, the tent bells, the Fool's Fortune
 * reels (tick, stop, the tease slip, jackpot fanfare, dud kazoo) and the Prism Reel's whispers, chimes and shatter.
 * Core keeps `shop.buy`, `shop.kazoo` and `reel.pull` (its slice recipes suit them). Synth recipes only (files later
 * override by id). Crisp and brassy for the wins (Hades punch), nasal and sagging for the losses. Pure data.
 */
import type { CueDef, CueLayer } from '../../schema/index.ts';

type Opt = Partial<Omit<CueLayer, 'wave' | 'freq' | 'decay' | 'gain'>>;
const tone = (wave: CueLayer['wave'], freq: number, decay: number, gain: number, o: Opt = {}): CueLayer => ({ wave, freq, attack: 0.005, decay, gain, ...o });
const noise = (freq: number, decay: number, gain: number, o: Opt = {}): CueLayer => ({ wave: 'noise', freq, attack: 0.002, decay, gain, ...o });
const cue = (id: string, layers: readonly CueLayer[], o: Partial<Omit<CueDef, 'id' | 'layers'>> = {}): CueDef => ({ id, bus: 'sfx', layers, ...o });

/** Note names → Hz (equal temperament, A4 = 440). */
const NOTE: Readonly<Record<string, number>> = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
export function hz(n: string): number {
  const m = /^([A-G])(#|b)?(\d)$/.exec(n);
  if (!m) throw new Error(`bad note ${n}`);
  const semi = NOTE[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) - 4) * 12;
  return Math.round(440 * 2 ** (semi / 12) * 100) / 100;
}

/** A brass stab: a filtered saw that opens, a square an octave up for bite. */
const brass = (n: string, at: number, len: number, gain: number): CueLayer[] => [
  tone('saw', hz(n), len, gain, { at, attack: 0.012, hold: len * 0.4, cutoff: 900, cutoffEnd: 3200, detune: 6 }),
  tone('square', hz(n) * 2, len * 0.7, gain * 0.35, { at, attack: 0.01, cutoff: 2600 }),
];

export const BAZAAR_CUES: readonly CueDef[] = [
  // Motley's voice (§9.4): a high sly gibberish, six nasal syllables that wander in pitch (jitter re-rolls each).
  cue('shop.motley', [
    tone('square', 660, 0.06, 0.07, { attack: 0.01, filter: 'bandpass', cutoff: 1500, q: 3, vibrato: [14, 60], repeat: { times: 6, every: 0.085 } }),
    tone('triangle', 990, 0.05, 0.05, { attack: 0.01, at: 0.03, freqEnd: 1180, repeat: { times: 3, every: 0.17 } }),
    noise(4200, 0.015, 0.03, { q: 2, at: 0.5 }),
  ], { jitter: 0.14 }),
  // The tent's bells: entering, and Motley's hat when struck.
  cue('shop.bells', [
    tone('triangle', hz('E6'), 0.35, 0.06, { vibrato: [7, 12] }),
    tone('triangle', hz('G#6'), 0.35, 0.05, { at: 0.06, vibrato: [7, 12] }),
    tone('triangle', hz('B6'), 0.45, 0.05, { at: 0.12, vibrato: [7, 12] }),
  ], { jitter: 0.04 }),
  // A reel's ratchet tick (the overlay plays it as the symbols pass).
  cue('reel.tick', [noise(3600, 0.012, 0.05, { q: 2.5 }), tone('square', 2200, 0.01, 0.015)], { jitter: 0.08 }),
  // A reel lands: a wooden clunk and a bright ping.
  cue('reel.stop', [
    noise(900, 0.05, 0.12, { q: 1 }),
    tone('sine', 140, 0.08, 0.18, { freqEnd: 90 }),
    tone('square', hz('E6'), 0.12, 0.04, { at: 0.02, cutoff: 3000 }),
  ], { jitter: 0.03 }),
  // The tease: reel 3 creeps past the priciest boon, a dry slip and a falling squeak.
  cue('reel.tease', [
    noise(2400, 0.03, 0.08, { q: 2, repeat: { times: 3, every: 0.07 } }),
    tone('triangle', 1400, 0.22, 0.05, { at: 0.2, freqEnd: 700 }),
  ]),
  // Jackpot (§9.3): a brassy fanfare, G C E G, a cymbal and coins.
  cue('reel.jackpot', [
    ...brass('G4', 0, 0.12, 0.09),
    ...brass('C5', 0.12, 0.12, 0.09),
    ...brass('E5', 0.24, 0.12, 0.09),
    ...brass('G5', 0.36, 0.5, 0.11),
    tone('triangle', hz('C4'), 0.6, 0.12, { at: 0.36 }),
    noise(7000, 0.6, 0.06, { at: 0.36, filter: 'highpass' }),
    tone('square', hz('E7'), 0.05, 0.03, { at: 0.5, repeat: { times: 6, every: 0.06 } }),
  ], { duck: [6, 0.5] }),
  // Dud (§9.3): a deflating kazoo, three sagging honks.
  cue('reel.dud', [
    tone('saw', 330, 0.18, 0.08, { attack: 0.02, freqEnd: 300, filter: 'bandpass', cutoff: 1100, q: 2.5, vibrato: [11, 40] }),
    tone('saw', 294, 0.18, 0.08, { at: 0.2, attack: 0.02, freqEnd: 262, filter: 'bandpass', cutoff: 1000, q: 2.5, vibrato: [11, 40] }),
    tone('saw', 247, 0.55, 0.09, { at: 0.4, attack: 0.02, hold: 0.15, freqEnd: 150, filter: 'bandpass', cutoff: 900, q: 2.5, vibrato: [9, 55] }),
  ]),
  // The Prism Reel (§7.3): whispers (breathy filtered noise swells), a glass chime per suit passing, the landing
  // chord, and the old weapon shattering into card shards.
  cue('reel.prism.whisper', [
    noise(1800, 0.9, 0.05, { attack: 0.35, filter: 'bandpass', q: 6, freqEnd: 2600 }),
    noise(2600, 0.8, 0.035, { attack: 0.3, at: 0.25, filter: 'bandpass', q: 7, freqEnd: 1700 }),
    tone('sine', hz('A5'), 1.2, 0.025, { attack: 0.4, vibrato: [5, 18] }),
  ]),
  cue('reel.prism.chime', [
    tone('sine', hz('E6'), 0.4, 0.05, { vibrato: [6, 8] }),
    tone('sine', hz('B6'), 0.3, 0.025, { at: 0.01 }),
  ], { jitter: 0.06 }),
  cue('reel.prism.land', [
    tone('sine', hz('A4'), 1.1, 0.07),
    tone('sine', hz('C#5'), 1.1, 0.06, { at: 0.03 }),
    tone('sine', hz('E5'), 1.1, 0.06, { at: 0.06 }),
    tone('triangle', hz('A5'), 1.3, 0.05, { at: 0.09, vibrato: [5, 10] }),
    noise(6500, 0.5, 0.03, { at: 0.05, filter: 'highpass' }),
  ], { duck: [6, 0.4] }),
  cue('reel.shatter', [
    noise(5200, 0.08, 0.16, { q: 0.8 }),
    noise(3200, 0.25, 0.08, { at: 0.03, q: 1.5 }),
    tone('square', hz('C7'), 0.03, 0.03, { at: 0.04, repeat: { times: 5, every: 0.05 } }),
  ], { jitter: 0.05 }),
];
