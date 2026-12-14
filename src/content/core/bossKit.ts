/**
 * The boss sound kit (P4-SFX, the user 2026-12-12: "make sound effects for the boss fights (7, queen, king, and the void
 * cultist, horror, and final boss"). Building blocks every boss's cues are made of, each spoken in that boss's voice (a
 * key, a growl, grit and a hall), so a fight sounds like one creature. Tells are clear, rising warnings that end on a
 * glint ping (boss-design: windups ≥ 54 ticks with a glint); attacks land on driven bodies; roars and defeats dull the
 * world for a moment (`muffle`). Levels (offline renders, peak): tells ≈ −18 dBFS, attacks ≈ −14 (heavy −11), roars and
 * defeats −7 to −9, small moments ≈ −20. Pure data: no Web Audio here.
 */
import type { CueDef, CueLayer } from '../../schema/index.ts';

type Wave = CueLayer['wave'];
type Opt = Partial<Omit<CueLayer, 'wave' | 'freq' | 'decay' | 'gain'>>;

export const tone = (wave: Wave, freq: number, decay: number, gain: number, o: Opt = {}): CueLayer => ({ wave, freq, attack: 0.004, decay, gain, ...o });
export const noise = (freq: number, decay: number, gain: number, o: Opt = {}): CueLayer => ({ wave: 'noise', freq, attack: 0.002, decay, gain, ...o });

/** A boss's voice. */
export interface BossVoice {
  /** The cue prefix: `boss.<id>`. */
  readonly id: string;
  /** Its key (Hz), a low-mid root (≈ 80–200); rings, chimes and choirs are its chord over it. */
  readonly root: number;
  /** The chord, semitones over the root (minor [0, 3, 7], tritone [0, 6], sus [0, 5, 7] …). */
  readonly chord: readonly number[];
  /** Its growl: 'saw' iron or beast, 'square' hollow, 'triangle' stone or wood, 'sine' ghost. */
  readonly growl: Wave;
  /** Grit, 0–1: drive on its bodies and growls. */
  readonly grit: number;
  /** Its hall, 0–1 (the room send). */
  readonly hall: number;
  /** Breath and air (Hz): the centre its whooshes and hisses sweep around. */
  readonly air: number;
}

/** `f` up `n` semitones. */
export const semi = (f: number, n: number): number => f * 2 ** (n / 12);
/** The voice's chord `oct` octaves over its root. */
export const chordOf = (v: BossVoice, oct: number): number[] => v.chord.map((n) => semi(v.root * 2 ** oct, n));
/** The chord's top note `oct` octaves over the root (its rings and glints). */
export const topOf = (v: BossVoice, oct: number): number => semi(v.root * 2 ** oct, v.chord[v.chord.length - 1] ?? 0);
const top = topOf;
/** The layers, `s` seconds later (a sound timed to a beat inside a move). */
export const later = (layers: readonly CueLayer[], s: number): CueLayer[] => layers.map((l) => ({ ...l, at: (l.at ?? 0) + s }));
const drv = (v: BossVoice, k = 1): Opt => (v.grit > 0 ? { drive: Math.min(1, v.grit * k) } : {});

/** A cue under the boss's prefix, in its hall. `trim` scales every layer. */
export function bossCue(v: BossVoice, event: string, layers: readonly CueLayer[], o: Partial<Omit<CueDef, 'id' | 'layers'>> = {}, trim = 1): CueDef {
  return {
    id: `boss.${v.id}.${event}`, bus: 'sfx', jitter: 0.04, room: v.hall, ...o,
    layers: trim === 1 ? layers : layers.map((l) => ({ ...l, gain: Math.min(1, Math.round(l.gain * trim * 10000) / 10000) })),
  };
}

/** The cue `k` times as loud (every layer's gain): a level trim for a whole cue. */
export const trimCue = (cue: CueDef, k: number): CueDef => ({ ...cue, layers: cue.layers.map((l) => ({ ...l, gain: Math.min(1, Math.round(l.gain * k * 10000) / 10000) })) });

/** Phase 2's moves sound like phase 1's: `<move>2.<tell|attack>` copies of the listed moves. */
export function withPhase2(cues: readonly CueDef[], moves: readonly string[]): CueDef[] {
  const out = [...cues];
  for (const c of cues) {
    const m = /^(boss\.[^.]+)\.([^.]+)\.(tell|attack)$/.exec(c.id);
    if (m && moves.includes(m[2]!) && !cues.some((x) => x.id === `${m[1]}.${m[2]}2.${m[3]}`)) out.push({ ...c, id: `${m[1]}.${m[2]}2.${m[3]}` });
  }
  return out;
}

// ── tells: a breath drawn, a swell, a glint ─────────────────────────────────────────────────────────

