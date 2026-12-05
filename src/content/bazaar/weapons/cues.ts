/**
 * The three weapons' cues (DESIGN_BIBLE §16.3 `weapon`; P3-BZ-T04–T06, part of T12). Ids `weapon.<id>.<event>`,
 * falling back by family (`weapon.maul.swing.2` → `weapon.maul.swing`). A hit layers a click, a body thump, a ring
 * and a noise tail (Hollow Knight weight), each weapon in its own register:
 * - Maul (♣): a slow airy heave, a deep iron-and-glass thud, a rising lantern hum while charging, a bright ding when
 *   charged, a ground-shaking slam and a rolling rumble for the shockwave;
 * - Darts (♦): a quick triple flit, glassy pings on hit, a tick into stone, a springy bounce;
 * - Rapier (♥): a thin whistle per thrust, a light steel tick, the lunge's sharp rip, a warm rising chord for Ardor.
 * The runtime emits `weapon.<id>.hit` and `.clang`; BAZAAR's runtime (`runtime.ts`) the rest. Pure data.
 */
import type { CueDef, CueLayer } from '../../../schema/index.ts';
import { hz } from '../cues.ts';

type Opt = Partial<Omit<CueLayer, 'wave' | 'freq' | 'decay' | 'gain'>>;
const tone = (wave: CueLayer['wave'], freq: number, decay: number, gain: number, o: Opt = {}): CueLayer => ({ wave, freq, attack: 0.005, decay, gain, ...o });
const noise = (freq: number, decay: number, gain: number, o: Opt = {}): CueLayer => ({ wave: 'noise', freq, attack: 0.002, decay, gain, ...o });
const cue = (id: string, layers: readonly CueLayer[], o: Partial<Omit<CueDef, 'id' | 'layers'>> = {}): CueDef => ({ id, bus: 'sfx', layers, ...o });

/** Click, thump, ring, tail: `body` Hz for the thump, `ring` Hz for the metal, `k` the loudness. */
const impact = (body: number, ring: number, k: number, tail = 1600): CueLayer[] => [
  noise(7000, 0.012, 0.22 * k, { q: 1.5 }),
  tone('sine', body, 0.16, 0.5 * k, { freqEnd: body * 0.45, attack: 0.002 }),
  tone('triangle', ring, 0.22, 0.05 * k, { at: 0.004, vibrato: [9, 18] }),
  noise(tail, 0.14, 0.12 * k, { q: 0.7, freqEnd: tail * 0.4 }),
];

