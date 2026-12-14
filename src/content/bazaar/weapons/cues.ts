/**
 * The bazaar weapons' cues (DESIGN_BIBLE §16.3 `weapon`; the user, 2026-12-08: the Hammer, the Heartwood Staff and the
 * Razor Deck; 2026-12-11: the Diamondback Shotgun). Ids `weapon.<id>.<event>`, falling back by family
 * (`weapon.hammer.swing.up` → `weapon.hammer.swing`). The sim emits `weapon.<id>.swing|throw|hit|clang|blast|blasthit|
 * stick|fizzle` and each special's own.
 *
 * The sound pass (P4-SFX, the user 2026-12-12: "make sound effects for all the weapons (dont make them too realistic)"):
 * stylized, chiptune-leaning, each weapon one voice in its own key, so a hit tells you what you hold:
 * - Hammer (♣, C): a slow whoomph, a driven bonk with a lantern-glass bell, a ground boom; the laser a gathering hum and
 *   a square-wave zap;
 * - Staff (♥, E major): breath and chimes, a whistling missile, a bright sparkling pop; the grenade a cork pop, wooden
 *   clinks and a soft whump with a flash ring (a stun, not an explosion);
 * - Shotgun (♦, D): a "chk-POW" (a square pitch drop on a driven thump, a crystal sparkle) and two pitched pump clicks;
 *   the cannon a cartoon boom;
 * - Razor Deck (the Joker's, G): paper thwips, card pings, a riffle and "ta-da" chimes on the trump stages.
 * Levels match the pre-pass mix (offline renders, peak and loudest 100 ms). Pure data.
 */
import type { CueDef, CueLayer } from '../../../schema/index.ts';
import { hz } from '../cues.ts';

type Opt = Partial<Omit<CueLayer, 'wave' | 'freq' | 'decay' | 'gain'>>;
const tone = (wave: CueLayer['wave'], freq: number, decay: number, gain: number, o: Opt = {}): CueLayer => ({ wave, freq, attack: 0.004, decay, gain, ...o });
const noise = (freq: number, decay: number, gain: number, o: Opt = {}): CueLayer => ({ wave: 'noise', freq, attack: 0.002, decay, gain, ...o });
/** A cue; `trim` scales every layer's gain (levels matched from offline renders). */
const cue = (id: string, layers: readonly CueLayer[], o: Partial<Omit<CueDef, 'id' | 'layers'>> = {}, trim = 1): CueDef => ({
  id, bus: 'sfx', ...o,
  layers: trim === 1 ? layers : layers.map((l) => ({ ...l, gain: Math.min(1, Math.round(l.gain * trim * 10000) / 10000) })),
});

/** A stylized hit: a click, a body thump (driven for weight), a ring in the weapon's key, a short noise tail. */
const strike = (body: number, ring: readonly number[], k: number, o: { readonly drive?: number; readonly tail?: number; readonly click?: number } = {}): CueLayer[] => [
  noise(o.click ?? 6800, 0.012, 0.24 * k, { filter: 'highpass', q: 0.7 }),
  tone('sine', body, 0.17, 0.42 * k, { freqEnd: body * 0.42, attack: 0.002, ...(o.drive ? { drive: o.drive } : {}) }),
  ...ring.map((f, i) => tone(i % 2 ? 'triangle' : 'sine', f, 0.3 - i * 0.05, (0.06 - i * 0.015) * k, { at: 0.003 + i * 0.004 })),
  noise(o.tail ?? 1600, 0.14, 0.11 * k, { q: 0.7, freqEnd: (o.tail ?? 1600) * 0.4 }),
];
/** The special is ready: two chimes in the weapon's key. */
const ready = (id: string, a: string, b: string): CueDef => cue(id, [
  tone('sine', hz(a), 0.32, 0.045),
  tone('triangle', hz(b), 0.3, 0.032, { at: 0.07 }),
  tone('sine', hz(b) * 2, 0.22, 0.008, { at: 0.075 }),
], { jitter: 0.02 });
/** Not ready yet: a muffled buzz (a square through a closed filter) with a soft thud. */
const denied = (id: string, f = 150): CueDef => cue(id, [
  tone('square', f, 0.11, 0.13, { freqEnd: f * 0.62, cutoff: 650, cutoffEnd: 300 }),
  noise(900, 0.06, 0.07, { filter: 'lowpass' }),
], { jitter: 0.03 });