/** A quick tell (a blade raised): breath rising, a low swell, a high shimmer, a glint ping at `len`. */
export const glint = (v: BossVoice, len = 0.5): CueLayer[] => [
  noise(v.air * 1.4, len, 0.07, { attack: len * 0.75, q: 1.2, freqEnd: v.air * 3.2 }),
  tone(v.growl, v.root / 2, len, 0.07, { attack: len * 0.7, freqEnd: (v.root / 2) * 1.12, cutoff: 500, cutoffEnd: 1600, ...drv(v, 0.5) }),
  tone('triangle', top(v, 4), len * 0.8, 0.022, { at: len * 0.3, attack: len * 0.45, vibrato: [12, 22] }),
  tone('sine', v.root * 16, 0.28, 0.03, { at: len * 0.88 }),
  tone('triangle', top(v, 4), 0.22, 0.014, { at: len * 0.9 }),
];

/** A heavy tell (a maul or a body rearing): the growl swelling through an opening filter, the floor humming. */
export const gather = (v: BossVoice, len = 0.8): CueLayer[] => [
  tone(v.growl, v.root / 2, len, 0.06, { attack: len * 0.65, hold: len * 0.15, freqEnd: v.root * 0.75, cutoff: 400, cutoffEnd: 2000, ...drv(v, 0.7) }),
  tone('sine', v.root / 2, len, 0.1, { attack: len * 0.6, freqEnd: v.root / 1.7 }),
  noise(700, len, 0.05, { attack: len * 0.7, q: 0.8, freqEnd: 3200 }),
  tone('triangle', top(v, 3), len * 0.6, 0.014, { at: len * 0.4, attack: len * 0.3, vibrato: [7, 25] }),
  tone('triangle', top(v, 3), 0.3, 0.018, { at: len * 0.92 }),
];

/** A magic tell: the chord rising out of the air, shimmering, with a glint at the top. */
export const conjure = (v: BossVoice, len = 0.7): CueLayer[] => [
  ...chordOf(v, 1).map((f, i) => tone('triangle', f, len, 0.03, { at: i * 0.05, attack: len * 0.6, freqEnd: f * 2, vibrato: [5 + i, 14] })),
  tone('sine', v.root / 2, len, 0.1, { attack: len * 0.5, freqEnd: v.root * 0.62 }),
  noise(v.air, len, 0.05, { attack: len * 0.8, q: 0.8, freqEnd: v.air * 4 }),
  tone('sine', top(v, 3), 0.3, 0.03, { at: len * 0.9 }),
];

/** An eerie held tone (a gaze, a mark taking aim): two detuned sines beating over a breath. */
export const hum = (v: BossVoice, len = 0.8): CueLayer[] => [
  tone('sine', v.root * 4, len, 0.035, { attack: len * 0.4, hold: len * 0.3, vibrato: [5, 18] }),
  tone('sine', v.root * 4, len, 0.03, { attack: len * 0.4, hold: len * 0.3, detune: 17 }),
  tone(v.growl, v.root / 2, len, 0.05, { attack: len * 0.5, cutoff: 700 }),
  noise(v.air, len, 0.03, { attack: len * 0.5, q: 1.4 }),
];

// ── attacks ─────────────────────────────────────────────────────────────────────────────────────────

/** A blade stroke: a whoosh down through the air, a steel ring in key, a low driven thud. */
export const swipe = (v: BossVoice, k = 1): CueLayer[] => [
  noise(7000, 0.01, 0.12 * k, { filter: 'highpass', q: 0.7 }),
  noise(v.air * 2.2, 0.2, 0.2 * k, { attack: 0.004, q: 0.8, freqEnd: 420 }),
  tone('triangle', top(v, 3), 0.3, 0.032 * k, { at: 0.012, vibrato: [9, 14] }),
  tone('sine', v.root, 0.18, 0.22 * k, { freqEnd: v.root * 0.5, ...drv(v, 0.6) }),
];

/** A heavy landing (a slam, a pounce, a body falling): a click, a driven sub drop, rumble, grit and a stone ring. */
export const slam = (v: BossVoice, k = 1): CueLayer[] => [
  noise(5200, 0.03, 0.135 * k, { q: 0.9 }),
  tone('sine', v.root * 0.9, 0.55, 0.3 * k, { freqEnd: v.root / 2.6, attack: 0.002, ...drv(v) }),
  noise(320, 0.5, 0.22 * k, { filter: 'lowpass', freqEnd: 100 }),
  noise(2600, 0.03, 0.03 * k, { at: 0.06, q: 1.4, repeat: { times: 4, every: 0.06 } }),
  tone('triangle', v.root * 2, 0.45, 0.022 * k, { at: 0.01, vibrato: [6, 10] }),
];

