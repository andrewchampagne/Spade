/**
 * SPADES sound effects (cue ids `enemy.<id>.*` and `spades.*`, DESIGN_BIBLE §16.3): ink, bone, bells and heavy steel.
 * Synth recipes in the `CueDef` format; audio files may override them by id later. The framework plays
 * `enemy.<id>.hurt` and `.die` itself; projectiles play their owner's `.impact`. Pure data.
 */
import type { CueDef, CueLayer } from '../../schema/index.ts';

type Wave = CueLayer['wave'];
export const tone = (wave: Wave, freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave, freq, attack: 0.004, decay, gain, ...o });
export const noise = (freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave: 'noise', freq, attack: 0.002, decay, gain, ...o });
export const sfx = (id: string, layers: readonly CueLayer[], jitter = 0.06): CueDef => ({ id, bus: 'sfx', layers, jitter });

export const SPADES_CUES: readonly CueDef[] = [
  // Inkling: wet ink. The tell a thick squelch drawn in (a falling gurgle), the hop a pop off the floor, the landing a
  // splat, struck a slap of ink, the split a burst and two little blips (the inklets), death a wet burst.
  sfx('enemy.inkling.tell', [tone('sine', 260, 0.22, 0.05, { freqEnd: 140, vibrato: [18, 30] }), noise(700, 0.18, 0.05, { q: 2, freqEnd: 300 })], 0.08),
  sfx('enemy.inkling.attack', [tone('sine', 180, 0.07, 0.06, { freqEnd: 420 }), noise(1400, 0.05, 0.05, { q: 1.5 })], 0.1),
  sfx('enemy.inkling.impact', [noise(900, 0.09, 0.09, { q: 1, freqEnd: 300 }), tone('sine', 110, 0.08, 0.05, { freqEnd: 70 })], 0.1),
  sfx('enemy.inkling.hurt', [noise(1100, 0.07, 0.1, { q: 1.2, freqEnd: 500 }), tone('triangle', 330, 0.06, 0.03, { freqEnd: 200 })]),
  sfx('enemy.inkling.split', [noise(800, 0.14, 0.1, { q: 0.9, freqEnd: 260 }), tone('sine', 520, 0.05, 0.03, { at: 0.08, freqEnd: 760 }), tone('sine', 600, 0.05, 0.03, { at: 0.14, freqEnd: 880 })]),
  sfx('enemy.inkling.die', [noise(600, 0.2, 0.12, { q: 0.8, freqEnd: 180 }), tone('sine', 200, 0.16, 0.05, { freqEnd: 60 })]),
  // Inklet: the same ink, smaller and higher.
  sfx('enemy.inklet.tell', [tone('sine', 420, 0.16, 0.035, { freqEnd: 240, vibrato: [22, 30] })], 0.1),
  sfx('enemy.inklet.attack', [tone('sine', 300, 0.05, 0.04, { freqEnd: 640 }), noise(2000, 0.04, 0.03, { q: 1.5 })], 0.1),
  sfx('enemy.inklet.impact', [noise(1500, 0.06, 0.06, { q: 1, freqEnd: 600 })], 0.12),
  sfx('enemy.inklet.hurt', [noise(1600, 0.05, 0.07, { q: 1.2, freqEnd: 800 }), tone('triangle', 520, 0.05, 0.025, { freqEnd: 330 })]),
  sfx('enemy.inklet.die', [noise(1000, 0.12, 0.08, { q: 0.8, freqEnd: 300 }), tone('sine', 400, 0.1, 0.03, { freqEnd: 120 })]),
];
