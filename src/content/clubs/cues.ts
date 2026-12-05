/**
 * CLUBS sound effects (cue ids `enemy.<id>.*`, DESIGN_BIBLE §16.3). Synth recipes in the `CueDef` format; audio files
 * may override them by id later. The framework plays `enemy.<id>.hurt` and `.die` itself. Pure data.
 */
import type { CueDef, CueLayer } from '../../schema/index.ts';

type Wave = CueLayer['wave'];
const tone = (wave: Wave, freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave, freq, attack: 0.004, decay, gain, ...o });
const noise = (freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave: 'noise', freq, attack: 0.002, decay, gain, ...o });
const sfx = (id: string, layers: readonly CueLayer[], jitter = 0.06): CueDef => ({ id, bus: 'sfx', layers, jitter });

export const CLUBS_CUES: readonly CueDef[] = [
  // Glowmite: a chitin tick and a squeak when struck; a soft glassy pop and a rising shimmer when its pulse goes off.
  sfx('enemy.glowmite.hurt', [
    noise(3200, 0.05, 0.12, { q: 2 }),
    tone('square', 1320, 0.06, 0.03, { freqEnd: 1760, cutoff: 3000 }),
  ]),
  sfx('enemy.glowmite.die', [
    noise(2400, 0.08, 0.1, { q: 1.5 }),
    tone('sine', 660, 0.35, 0.07, { freqEnd: 1320 }),
    tone('triangle', 1980, 0.5, 0.025, { at: 0.04, freqEnd: 2640 }),
  ]),
  // Wisp: a breathy flicker when struck; the douse is a soft hiss with a falling whistle (the tell), the dive a rushing
  // whoosh, a damp thud when it strikes terrain, and it gutters out like a candle.
  sfx('enemy.wisp.hurt', [noise(4200, 0.05, 0.1, { q: 1.2 }), tone('sine', 1560, 0.08, 0.04, { freqEnd: 1100 })]),
  sfx('enemy.wisp.tell', [
    noise(6000, 0.4, 0.08, { q: 0.8, freqEnd: 1800 }),
    tone('sine', 1760, 0.45, 0.04, { freqEnd: 880 }),
  ], 0.03),
  sfx('enemy.wisp.attack', [noise(1400, 0.3, 0.14, { q: 1, freqEnd: 3800 }), tone('triangle', 330, 0.22, 0.04, { freqEnd: 660 })]),
  sfx('enemy.wisp.impact', [noise(600, 0.08, 0.12, { q: 1.5 }), tone('sine', 180, 0.1, 0.05, { freqEnd: 120 })]),
  sfx('enemy.wisp.die', [
    noise(3000, 0.25, 0.08, { q: 0.7, freqEnd: 600 }),
    tone('sine', 990, 0.4, 0.05, { freqEnd: 330 }),
    tone('triangle', 1980, 0.3, 0.02, { at: 0.05, freqEnd: 2640 }),
  ]),
  // Lantern Monk (tell / attack / impact / die stay core's handbell-and-chant set, `src/content/core/cues.ts`): when
  // struck, a cloth thump and the lantern's glass rattling on its chain.
  sfx('enemy.lantern-monk.hurt', [
    noise(500, 0.07, 0.14, { q: 0.9 }),
    tone('triangle', 1320, 0.12, 0.03, { at: 0.01 }),
    tone('triangle', 1760, 0.1, 0.02, { at: 0.05 }),
  ]),
  // Prism Sentinel: a glassy knock when struck; the charge is a rising crystal hum (the tell), the beam a bright
  // singing buzz, its sizzle where it meets stone (retriggers are throttled), and it shatters like a chandelier.
  sfx('enemy.prism-sentinel.hurt', [noise(2600, 0.04, 0.1, { q: 3 }), tone('triangle', 1480, 0.18, 0.04, { freqEnd: 1400 })]),
  sfx('enemy.prism-sentinel.tell', [
    tone('sine', 440, 0.6, 0.05, { freqEnd: 1320 }),
    tone('triangle', 880, 0.55, 0.025, { at: 0.05, freqEnd: 2640 }),
  ], 0.02),
  sfx('enemy.prism-sentinel.attack', [
    tone('saw', 1320, 0.9, 0.035, { cutoff: 3200 }),
    tone('square', 660, 0.9, 0.02, { cutoff: 1800 }),
    noise(5000, 0.25, 0.05, { q: 1 }),
  ], 0.02),
  sfx('enemy.prism-sentinel.impact', [noise(3600, 0.05, 0.035, { q: 2 })], 0.1),
  sfx('enemy.prism-sentinel.die', [
    noise(5200, 0.3, 0.1, { q: 1.2 }),
    tone('triangle', 2093, 0.5, 0.04, { at: 0.02 }),
    tone('triangle', 2637, 0.45, 0.03, { at: 0.08 }),
    tone('triangle', 3136, 0.4, 0.02, { at: 0.14 }),
  ]),
];