export const WEAPON_CUES: readonly CueDef[] = [
  // ── ♣ Lantern Maul
  cue('weapon.maul.swing', [
    noise(700, 0.24, 0.2, { attack: 0.05, q: 0.6, freqEnd: 260 }),
    tone('sine', 140, 0.2, 0.1, { attack: 0.04, freqEnd: 90 }),
  ], { jitter: 0.06 }),
  cue('weapon.maul.swing.heavy', [
    noise(500, 0.3, 0.24, { attack: 0.03, q: 0.6, freqEnd: 180 }),
    tone('sine', 110, 0.25, 0.14, { attack: 0.02, freqEnd: 60 }),
  ]),
  cue('weapon.maul.hit', [
    ...impact(110, hz('E5'), 1.25, 900),
    tone('sine', hz('B6'), 0.3, 0.025, { at: 0.01 }),
  ], { jitter: 0.05, duck: [6, 0.25] }),
  cue('weapon.maul.clang', [
    tone('square', 880, 0.2, 0.05),
    noise(3000, 0.24, 0.16, { q: 0.8, freqEnd: 1200 }),
    tone('sine', 1480, 0.4, 0.06),
    noise(240, 0.2, 0.25, { filter: 'lowpass' }),
  ], { jitter: 0.05 }),
  cue('weapon.maul.charge', [
    tone('triangle', hz('A3'), 0.5, 0.05, { attack: 0.35, freqEnd: hz('A4'), vibrato: [6, 20] }),
    noise(900, 0.5, 0.04, { attack: 0.4, q: 3, freqEnd: 2200 }),
  ]),
  cue('weapon.maul.charged', [
    tone('sine', hz('E6'), 0.5, 0.07, { vibrato: [7, 10] }),
    tone('triangle', hz('B6'), 0.4, 0.04, { at: 0.03 }),
    noise(8000, 0.08, 0.05, { filter: 'highpass' }),
  ]),
  cue('weapon.maul.plunge', [noise(1800, 0.3, 0.2, { attack: 0.02, q: 0.6, freqEnd: 600 })]),
  cue('weapon.maul.slam', [
    ...impact(80, hz('C5'), 1.5, 600),
    tone('sine', 48, 0.6, 0.55, { freqEnd: 28, attack: 0.002 }),
    noise(300, 0.5, 0.3, { filter: 'lowpass' }),
  ], { duck: [6, 0.35] }),
  cue('weapon.maul.shockwave', [
    noise(180, 0.5, 0.3, { filter: 'lowpass', attack: 0.02, freqEnd: 90 }),
    noise(900, 0.05, 0.06, { q: 1.2, at: 0.04, repeat: { times: 5, every: 0.04 } }),
  ], { jitter: 0.04 }),

  // ── ♦ Glasswing Darts
  cue('weapon.darts.throw', [
    noise(6800, 0.05, 0.1, { q: 1.4, freqEnd: 3800, repeat: { times: 3, every: 0.022 } }),
    tone('sine', 2200, 0.05, 0.02, { freqEnd: 3300 }),
  ], { jitter: 0.08 }),
  cue('weapon.darts.flick', [
    noise(5000, 0.07, 0.16, { q: 1, freqEnd: 2200 }),
    tone('triangle', 1600, 0.05, 0.03, { freqEnd: 2400 }),
  ], { jitter: 0.08 }),
  cue('weapon.darts.hit', [
    noise(8000, 0.01, 0.14, { q: 2 }),
    tone('sine', 300, 0.06, 0.2, { freqEnd: 180 }),
    tone('sine', hz('E7'), 0.16, 0.035, { vibrato: [11, 30] }),
    tone('sine', hz('B7'), 0.1, 0.02, { at: 0.01 }),
  ], { jitter: 0.1 }),
  cue('weapon.darts.stick', [noise(3200, 0.03, 0.08, { q: 2 }), tone('triangle', 900, 0.04, 0.03, { freqEnd: 700 })], { jitter: 0.12 }),
  cue('weapon.darts.bounce', [
    tone('sine', 520, 0.14, 0.12, { freqEnd: 1300 }),
    tone('sine', hz('E7'), 0.25, 0.04, { at: 0.03 }),
    noise(5000, 0.05, 0.06, { q: 2 }),
  ], { jitter: 0.04 }),
  cue('weapon.darts.clang', [tone('square', 2400, 0.08, 0.04), noise(7000, 0.1, 0.1, { q: 1, freqEnd: 4000 })], { jitter: 0.06 }),

  // ── ♥ Ardent Rapier
  cue('weapon.rapier.swing', [
    noise(7400, 0.06, 0.12, { attack: 0.003, q: 1.6, freqEnd: 4200 }),
    tone('sine', 2600, 0.05, 0.015, { freqEnd: 3400 }),
  ], { jitter: 0.1 }),
  cue('weapon.rapier.swing.4', [
    noise(3600, 0.16, 0.22, { attack: 0.004, q: 0.9, freqEnd: 9000 }),
    noise(900, 0.12, 0.1, { q: 0.7 }),
    tone('sine', 1760, 0.14, 0.03, { freqEnd: 2640 }),
  ]),
  cue('weapon.rapier.hit', [
    ...impact(240, hz('A6'), 0.8, 3200),
  ], { jitter: 0.08 }),
  cue('weapon.rapier.clang', [tone('square', 2100, 0.1, 0.04), noise(6000, 0.14, 0.12, { q: 0.8, freqEnd: 3000 }), tone('sine', 3520, 0.2, 0.04)], { jitter: 0.05 }),
  cue('weapon.rapier.ardor', [
    tone('triangle', hz('C5'), 0.6, 0.06, { attack: 0.03, hold: 0.1 }),
    tone('triangle', hz('E5'), 0.6, 0.05, { at: 0.07, attack: 0.03, hold: 0.1 }),
    tone('triangle', hz('G5'), 0.7, 0.05, { at: 0.14, attack: 0.03, hold: 0.1 }),
    tone('sine', hz('C6'), 0.9, 0.04, { at: 0.21, vibrato: [5, 12] }),
    noise(2400, 0.5, 0.03, { attack: 0.2, q: 2, freqEnd: 5000 }),
  ]),
];
