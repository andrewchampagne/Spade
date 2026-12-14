/**
 * The slice's sound effects (DESIGN_BIBLE §16.3; ARCHITECTURE §9): synth recipes the engine plays as layered
 * oscillators and filtered noise. UIAUDIO owns these domains in Phase 3 and may override any id; an audio file
 * `assets/<pack>/audio/<cueId>.ogg` replaces a recipe of the same id. `table.*` is the demo's card set
 * (C:\dev\Spade\src\audio\sfx.ts) as data. Levels were set from offline renders through the buses at default
 * volumes (P2-T14, worst of 4 seeds): movement and UI peak −18 to −30 dBFS, hits ≈ −9, big moments −5 to −8. Pure data.
 */
import type { CueDef, CueLayer } from '../../schema/index.ts';

type Wave = CueLayer['wave'];
type Opt = Partial<Omit<CueLayer, 'wave' | 'freq' | 'decay' | 'gain'>>;

const SEMI: Readonly<Record<string, number>> = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
/** Note name → Hz ('A4' = 440). */
const hz = (n: string): number => {
  const m = /^([A-G])([#b]?)(\d)$/.exec(n);
  if (!m) throw new Error(`bad note ${n}`);
  const s = SEMI[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) - 4) * 12;
  return 440 * 2 ** (s / 12);
};

/** A tone layer (attack 4 ms unless given). */
const tone = (wave: Wave, freq: number, decay: number, gain: number, o: Opt = {}): CueLayer => ({ wave, freq, attack: 0.004, decay, gain, ...o });
/** A filtered-noise layer: `freq` is the filter frequency (bandpass unless `filter` says otherwise). */
const noise = (freq: number, decay: number, gain: number, o: Opt = {}): CueLayer => ({ wave: 'noise', freq, attack: 0.002, decay, gain, ...o });
/** A cue; `trim` scales every layer's gain (levels set from offline renders, P2-T14). */
const cue = (id: string, layers: readonly CueLayer[], o: Partial<Omit<CueDef, 'id' | 'layers'>> = {}, trim = 1): CueDef => ({
  id, bus: id.startsWith('ui.') ? 'ui' : 'sfx',
  layers: trim === 1 ? layers : layers.map((l) => ({ ...l, gain: Math.min(1, Math.round(l.gain * trim * 1000) / 1000) })), ...o,
});
/** Table cues: the demo's recipes, +3 dB so they sit over the table song. */
const T = 1.4;
/** ≈ −5 dB: the hit, kill and hurt stacks measured hot against the ♣ theme in level play (P2-T14 hook-up). */
const HOT = 0.56;
/** The same recipe under another id (sim event names that differ from the bible's). */
const alias = (id: string, of: CueDef): CueDef => ({ ...of, id });

/** Bells struck one after another. */
const bells = (notes: readonly string[], at: number, step: number, decay: number, gain: number): CueLayer[] =>
  notes.map((n, i) => tone('sine', hz(n), decay, gain, { at: at + i * step, attack: 0.002 }));

/** A choir "aah": per note two detuned saws through vowel formants (≈ 800 and 1150 Hz) plus a soft fundamental. */
const choir = (notes: readonly string[], at: number, attack: number, hold: number, decay: number, gain: number): CueLayer[] =>
  notes.flatMap((n) => {
    const f = hz(n);
    const env = { at, attack, hold };
    return [
      tone('saw', f, decay, gain, { ...env, detune: -7, vibrato: [5.1, 14], filter: 'bandpass', cutoff: 800, q: 1.4 }),
      tone('saw', f, decay, gain * 0.8, { ...env, detune: 8, vibrato: [4.6, 12], filter: 'bandpass', cutoff: 1150, q: 2 }),
      tone('triangle', f, decay, gain * 0.35, { ...env, vibrato: [5, 9] }),
    ];
  });

/** A brass chord: saws whose lowpass closes from bright to warm (the Hades punch). */
const brass = (notes: readonly string[], at: number, hold: number, decay: number, gain: number, bright = 3200): CueLayer[] =>
  notes.flatMap((n) => [
    tone('saw', hz(n), decay, gain, { at, attack: 0.012, hold, cutoff: bright, cutoffEnd: 500, q: 1.2 }),
    tone('saw', hz(n), decay, gain * 0.6, { at, attack: 0.02, hold, detune: 9, cutoff: bright * 0.7, cutoffEnd: 400 }),
  ]);

/**
 * The Edge's hit (BIBLE §16.3's slash-hit stack; P4-SFX: stylized, never literal): a click, a driven thump, a ring tuned to A (A6, E7, a soft A7) and a
 * short tail; `k` scales its weight.
 */
const edgeHit = (k: number): CueLayer[] => [
  noise(6500, 0.012, 0.32 * k, { filter: 'highpass', q: 0.7 }),
  tone('sine', 165, 0.15 * k, 0.5 * k, { freqEnd: 46, attack: 0.002, drive: 0.25 }),
  tone('sine', hz('A6'), 0.34 * k, 0.085, { attack: 0.002 }),
  tone('triangle', hz('E7'), 0.26 * k, 0.05, { attack: 0.002, at: 0.004 }),
  tone('sine', hz('A7'), 0.16 * k, 0.02, { attack: 0.002, at: 0.008, vibrato: [9, 14] }),
  noise(2200, 0.2 * k, 0.18 * k, { attack: 0.004, q: 0.8, freqEnd: 650 }),
];

// ── table: the demo's card cues ───────────────────────────────────────────────────────────────────
const SNAP = [noise(2200, 0.06, 0.3, { q: 0.8 }), noise(600, 0.12, 0.12, { q: 0.7, filter: 'lowpass' })];
const TABLE: CueDef[] = [
  cue('table.riffle.tick', [noise(3200, 0.035, 0.14, { q: 1.2 })], { jitter: 0.15 }, T),
  cue('table.riffle.burst', [noise(2800, 0.03, 0.1, { q: 1.3, repeat: { times: 26, every: 0.022 } })], { jitter: 0.25 }, T),
  cue('table.snap', SNAP, { jitter: 0.1 }, T),
  cue('table.slide', [noise(1800, 0.18, 0.08, { attack: 0.04, q: 0.6, freqEnd: 1080 })], { jitter: 0.1 }, T),
  cue('table.flip', [noise(2600, 0.15, 0.18, { attack: 0.01, q: 0.9, freqEnd: 1300 }), noise(3800, 0.05, 0.12, { q: 1.5, at: 0.15 })], { jitter: 0.1 }, T),
  cue('table.whoosh', [noise(400, 0.45, 0.22, { attack: 0.25, q: 0.7, freqEnd: 2400 })], {}, T),
  cue('table.wash', [
    noise(1100, 0.8, 0.1, { attack: 0.35, hold: 0.3, q: 0.5, freqEnd: 1500 }),
    noise(3000, 0.03, 0.05, { q: 1.2, repeat: { times: 14, every: 0.09 } }),
  ], { jitter: 0.2 }, T),
  cue('table.gather', [
    noise(1600, 0.3, 0.1, { attack: 0.05, q: 0.6, freqEnd: 900 }),
    noise(2900, 0.03, 0.07, { q: 1.3, at: 0.05, repeat: { times: 8, every: 0.03 } }),
    noise(2200, 0.06, 0.24, { q: 0.8, at: 0.35 }),
    noise(600, 0.1, 0.1, { q: 0.7, filter: 'lowpass', at: 0.35 }),
  ], { jitter: 0.1 }, T),
  cue('table.discard', [
    noise(2000, 0.18, 0.1, { attack: 0.02, q: 0.7, freqEnd: 900 }),
    noise(700, 0.25, 0.1, { attack: 0.1, q: 0.7, freqEnd: 2000, at: 0.05 }),
    noise(2200, 0.05, 0.16, { q: 0.8, at: 0.3 }),
  ], { jitter: 0.1 }, T),
  cue('table.holo', [
    ...bells(['C6', 'E6', 'G6'], 0, 0.08, 0.9, 0.07),
    tone('sine', hz('C7'), 0.6, 0.03, { at: 0.24 }),
    noise(7000, 0.6, 0.03, { attack: 0.2, filter: 'highpass' }),
  ], {}, T),
];

// ── player ────────────────────────────────────────────────────────────────────────────────────────
// The Edge's swings (P4-SFX): an airy swish with a faint steel "shing"; the combo climbs (A, D, E), the third is heavier.
const swish = (hi: number, lo: number, shing: number, k = 1): CueLayer[] => [
  noise(hi, 0.11, 0.18 * k, { attack: 0.004, q: 0.9, freqEnd: lo }),
  noise(1200, 0.08, 0.05 * k, { q: 0.7, freqEnd: 500 }),
  tone('triangle', shing, 0.12, 0.012 * k, { attack: 0.012, freqEnd: shing * 1.06 }),
];
const SLASH = cue('player.slash', swish(5200, 1820, hz('A6')), { jitter: 0.08 }, 2.2);
const HIT = cue('player.hit', edgeHit(1), { jitter: 0.06, room: 0.08 }, HOT * 0.72);
const DOUBLE_JUMP = cue('player.double-jump', [
  noise(1400, 0.14, 0.1, { q: 0.6, freqEnd: 3400 }),
  tone('triangle', 660, 0.14, 0.06, { freqEnd: 1100 }),
  tone('sine', 1320, 0.2, 0.03, { at: 0.03 }),
], { jitter: 0.04 }, 1.8);
const PLAYER: CueDef[] = [
  cue('player.step', [noise(500, 0.04, 0.12, { filter: 'lowpass', q: 0.7 }), noise(2500, 0.015, 0.03)], { jitter: 0.2 }, 2),
  cue('player.jump', [noise(900, 0.09, 0.08, { q: 0.7, freqEnd: 1800 }), tone('sine', 300, 0.08, 0.06, { freqEnd: 520 })], { jitter: 0.06 }, 2),
  DOUBLE_JUMP,
  alias('player.air-jump', DOUBLE_JUMP),
  cue('player.land', [noise(300, 0.07, 0.16, { filter: 'lowpass', q: 0.6 }), tone('sine', 95, 0.07, 0.2, { freqEnd: 55 })], { jitter: 0.1 }),
  cue('player.dash', [
    noise(1200, 0.19, 0.2, { attack: 0.01, q: 0.6, freqEnd: 3600 }),
    noise(300, 0.2, 0.12, { filter: 'lowpass', attack: 0.01 }),
  ], { jitter: 0.05 }, 1.4),
  SLASH,
  cue('player.slash.2', swish(6000, 2400, hz('D7')), { jitter: 0.08 }, 2.2),
  cue('player.slash.3', [
    ...swish(4200, 1100, hz('E7'), 1.15),
    tone('sine', 220, 0.12, 0.1, { freqEnd: 105, drive: 0.15 }),
  ], { jitter: 0.05 }, 1.28),
  // Up and down: the swish rises, or falls with a low thrum.
  cue('player.slash.up', [
    noise(1700, 0.12, 0.16, { attack: 0.006, q: 0.9, freqEnd: 5600 }),
    tone('triangle', hz('A6'), 0.12, 0.012, { attack: 0.02, freqEnd: hz('E7') }),
  ], { jitter: 0.07 }, 3),
  cue('player.slash.down', [
    noise(6000, 0.12, 0.18, { attack: 0.004, q: 0.9, freqEnd: 1300 }),
    tone('sine', 180, 0.1, 0.06, { freqEnd: 90 }),
    tone('triangle', hz('E7'), 0.1, 0.01, { attack: 0.01, freqEnd: hz('A6') }),
  ], { jitter: 0.07 }, 1.54),
  HIT,
  // The kill: a heavier hit, a driven low boom and a two-note "ding" (A6 → E7) that says it's done.
  cue('player.kill', [
    ...edgeHit(1.25),
    tone('sine', 130, 0.3, 0.42, { freqEnd: 34, attack: 0.002, drive: 0.3 }),
    noise(500, 0.3, 0.28, { filter: 'lowpass' }),
    tone('sine', hz('A6'), 0.55, 0.06, { at: 0.012 }),
    tone('sine', hz('E7'), 0.5, 0.045, { at: 0.06 }),
    tone('sine', 1200, 0.25, 0.04, { at: 0.03, freqEnd: 2400 }),
  ], { jitter: 0.04, duck: [6, 0.25], room: 0.15 }, 0.52 * HOT),
  // The pogo: a springy chiptune "boing" up off the enemy, over a small knock.
  cue('player.pogo', [
    tone('square', hz('A5'), 0.1, 0.03, { freqEnd: hz('A6'), cutoff: 2600 }),
    tone('sine', 1320, 0.12, 0.1, { freqEnd: 1850 }),
    noise(4000, 0.04, 0.07, { q: 2 }),
    tone('sine', 220, 0.06, 0.24, { freqEnd: 130 }),
  ], { jitter: 0.04 }),
  // The hit (P4-SFX, the user 2026-12-12: "a muffling hit (similar to hollow knight) but more apparent that you were
  // hit"): a glassy crack you can't miss, a driven sub-thump and a dull low "bwomp", then the world goes underwater
  // (`muffle` lowpasses the music and every other sound) with a faint ringing in the ears as it comes back.
  // The user, 2026-12-14: "lasts for about 0.9 seconds before it washes back": the underwater hold 0.18 → 0.9 s (heavy
  // 0.3 → 1.05 s), the music duck stretched to match.
  cue('player.hurt', [
    noise(5200, 0.03, 0.5, { filter: 'highpass', q: 0.8 }),
    tone('triangle', hz('D7'), 0.09, 0.06, { freqEnd: hz('A6'), attack: 0.001 }),
    tone('square', hz('G#6'), 0.05, 0.025, { attack: 0.001, at: 0.004 }),
    tone('sine', 78, 0.36, 0.75, { freqEnd: 32, attack: 0.002, drive: 0.35 }),
    noise(700, 0.28, 0.42, { filter: 'lowpass', attack: 0.003, freqEnd: 180, q: 0.8 }),
    tone('saw', 110, 0.42, 0.13, { freqEnd: 92, cutoff: 900, cutoffEnd: 180, detune: -12, drive: 0.2 }),
    tone('saw', 155.6, 0.36, 0.07, { freqEnd: 131, cutoff: 700, cutoffEnd: 160, detune: 10 }),
    tone('sine', 3150, 0.7, 0.016, { at: 0.06, attack: 0.05 }),
  ], { jitter: 0.03, duck: [8, 1.1], muffle: [420, 0.9, 0.55], room: 0.25 }, 0.6),
  // Two or more hearts at once: a second, lower crack, a deeper thump, a longer trip underwater.
  cue('player.hurt.heavy', [
    noise(5200, 0.03, 0.5, { filter: 'highpass', q: 0.8 }),
    noise(2600, 0.06, 0.32, { at: 0.055, q: 0.9, freqEnd: 1400 }),
    tone('triangle', hz('C7'), 0.1, 0.06, { freqEnd: hz('F#6'), attack: 0.001 }),
    tone('square', hz('F#6'), 0.06, 0.025, { attack: 0.001, at: 0.055 }),
    tone('sine', 64, 0.55, 0.85, { freqEnd: 26, attack: 0.002, drive: 0.45 }),
    noise(520, 0.42, 0.45, { filter: 'lowpass', attack: 0.003, freqEnd: 140, q: 0.8 }),
    tone('saw', 82.4, 0.6, 0.15, { freqEnd: 69, cutoff: 800, cutoffEnd: 150, detune: -14, drive: 0.3 }),
    tone('saw', 116.5, 0.5, 0.08, { freqEnd: 98, cutoff: 600, cutoffEnd: 140, detune: 12 }),
    tone('sine', 2960, 1.1, 0.018, { at: 0.08, attack: 0.06 }),
  ], { jitter: 0.03, duck: [10, 1.4], muffle: [300, 1.05, 0.8], room: 0.35 }, 0.5),
  cue('player.death', [
    noise(2400, 0.05, 0.12, { q: 1, repeat: { times: 14, every: 0.025 } }),
    tone('triangle', 196, 0.9, 0.2, { freqEnd: 98 }),
    tone('sine', 62, 1.2, 0.55, { freqEnd: 30 }),
    noise(400, 1.2, 0.22, { filter: 'lowpass', attack: 0.02 }),
    tone('sine', hz('D5'), 1.4, 0.04, { at: 0.35, freqEnd: hz('A4') }),
  ], { jitter: 0.02, duck: [9, 1.2] }),
  cue('player.dropin', [
    noise(2600, 0.4, 0.12, { attack: 0.1, q: 0.7, freqEnd: 400 }),
    ...bells(['A5', 'E6'], 0.02, 0.06, 0.8, 0.035),
  ]),
  cue('player.drink', [
    tone('sine', 300, 0.05, 0.16, { freqEnd: 620, repeat: { times: 4, every: 0.085 } }),
    noise(900, 0.25, 0.06, { q: 2, attack: 0.02, freqEnd: 500 }),
    tone('sine', 1320, 0.4, 0.05, { at: 0.36, freqEnd: 1760 }),
    tone('triangle', 1760, 0.5, 0.03, { at: 0.42 }),
  ], { jitter: 0.05 }),
];

// ── weapon (the Edge) and abilities ───────────────────────────────────────────────────────────────
const WEAPON: CueDef[] = [
  alias('weapon.edge.swing', SLASH),
  alias('weapon.edge.hit', HIT),
  cue('weapon.edge.clang', [
    tone('square', 1760, 0.12, 0.04, { cutoff: 5200 }),
    noise(6000, 0.16, 0.13, { q: 0.8, freqEnd: 2400 }),
    tone('sine', hz('E7'), 0.32, 0.05),
    tone('triangle', hz('A7'), 0.2, 0.015, { at: 0.006 }),
  ], { jitter: 0.05, room: 0.12 }, 1.5),
  // The Whirling Blade: thrown with a rising whirr over a driven thrum; it grinds with short rasps, bursts with a thump
  // and a shimmer in a room, hangs with a hollow whump, and is caught with a bright A-major ring.
  cue('weapon.edge.whirl.cast', [
    noise(700, 0.3, 0.28, { attack: 0.02, q: 0.8, freqEnd: 4200 }),
    tone('saw', 180, 0.28, 0.09, { attack: 0.03, freqEnd: 520, cutoff: 1800, vibrato: [18, 25] }),
    tone('sine', 95, 0.2, 0.36, { freqEnd: 50, drive: 0.3 }),
    tone('triangle', hz('A6'), 0.22, 0.045, { at: 0.04, freqEnd: hz('E7') }),
    noise(6000, 0.08, 0.13, { filter: 'highpass', at: 0.02 }),
  ], { jitter: 0.05, duck: [3, 0.3] }, 0.61),
  cue('weapon.edge.whirl.hit', [
    noise(6500, 0.015, 0.26, { filter: 'highpass', q: 0.7 }),
    noise(2600, 0.09, 0.2, { q: 1.4, freqEnd: 1200 }),
    tone('sine', 140, 0.09, 0.36, { freqEnd: 60, drive: 0.2 }),
    tone('sine', hz('C#7'), 0.16, 0.055),
    tone('triangle', hz('A7'), 0.1, 0.03),
  ], { jitter: 0.1 }, HOT * 0.74),
  cue('weapon.edge.whirl.blast', [
    noise(5000, 0.02, 0.3, { filter: 'highpass' }),
    tone('sine', 150, 0.42, 0.7, { freqEnd: 38, drive: 0.3 }),
    noise(500, 0.45, 0.38, { filter: 'lowpass', q: 0.7, freqEnd: 140 }),
    noise(2400, 0.4, 0.18, { attack: 0.01, q: 0.7, freqEnd: 7200, at: 0.03 }),
    tone('sine', hz('A5'), 0.6, 0.055, { at: 0.04 }),
    tone('sine', hz('E6'), 0.55, 0.045, { at: 0.06 }),
    tone('triangle', hz('A6'), 0.45, 0.032, { at: 0.08 }),
  ], { jitter: 0.04, duck: [5, 0.5], room: 0.25 }, HOT * 0.575),
  cue('weapon.edge.whirl.turn', [
    tone('sine', 120, 0.22, 0.38, { freqEnd: 60 }),
    noise(3800, 0.2, 0.13, { attack: 0.01, q: 0.9, freqEnd: 800 }),
    tone('triangle', hz('A5'), 0.18, 0.035, { freqEnd: hz('A4') }),
  ], { jitter: 0.04 }),
  cue('weapon.edge.whirl.catch', [
    noise(4500, 0.04, 0.2, { filter: 'highpass', q: 0.8 }),
    tone('sine', 110, 0.12, 0.42, { freqEnd: 55 }),
    tone('sine', hz('A6'), 0.5, 0.06, { at: 0.01 }),
    tone('sine', hz('C#7'), 0.45, 0.04, { at: 0.03 }),
    tone('triangle', hz('E7'), 0.3, 0.028, { at: 0.05 }),
  ], { jitter: 0.03, room: 0.1 }),
  cue('weapon.edge.whirl.ready', [
    tone('sine', hz('A6'), 0.35, 0.05),
    tone('triangle', hz('E7'), 0.3, 0.035, { at: 0.07 }),
  ], { jitter: 0.02 }),
  cue('weapon.edge.whirl.denied', [
    tone('square', 150, 0.11, 0.13, { freqEnd: 93, cutoff: 650, cutoffEnd: 300 }),
    noise(900, 0.06, 0.07, { filter: 'lowpass' }),
  ], { jitter: 0.03 }),
];

const ABILITY: CueDef[] = [
  cue('ability.valkyrie', [
    noise(3000, 0.15, 0.14, { q: 0.8, freqEnd: 900 }),
    tone('sine', 2400, 0.35, 0.05, { at: 0.05, freqEnd: 600 }),
    tone('sine', 120, 0.4, 0.8, { at: 0.4, freqEnd: 40 }),
    noise(600, 0.35, 0.35, { filter: 'lowpass', at: 0.4 }),
    tone('sine', 1200, 0.8, 0.08, { at: 0.4 }),
    tone('sine', 1610, 0.7, 0.06, { at: 0.4 }),
    tone('triangle', 2250, 0.5, 0.04, { at: 0.4 }),
    noise(5000, 0.08, 0.16, { q: 0.9, freqEnd: 2000, at: 0.52, repeat: { times: 4, every: 0.12 } }),
    tone('triangle', 1567, 0.12, 0.05, { at: 0.52, repeat: { times: 4, every: 0.12 } }),
  ], { duck: [4, 0.6] }, 0.7),
  cue('ability.zeus', [
    noise(5000, 0.02, 0.35, { filter: 'highpass', repeat: { times: 7, every: 0.03 } }),
    tone('saw', 1800, 0.18, 0.12, { freqEnd: 300, cutoff: 5000 }),
    noise(1200, 0.5, 0.3, { attack: 0.005, at: 0.1, freqEnd: 200 }),
    noise(150, 1.2, 0.4, { filter: 'lowpass', attack: 0.03, at: 0.12 }),
    tone('sine', 70, 0.6, 0.5, { at: 0.1, freqEnd: 35 }),
  ], { duck: [5, 0.4] }),
  // Fūjin's thrust (the user, 2026-12-05): a rising gust, the blade's ring, a low punch.
  cue('ability.fujin', [
    noise(900, 0.22, 0.3, { attack: 0.01, q: 0.7, freqEnd: 5200 }),
    noise(5000, 0.12, 0.12, { filter: 'highpass', at: 0.03 }),
    tone('triangle', 1975, 0.25, 0.06, { at: 0.04 }),
    tone('sine', 2960, 0.2, 0.04, { at: 0.05 }),
    tone('sine', 110, 0.18, 0.4, { at: 0.02, freqEnd: 50 }),
  ], { jitter: 0.04 }, 1.2),
  // The user's three god boons (2026-12-08). Poseidon: a glassy bubble pops, later a soft chime as it re-forms.
  cue('boon.poseidon.pop', [
    noise(5200, 0.06, 0.2, { filter: 'highpass', q: 0.8 }),
    tone('sine', 1500, 0.1, 0.12, { freqEnd: 600 }),
    tone('sine', 2200, 0.14, 0.07, { at: 0.02, freqEnd: 900 }),
    tone('triangle', 520, 0.18, 0.08, { at: 0.03, freqEnd: 300 }),
    noise(1800, 0.22, 0.07, { at: 0.04, q: 0.6, freqEnd: 600 }),
  ], { jitter: 0.04 }, 0.9),
  cue('boon.poseidon.ready', [
    tone('sine', 988, 0.3, 0.04, { freqEnd: 1318 }),
    tone('sine', 1318, 0.4, 0.035, { at: 0.07 }),
    tone('triangle', 1976, 0.3, 0.015, { at: 0.12 }),
  ], { jitter: 0.02 }),
  // Chaos: a two-second swell of low void hum while he channels, then the eruption's roar.
  cue('ability.chaos.charge', [
    tone('saw', 55, 0.1, 0.16, { attack: 1.9, freqEnd: 130, cutoff: 500 }),
    tone('sine', 110, 0.1, 0.12, { attack: 1.9, freqEnd: 330 }),
    noise(300, 0.1, 0.12, { attack: 1.9, q: 0.7, freqEnd: 3000 }),
    tone('triangle', 220, 0.1, 0.05, { attack: 1.8, at: 0.1, freqEnd: 660 }),
  ]),
  cue('ability.chaos', [
    noise(120, 1.4, 0.55, { filter: 'lowpass', attack: 0.01 }),
    tone('sine', 62, 1.2, 0.8, { freqEnd: 26, attack: 0.002 }),
    noise(900, 0.9, 0.35, { attack: 0.02, q: 0.6, freqEnd: 5200 }),
    tone('saw', 150, 0.8, 0.2, { at: 0.02, freqEnd: 600, cutoff: 2400 }),
    tone('sine', 880, 0.9, 0.06, { at: 0.1, freqEnd: 1760 }),
    noise(5200, 0.3, 0.15, { filter: 'highpass', at: 0.05 }),
  ], { duck: [5, 0.5] }, 0.85),
  // Chronos: a thud, one hard tick and a bell, then the ticks fade away; resuming is a single soft tock.
  cue('ability.chronos', [
    tone('sine', 82, 0.7, 0.7, { freqEnd: 30 }),
    noise(2400, 0.04, 0.3, { filter: 'highpass' }),
    tone('sine', 2093, 0.9, 0.05, { at: 0.02 }),
    tone('sine', 3136, 0.7, 0.03, { at: 0.02 }),
    noise(3000, 0.04, 0.16, { filter: 'highpass', at: 0.28, repeat: { times: 3, every: 0.3 } }),
  ], { duck: [6, 0.5] }),
  cue('ability.chronos.end', [
    noise(2400, 0.03, 0.2, { filter: 'highpass' }),
    tone('sine', 1318, 0.25, 0.04, { at: 0.02, freqEnd: 988 }),
    tone('sine', 98, 0.2, 0.3, { freqEnd: 60 }),
  ], { jitter: 0.02 }),
  cue('ability.ra', [
    tone('sine', 220, 0.05, 0.2, { attack: 0.55, freqEnd: 880 }),
    noise(800, 0.05, 0.1, { attack: 0.55, q: 0.6, freqEnd: 6000 }),
    ...choir(['D4', 'A4'], 0, 0.55, 0, 0.3, 0.05),
    tone('sine', 90, 0.9, 0.9, { at: 0.6, freqEnd: 30 }),
    noise(400, 1.2, 0.5, { filter: 'lowpass', at: 0.6 }),
    noise(3000, 0.8, 0.3, { at: 0.6, freqEnd: 600 }),
    ...brass(['D4', 'F#4', 'A4', 'D5'], 0.6, 0.3, 1.2, 0.05),
    ...bells(['D6', 'F#6', 'A6'], 0.65, 0.07, 1.2, 0.04),
  ], { duck: [9, 1.4] }, 0.6),
  // The user's hero boons (2026-12-11). Iris: a soft ring of wind on every double jump (quiet: it plays often).
  cue('ability.iris', [
    noise(700, 0.26, 0.13, { attack: 0.02, q: 0.6, freqEnd: 3200 }),
    noise(4200, 0.18, 0.05, { attack: 0.03, filter: 'highpass' }),
    tone('sine', 1318, 0.22, 0.02, { at: 0.03, freqEnd: 1760 }),
  ], { jitter: 0.06 }),
  // Atlas: a deep void hum as the sphere gathers; its fall, a descending roar; the burst, a crushing boom and falling grit.
  cue('ability.atlas', [
    tone('saw', 55, 0.25, 0.14, { attack: 0.25, freqEnd: 82, cutoff: 600 }),
    tone('sine', 110, 0.25, 0.12, { attack: 0.25, freqEnd: 165 }),
    noise(400, 0.3, 0.1, { attack: 0.2, q: 0.7, freqEnd: 1600 }),
  ], { jitter: 0.02 }),
  cue('ability.atlas.fall', [
    noise(2400, 0.9, 0.16, { attack: 0.1, q: 0.6, freqEnd: 300 }),
    tone('sine', 330, 0.9, 0.06, { attack: 0.08, freqEnd: 70 }),
    noise(180, 0.9, 0.18, { attack: 0.3, filter: 'lowpass' }),
  ], { jitter: 0.03 }),
  cue('ability.atlas.impact', [
    noise(4200, 0.03, 0.3, { attack: 0.001, q: 0.8 }),
    tone('sine', 50, 1.3, 0.9, { freqEnd: 22, attack: 0.002 }),
    tone('sine', 100, 0.5, 0.35, { freqEnd: 40, attack: 0.002 }),
    noise(120, 1.6, 0.5, { filter: 'lowpass', attack: 0.01 }),
    noise(900, 0.7, 0.3, { attack: 0.005, q: 0.5, freqEnd: 160 }),
    tone('saw', 110, 0.6, 0.12, { at: 0.02, freqEnd: 55, cutoff: 900, cutoffEnd: 200 }),
    noise(4200, 0.02, 0.06, { q: 2, at: 0.25, repeat: { times: 6, every: 0.08 } }),
  ], { duck: [7, 0.9] }, 0.85),
  // Athena: a gilt shimmer and a spear's ring; the empowered strike, a crack, a chest-deep blow, a bright brass ring.
  cue('ability.athena', [
    noise(5200, 0.2, 0.07, { attack: 0.04, filter: 'highpass' }),
    ...bells(['A5', 'E6', 'A6'], 0, 0.05, 0.6, 0.04),
    tone('triangle', hz('A3'), 0.4, 0.06, { attack: 0.06 }),
  ], { jitter: 0.02 }),
  cue('ability.athena.impact', [
    noise(6800, 0.02, 0.4, { attack: 0.001, filter: 'highpass' }),
    tone('sine', 78, 0.55, 0.9, { freqEnd: 32, attack: 0.002 }),
    noise(1400, 0.4, 0.3, { attack: 0.003, q: 0.6, freqEnd: 300 }),
    tone('triangle', 1760, 0.6, 0.06, { at: 0.01, vibrato: [7, 20] }),
    ...brass(['A3', 'E4', 'A4'], 0.02, 0.06, 0.5, 0.045, 4200),
  ], { duck: [6, 0.4] }, 0.85),
  // Artemis: the bow drawn (a creak, a rising string), then the twang; an arrow striking, a small silver thock.
  cue('ability.artemis', [
    tone('triangle', 180, 0.12, 0.08, { attack: 0.08, freqEnd: 300 }),
    noise(2400, 0.1, 0.05, { attack: 0.06, q: 2 }),
    tone('sine', hz('E5'), 0.4, 0.09, { at: 0.13, vibrato: [14, 30], freqEnd: hz('D5') }),
    noise(5200, 0.14, 0.08, { at: 0.13, q: 0.9, freqEnd: 2000 }),
  ], { jitter: 0.03 }),
  cue('ability.artemis.hit', [
    noise(3400, 0.03, 0.12, { q: 1.4 }),
    tone('sine', 220, 0.05, 0.12, { freqEnd: 140 }),
    tone('sine', hz('E7'), 0.12, 0.02),
  ], { jitter: 0.1 }),
];

/**
 * The void bar, the adrenaline rush (the user, 2026-12-11: "unleashing the demon inside"; P4-SFX, 2026-12-12: "make
 * sound effects the adreneline rush"). A heart pounds under all of it: full, a lub-dub swell, a rising shimmer and a dark
 * tritone; the unleash, a driven roar over a heartbeat kick while the world drops away (`muffle`); during the rush a
 * soft `rage.heartbeat` (the sim beats it every 0.6 s, quicker at the end); the claws, fiery swipes with crackle and heavy
 * tears; the beam, a whine that gathers, then a long driven boom under the beam's buzz; the end, an exhale.
 */
/** A heartbeat: "lub" then a softer "dub" `gap` s later; `k` scales it, `at` delays it. */
const lubDub = (k: number, at = 0, gap = 0.15): CueLayer[] => [
  tone('sine', 62, 0.11, 0.42 * k, { at, freqEnd: 46, attack: 0.003, drive: 0.15 }),
  noise(220, 0.1, 0.16 * k, { at, filter: 'lowpass', q: 0.7 }),
  tone('sine', 56, 0.13, 0.32 * k, { at: at + gap, freqEnd: 43, attack: 0.003, drive: 0.12 }),
  noise(200, 0.1, 0.1 * k, { at: at + gap, filter: 'lowpass', q: 0.7 }),
];
const RAGE: CueDef[] = [
  cue('rage.full', [
    ...lubDub(1),
    ...lubDub(0.8, 0.5),
    noise(2000, 0.5, 0.05, { attack: 0.35, filter: 'highpass', q: 0.7, freqEnd: 7000 }),
    ...bells(['D4', 'G#4'], 0.12, 0.02, 1.4, 0.045),
    tone('sine', 55, 0.8, 0.18, { attack: 0.3 }),
  ], { duck: [3, 0.6], room: 0.3 }, 0.77),
  cue('rage.unleash', [
    noise(5200, 0.04, 0.28, { attack: 0.001, q: 0.8 }),
    tone('sine', 41, 1.6, 0.7, { freqEnd: 24, attack: 0.002, drive: 0.35 }),
    tone('saw', 82, 1.2, 0.18, { freqEnd: 46, vibrato: [23, 60], cutoff: 900, cutoffEnd: 260, drive: 0.5 }),
    tone('square', 110, 0.9, 0.05, { freqEnd: 55, cutoff: 700 }),
    noise(320, 1.5, 0.4, { attack: 0.04, filter: 'lowpass' }),
    noise(1600, 1.1, 0.18, { attack: 0.03, q: 0.5, freqEnd: 260 }),
    ...lubDub(1.1, 0.02),
    ...lubDub(0.9, 0.5),
    ...choir(['D3', 'G#3', 'D4'], 0.05, 0.25, 0.4, 1.2, 0.045),
  ], { duck: [10, 1.6], muffle: [900, 0.12, 0.7], room: 0.35 }, 0.52),
  cue('rage.heartbeat', [...lubDub(1), tone('sine', hz('D3'), 0.25, 0.012, { attack: 0.02 })], { jitter: 0.02 }, 0.385),
  cue('rage.end', [
    ...lubDub(0.7),
    noise(1400, 0.9, 0.13, { attack: 0.06, q: 0.5, freqEnd: 200 }),
    tone('sine', 220, 0.8, 0.05, { freqEnd: 110 }),
    tone('sine', 55, 0.6, 0.16, { freqEnd: 40 }),
  ], { jitter: 0.02, room: 0.25 }, 0.69),
  cue('rage.denied', [
    tone('square', 110, 0.12, 0.14, { freqEnd: 70, cutoff: 600, cutoffEnd: 260 }),
    noise(500, 0.08, 0.08, { filter: 'lowpass' }),
  ], { jitter: 0.03 }),
  cue('rage.claw', [
    noise(2600, 0.12, 0.2, { attack: 0.004, q: 0.7, freqEnd: 700 }),
    noise(6000, 0.02, 0.05, { filter: 'highpass', at: 0.02, repeat: { times: 4, every: 0.025 } }),
    tone('saw', 98, 0.12, 0.06, { freqEnd: 70, cutoff: 700, drive: 0.4 }),
  ], { jitter: 0.08 }, 0.77),
  cue('rage.claw.hit', [
    noise(6400, 0.015, 0.25, { q: 1.4 }),
    tone('sine', 110, 0.2, 0.45, { freqEnd: 45, attack: 0.002, drive: 0.35 }),
    noise(1800, 0.2, 0.18, { q: 0.7, freqEnd: 400 }),
    noise(5200, 0.02, 0.05, { filter: 'highpass', at: 0.04, repeat: { times: 3, every: 0.04 } }),
    tone('saw', hz('D3'), 0.18, 0.03, { cutoff: 900, cutoffEnd: 300, at: 0.01 }),
  ], { jitter: 0.08, duck: [4, 0.2] }, HOT * 0.7),
  cue('rage.claw.clang', [tone('square', 1760, 0.08, 0.03, { cutoff: 4000 }), noise(5200, 0.1, 0.1, { q: 0.8, freqEnd: 2600 })], { jitter: 0.06 }),
  cue('rage.beam.charge', [
    tone('saw', 110, 0.08, 0.09, { attack: 0.34, freqEnd: 440, cutoff: 800, cutoffEnd: 3200, vibrato: [12, 30] }),
    noise(600, 0.08, 0.09, { attack: 0.34, q: 0.8, freqEnd: 4800 }),
    tone('sine', 55, 0.1, 0.22, { attack: 0.3, drive: 0.2 }),
  ], {}, 0.88),
  cue('rage.beam.fire', [
    noise(4800, 0.03, 0.28, { attack: 0.001, q: 0.8 }),
    tone('sine', 46, 1.1, 0.65, { freqEnd: 25, attack: 0.002, drive: 0.35 }),
    tone('saw', 220, 0.3, 0.1, { attack: 0.01, hold: 0.45, freqEnd: 110, vibrato: [31, 40], cutoff: 2400, cutoffEnd: 500, drive: 0.4 }),
    noise(400, 1, 0.36, { attack: 0.01, filter: 'lowpass' }),
    noise(2400, 0.7, 0.14, { attack: 0.01, q: 0.6, freqEnd: 500 }),
    noise(6000, 0.02, 0.04, { filter: 'highpass', at: 0.1, repeat: { times: 6, every: 0.08 } }),
  ], { duck: [8, 0.9], room: 0.3 }, 0.58),
  cue('rage.beam.hit', [
    noise(5200, 0.02, 0.18, { q: 1.2 }),
    tone('sine', 90, 0.16, 0.35, { freqEnd: 45, drive: 0.25 }),
    noise(1200, 0.14, 0.11, { q: 0.8, freqEnd: 400 }),
  ], { jitter: 0.08 }, HOT * 0.73),
  cue('rage.beam.ready', [tone('sine', hz('D5'), 0.3, 0.03), tone('sine', hz('G#5'), 0.28, 0.025, { at: 0.07 })], { jitter: 0.02 }),
];

// ── level ─────────────────────────────────────────────────────────────────────────────────────────
const CRACK = [noise(5000, 0.08, 0.3, { filter: 'highpass' }), noise(3500, 0.25, 0.15, { q: 1.5, freqEnd: 2000 })];
const BOUNCE = cue('level.bounce', [
  tone('sine', 180, 0.18, 0.4, { freqEnd: 540 }),
  tone('triangle', 360, 0.12, 0.08, { freqEnd: 1080 }),
  noise(300, 0.06, 0.15, { filter: 'lowpass' }),
], { jitter: 0.04 });
const LEVEL: CueDef[] = [
  cue('level.seal', [
    ...CRACK,
    tone('sine', 120, 0.15, 0.45, { freqEnd: 60 }),
    ...bells(['D6', 'A6'], 0.03, 0.07, 0.9, 0.07),
  ], { jitter: 0.03, duck: [3, 0.3] }),
  // The last seal: the big moment (BIBLE §1.2 rule 6): a crack, a low gong and a D-major choir swell (a
  // Picardy lift out of the ♣ theme's D dorian) under a cascade of bells.
  cue('level.lastseal', [
    ...CRACK,
    tone('sine', 120, 0.25, 0.6, { freqEnd: 45 }),
    tone('sine', hz('D2'), 2.6, 0.32, { at: 0.04 }),
    ...choir(['D4', 'F#4', 'A4', 'D5'], 0.1, 0.6, 0.8, 1.8, 0.075),
    ...bells(['D6', 'F#6', 'A6', 'D7'], 0.2, 0.12, 1.4, 0.05),
    noise(7000, 1.6, 0.04, { attack: 0.6, filter: 'highpass' }),
  ], { duck: [8, 2.6] }),
  cue('level.exit-open', [
    noise(120, 1.1, 0.35, { filter: 'lowpass', attack: 0.2, hold: 0.3 }),
    tone('sine', 55, 2, 0.32, { attack: 0.01 }),
    tone('sine', 110.5, 1.5, 0.1),
    noise(2000, 0.5, 0.05, { attack: 0.4, freqEnd: 8000 }),
    ...bells(['A5'], 0.5, 0, 1.2, 0.05),
  ], { duck: [4, 1] }),
  cue('level.clear', [
    noise(500, 0.3, 0.15, { attack: 0.2, q: 0.6, freqEnd: 3000 }),
    ...bells(['A5', 'D6', 'F#6'], 0.1, 0.07, 0.9, 0.05),
    tone('sine', hz('D3'), 0.8, 0.12, { attack: 0.05 }),
  ]),
  cue('level.gate', [
    tone('triangle', 70, 0.5, 0.5, { freqEnd: 42 }),
    noise(400, 0.3, 0.3, { filter: 'lowpass' }),
    noise(2500, 0.08, 0.15, { q: 2 }),
  ], { duck: [4, 0.3] }),
  cue('level.crumble', [
    noise(380, 0.25, 0.22, { filter: 'lowpass', q: 0.6 }),
    noise(2200, 0.02, 0.09, { q: 1.5, repeat: { times: 6, every: 0.04 } }),
  ], { jitter: 0.1 }, 2.5),
  BOUNCE,
  alias('player.bounce', BOUNCE),
  cue('level.updraft', [
    noise(600, 0.35, 0.12, { attack: 0.15, q: 0.6, freqEnd: 2000 }),
    noise(3000, 0.2, 0.03, { attack: 0.2, filter: 'highpass' }),
  ], { jitter: 0.1 }, 1.3),
  cue('level.glowbloom', [
    ...bells(['D6', 'F#6', 'A6'], 0, 0.06, 1.1, 0.06),
    noise(6000, 0.5, 0.04, { attack: 0.3, filter: 'highpass' }),
    tone('triangle', hz('D5'), 0.5, 0.06, { attack: 0.3 }),
  ]),
  cue('level.gust', [
    noise(500, 0.9, 0.18, { attack: 0.4, hold: 0.5, filter: 'lowpass', q: 1.2, freqEnd: 1100 }),
    noise(1500, 0.9, 0.06, { attack: 0.5, hold: 0.4, q: 3, freqEnd: 900 }),
  ], { jitter: 0.1 }),
  cue('level.rope', [tone('triangle', 240, 0.12, 0.08, { freqEnd: 190, vibrato: [30, 50] }), noise(900, 0.1, 0.1, { q: 4 })], { jitter: 0.1 }, 2),
  cue('level.urn', [
    noise(1800, 0.12, 0.35, { q: 0.9 }),
    noise(4000, 0.03, 0.1, { q: 1.5, at: 0.03, repeat: { times: 5, every: 0.035 } }),
    tone('sine', 300, 0.08, 0.2, { freqEnd: 150 }),
  ], { jitter: 0.08 }),
  cue('level.coin', [tone('square', 1568, 0.08, 0.05), tone('square', 2093, 0.16, 0.05, { at: 0.06 })], { jitter: 0.05 }, 2),
];

// ── enemies: generic families, the ranged role, the Lantern Monk ──────────────────────────────────
const ENEMY: CueDef[] = [
  cue('enemy.tell', [
    tone('triangle', 520, 0.3, 0.08, { attack: 0.05, freqEnd: 988 }),
    noise(2400, 0.25, 0.05, { attack: 0.1, q: 2, freqEnd: 4320 }),
  ], {}, 2.2),
  cue('enemy.attack', [noise(1800, 0.15, 0.14, { q: 0.7, freqEnd: 700 }), tone('saw', 180, 0.12, 0.06, { freqEnd: 110, cutoff: 1200 })], { jitter: 0.06 }, 2.2),
  cue('enemy.impact', [tone('sine', 120, 0.12, 0.35, { freqEnd: 60 }), noise(500, 0.1, 0.18, { filter: 'lowpass' })], { jitter: 0.06 }),
  cue('enemy.hurt', [noise(1200, 0.1, 0.2, { q: 0.8, freqEnd: 500 }), tone('square', 300, 0.06, 0.05, { freqEnd: 180 })], { jitter: 0.08 }, 1.6),
  cue('enemy.die', [
    noise(700, 0.25, 0.22, { q: 0.8, freqEnd: 280 }),
    tone('sine', 200, 0.3, 0.3, { freqEnd: 60 }),
    noise(3000, 0.3, 0.05, { attack: 0.05, filter: 'highpass' }),
    tone('sine', 880, 0.4, 0.03, { at: 0.1, freqEnd: 1760 }),
  ], { jitter: 0.05 }),
  cue('enemy.ranged.tell', [
    tone('sine', 300, 0.2, 0.08, { attack: 0.3, freqEnd: 900 }),
    noise(1000, 0.1, 0.04, { attack: 0.35, q: 1.5, freqEnd: 4000 }),
  ], {}, 1.6),
  cue('enemy.ranged.attack', [tone('sine', 420, 0.15, 0.25, { freqEnd: 150 }), noise(1000, 0.12, 0.12, { q: 0.8 })], { jitter: 0.06 }),
  cue('enemy.ranged.impact', [noise(900, 0.2, 0.2, { q: 0.8, freqEnd: 300 }), tone('sine', 200, 0.15, 0.3, { freqEnd: 80 })], { jitter: 0.06 }),
  // The Lantern Monk: a handbell and a low chanted hum.
  cue('enemy.lantern-monk.tell', [
    tone('sine', hz('E5'), 1, 0.1, { attack: 0.002 }),
    tone('sine', hz('E5') * 2.76, 0.4, 0.03, { attack: 0.002 }),
    tone('saw', hz('G2'), 0.5, 0.07, { attack: 0.25, hold: 0.2, cutoff: 500, vibrato: [4.5, 15] }),
  ], {}, 1.6),
  cue('enemy.lantern-monk.attack', [
    noise(600, 0.25, 0.12, { attack: 0.03, q: 0.8, freqEnd: 1400 }),
    tone('sine', 440, 0.2, 0.08, { freqEnd: 660 }),
    tone('sine', hz('E6'), 0.3, 0.03, { attack: 0.002 }),
  ], { jitter: 0.04 }, 2),
  cue('enemy.lantern-monk.impact', [
    noise(4000, 0.15, 0.2, { q: 1.2 }),
    tone('triangle', 330, 0.6, 0.08, { attack: 0.05 }),
    noise(500, 0.3, 0.15, { filter: 'lowpass' }),
  ], { jitter: 0.04 }, 1.3),
  cue('enemy.lantern-monk.die', [
    noise(5000, 0.2, 0.25, { filter: 'highpass' }),
    noise(2500, 0.3, 0.15, { q: 1.5, freqEnd: 1200 }),
    tone('saw', hz('G2'), 0.9, 0.08, { freqEnd: hz('G1'), cutoff: 500 }),
    tone('sine', hz('E5'), 0.6, 0.08, { at: 0.05, freqEnd: 620 }),
    tone('sine', 880, 0.5, 0.03, { at: 0.15, freqEnd: 1760 }),
  ]),
];

// ── ui and run ────────────────────────────────────────────────────────────────────────────────────
const UI: CueDef[] = [
  cue('ui.hover', [tone('triangle', 880, 0.06, 0.05)], {}, 1.4),
  cue('ui.click', [tone('triangle', 660, 0.08, 0.09, { freqEnd: 990 })], {}, 1.7),
  cue('ui.open', [tone('triangle', hz('C5'), 0.07, 0.07), tone('triangle', hz('G5'), 0.1, 0.07, { at: 0.05 }), noise(2500, 0.08, 0.03, { q: 0.8 })], {}, 1.6),
  cue('ui.close', [tone('triangle', hz('G5'), 0.07, 0.07), tone('triangle', hz('C5'), 0.1, 0.07, { at: 0.05 })], {}, 1.6),
  cue('ui.error', [tone('square', 196, 0.09, 0.06, { cutoff: 1500 }), tone('square', 185, 0.14, 0.06, { at: 0.1, cutoff: 1500 })], {}, 1.6),
  cue('ui.toast', [tone('sine', hz('E6'), 0.3, 0.07), tone('sine', hz('A6'), 0.4, 0.06, { at: 0.07 })], {}, 1.5),
  // The boon fanfare: da-da-DAAA, brassy (BIBLE §16.3 "crisp and brassy").
  cue('ui.boon', [
    ...brass(['D5'], 0, 0.05, 0.08, 0.09),
    ...brass(['D5'], 0.12, 0.05, 0.08, 0.09),
    ...brass(['D5', 'F#5', 'A5', 'D6'], 0.24, 0.3, 0.9, 0.05),
    tone('sine', hz('D2'), 0.5, 0.4, { at: 0.24, freqEnd: hz('C2') }),
    noise(8000, 1.2, 0.06, { attack: 0.2, filter: 'highpass', at: 0.24 }),
  ]),
];

const ROLL = (at: number, gain: number): CueLayer => noise(1500, 0.06, gain, { filter: 'highpass', at, repeat: { times: 6, every: 0.045 } });
const RUN: CueDef[] = [
  cue('run.start', [
    ROLL(0, 0.06), ROLL(0.27, 0.1), ROLL(0.54, 0.16),
    tone('sine', hz('D2'), 0.6, 0.6, { at: 0.81, freqEnd: hz('C2') }),
    noise(6000, 1.3, 0.12, { filter: 'highpass', at: 0.81 }),
    ...brass(['D4', 'A4', 'D5'], 0.81, 0.2, 0.8, 0.06),
  ], { duck: [6, 1.2] }),
  // The death sting: a low brass minor chord sagging a semitone, a gong.
  cue('run.death', [
    ...brass(['D3', 'F3', 'A3'], 0, 0.4, 2, 0.07, 1400).map((l) => ({ ...l, freqEnd: l.freq * 0.944 })),
    tone('sine', 55, 3, 0.4),
    tone('sine', 110.3, 2, 0.15),
    noise(200, 1.5, 0.25, { filter: 'lowpass' }),
  ], { duck: [9, 2.5] }),
  cue('run.victory', [
    ...brass(['D4'], 0, 0.06, 0.1, 0.08),
    ...brass(['F#4'], 0.15, 0.06, 0.1, 0.08),
    ...brass(['A4'], 0.3, 0.06, 0.1, 0.08),
    ...brass(['D5', 'F#5', 'A5', 'D6'], 0.45, 0.6, 1.5, 0.05),
    ...bells(['D6', 'F#6', 'A6', 'D7'], 0.5, 0.1, 1.5, 0.04),
    tone('sine', hz('D2'), 0.8, 0.5, { at: 0.45 }),
    noise(7000, 1.8, 0.08, { attack: 0.3, filter: 'highpass', at: 0.45 }),
  ], { duck: [9, 2.5] }),
];

// ── P2-T16.0: ids the slice emitted with no recipe (shop, reel, sanctum, mechanics, boons, respawn, revive) ──
// Short and soft, from the same grammar as their neighbours; levels checked against them in offline renders.
const LOOSE: CueDef[] = [
  // Motley's till (BIBLE §9.2): two coins drop, the drawer's bell.
  cue('shop.buy', [
    tone('square', 1568, 0.06, 0.04),
    tone('square', 2093, 0.12, 0.04, { at: 0.05 }),
    noise(2600, 0.04, 0.08, { q: 1.2, at: 0.1 }),
    ...bells(['E6', 'B6'], 0.12, 0.05, 0.8, 0.05),
  ], { jitter: 0.03 }, 1.6),
  // Can't afford it (§9.2): a nasal kazoo honk that sags.
  cue('shop.kazoo', [
    tone('saw', 247, 0.3, 0.1, { attack: 0.02, hold: 0.08, freqEnd: 196, filter: 'bandpass', cutoff: 1100, q: 2.5, vibrato: [11, 35] }),
    tone('square', 249, 0.3, 0.05, { attack: 0.02, hold: 0.08, freqEnd: 197, cutoff: 1800, vibrato: [11, 35] }),
    noise(1100, 0.25, 0.03, { attack: 0.02, q: 3 }),
  ], { jitter: 0.03 }, 1.4),
  // Fool's Fortune (§9.3): the lever's clunk, then the reels' ratchet slowing.
  cue('reel.pull', [
    noise(1400, 0.06, 0.2, { q: 0.8 }),
    tone('sine', 180, 0.12, 0.25, { freqEnd: 80 }),
    noise(3400, 0.015, 0.07, { q: 2, at: 0.12, repeat: { times: 14, every: 0.045 } }),
    noise(3000, 0.015, 0.07, { q: 2, at: 0.75, repeat: { times: 6, every: 0.09 } }),
    noise(2600, 0.02, 0.07, { q: 2, at: 1.29, repeat: { times: 3, every: 0.16 } }),
  ], {}, 1.1),
  // A sanctum chest: a wooden creak, the latch, gold glinting.
  cue('sanctum.chest', [
    tone('triangle', 150, 0.3, 0.07, { attack: 0.05, freqEnd: 210, vibrato: [24, 60] }),
    noise(700, 0.25, 0.08, { attack: 0.05, q: 3, freqEnd: 1100 }),
    tone('sine', 120, 0.1, 0.3, { at: 0.3, freqEnd: 70 }),
    noise(2000, 0.05, 0.12, { at: 0.3, q: 1 }),
    tone('square', 1568, 0.06, 0.03, { at: 0.36, repeat: { times: 3, every: 0.06 } }),
    ...bells(['A5', 'D6', 'F#6', 'A6'], 0.38, 0.06, 0.9, 0.04),
  ]),
  // A tablet: stone dust and a low hum under one soft bell (it opens a quiet read).
  cue('level.tablet', [
    noise(300, 0.3, 0.12, { attack: 0.03, filter: 'lowpass', q: 0.8 }),
    noise(1800, 0.2, 0.03, { attack: 0.05, q: 1.2, freqEnd: 900 }),
    tone('sine', hz('D3'), 0.9, 0.08, { attack: 0.15 }),
    tone('sine', hz('A3'), 0.8, 0.05, { attack: 0.2 }),
    ...bells(['D6'], 0.12, 0, 1, 0.035),
  ]),
  // Grabbing a vine: a leafy rustle and a soft thump.
  cue('level.vine', [
    noise(2600, 0.03, 0.08, { q: 0.9, repeat: { times: 3, every: 0.028 } }),
    noise(800, 0.12, 0.06, { q: 0.6, freqEnd: 500 }),
    tone('sine', 140, 0.06, 0.1, { freqEnd: 90 }),
  ], { jitter: 0.12 }, 1.6),
  // A ladder taken (2026-12-05): two dry wooden knocks, a hand and a foot on the rungs.
  cue('level.ladder', [
    noise(1400, 0.025, 0.07, { q: 1.2, repeat: { times: 2, every: 0.07 } }),
    tone('triangle', 230, 0.05, 0.08, { freqEnd: 160, repeat: { times: 2, every: 0.07 } }),
  ], { jitter: 0.1 }, 1.4),
  // The God's Flip: two sweeps crossing (the world turning over) on a hollow whoosh, then the new floor.
  cue('level.flip', [
    tone('sine', 220, 0.5, 0.09, { attack: 0.08, freqEnd: 880 }),
    tone('sine', 880, 0.5, 0.06, { attack: 0.08, freqEnd: 220 }),
    noise(500, 0.55, 0.15, { attack: 0.2, q: 0.7, freqEnd: 2200 }),
    tone('sine', 70, 0.4, 0.3, { at: 0.45, freqEnd: 40 }),
  ], { duck: [3, 0.5] }),
  // Achilles (§8): a gold shimmer (a shield's ring, a rising arpeggio) over two heartbeats.
  cue('boon.achilles', [
    tone('sine', 60, 0.12, 0.35, { freqEnd: 40 }),
    tone('sine', 60, 0.12, 0.25, { at: 0.2, freqEnd: 40 }),
    tone('sine', 1760, 1.2, 0.04, { attack: 0.01, vibrato: [6, 18] }),
    tone('sine', 2637, 1, 0.025, { attack: 0.01, vibrato: [6.5, 20] }),
    ...bells(['A5', 'C#6', 'E6', 'A6'], 0.05, 0.06, 1, 0.045),
    noise(7000, 1, 0.05, { attack: 0.3, filter: 'highpass' }),
  ], { duck: [4, 0.8] }),
  // Excommunicate seals a boon: a chain's clank, a low lock, a tritone under it.
  cue('boon.sealed', [
    noise(3200, 0.05, 0.16, { q: 1.6, repeat: { times: 3, every: 0.07 } }),
    tone('square', 1245, 0.12, 0.03, { repeat: { times: 3, every: 0.07 } }),
    tone('sine', 110, 0.2, 0.4, { at: 0.22, freqEnd: 55 }),
    noise(500, 0.2, 0.2, { at: 0.22, filter: 'lowpass' }),
    tone('saw', hz('D3'), 0.8, 0.05, { at: 0.22, cutoff: 700 }),
    tone('saw', hz('G#3'), 0.8, 0.05, { at: 0.22, cutoff: 700 }),
  ], { duck: [4, 0.5] }, 0.7),
  // A hazard's respawn: Nil fades back to safe ground on a soft falling breath (`player.hurt` lands the hit).
  cue('player.hazard', [
    noise(2400, 0.35, 0.08, { attack: 0.02, q: 0.7, freqEnd: 500 }),
    tone('sine', hz('A5'), 0.35, 0.03, { at: 0.05, freqEnd: hz('A4') }),
  ], {}, 1.5),
  // Death Defiance (§9.2): the card burns and Nil stands back up: a gong, a choir lift, rising bells.
  cue('player.revive', [
    tone('sine', 80, 0.6, 0.6, { freqEnd: 40 }),
    noise(600, 0.4, 0.3, { filter: 'lowpass' }),
    noise(4000, 0.5, 0.12, { attack: 0.02, freqEnd: 8000 }),
    ...choir(['D4', 'A4', 'D5'], 0.05, 0.25, 0.35, 0.9, 0.06),
    ...bells(['D6', 'F#6', 'A6', 'D7'], 0.15, 0.07, 1.1, 0.045),
  ], { duck: [6, 1.2] }),
  // Abandoning a run (the pause menu) plays the death sting.
  alias('run.death-sting', RUN.find((c) => c.id === 'run.death')!),
];

// ── fountain: the two sips (BIBLE §10, §16.3; the user asked that drinking at full health sounds wimpier) ──
const FOUNTAIN: CueDef[] = [
  // Below max: three deep gulps, bubbles, then a choir swell (F lydian, the fountain's key) and a chime.
  cue('fountain.gulp', [
    ...[120, 106, 92].flatMap((f, i) => [
      tone('sine', f, 0.16, 0.6, { at: i * 0.17, freqEnd: f * 0.55 }),
      noise(500, 0.1, 0.22, { filter: 'lowpass', q: 1.2, at: i * 0.17 + 0.02 }),
    ]),
    tone('sine', 500, 0.04, 0.06, { at: 0.05, freqEnd: 900, repeat: { times: 5, every: 0.07 } }),
    ...choir(['F3', 'A3', 'C4', 'F4', 'B4'], 0.5, 0.5, 0.5, 1.4, 0.07),
    ...bells(['F5', 'A5', 'C6', 'F6'], 0.6, 0.09, 1.3, 0.05),
    noise(7000, 1.2, 0.03, { attack: 0.5, filter: 'highpass', at: 0.6 }),
  ], { duck: [6, 2.2] }),
  // At full: a thin high slurp and a sad, wobbling, deflating whistle. No chime.
  cue('fountain.sip', [
    noise(3400, 0.12, 0.1, { q: 3, freqEnd: 4760 }),
    tone('sine', 2200, 0.06, 0.03, { at: 0.02, freqEnd: 2600 }),
    tone('sine', 1500, 0.6, 0.07, { at: 0.16, attack: 0.02, hold: 0.1, freqEnd: 630, vibrato: [7, 35] }),
  ], {}, 1.6),
];

// ── the objective kit (P2-T08): arena spawns, nests, walls, the dropped seal, the rising threat ──────────────
const OBJECTIVE: CueDef[] = [
  // A spawn point's 0.6 s glow: a rising shimmer that lands when the enemy appears.
  cue('level.spawn', [
    tone('triangle', 220, 0.6, 0.08, { attack: 0.45, freqEnd: 660 }),
    noise(3000, 0.5, 0.05, { attack: 0.4, q: 2, freqEnd: 6000 }),
    tone('sine', 90, 0.2, 0.25, { at: 0.58, freqEnd: 50 }),
  ], { jitter: 0.04 }),
  // A nest's wobble (0.6 s before a hatch), a hit on its pod, the hatch.
  cue('level.nest.wobble', [noise(500, 0.08, 0.12, { q: 2, repeat: { times: 6, every: 0.09 } }), tone('sine', 160, 0.55, 0.08, { freqEnd: 240 })], { jitter: 0.06 }),
  cue('level.nest.hit', [noise(900, 0.12, 0.25, { q: 0.8, freqEnd: 400 }), tone('sine', 140, 0.12, 0.2, { freqEnd: 90 })], { jitter: 0.08 }),
  cue('level.nest.hatch', [noise(1400, 0.15, 0.25, { q: 0.7, freqEnd: 500 }), tone('square', 400, 0.1, 0.04, { at: 0.05, freqEnd: 700 })], { jitter: 0.08 }),
  // A breakable wall: a stony knock per hit, a crumbling collapse on the third.
  cue('level.wall', [tone('sine', 110, 0.12, 0.35, { freqEnd: 70 }), noise(700, 0.1, 0.25, { filter: 'lowpass' })], { jitter: 0.06 }),
  cue('level.wall.break', [
    tone('sine', 80, 0.4, 0.5, { freqEnd: 40 }),
    noise(600, 0.45, 0.35, { filter: 'lowpass', q: 0.6 }),
    noise(2600, 0.03, 0.1, { q: 1.5, at: 0.05, repeat: { times: 8, every: 0.045 } }),
  ], { duck: [3, 0.4] }),
  // A bearer's seal hits the floor: a glassy clink.
  cue('level.seal.drop', [tone('sine', hz('A5'), 0.3, 0.06), tone('sine', hz('E6'), 0.25, 0.04, { at: 0.03 }), noise(5000, 0.05, 0.05, { q: 2 })]),
  // The rank-7 threat wakes: a deep swell and a rumble.
  cue('level.threat', [
    noise(90, 1.6, 0.45, { filter: 'lowpass', attack: 0.3, hold: 0.4 }),
    tone('saw', hz('D2'), 1.8, 0.08, { attack: 0.4, cutoff: 400, detune: -8 }),
    tone('saw', hz('A1'), 1.8, 0.08, { attack: 0.5, cutoff: 300, detune: 7 }),
  ], { duck: [5, 1.2] }),
];

// ── placeholder boss cues (P2-T08; COURT and VOID override per boss): every boss id falls back to these ───
const BOSS: CueDef[] = [
  // The windup: a rising, filtered brass swell under a high glint (§14.2: every windup has an audio tell).
  cue('boss.tell', [
    ...brass(['D3', 'A3'], 0, 0.3, 0.3, 0.05, 900).map((l) => ({ ...l, freqEnd: l.freq * 1.12 })),
    tone('triangle', 988, 0.3, 0.05, { attack: 0.2, freqEnd: 1480 }),
  ], { jitter: 0.03 }),
  cue('boss.attack', [noise(1200, 0.25, 0.3, { q: 0.6, freqEnd: 400 }), tone('saw', 110, 0.25, 0.1, { freqEnd: 60, cutoff: 900 })], { jitter: 0.05 }),
  // The phase roar: a low brass blast and a noise sweep.
  cue('boss.roar', [
    ...brass(['D2', 'A2', 'D3'], 0, 0.5, 0.6, 0.07, 1600),
    noise(400, 0.9, 0.35, { filter: 'lowpass', attack: 0.05, freqEnd: 150 }),
    tone('sine', 55, 1, 0.4),
  ], { duck: [6, 1.2] }),
  // The defeat beat: the slow-mo sigh before the shatter.
  cue('boss.defeat', [
    tone('sine', 220, 0.6, 0.15, { freqEnd: 110 }),
    noise(3000, 0.6, 0.06, { attack: 0.1, filter: 'highpass', freqEnd: 800 }),
    tone('sine', 70, 0.7, 0.4, { freqEnd: 35 }),
  ], { duck: [6, 1] }),
  // The shatter into cards: a glassy burst, a riffle of card flutters, a low thump.
  cue('boss.shatter', [
    noise(5000, 0.3, 0.2, { q: 1.2, freqEnd: 9000 }),
    noise(2400, 0.04, 0.12, { q: 1.5, at: 0.05, repeat: { times: 12, every: 0.03 } }),
    tone('sine', 60, 0.8, 0.55, { freqEnd: 30 }),
    ...bells(['D6', 'A6'], 0.15, 0.08, 1, 0.04),
  ], { duck: [8, 1.5] }),
];

/** Every core cue. */
export const CORE_CUES: readonly CueDef[] = [...TABLE, ...PLAYER, ...WEAPON, ...ABILITY, ...RAGE, ...LEVEL, ...ENEMY, ...UI, ...RUN, ...LOOSE, ...FOUNTAIN, ...OBJECTIVE, ...BOSS];