/** A magic strike: a whump, a chord stab through a closing filter, a sparkle. */
export const blast = (v: BossVoice, k = 1): CueLayer[] => [
  tone('sine', v.root, 0.4, 0.3 * k, { freqEnd: v.root / 2.5, ...drv(v, 0.6) }),
  ...chordOf(v, 1).map((f) => tone(v.growl === 'sine' ? 'triangle' : v.growl, f, 0.45, 0.035 * k, { attack: 0.006, hold: 0.04, cutoff: 3200, cutoffEnd: 420 })),
  noise(5200, 0.3, 0.06 * k, { at: 0.02, filter: 'highpass', freqEnd: 8000 }),
  tone('sine', top(v, 3), 0.4, 0.025 * k, { at: 0.03 }),
];

/** A rush (a dash, a lunge): air swooping in and away, the growl passing by. */
export const dash = (v: BossVoice, k = 1): CueLayer[] => [
  noise(600, 0.14, 0.22 * k, { attack: 0.05, q: 0.7, freqEnd: 3200 }),
  noise(3200, 0.22, 0.29 * k, { at: 0.1, q: 0.7, freqEnd: 420 }),
  tone(v.growl, v.root, 0.3, 0.11 * k, { freqEnd: v.root * 0.62, cutoff: 1400, ...drv(v, 0.5) }),
];

/** A throw (a knife, a bolt): a high flick, a chirp, a small low pop. */
export const fling = (v: BossVoice, k = 1): CueLayer[] => [
  noise(6400, 0.08, 0.12 * k, { attack: 0.003, q: 1.4, freqEnd: 2600 }),
  tone('sine', v.root * 8, 0.07, 0.025 * k, { freqEnd: v.root * 12 }),
  tone('sine', v.root * 2, 0.06, 0.08 * k, { freqEnd: v.root }),
];

/** A howl or a scream: the growl through two vowel formants, rising then falling. */
export const howl = (v: BossVoice, len = 1, k = 1): CueLayer[] => [
  tone('saw', v.root * 2, len, 0.15 * k, { attack: 0.12, hold: len * 0.3, freqEnd: v.root * 2.6, filter: 'bandpass', cutoff: 800, q: 1.4, vibrato: [6, 22] }),
  tone('saw', v.root * 2, len, 0.12 * k, { attack: 0.14, hold: len * 0.3, freqEnd: v.root * 2.6, filter: 'bandpass', cutoff: 1250, q: 2, detune: 9, vibrato: [5, 18] }),
  tone('triangle', v.root * 4, len * 0.8, 0.05 * k, { attack: 0.2, freqEnd: v.root * 5.2 }),
  noise(v.air, len * 0.8, 0.075 * k, { attack: 0.3, q: 0.6 }),
];

// ── moments ─────────────────────────────────────────────────────────────────────────────────────────

/** A small, sharp slice (a cut, a thrust). */
export const nick = (v: BossVoice, k = 1): CueLayer[] => [
  noise(v.air * 2.6, 0.12, 0.39 * k, { q: 0.9, freqEnd: 1400 }),
  tone('triangle', top(v, 3), 0.14, 0.084 * k, { at: 0.01, freqEnd: top(v, 3) * 0.75 }),
];

/** A target marked: two quick chimes in key. */
export const mark = (v: BossVoice): CueLayer[] => [
  tone('triangle', top(v, 4), 0.1, 0.14),
  tone('sine', top(v, 3), 0.24, 0.12, { at: 0.035 }),
];

/** Gone: air sucked away and a tone falling. */
export const vanish = (v: BossVoice): CueLayer[] => [
  noise(v.air * 1.6, 0.32, 0.18, { q: 0.7, freqEnd: 200 }),
  tone('sine', v.root * 2, 0.35, 0.11, { freqEnd: v.root * 0.8 }),
];

/** Here: air rushing in and a tone rising to a ping. */
export const appear = (v: BossVoice): CueLayer[] => [
  noise(400, 0.24, 0.14, { attack: 0.16, q: 0.7, freqEnd: v.air * 2.4 }),
  tone('sine', v.root, 0.22, 0.07, { attack: 0.12, freqEnd: v.root * 2 }),
  tone('triangle', top(v, 3), 0.2, 0.035, { at: 0.14 }),
];

/** A great bell struck `at` s in, `oct` octaves over the root: the strike, the hum, its inharmonic partials, a slow beat. */
export const bell = (v: BossVoice, at = 0, k = 1, oct = 1): CueLayer[] => {
  const f = v.root * 2 ** oct;
  return [
    noise(3000, 0.04, 0.06 * k, { at, q: 1.2 }),
    tone('sine', f, 1.4, 0.14 * k, { at }),
    tone('sine', f, 1.4, 0.07 * k, { at, detune: 7 }),
    tone('triangle', f * 2.76, 0.9, 0.04 * k, { at }),
    tone('sine', f * 5.4, 0.5, 0.02 * k, { at }),
  ];
};

