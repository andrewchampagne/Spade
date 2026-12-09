/**
 * HEARTS sound effects (cue ids `enemy.<id>.*`, DESIGN_BIBLE §16.3): the Heartwood's beasts. Synth recipes in the
 * `CueDef` format; audio files may override them by id later. The framework plays `enemy.<id>.hurt` and `.die` itself;
 * projectiles play their owner's `.impact`. Pure data.
 */
import type { CueDef, CueLayer } from '../../schema/index.ts';

type Wave = CueLayer['wave'];
const tone = (wave: Wave, freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave, freq, attack: 0.004, decay, gain, ...o });
const noise = (freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave: 'noise', freq, attack: 0.002, decay, gain, ...o });
const sfx = (id: string, layers: readonly CueLayer[], jitter = 0.06): CueDef => ({ id, bus: 'sfx', layers, jitter });

export const HEARTS_CUES: readonly CueDef[] = [
  // Duskwolf: a yelp when struck; the tell is a low growl (a rumbling saw under a breathy snarl, swelling); the pounce
  // a snap of jaws and a rush of air; the landing a soft thump and a scuff; it dies in a falling whine.
  sfx('enemy.duskwolf.hurt', [tone('triangle', 880, 0.12, 0.05, { freqEnd: 520, vibrato: [24, 30] }), noise(1400, 0.05, 0.08, { q: 1.2 })]),
  sfx('enemy.duskwolf.tell', [
    tone('saw', 82, 0.4, 0.06, { attack: 0.06, hold: 0.12, freqEnd: 74, cutoff: 420, cutoffEnd: 700, vibrato: [28, 60] }),
    noise(700, 0.4, 0.05, { attack: 0.08, q: 2.4, freqEnd: 900 }),
  ], 0.05),
  sfx('enemy.duskwolf.attack', [noise(2400, 0.04, 0.12, { q: 1.6 }), tone('square', 330, 0.05, 0.03, { freqEnd: 180, cutoff: 1600 }), noise(900, 0.2, 0.08, { q: 0.7, freqEnd: 500, at: 0.02 })]),
  sfx('enemy.duskwolf.land', [tone('sine', 110, 0.1, 0.06, { freqEnd: 70 }), noise(600, 0.14, 0.09, { q: 0.8, freqEnd: 300 })], 0.05),
  sfx('enemy.duskwolf.die', [
    tone('triangle', 740, 0.5, 0.05, { freqEnd: 220, vibrato: [8, 40] }),
    noise(500, 0.2, 0.08, { q: 0.8, at: 0.3 }),
  ]),
  // Tuskboar: a grunt and a squeal when struck; the tell a snort (a burst of breath) and two hoof scrapes; the charge a
  // drumming of hooves; a wall a deep wooden thud; it dies in a long squeal and a fall.
  sfx('enemy.tuskboar.hurt', [tone('square', 520, 0.12, 0.035, { freqEnd: 780, cutoff: 1800 }), tone('saw', 120, 0.08, 0.05, { freqEnd: 90, cutoff: 500 })]),
  sfx('enemy.tuskboar.tell', [
    noise(1200, 0.16, 0.12, { q: 0.9, freqEnd: 600 }),
    tone('saw', 96, 0.14, 0.05, { freqEnd: 70, cutoff: 380 }),
    noise(3000, 0.08, 0.08, { q: 2, at: 0.1, repeat: { times: 2, every: 0.24 } }),
  ], 0.04),
  sfx('enemy.tuskboar.attack', [
    tone('sine', 70, 0.08, 0.07, { freqEnd: 50, repeat: { times: 5, every: 0.07 } }),
    noise(400, 0.06, 0.08, { q: 0.9, repeat: { times: 5, every: 0.07 } }),
    tone('saw', 110, 0.2, 0.04, { freqEnd: 150, cutoff: 600 }),
  ], 0.04),
  sfx('enemy.tuskboar.impact', [
    tone('sine', 60, 0.32, 0.1, { freqEnd: 38 }),
    noise(320, 0.26, 0.16, { q: 0.7 }),
    noise(1800, 0.06, 0.08, { q: 1.4, at: 0.01 }),
  ], 0.03),
  sfx('enemy.tuskboar.die', [
    tone('square', 620, 0.5, 0.035, { freqEnd: 260, cutoff: 1600, vibrato: [10, 50] }),
    tone('sine', 70, 0.24, 0.08, { freqEnd: 45, at: 0.36 }),
    noise(380, 0.24, 0.12, { q: 0.8, at: 0.36 }),
  ]),
];
