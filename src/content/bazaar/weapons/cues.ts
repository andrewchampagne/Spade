/**
 * The bazaar weapons' cues (DESIGN_BIBLE §16.3 `weapon`; the user, 2026-12-08: the Hammer, the Heartwood Staff and the
 * Razor Deck; 2026-12-11: the Diamondback Shotgun). Ids `weapon.<id>.<event>`, falling back by family (`weapon.hammer.swing.up` → `weapon.hammer.swing`). A
 * hit layers a click, a body thump, a ring and a noise tail (Hollow Knight weight), each weapon in its own register:
 * - Hammer (♣): a short airy heave as the head comes over, a deep iron-and-glass thud on a hit, and the blast, a
 *   low ground thump with a gritty tail and a small bronze ring; the blast's 1-damage tick is a light knock;
 * - Staff (♥): a soft rising chirp per cast, the missile leaving with a glassy whoosh, a bright green pop on a hit and a
 *   fizz in stone; the grenade: a hollow toss, a soft metal clink per bounce, a low swelling whump and airy shimmer
 *   on the burst (no hard transients: it is a stun, not an explosion);
 * - Shotgun (♦): a hard, short blast (a crack, a chest-deep thump, a gritty tail) and the pump's two clacks after it; a
 *   pellet's hit is a small dry thwack; the Cannonball: a fuse hiss, a cannon's boom with a long rumble, a heavy
 *   thud on each enemy it plows through, and a deep burst with falling grit;
 * - Razor Deck (the Joker's): a dry flick per card, a paper-thin slice and a small steel ping on a hit, a thwip into stone.
 * The sim emits `weapon.<id>.swing|throw|hit|clang|blast|blasthit|stick|fizzle` and the grenade's own. Pure data.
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
  // ── ♣ Lantern Hammer
  cue('weapon.hammer.swing', [
    noise(900, 0.2, 0.22, { attack: 0.03, q: 0.7, freqEnd: 240 }),
    tone('sine', 150, 0.2, 0.1, { attack: 0.03, freqEnd: 80 }),
    tone('triangle', hz('A4'), 0.16, 0.025, { attack: 0.02, freqEnd: hz('A3') }),
  ], { jitter: 0.05 }),
  cue('weapon.hammer.hit', [
    ...impact(100, hz('E5'), 1.3, 900),
    tone('sine', hz('B6'), 0.3, 0.025, { at: 0.01 }),
  ], { jitter: 0.05, duck: [6, 0.25] }),
  cue('weapon.hammer.clang', [
    tone('square', 880, 0.2, 0.05),
    noise(3000, 0.24, 0.16, { q: 0.8, freqEnd: 1200 }),
    tone('sine', 1480, 0.4, 0.06),
    noise(240, 0.2, 0.25, { filter: 'lowpass' }),
  ], { jitter: 0.05 }),
  // The head lands: a deep thump, a gritty fall of dust and a small bronze ring (kept soft: no hard top end).
  cue('weapon.hammer.blast', [
    tone('sine', 62, 0.4, 0.62, { freqEnd: 34, attack: 0.002 }),
    noise(260, 0.38, 0.3, { filter: 'lowpass', freqEnd: 110 }),
    noise(2400, 0.07, 0.08, { q: 1.1, at: 0.01, freqEnd: 900 }),
    tone('triangle', hz('C5'), 0.5, 0.035, { at: 0.01, vibrato: [6, 10] }),
    tone('sine', hz('G5'), 0.45, 0.02, { at: 0.02 }),
  ], { jitter: 0.04, duck: [5, 0.4] }),
  cue('weapon.hammer.blasthit', [
    noise(1400, 0.05, 0.1, { q: 1.2, freqEnd: 600 }),
    tone('sine', 160, 0.08, 0.18, { freqEnd: 90 }),
  ], { jitter: 0.1 }),

  // The Red Laser: a rising whine as the head charges, a bright zap with a low body when it fires (no hard click),
  // a small sizzle on a hit.
  cue('weapon.hammer.laser.charge', [
    tone('saw', 220, 0.16, 0.05, { attack: 0.1, freqEnd: 880, cutoff: 2200 }),
    tone('sine', hz('A4'), 0.16, 0.06, { attack: 0.1, freqEnd: hz('A5') }),
    noise(3400, 0.16, 0.04, { attack: 0.1, q: 1.2, freqEnd: 6200 }),
  ], { jitter: 0.03 }),
  cue('weapon.hammer.laser.fire', [
    tone('sine', 120, 0.45, 0.5, { freqEnd: 52, attack: 0.004 }),
    noise(1800, 0.4, 0.2, { attack: 0.01, q: 0.8, freqEnd: 5200 }),
    tone('triangle', hz('E5'), 0.4, 0.05, { freqEnd: hz('E4') }),
    tone('sine', hz('B6'), 0.35, 0.025, { at: 0.02, freqEnd: hz('B5') }),
  ], { jitter: 0.03, duck: [4, 0.4] }),
  cue('weapon.hammer.laser.hit', [
    noise(4200, 0.1, 0.1, { attack: 0.004, q: 1.4, freqEnd: 1600 }),
    tone('sine', 200, 0.1, 0.22, { freqEnd: 90 }),
  ], { jitter: 0.1 }),
  cue('weapon.hammer.laser.ready', [tone('sine', hz('E6'), 0.3, 0.04), tone('sine', hz('B6'), 0.28, 0.03, { at: 0.07 })], { jitter: 0.02 }),
  cue('weapon.hammer.laser.denied', [tone('triangle', 150, 0.1, 0.22, { freqEnd: 90 }), noise(1200, 0.06, 0.08, { q: 1.2 })], { jitter: 0.03 }),

  // ── ♥ Heartwood Staff
  cue('weapon.staff.swing', [
    tone('sine', hz('E5'), 0.14, 0.04, { attack: 0.02, freqEnd: hz('B5'), vibrato: [8, 10] }),
    noise(4200, 0.1, 0.05, { attack: 0.02, q: 1.2, freqEnd: 2400 }),
  ], { jitter: 0.06 }),
  cue('weapon.staff.throw', [
    noise(2200, 0.22, 0.14, { attack: 0.01, q: 1, freqEnd: 5200 }),
    tone('sine', hz('E5'), 0.2, 0.06, { freqEnd: hz('E6') }),
    tone('triangle', hz('B6'), 0.16, 0.025, { at: 0.02, vibrato: [10, 14] }),
    tone('sine', 110, 0.14, 0.12, { freqEnd: 70 }),
  ], { jitter: 0.06 }),
  cue('weapon.staff.hit', [
    noise(5200, 0.012, 0.16, { q: 1.5 }),
    tone('sine', 220, 0.12, 0.3, { freqEnd: 110 }),
    tone('sine', hz('A6'), 0.24, 0.05, { vibrato: [7, 12] }),
    tone('triangle', hz('E7'), 0.2, 0.03, { at: 0.01 }),
    noise(2600, 0.16, 0.07, { q: 1.2, freqEnd: 7000, at: 0.01 }),
  ], { jitter: 0.07, duck: [3, 0.15] }),
  cue('weapon.staff.stick', [noise(3000, 0.07, 0.08, { q: 1.5, freqEnd: 1200 }), tone('sine', hz('E6'), 0.12, 0.025, { freqEnd: hz('E5') })], { jitter: 0.1 }),
  cue('weapon.staff.fizzle', [noise(2400, 0.12, 0.05, { q: 1.2, freqEnd: 800 }), tone('sine', hz('B5'), 0.12, 0.02, { freqEnd: hz('B4') })], { jitter: 0.1 }),
  cue('weapon.staff.clang', [tone('square', 2100, 0.1, 0.04), noise(6000, 0.14, 0.12, { q: 0.8, freqEnd: 3000 }), tone('sine', 3520, 0.2, 0.04)], { jitter: 0.05 }),
  // The lance bursts where it ends: a soft bright pop with a little low body (2026-12-09).
  cue('weapon.staff.blast', [
    noise(3200, 0.08, 0.12, { q: 1.1, freqEnd: 900 }),
    tone('sine', 150, 0.14, 0.22, { freqEnd: 70 }),
    tone('triangle', hz('E6'), 0.14, 0.03, { at: 0.01, freqEnd: hz('E5') }),
  ], { jitter: 0.08 }),
  cue('weapon.staff.blasthit', [noise(1400, 0.05, 0.08, { q: 1.2 })], { jitter: 0.1 }),
  cue('weapon.staff.ardor', [
    tone('triangle', hz('C5'), 0.6, 0.06, { attack: 0.03, hold: 0.1 }),
    tone('triangle', hz('E5'), 0.6, 0.05, { at: 0.07, attack: 0.03, hold: 0.1 }),
    tone('triangle', hz('G5'), 0.7, 0.05, { at: 0.14, attack: 0.03, hold: 0.1 }),
    tone('sine', hz('C6'), 0.9, 0.04, { at: 0.21, vibrato: [5, 12] }),
    noise(2400, 0.5, 0.03, { attack: 0.2, q: 2, freqEnd: 5000 }),
  ]),
  // The Stun Grenade: tossed with a hollow pop, a soft clink per bounce, and a burst that is a swell, not a bang.
  cue('weapon.staff.grenade.throw', [
    noise(1400, 0.16, 0.12, { attack: 0.02, q: 0.8, freqEnd: 3400 }),
    tone('sine', 200, 0.16, 0.2, { freqEnd: 110 }),
    tone('triangle', hz('G5'), 0.14, 0.025, { at: 0.02, freqEnd: hz('D6') }),
  ], { jitter: 0.05 }),
  cue('weapon.staff.grenade.bounce', [
    tone('triangle', 1180, 0.1, 0.06, { freqEnd: 900 }),
    tone('sine', 300, 0.08, 0.14, { freqEnd: 160 }),
    noise(3400, 0.04, 0.05, { q: 2 }),
  ], { jitter: 0.1 }),
  cue('weapon.staff.grenade.burst', [
    tone('sine', 78, 0.5, 0.5, { freqEnd: 44, attack: 0.004 }),
    noise(700, 0.5, 0.2, { attack: 0.03, q: 0.7, freqEnd: 220 }),
    noise(3200, 0.55, 0.1, { attack: 0.06, q: 0.8, freqEnd: 7000, at: 0.02 }),
    tone('sine', hz('E5'), 0.7, 0.05, { at: 0.03, attack: 0.04, vibrato: [5, 8] }),
    tone('sine', hz('B5'), 0.7, 0.04, { at: 0.05, attack: 0.05, vibrato: [5, 8] }),
    tone('triangle', hz('E6'), 0.6, 0.025, { at: 0.07, attack: 0.05 }),
  ], { jitter: 0.03, duck: [4, 0.45] }),
  cue('weapon.staff.grenade.dud', [
    tone('sine', 120, 0.22, 0.24, { freqEnd: 60 }),
    noise(900, 0.24, 0.08, { attack: 0.02, q: 0.8, freqEnd: 300 }),
  ], { jitter: 0.04 }),
  cue('weapon.staff.grenade.ready', [
    tone('sine', hz('E6'), 0.3, 0.04),
    tone('sine', hz('B6'), 0.28, 0.03, { at: 0.07 }),
  ], { jitter: 0.02 }),
  cue('weapon.staff.grenade.denied', [
    tone('triangle', 150, 0.1, 0.22, { freqEnd: 90 }),
    noise(1200, 0.06, 0.08, { q: 1.2 }),
  ], { jitter: 0.03 }),

  // ── ♦ Diamondback Shotgun
  // Shouldered: a short leather-and-steel clack.
  cue('weapon.shotgun.swing', [
    noise(2600, 0.03, 0.06, { attack: 0.002, q: 2 }),
    tone('triangle', 700, 0.04, 0.03, { freqEnd: 500 }),
  ], { jitter: 0.08 }),
  // The blast: a bright crack, a chest-deep thump, a gritty tail; then the pump racks back and forward (chk, chk).
  cue('weapon.shotgun.throw', [
    noise(6800, 0.02, 0.32, { attack: 0.001, q: 0.9 }),
    tone('sine', 118, 0.22, 0.6, { freqEnd: 42, attack: 0.002 }),
    noise(1500, 0.3, 0.28, { attack: 0.003, q: 0.6, freqEnd: 260 }),
    noise(420, 0.28, 0.22, { filter: 'lowpass', freqEnd: 140 }),
    tone('square', 240, 0.05, 0.05, { freqEnd: 120, cutoff: 1200 }),
    noise(3400, 0.035, 0.12, { at: 0.22, q: 2.2, freqEnd: 2400 }),
    tone('triangle', 520, 0.04, 0.05, { at: 0.22, freqEnd: 380 }),
    noise(2800, 0.04, 0.14, { at: 0.55, q: 2.2, freqEnd: 1800 }),
    tone('triangle', 420, 0.05, 0.06, { at: 0.55, freqEnd: 300 }),
  ], { jitter: 0.04, duck: [4, 0.3] }),
  cue('weapon.shotgun.hit', [
    noise(4200, 0.02, 0.12, { q: 1.4 }),
    tone('sine', 190, 0.07, 0.18, { freqEnd: 100 }),
  ], { jitter: 0.12 }),
  cue('weapon.shotgun.clang', [tone('square', 1760, 0.08, 0.035), noise(5200, 0.1, 0.1, { q: 0.8, freqEnd: 2600 }), tone('sine', 2960, 0.16, 0.03)], { jitter: 0.08 }),
  // A pellet in stone: a short ricochet whine.
  cue('weapon.shotgun.stick', [noise(3600, 0.04, 0.05, { q: 1.6, freqEnd: 1400 }), tone('sine', 2400, 0.09, 0.012, { freqEnd: 3400 })], { jitter: 0.15 }),
  cue('weapon.shotgun.fizzle', [noise(1800, 0.03, 0.02, { q: 1.2 })], { jitter: 0.15 }),
  // The Cannonball: the fuse, the boom, the plow, the burst.
  cue('weapon.shotgun.cannon.charge', [
    noise(5200, 0.14, 0.09, { attack: 0.01, q: 1.6, freqEnd: 7600 }),
    tone('saw', 180, 0.14, 0.04, { attack: 0.08, freqEnd: 420, cutoff: 1400 }),
  ], { jitter: 0.03 }),
  cue('weapon.shotgun.cannon.fire', [
    noise(5200, 0.03, 0.34, { attack: 0.001, q: 0.8 }),
    tone('sine', 72, 0.65, 0.75, { freqEnd: 30, attack: 0.002 }),
    tone('sine', 144, 0.3, 0.32, { freqEnd: 60, attack: 0.002 }),
    noise(900, 0.55, 0.3, { attack: 0.004, q: 0.5, freqEnd: 160 }),
    noise(260, 0.9, 0.24, { filter: 'lowpass', freqEnd: 70, at: 0.03 }),
    tone('triangle', hz('D4'), 0.4, 0.03, { at: 0.02, freqEnd: hz('D3') }),
  ], { jitter: 0.03, duck: [7, 0.5] }),
  cue('weapon.shotgun.cannon.hit', [
    ...impact(90, hz('C5'), 1.4, 700),
    noise(300, 0.2, 0.2, { filter: 'lowpass', freqEnd: 100 }),
  ], { jitter: 0.06, duck: [5, 0.25] }),
  cue('weapon.shotgun.cannon.burst', [
    noise(4200, 0.04, 0.26, { attack: 0.001, q: 0.8 }),
    tone('sine', 60, 0.7, 0.7, { freqEnd: 28, attack: 0.002 }),
    noise(700, 0.6, 0.3, { attack: 0.005, q: 0.5, freqEnd: 140 }),
    noise(2200, 0.5, 0.08, { attack: 0.05, q: 0.9, freqEnd: 600, at: 0.08 }),
    noise(5000, 0.02, 0.05, { q: 2, at: 0.18, repeat: { times: 4, every: 0.07 } }),
  ], { jitter: 0.04, duck: [6, 0.45] }),
  cue('weapon.shotgun.cannon.blasthit', [
    noise(1400, 0.05, 0.1, { q: 1.2, freqEnd: 600 }),
    tone('sine', 150, 0.09, 0.2, { freqEnd: 80 }),
  ], { jitter: 0.1 }),
  cue('weapon.shotgun.cannon.ready', [
    tone('triangle', 520, 0.05, 0.05, { freqEnd: 380 }),
    noise(3000, 0.04, 0.08, { q: 2.2, at: 0.06 }),
    tone('sine', hz('A5'), 0.28, 0.035, { at: 0.1 }),
  ], { jitter: 0.02 }),
  cue('weapon.shotgun.cannon.denied', [tone('triangle', 150, 0.1, 0.22, { freqEnd: 90 }), noise(1200, 0.06, 0.08, { q: 1.2 })], { jitter: 0.03 }),

  // ── The Joker's Razor Deck
  cue('weapon.cards.swing', [
    noise(6200, 0.045, 0.07, { attack: 0.004, q: 1.4, freqEnd: 3600 }),
  ], { jitter: 0.12 }),
  cue('weapon.cards.throw', [
    noise(7400, 0.07, 0.11, { attack: 0.003, q: 1.6, freqEnd: 3000 }),
    tone('sine', 1900, 0.05, 0.015, { freqEnd: 2900 }),
    tone('sine', 420, 0.05, 0.05, { freqEnd: 260 }),
  ], { jitter: 0.1 }),
  cue('weapon.cards.hit', [
    noise(8200, 0.014, 0.14, { q: 1.6 }),
    tone('sine', 360, 0.06, 0.18, { freqEnd: 200 }),
    tone('sine', hz('E7'), 0.14, 0.03, { vibrato: [11, 24] }),
    noise(4600, 0.07, 0.07, { q: 1, freqEnd: 2000, at: 0.005 }),
  ], { jitter: 0.1 }),
  cue('weapon.cards.stick', [noise(3400, 0.035, 0.08, { q: 2 }), tone('triangle', 900, 0.04, 0.03, { freqEnd: 600 })], { jitter: 0.14 }),
  cue('weapon.cards.fizzle', [noise(5200, 0.05, 0.03, { q: 1.4, freqEnd: 2400 })], { jitter: 0.12 }),
  cue('weapon.cards.clang', [tone('square', 2400, 0.08, 0.04), noise(7000, 0.1, 0.1, { q: 1, freqEnd: 4000 })], { jitter: 0.06 }),
  // The Trump Card (2026-12-11): lifted with a shimmer; each stage pops with a brighter chime over a deeper whump; the
  // throw whips harder each stage; it slices through what it meets; the burst grows from a paper pop to a boom.
  cue('weapon.cards.trump.charge', [
    noise(6400, 0.25, 0.05, { attack: 0.08, q: 1.2, freqEnd: 8200 }),
    tone('sine', 660, 0.25, 0.03, { attack: 0.05, freqEnd: 990 }),
  ], { jitter: 0.03 }),
  cue('weapon.cards.trump.stage2', [
    tone('sine', 150, 0.22, 0.3, { freqEnd: 80 }),
    noise(3000, 0.18, 0.1, { q: 0.8, freqEnd: 7000 }),
    tone('sine', hz('E6'), 0.5, 0.05, { at: 0.01 }),
    tone('sine', hz('B6'), 0.45, 0.035, { at: 0.05 }),
  ], { jitter: 0.02 }),
  cue('weapon.cards.trump.stage3', [
    tone('sine', 95, 0.45, 0.5, { freqEnd: 40 }),
    noise(2200, 0.3, 0.16, { q: 0.7, freqEnd: 8000 }),
    tone('sine', hz('E6'), 0.8, 0.05, { at: 0.01 }),
    tone('sine', hz('G#6'), 0.75, 0.04, { at: 0.05 }),
    tone('sine', hz('B6'), 0.7, 0.035, { at: 0.09 }),
    tone('triangle', hz('E4'), 0.6, 0.05, { at: 0.01, vibrato: [6, 12] }),
  ], { jitter: 0.02, duck: [3, 0.4] }),
  cue('weapon.cards.trump.throw1', [
    noise(7000, 0.08, 0.12, { attack: 0.003, q: 1.4, freqEnd: 3000 }),
    tone('sine', 380, 0.06, 0.08, { freqEnd: 220 }),
  ], { jitter: 0.06 }),
  cue('weapon.cards.trump.throw2', [
    noise(6200, 0.14, 0.18, { attack: 0.003, q: 1.1, freqEnd: 1800 }),
    tone('sine', 260, 0.1, 0.2, { freqEnd: 120 }),
  ], { jitter: 0.05 }),
  cue('weapon.cards.trump.throw3', [
    noise(5200, 0.22, 0.24, { attack: 0.003, q: 0.9, freqEnd: 900 }),
    tone('sine', 140, 0.2, 0.4, { freqEnd: 60 }),
    tone('sine', hz('E6'), 0.3, 0.03, { at: 0.02, freqEnd: hz('B5') }),
  ], { jitter: 0.04, duck: [3, 0.3] }),
  cue('weapon.cards.trump.hit', [
    noise(8200, 0.016, 0.18, { q: 1.6 }),
    tone('sine', 240, 0.1, 0.3, { freqEnd: 120 }),
    tone('sine', hz('E7'), 0.18, 0.035, { vibrato: [11, 24] }),
    noise(4200, 0.1, 0.1, { q: 1, freqEnd: 1600, at: 0.005 }),
  ], { jitter: 0.08 }),
  cue('weapon.cards.trump.blasthit', [noise(1600, 0.05, 0.1, { q: 1.2, freqEnd: 700 }), tone('sine', 170, 0.08, 0.18, { freqEnd: 90 })], { jitter: 0.1 }),
  cue('weapon.cards.trump.burst1', [
    noise(5200, 0.06, 0.16, { attack: 0.001, q: 0.9, freqEnd: 2200 }),
    tone('sine', 160, 0.14, 0.25, { freqEnd: 80 }),
  ], { jitter: 0.05 }),
  cue('weapon.cards.trump.burst2', [
    noise(4600, 0.04, 0.2, { attack: 0.001, q: 0.8 }),
    tone('sine', 95, 0.35, 0.5, { freqEnd: 40 }),
    noise(1200, 0.3, 0.18, { q: 0.6, freqEnd: 300 }),
    noise(6000, 0.03, 0.04, { q: 2, at: 0.1, repeat: { times: 3, every: 0.06 } }),
  ], { jitter: 0.04, duck: [4, 0.3] }),
  cue('weapon.cards.trump.burst3', [
    noise(4200, 0.04, 0.28, { attack: 0.001, q: 0.8 }),
    tone('sine', 62, 0.8, 0.8, { freqEnd: 26, attack: 0.002 }),
    noise(800, 0.7, 0.3, { attack: 0.005, q: 0.5, freqEnd: 150 }),
    tone('sine', hz('E6'), 0.9, 0.04, { at: 0.03 }),
    tone('sine', hz('B6'), 0.8, 0.03, { at: 0.06 }),
    noise(6000, 0.03, 0.05, { q: 2, at: 0.15, repeat: { times: 6, every: 0.06 } }),
  ], { jitter: 0.03, duck: [7, 0.6] }),
  cue('weapon.cards.trump.drop', [noise(3000, 0.2, 0.06, { q: 1, freqEnd: 900 }), tone('triangle', 300, 0.12, 0.05, { freqEnd: 150 })], { jitter: 0.05 }),
  cue('weapon.cards.trump.ready', [tone('sine', hz('E6'), 0.3, 0.04), tone('sine', hz('B6'), 0.28, 0.03, { at: 0.07 })], { jitter: 0.02 }),
  cue('weapon.cards.trump.denied', [tone('triangle', 150, 0.1, 0.22, { freqEnd: 90 }), noise(1200, 0.06, 0.08, { q: 1.2 })], { jitter: 0.03 }),
];