/** A choir holding the chord `oct` octaves up for `len` s: saws through an "ah" formant pair, swelling, wavering. */
export const choir = (v: BossVoice, len = 1, k = 1, oct = 1): CueLayer[] =>
  chordOf(v, oct).flatMap((f, i) => [
    tone('saw', f, len, 0.03 * k, { at: i * 0.03, attack: len * 0.35, hold: len * 0.3, filter: 'bandpass', cutoff: 750, q: 1.6, vibrato: [5 + i * 0.4, 14] }),
    tone('saw', f, len, 0.02 * k, { at: i * 0.03, attack: len * 0.4, hold: len * 0.3, filter: 'bandpass', cutoff: 1150, q: 2.2, detune: 8, vibrato: [4.6 + i * 0.4, 12] }),
  ]);

// ── the big three ───────────────────────────────────────────────────────────────────────────────────

/** The phase roar: a driven growl, a sub boom, the chord sung under it; the world dulls for a beat. */
export function roar(v: BossVoice, extra: readonly CueLayer[] = []): CueDef {
  return bossCue(v, 'roar', [
    noise(4800, 0.04, 0.12, { attack: 0.002, q: 0.8 }),
    tone(v.growl, v.root / 2, 1.2, 0.085, { attack: 0.06, freqEnd: v.root * 0.36, cutoff: 1600, cutoffEnd: 300, vibrato: [9, 40], drive: Math.max(0.3, v.grit) }),
    tone('sine', v.root * 0.7, 1.3, 0.24, { freqEnd: v.root / 3, attack: 0.004, ...drv(v) }),
    noise(1400, 1, 0.085, { attack: 0.12, q: 0.5, freqEnd: 300 }),
    ...chordOf(v, 0).flatMap((f) => [
      tone('saw', f, 1, 0.013, { at: 0.08, attack: 0.25, hold: 0.25, filter: 'bandpass', cutoff: 800, q: 1.4, vibrato: [5, 14] }),
      tone('triangle', f * 2, 0.9, 0.007, { at: 0.1, attack: 0.25, hold: 0.2, vibrato: [4.6, 10] }),
    ]),
    ...extra,
  ], { duck: [7, 0.8], muffle: [1400, 0.06, 0.5], room: Math.min(1, v.hall + 0.1), jitter: 0.02 });
}

/** The fall: a long groan sinking, a boom, the chord ringing out as bells, a last breath; the world goes far away. */
export function defeat(v: BossVoice, extra: readonly CueLayer[] = []): CueDef {
  const bells = chordOf(v, 2);
  return bossCue(v, 'defeat', [
    noise(4200, 0.04, 0.11, { q: 0.8 }),
    tone(v.growl, v.root / 2, 1.8, 0.077, { freqEnd: v.root / 5, cutoff: 1200, cutoffEnd: 200, vibrato: [5, 30], drive: Math.max(0.25, v.grit) }),
    tone('sine', v.root * 0.8, 1.6, 0.23, { freqEnd: v.root / 3, attack: 0.003, ...drv(v) }),
    noise(2000, 1.4, 0.066, { attack: 0.05, q: 0.5, freqEnd: 200 }),
    ...bells.map((f, i) => tone('sine', f, 1.8, 0.025, { at: 0.25 + i * 0.16 })),
    ...bells.map((f, i) => tone('triangle', f * 2, 1.2, 0.008, { at: 0.26 + i * 0.16 })),
    ...extra,
  ], { duck: [9, 1.4], muffle: [700, 0.25, 1.4], room: Math.min(1, v.hall + 0.2), jitter: 0.02 });
}

/** The boss card shatters: a crack, a spray of shards, the chord falling in bells, a low thud. */
export function shatter(v: BossVoice, extra: readonly CueLayer[] = []): CueDef {
  const bells = chordOf(v, 3).reverse();
  return bossCue(v, 'shatter', [
    noise(6000, 0.3, 0.2, { q: 1.1 }),
    noise(4200, 0.03, 0.07, { at: 0.04, q: 1.6, repeat: { times: 6, every: 0.045 } }),
    ...bells.map((f, i) => tone('triangle', f, 0.9, 0.035, { at: 0.03 + i * 0.07 })),
    tone('sine', v.root * 0.8, 0.7, 0.3, { freqEnd: v.root / 2.5, ...drv(v, 0.5) }),
    ...extra,
  ], { duck: [5, 0.4], room: Math.min(1, v.hall + 0.15), jitter: 0.03 });
}
