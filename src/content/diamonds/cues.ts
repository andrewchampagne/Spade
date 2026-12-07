/**
 * DIAMONDS sound effects (cue ids `enemy.<id>.*`, DESIGN_BIBLE §16.3): steel, wings and bowstrings. Synth recipes in
 * the `CueDef` format; audio files may override them by id later. The framework plays `enemy.<id>.hurt` and `.die`
 * itself; projectiles play their owner's `.impact`. Pure data.
 */
import type { CueDef, CueLayer } from '../../schema/index.ts';

type Wave = CueLayer['wave'];
const tone = (wave: Wave, freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave, freq, attack: 0.004, decay, gain, ...o });
const noise = (freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave: 'noise', freq, attack: 0.002, decay, gain, ...o });
const sfx = (id: string, layers: readonly CueLayer[], jitter = 0.06): CueDef => ({ id, bus: 'sfx', layers, jitter });

export const DIAMONDS_CUES: readonly CueDef[] = [
  // Squire: mail and plate when struck; the tell is a blade drawn back against its scabbard (a bright scrape with a
  // ring), the jab a quick swish and stamp; the buckler breaking is a wooden crack under a dull steel clang; it dies
  // in a clatter of plates.
  sfx('enemy.squire.hurt', [noise(900, 0.06, 0.13, { q: 1.4 }), tone('square', 330, 0.07, 0.025, { freqEnd: 260, cutoff: 1400 })]),
  sfx('enemy.squire.tell', [
    noise(3800, 0.32, 0.07, { q: 3, freqEnd: 6200 }),
    tone('triangle', 2093, 0.3, 0.03, { at: 0.06 }),
  ], 0.03),
  sfx('enemy.squire.attack', [noise(2200, 0.12, 0.13, { q: 0.9, freqEnd: 900 }), tone('sine', 140, 0.08, 0.05, { freqEnd: 90 })]),
  sfx('enemy.squire.break', [
    noise(700, 0.12, 0.16, { q: 1.1 }),
    noise(2600, 0.05, 0.1, { q: 2, at: 0.01 }),
    tone('square', 523, 0.25, 0.03, { cutoff: 2200, detune: 18 }),
    tone('triangle', 1567, 0.2, 0.02, { at: 0.02 }),
  ], 0.04),
  sfx('enemy.squire.die', [
    noise(1200, 0.18, 0.14, { q: 1 }),
    tone('square', 392, 0.12, 0.03, { at: 0.03, cutoff: 1800 }),
    tone('square', 311, 0.12, 0.025, { at: 0.11, cutoff: 1500 }),
    noise(500, 0.2, 0.1, { q: 0.8, at: 0.16 }),
  ]),
  // War Hawk: a ruffle and a chirp when struck; the tell is the raptor's screech (a falling, rasping scream over wing
  // beats), the stoop a rising rush of air, a thump of feathers on stone, and a last cry under scattering feathers.
  sfx('enemy.war-hawk.hurt', [noise(3000, 0.07, 0.1, { q: 1 }), tone('square', 1760, 0.06, 0.02, { freqEnd: 1320, cutoff: 3200 })]),
  sfx('enemy.war-hawk.tell', [
    tone('saw', 2640, 0.42, 0.035, { freqEnd: 1480, cutoff: 4200, vibrato: [38, 60] }),
    noise(4800, 0.4, 0.045, { q: 2.5, freqEnd: 2600 }),
    noise(600, 0.06, 0.06, { q: 1, at: 0.1, repeat: { times: 3, every: 0.12 } }),
  ], 0.04),
  sfx('enemy.war-hawk.attack', [noise(900, 0.45, 0.12, { q: 0.8, freqEnd: 4200 }), tone('sine', 330, 0.3, 0.025, { freqEnd: 880 })]),
  sfx('enemy.war-hawk.impact', [noise(450, 0.09, 0.13, { q: 1.1 }), noise(2600, 0.12, 0.05, { q: 1, at: 0.02 })]),
  sfx('enemy.war-hawk.die', [
    tone('saw', 1980, 0.35, 0.03, { freqEnd: 990, cutoff: 3600, vibrato: [30, 40] }),
    noise(3400, 0.35, 0.07, { q: 0.8, freqEnd: 900 }),
  ]),
];
