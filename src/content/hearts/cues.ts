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
  // Hornowl: silent in the glide; the tell is the flare's whoosh (a breathy swell of air, a soft feather rustle); the
  // dive a rising rush of wind; struck, a harsh screech; it dies in a falling hoot.
  sfx('enemy.hornowl.tell', [
    noise(900, 0.36, 0.1, { attack: 0.08, q: 0.8, freqEnd: 1800 }),
    noise(3200, 0.16, 0.04, { q: 2, at: 0.12, repeat: { times: 2, every: 0.08 } }),
  ], 0.05),
  sfx('enemy.hornowl.attack', [noise(600, 0.42, 0.12, { attack: 0.05, q: 0.9, freqEnd: 2600 }), noise(2400, 0.2, 0.04, { q: 3, at: 0.2, freqEnd: 3600 })], 0.04),
  sfx('enemy.hornowl.hurt', [tone('saw', 1200, 0.14, 0.03, { freqEnd: 760, cutoff: 2400, vibrato: [30, 40] }), noise(2600, 0.06, 0.06, { q: 1.6 })]),
  sfx('enemy.hornowl.die', [
    tone('sine', 420, 0.22, 0.07, { freqEnd: 340, vibrato: [6, 10] }),
    tone('sine', 360, 0.4, 0.06, { freqEnd: 200, at: 0.24, vibrato: [5, 12] }),
    noise(800, 0.3, 0.05, { q: 0.8, at: 0.1 }),
  ]),
  // Cinderback: a squeak when struck; the tell a rising hiss with a crackle of embers; the spit a wet pop and a fiery
  // whoosh; each glob lands in a sizzle; the dart a quick skitter of claws; it dies in a long falling hiss.
  sfx('enemy.cinderback.hurt', [tone('square', 980, 0.08, 0.03, { freqEnd: 1300, cutoff: 2600 }), noise(1800, 0.06, 0.06, { q: 1.4 })]),
  sfx('enemy.cinderback.tell', [
    noise(2600, 0.5, 0.07, { attack: 0.12, hold: 0.2, q: 1.6, freqEnd: 4200 }),
    noise(5200, 0.03, 0.05, { q: 3, at: 0.12, repeat: { times: 4, every: 0.11 } }),
  ], 0.05),
  sfx('enemy.cinderback.attack', [
    noise(1400, 0.05, 0.12, { q: 1.2 }),
    tone('sine', 220, 0.08, 0.05, { freqEnd: 120 }),
    noise(800, 0.3, 0.1, { q: 0.7, at: 0.03, freqEnd: 1800 }),
  ], 0.04),
  sfx('enemy.cinderback.impact', [noise(3200, 0.22, 0.07, { q: 1.4, freqEnd: 1800 }), tone('sine', 140, 0.06, 0.04, { freqEnd: 80 })], 0.08),
  sfx('enemy.cinderback.dart', [noise(4200, 0.025, 0.06, { q: 2.2, repeat: { times: 4, every: 0.04 } })], 0.06),
  sfx('enemy.cinderback.die', [noise(2200, 0.7, 0.08, { attack: 0.02, q: 1.2, freqEnd: 600 }), tone('square', 700, 0.3, 0.025, { freqEnd: 300, cutoff: 1400 })]),
];