export const WEAPON_CUES: readonly CueDef[] = [
  // ── ♣ Lantern Hammer (C): heavy and slow, iron and lantern glass
  cue('weapon.hammer.swing', [
    noise(900, 0.2, 0.22, { attack: 0.04, filter: 'lowpass', q: 0.8, freqEnd: 260 }),
    noise(1500, 0.16, 0.08, { attack: 0.05, q: 0.8, freqEnd: 500 }),
    tone('sine', 150, 0.2, 0.12, { attack: 0.03, freqEnd: 70 }),
    tone('triangle', hz('G6'), 0.07, 0.01, { at: 0.13 }),
    tone('triangle', hz('C7'), 0.06, 0.007, { at: 0.16 }),
  ], { jitter: 0.05 }, 1.05),
  cue('weapon.hammer.hit', [
    ...strike(100, [hz('C6'), hz('G6'), hz('C7')], 1.3, { drive: 0.35, tail: 900, click: 5200 }),
    noise(900, 0.05, 0.12, { q: 1.4 }),
    tone('sine', hz('E7'), 0.35, 0.012, { at: 0.012, vibrato: [7, 9] }),
  ], { jitter: 0.05, duck: [6, 0.25], room: 0.14 }, 0.57),
  cue('weapon.hammer.clang', [
    tone('square', 880, 0.18, 0.035, { cutoff: 3200, cutoffEnd: 900 }),
    tone('sine', 1480, 0.42, 0.05),
    tone('triangle', 2217, 0.3, 0.02, { at: 0.004 }),
    noise(3000, 0.22, 0.12, { q: 0.8, freqEnd: 1200 }),
    noise(240, 0.2, 0.22, { filter: 'lowpass' }),
  ], { jitter: 0.05, room: 0.12 }, 1.1),
  // The head lands: a driven ground boom, falling grit and a small bronze ring.
  cue('weapon.hammer.blast', [
    tone('sine', 62, 0.45, 0.45, { freqEnd: 30, attack: 0.002, drive: 0.4 }),
    noise(260, 0.4, 0.3, { filter: 'lowpass', freqEnd: 100 }),
    noise(2400, 0.07, 0.07, { q: 1.1, at: 0.01, freqEnd: 900 }),
    noise(3600, 0.03, 0.03, { q: 1.6, at: 0.07, repeat: { times: 4, every: 0.05 } }),
    tone('triangle', hz('C5'), 0.5, 0.03, { at: 0.01, vibrato: [6, 10] }),
    tone('sine', hz('G5'), 0.45, 0.018, { at: 0.02 }),
  ], { jitter: 0.04, duck: [5, 0.4], room: 0.3 }, 0.54),
  cue('weapon.hammer.blasthit', [
    noise(1400, 0.05, 0.1, { q: 1.2, freqEnd: 600 }),
    tone('sine', 160, 0.08, 0.18, { freqEnd: 90 }),
    tone('triangle', hz('G6'), 0.06, 0.008),
  ], { jitter: 0.1 }),
  // The Red Laser: a hum that gathers through an opening filter; a square-wave zap over a driven low body; a sizzle.
  cue('weapon.hammer.laser.charge', [
    tone('saw', 220, 0.16, 0.05, { attack: 0.1, freqEnd: 880, cutoff: 600, cutoffEnd: 3200, vibrato: [14, 18] }),
    tone('sine', hz('C5'), 0.16, 0.05, { attack: 0.1, freqEnd: hz('C6') }),
    noise(3400, 0.16, 0.035, { attack: 0.1, q: 1.2, freqEnd: 6800 }),
  ], { jitter: 0.03 }),
  cue('weapon.hammer.laser.fire', [
    tone('square', 1760, 0.26, 0.045, { freqEnd: 220, cutoff: 4200, cutoffEnd: 700 }),
    tone('sine', 120, 0.45, 0.38, { freqEnd: 50, attack: 0.004, drive: 0.3 }),
    noise(1800, 0.4, 0.17, { attack: 0.01, q: 0.8, freqEnd: 5200 }),
    tone('triangle', hz('G5'), 0.4, 0.04, { freqEnd: hz('G4') }),
    tone('sine', hz('C7'), 0.3, 0.015, { at: 0.02, freqEnd: hz('C6') }),
  ], { jitter: 0.03, duck: [4, 0.4], room: 0.18 }, 0.56),
  cue('weapon.hammer.laser.hit', [
    noise(4200, 0.1, 0.1, { attack: 0.004, q: 1.4, freqEnd: 1600 }),
    tone('sine', 200, 0.1, 0.22, { freqEnd: 90 }),
    tone('square', 1320, 0.05, 0.012, { freqEnd: 660, cutoff: 2400 }),
  ], { jitter: 0.1 }),
  ready('weapon.hammer.laser.ready', 'C6', 'G6'),
  denied('weapon.hammer.laser.denied', 130),

  // ── ♥ Heartwood Staff (E major): breath, wood and chimes
  cue('weapon.staff.swing', [
    tone('sine', hz('E5'), 0.14, 0.04, { attack: 0.02, freqEnd: hz('B5'), vibrato: [8, 12] }),
    noise(4200, 0.1, 0.05, { attack: 0.02, q: 1.2, freqEnd: 2400 }),
    tone('triangle', 520, 0.03, 0.03, { freqEnd: 420 }),
  ], { jitter: 0.06 }, 1.1),
  cue('weapon.staff.throw', [
    tone('sine', hz('E6'), 0.24, 0.05, { freqEnd: hz('B6'), vibrato: [10, 20] }),
    noise(2200, 0.22, 0.12, { attack: 0.01, q: 1, freqEnd: 5200 }),
    tone('triangle', hz('B6'), 0.16, 0.02, { at: 0.03, vibrato: [11, 16] }),
    tone('sine', 110, 0.14, 0.12, { freqEnd: 70 }),
  ], { jitter: 0.06 }),
  cue('weapon.staff.hit', [
    noise(5200, 0.012, 0.16, { q: 1.5 }),
    tone('sine', 220, 0.12, 0.28, { freqEnd: 110 }),
    tone('triangle', hz('E7'), 0.12, 0.035),
    tone('sine', hz('B6'), 0.26, 0.04, { at: 0.006, vibrato: [7, 12] }),
    tone('sine', hz('G#7'), 0.06, 0.012, { at: 0.03, repeat: { times: 3, every: 0.035 } }),
    noise(2600, 0.16, 0.06, { q: 1.2, freqEnd: 7000, at: 0.01 }),
  ], { jitter: 0.07, duck: [3, 0.15], room: 0.1 }),
  cue('weapon.staff.stick', [
    noise(3000, 0.06, 0.08, { q: 1.5, freqEnd: 1200 }),
    tone('triangle', 640, 0.03, 0.03, { freqEnd: 480 }),
    tone('sine', hz('E6'), 0.14, 0.022, { at: 0.01, freqEnd: hz('E5') }),
  ], { jitter: 0.1 }),
  cue('weapon.staff.fizzle', [
    noise(2400, 0.12, 0.05, { q: 1.2, freqEnd: 800 }),
    tone('sine', hz('B5'), 0.14, 0.02, { freqEnd: hz('E5') }),
  ], { jitter: 0.1 }),
  cue('weapon.staff.clang', [
    tone('square', 2100, 0.08, 0.03, { cutoff: 5000 }),
    tone('sine', hz('E7'), 0.28, 0.04),
    noise(6000, 0.12, 0.1, { q: 0.8, freqEnd: 3000 }),
  ], { jitter: 0.05, room: 0.1 }),
  // The lance bursts where it ends: a soft bright pop with a little low body.
  cue('weapon.staff.blast', [
    noise(3200, 0.08, 0.12, { q: 1.1, freqEnd: 900 }),
    tone('sine', 150, 0.14, 0.22, { freqEnd: 70 }),
    tone('triangle', hz('E6'), 0.14, 0.03, { at: 0.01, freqEnd: hz('B5') }),
    tone('sine', hz('B6'), 0.1, 0.012, { at: 0.03 }),
  ], { jitter: 0.08 }),
  cue('weapon.staff.blasthit', [noise(1400, 0.05, 0.08, { q: 1.2 }), tone('sine', hz('E6'), 0.06, 0.006)], { jitter: 0.1 }),
  // A heart healed: a warm E-major arpeggio climbing into a soft bell, with a breath of shimmer.
  cue('weapon.staff.ardor', [
    tone('triangle', hz('E5'), 0.6, 0.055, { attack: 0.03, hold: 0.1 }),
    tone('triangle', hz('G#5'), 0.6, 0.045, { at: 0.07, attack: 0.03, hold: 0.1 }),
    tone('triangle', hz('B5'), 0.7, 0.045, { at: 0.14, attack: 0.03, hold: 0.1 }),
    tone('sine', hz('E6'), 0.9, 0.04, { at: 0.21, vibrato: [5, 12] }),
    tone('sine', hz('B6'), 0.7, 0.012, { at: 0.24 }),
    noise(2400, 0.5, 0.03, { attack: 0.2, q: 2, freqEnd: 5000 }),
  ], { room: 0.3 }),
  // The Stun Grenade: a cork pop as it leaves, a wooden clink per bounce, a soft whump with a flash ring on the burst.
  cue('weapon.staff.grenade.throw', [
    tone('sine', 320, 0.12, 0.22, { freqEnd: 150 }),
    noise(1400, 0.16, 0.1, { attack: 0.02, q: 0.8, freqEnd: 3400 }),
    tone('triangle', hz('B5'), 0.12, 0.022, { at: 0.02, freqEnd: hz('E6') }),
  ], { jitter: 0.05 }),
  cue('weapon.staff.grenade.bounce', [
    tone('triangle', 1180, 0.08, 0.06, { freqEnd: 940 }),
    tone('sine', 300, 0.07, 0.14, { freqEnd: 160 }),
    noise(3400, 0.03, 0.05, { q: 2 }),
  ], { jitter: 0.12 }),
  cue('weapon.staff.grenade.burst', [
    tone('sine', 78, 0.5, 0.42, { freqEnd: 44, attack: 0.004, drive: 0.2 }),
    noise(700, 0.5, 0.18, { attack: 0.03, q: 0.7, freqEnd: 220 }),
    noise(3200, 0.55, 0.09, { attack: 0.06, q: 0.8, freqEnd: 7000, at: 0.02 }),
    tone('sine', hz('E5'), 0.7, 0.045, { at: 0.03, attack: 0.04, vibrato: [5, 10] }),
    tone('sine', hz('B5'), 0.7, 0.035, { at: 0.05, attack: 0.05, vibrato: [5, 10] }),
    tone('triangle', hz('E6'), 0.6, 0.022, { at: 0.07, attack: 0.05 }),
    tone('sine', 3520, 0.9, 0.008, { at: 0.05, attack: 0.03 }),
  ], { jitter: 0.03, duck: [4, 0.45], room: 0.28 }, 0.54),
  cue('weapon.staff.grenade.dud', [
    tone('sine', 120, 0.22, 0.24, { freqEnd: 60 }),
    noise(900, 0.24, 0.08, { attack: 0.02, q: 0.8, freqEnd: 300 }),
  ], { jitter: 0.04 }),
  ready('weapon.staff.grenade.ready', 'E6', 'B6'),
  denied('weapon.staff.grenade.denied', 165),

  // ── ♦ Diamondback Shotgun (D): a stylized blast, never a recording
  // Shouldered: a short leather-and-steel clack.
  cue('weapon.shotgun.swing', [
    noise(2600, 0.03, 0.06, { attack: 0.002, q: 2 }),
    tone('square', 700, 0.04, 0.02, { freqEnd: 500, cutoff: 1600 }),
  ], { jitter: 0.08 }),
  // The blast: "chk-POW": a square-wave pitch drop on a driven thump, a crystal sparkle, then the pump clicks (chk, chk).
  cue('weapon.shotgun.throw', [
    noise(6000, 0.02, 0.28, { attack: 0.001, q: 0.9 }),
    tone('square', 880, 0.14, 0.06, { freqEnd: 110, cutoff: 3200, cutoffEnd: 500 }),
    tone('sine', 120, 0.22, 0.42, { freqEnd: 42, attack: 0.002, drive: 0.4 }),
    noise(900, 0.2, 0.2, { filter: 'lowpass', attack: 0.003, freqEnd: 200 }),
    tone('sine', hz('D7'), 0.22, 0.016, { at: 0.03 }),
    tone('triangle', hz('A7'), 0.18, 0.01, { at: 0.05 }),
    tone('square', 660, 0.03, 0.03, { at: 0.24, cutoff: 2600 }),
    noise(3400, 0.025, 0.1, { at: 0.24, q: 2.2 }),
    tone('square', 880, 0.035, 0.035, { at: 0.4, cutoff: 2800 }),
    noise(2800, 0.03, 0.12, { at: 0.4, q: 2.2 }),
  ], { jitter: 0.04, duck: [4, 0.3], room: 0.12 }, 0.62),
  cue('weapon.shotgun.hit', [
    noise(4200, 0.02, 0.12, { q: 1.4 }),
    tone('sine', 190, 0.07, 0.18, { freqEnd: 100 }),
    tone('sine', hz('D7'), 0.05, 0.012),
  ], { jitter: 0.12 }),
  cue('weapon.shotgun.clang', [
    tone('square', 1760, 0.07, 0.03, { cutoff: 5200 }),
    tone('sine', hz('A7'), 0.18, 0.03),
    noise(5200, 0.1, 0.1, { q: 0.8, freqEnd: 2600 }),
  ], { jitter: 0.08 }),
  // A pellet in stone: a tiny cartoon ricochet ("pyew").
  cue('weapon.shotgun.stick', [
    noise(3600, 0.03, 0.05, { q: 1.6, freqEnd: 1400 }),
    tone('sine', 2400, 0.08, 0.014, { freqEnd: 3800, at: 0.01 }),
  ], { jitter: 0.15 }),
  cue('weapon.shotgun.fizzle', [noise(1800, 0.03, 0.02, { q: 1.2 })], { jitter: 0.15 }),
  // The Cannonball: a crackling fuse, a cartoon boom, a heavy plow, a burst of crystal shards.
  cue('weapon.shotgun.cannon.charge', [
    noise(5200, 0.14, 0.06, { attack: 0.01, q: 1.6, freqEnd: 7600 }),
    noise(7000, 0.012, 0.02, { filter: 'highpass', repeat: { times: 6, every: 0.025 } }),
    tone('saw', 180, 0.14, 0.035, { attack: 0.08, freqEnd: 420, cutoff: 1400 }),
  ], { jitter: 0.04 }),
  cue('weapon.shotgun.cannon.fire', [
    noise(5200, 0.03, 0.3, { attack: 0.001, q: 0.8 }),
    tone('sine', 72, 0.65, 0.55, { freqEnd: 28, attack: 0.002, drive: 0.45 }),
    tone('square', 440, 0.35, 0.05, { freqEnd: 55, cutoff: 2000, cutoffEnd: 300 }),
    noise(900, 0.5, 0.26, { attack: 0.004, q: 0.5, freqEnd: 160 }),
    noise(260, 0.9, 0.22, { filter: 'lowpass', freqEnd: 70, at: 0.03 }),
    tone('triangle', hz('D4'), 0.4, 0.03, { at: 0.02, freqEnd: hz('D3') }),
  ], { jitter: 0.03, duck: [7, 0.5], room: 0.32 }, 0.57),
  cue('weapon.shotgun.cannon.hit', [
    ...strike(90, [hz('D5'), hz('A5')], 1.4, { drive: 0.3, tail: 700 }),
    noise(300, 0.2, 0.2, { filter: 'lowpass', freqEnd: 100 }),
  ], { jitter: 0.06, duck: [5, 0.25], room: 0.12 }, 0.59),
  cue('weapon.shotgun.cannon.burst', [
    noise(4200, 0.04, 0.24, { attack: 0.001, q: 0.8 }),
    tone('sine', 60, 0.7, 0.55, { freqEnd: 26, attack: 0.002, drive: 0.4 }),
    noise(700, 0.6, 0.26, { attack: 0.005, q: 0.5, freqEnd: 140 }),
    tone('sine', hz('D7'), 0.4, 0.016, { at: 0.05 }),
    tone('sine', hz('F#7'), 0.35, 0.012, { at: 0.08 }),
    tone('triangle', hz('A7'), 0.3, 0.01, { at: 0.11 }),
    noise(5000, 0.02, 0.05, { q: 2, at: 0.18, repeat: { times: 4, every: 0.07 } }),
  ], { jitter: 0.04, duck: [6, 0.45], room: 0.3 }, 0.54),
  cue('weapon.shotgun.cannon.blasthit', [
    noise(1400, 0.05, 0.1, { q: 1.2, freqEnd: 600 }),
    tone('sine', 150, 0.09, 0.2, { freqEnd: 80 }),
  ], { jitter: 0.1 }),
  cue('weapon.shotgun.cannon.ready', [
    tone('square', 660, 0.03, 0.03, { cutoff: 2600 }),
    noise(3400, 0.025, 0.08, { q: 2.2 }),
    tone('square', 880, 0.035, 0.035, { at: 0.08, cutoff: 2800 }),
    noise(2800, 0.03, 0.08, { at: 0.08, q: 2.2 }),
    tone('sine', hz('A5'), 0.3, 0.035, { at: 0.14 }),
    tone('sine', hz('D6'), 0.26, 0.02, { at: 0.18 }),
  ], { jitter: 0.02 }, 0.8),
  denied('weapon.shotgun.cannon.denied', 147),

  // ── The Joker's Razor Deck (G): paper, card pings, a little showmanship
  cue('weapon.cards.swing', [
    noise(6200, 0.045, 0.07, { attack: 0.004, q: 1.4, freqEnd: 3600 }),
  ], { jitter: 0.12 }),
  cue('weapon.cards.throw', [
    noise(7400, 0.06, 0.1, { attack: 0.003, q: 1.6, freqEnd: 3000 }),
    tone('sine', 1900, 0.05, 0.014, { freqEnd: 2900 }),
    tone('sine', 420, 0.05, 0.045, { freqEnd: 260 }),
  ], { jitter: 0.1 }),
  cue('weapon.cards.hit', [
    noise(8200, 0.014, 0.13, { q: 1.6 }),
    tone('sine', 360, 0.06, 0.17, { freqEnd: 200 }),
    tone('sine', hz('G7'), 0.14, 0.026, { vibrato: [11, 24] }),
    tone('triangle', hz('D7'), 0.08, 0.012, { at: 0.004 }),
    noise(4600, 0.07, 0.07, { q: 1, freqEnd: 2000, at: 0.005 }),
  ], { jitter: 0.1 }),
  cue('weapon.cards.stick', [noise(3400, 0.035, 0.08, { q: 2 }), tone('triangle', 900, 0.04, 0.03, { freqEnd: 600 })], { jitter: 0.14 }),
  cue('weapon.cards.fizzle', [noise(5200, 0.025, 0.02, { q: 1.4, freqEnd: 2400, repeat: { times: 3, every: 0.022 } })], { jitter: 0.12 }),
  cue('weapon.cards.clang', [
    tone('square', 2400, 0.07, 0.035, { cutoff: 6000 }),
    tone('sine', hz('D7'), 0.16, 0.02),
    noise(7000, 0.1, 0.1, { q: 1, freqEnd: 4000 }),
  ], { jitter: 0.06 }),
  // The Trump Card: lifted with a riffle and a shimmer; each stage a "ta-da" chime over a deeper whump; the throw whips
  // harder each stage; it slices through what it meets; the burst grows from a paper pop to a confetti boom.
  cue('weapon.cards.trump.charge', [
    noise(3000, 0.02, 0.05, { q: 1.4, repeat: { times: 8, every: 0.025 } }),
    noise(6400, 0.25, 0.04, { attack: 0.08, q: 1.2, freqEnd: 8200 }),
    tone('sine', hz('D5'), 0.25, 0.028, { attack: 0.05, freqEnd: hz('G5') }),
  ], { jitter: 0.03 }),
  cue('weapon.cards.trump.stage2', [
    tone('sine', 150, 0.22, 0.28, { freqEnd: 80 }),
    noise(3000, 0.18, 0.09, { q: 0.8, freqEnd: 7000 }),
    tone('sine', hz('G6'), 0.5, 0.045, { at: 0.01 }),
    tone('sine', hz('D7'), 0.45, 0.032, { at: 0.06 }),
  ], { jitter: 0.02, room: 0.15 }),
  cue('weapon.cards.trump.stage3', [
    tone('sine', 95, 0.45, 0.45, { freqEnd: 40, drive: 0.2 }),
    noise(2200, 0.3, 0.14, { q: 0.7, freqEnd: 8000 }),
    tone('sine', hz('G6'), 0.8, 0.045, { at: 0.01 }),
    tone('sine', hz('B6'), 0.75, 0.036, { at: 0.05 }),
    tone('sine', hz('D7'), 0.7, 0.032, { at: 0.09 }),
    tone('saw', hz('G4'), 0.4, 0.03, { at: 0.01, attack: 0.012, hold: 0.08, cutoff: 3000, cutoffEnd: 500 }),
    tone('saw', hz('D5'), 0.4, 0.022, { at: 0.01, attack: 0.012, hold: 0.08, cutoff: 2400, cutoffEnd: 450, detune: 8 }),
  ], { jitter: 0.02, duck: [3, 0.4], room: 0.2 }, 0.53),
  cue('weapon.cards.trump.throw1', [
    noise(7000, 0.08, 0.12, { attack: 0.003, q: 1.4, freqEnd: 3000 }),
    tone('sine', 380, 0.06, 0.08, { freqEnd: 220 }),
  ], { jitter: 0.06 }),
  cue('weapon.cards.trump.throw2', [
    noise(6200, 0.14, 0.17, { attack: 0.003, q: 1.1, freqEnd: 1800 }),
    tone('sine', 260, 0.1, 0.19, { freqEnd: 120 }),
    tone('sine', hz('G6'), 0.12, 0.012, { at: 0.02, freqEnd: hz('D6') }),
  ], { jitter: 0.05 }),
  cue('weapon.cards.trump.throw3', [
    noise(5200, 0.22, 0.22, { attack: 0.003, q: 0.9, freqEnd: 900 }),
    tone('sine', 140, 0.2, 0.36, { freqEnd: 60, drive: 0.15 }),
    tone('sine', hz('G6'), 0.3, 0.028, { at: 0.02, freqEnd: hz('D6') }),
  ], { jitter: 0.04, duck: [3, 0.3] }, 0.62),
  cue('weapon.cards.trump.hit', [
    noise(8200, 0.016, 0.17, { q: 1.6 }),
    tone('sine', 240, 0.1, 0.28, { freqEnd: 120 }),
    tone('sine', hz('G7'), 0.18, 0.03, { vibrato: [11, 24] }),
    noise(4200, 0.1, 0.09, { q: 1, freqEnd: 1600, at: 0.005 }),
  ], { jitter: 0.08 }),
  cue('weapon.cards.trump.blasthit', [noise(1600, 0.05, 0.1, { q: 1.2, freqEnd: 700 }), tone('sine', 170, 0.08, 0.18, { freqEnd: 90 })], { jitter: 0.1 }),
  cue('weapon.cards.trump.burst1', [
    noise(5200, 0.06, 0.15, { attack: 0.001, q: 0.9, freqEnd: 2200 }),
    tone('sine', 160, 0.14, 0.24, { freqEnd: 80 }),
    noise(6000, 0.02, 0.03, { q: 2, at: 0.05, repeat: { times: 2, every: 0.05 } }),
  ], { jitter: 0.05 }),
  cue('weapon.cards.trump.burst2', [
    noise(4600, 0.04, 0.19, { attack: 0.001, q: 0.8 }),
    tone('sine', 95, 0.35, 0.42, { freqEnd: 40, drive: 0.2 }),
    noise(1200, 0.3, 0.16, { q: 0.6, freqEnd: 300 }),
    noise(6000, 0.03, 0.04, { q: 2, at: 0.1, repeat: { times: 4, every: 0.05 } }),
    tone('sine', hz('D7'), 0.3, 0.014, { at: 0.04 }),
  ], { jitter: 0.04, duck: [4, 0.3], room: 0.15 }, 0.56),
  cue('weapon.cards.trump.burst3', [
    noise(4200, 0.04, 0.26, { attack: 0.001, q: 0.8 }),
    tone('sine', 62, 0.8, 0.6, { freqEnd: 26, attack: 0.002, drive: 0.35 }),
    noise(800, 0.7, 0.26, { attack: 0.005, q: 0.5, freqEnd: 150 }),
    tone('sine', hz('G6'), 0.9, 0.038, { at: 0.03 }),
    tone('sine', hz('B6'), 0.85, 0.03, { at: 0.06 }),
    tone('sine', hz('D7'), 0.8, 0.026, { at: 0.09 }),
    noise(6000, 0.03, 0.05, { q: 2, at: 0.15, repeat: { times: 7, every: 0.055 } }),
  ], { jitter: 0.03, duck: [7, 0.6], room: 0.3 }, 0.65),
  cue('weapon.cards.trump.drop', [
    noise(3000, 0.03, 0.04, { q: 1.2, repeat: { times: 4, every: 0.045 } }),
    tone('triangle', 300, 0.12, 0.05, { freqEnd: 150 }),
  ], { jitter: 0.05 }),
  ready('weapon.cards.trump.ready', 'G6', 'D7'),
  denied('weapon.cards.trump.denied', 196),
];
