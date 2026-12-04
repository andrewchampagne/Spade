/**
 * The slice's music (DESIGN_BIBLE §16.1, §16.2): original sketches for the SNES-like sequencer. UIAUDIO owns
 * every song in Phase 3 and may override these ids. Step strings: `SongDef` (src/schema/pack.ts). Pure data.
 *
 * `clubs.explore`: D dorian, 6/8, 56 bpm (the dotted quarter), 28 bars = 60 s. Music box, harp, a low pad and
 * drips in a long echo. Nil's "deal" motif (1, ♭3, 2, 5: three quick, one held = D F E A) opens theme A, is
 * transposed onto the fifth in the climax (A C B E) and is left unfinished (D F E, no A) in the outro.
 * `clubs.combat`: the same 28 bars in lockstep: frame drums (doum/tek), a shaker, a driving bass ostinato,
 * driven plucks with a thin pulse edge. `table`: D minor, 3/4, 60 bpm, 8 bars = 24 s: low pad, music box, the
 * Dealer's slow motif (5, 4, ♭3, 1 = A G F D) with Nil's motif hinted once.
 */
import type { SongDef } from '../../schema/index.ts';

/** n tokens of `tok` (rests or holds). */
const fill = (tok: string, n: number): string => Array<string>(n).fill(tok).join(' ');
/** A token held for `steps` steps. */
const held = (tok: string, steps = 12): string => `${tok} ${fill('-', steps - 1)}`;
const REST = fill('.', 12);
/** Bars joined with bar lines. */
const bars = (...b: readonly string[]): string => b.join(' | ');
/** A 4-bar (48-step) string with `tok` at the given steps. */
const hits = (tok: string, ...at: readonly number[]): string =>
  Array.from({ length: 48 }, (_, i) => (at.includes(i) ? tok : '.')).join(' ');

// ── ♣: D dorian ───────────────────────────────────────────────────────────────────────────────────
type Chord = 'Dm' | 'C' | 'G' | 'Am' | 'F' | 'Em';
const PROG: Readonly<Record<string, readonly Chord[]>> = {
  in: ['Dm', 'Dm', 'G', 'Dm'],
  a: ['Dm', 'C', 'G', 'Dm'],
  b: ['F', 'C', 'Am', 'G'],
  a2: ['Dm', 'C', 'G', 'Am'],
  c: ['Em', 'Am', 'F', 'G'],
  d: ['Dm', 'F', 'C', 'G'],
  out: ['Dm', 'C', 'G', 'Am'],
};
const ORDER = ['in', 'a', 'b', 'a2', 'c', 'd', 'out'] as const;

const PAD: Readonly<Record<Chord, string>> = { Dm: 'D3+F3+A3', C: 'C3+E3+G3', G: 'B2+D3+G3', Am: 'A2+C3+E3', F: 'A2+C3+F3', Em: 'B2+E3+G3' };
const ROOT: Readonly<Record<Chord, string>> = { Dm: 'D2', C: 'C2', G: 'G2', Am: 'A1', F: 'F2', Em: 'E2' };
/** Harp arpeggio in eighths: root, fifth, octave, tenth, octave, fifth. */
const ARP: Readonly<Record<Chord, readonly string[]>> = {
  Dm: ['D3', 'A3', 'D4', 'F4', 'D4', 'A3'],
  C: ['C3', 'G3', 'C4', 'E4', 'C4', 'G3'],
  G: ['G2', 'D3', 'G3', 'B3', 'G3', 'D3'],
  Am: ['A2', 'E3', 'A3', 'C4', 'A3', 'E3'],
  F: ['F2', 'C3', 'F3', 'A3', 'F3', 'C3'],
  Em: ['E3', 'B3', 'E4', 'G4', 'E4', 'B3'],
};
const arp = (c: Chord): string => ARP[c].map((n) => `${n} -`).join(' ');
const halfArp = (c: Chord): string => `${ARP[c].slice(0, 3).map((n) => `${n} -`).join(' ')} ${fill('.', 6)}`;

/** The music box line, 4 bars per pattern (12 sixteenths per bar). */
const BOX: Readonly<Record<string, string>> = {
  in: bars(REST, '. . . . . . A5 - - - - -', '. . . . . . B5 - - - - -', REST),
  a: bars('D5 - F5 - E5 - A5! - - - - -', '. . . . . . G5 - F5 - E5 -', 'D5 - - - - - B4 - - - D5 -', held('A4')),
  b: bars('C6 - - - A5 - F5 - - - A5 -', 'G5 - - - - - E5 - - - - -', 'C6 - B5 - A5 - E5 - - - - -', `D5 - - - - - ${fill('.', 6)}`),
  a2: bars('D5 - F5 - E5 - A5! - - - - -', '. . . . . . E5 - G5 - C6 -', 'B5 - - - - - A5 - G5 - B5 -', held('A5')),
  c: bars(REST, '. . . . . . E6? - - - - -', REST, '. . . . . . D6? - - - B5? -'),
  d: bars('A5 - C6 - B5 - E6! - - - - -', '. . . . . . C6 - A5 - F5 -', 'E5 - - - - - G5 - - - - -', 'D5 - - - - - B4 - - - - -'),
  out: bars(`D5 - F5 - E5 - ${fill('.', 6)}`, REST, '. . . . . . D5? - - - - -', REST),
};
const HARP: Readonly<Record<string, (c: Chord, i: number) => string>> = {
  in: (c, i) => (i % 2 === 0 ? halfArp(c) : REST),
  a: (c) => halfArp(c),
  b: (c) => arp(c),
  a2: (c) => arp(c),
  c: (c) => arp(c),
  d: (c) => arp(c),
  out: (c) => halfArp(c),
};
const DRIPS: Readonly<Record<string, string>> = {
  in: hits('d', 4, 21, 26, 43),
  a: hits('d?', 11, 29),
  b: hits('d?', 3, 34),
  a2: hits('d?', 9, 40),
  c: hits('d', 2, 8, 28, 35, 45),
  d: hits('d?', 18, 37),
  out: hits('d', 5, 20, 31, 44),
};

const explorePatterns = Object.fromEntries(
  ORDER.map((p) => {
    const prog = PROG[p]!;
    return [p, {
      box: BOX[p]!,
      harp: bars(...prog.map((c, i) => HARP[p]!(c, i))),
      pad: bars(...prog.map((c) => held(PAD[c]))),
      low: bars(...prog.map((c) => held(ROOT[c]))),
      drip: DRIPS[p]!,
    }];
  }),
);

export const CLUBS_EXPLORE: SongDef = {
  id: 'clubs.explore',
  bpm: 56,
  stepsPerBeat: 6,
  echo: { steps: 3, feedback: 0.45 },
  voices: {
    box: { instrument: 'bell', gain: 0.16, echo: 0.5, pan: 0.2, decay: 1.8 },
    harp: { instrument: 'pluck', gain: 0.18, echo: 0.35, pan: -0.25, decay: 2.2 },
    pad: { instrument: 'pad', gain: 0.056, echo: 0.2, cutoff: 900 },
    low: { instrument: 'triangle', gain: 0.11, attack: 0.4, release: 1.2 },
    drip: { instrument: 'noise', gain: 0.11, echo: 0.7, pan: 0.35 },
  },
  patterns: explorePatterns,
  order: ORDER,
};

// ── ♣ combat layer (Hades drive over the same chords) ─────────────────────────────────────────────
const BASS: Readonly<Record<Chord, readonly [string, string, string]>> = {
  Dm: ['D2', 'A2', 'D3'], C: ['C2', 'G2', 'C3'], G: ['G1', 'D2', 'G2'], Am: ['A1', 'E2', 'A2'], F: ['F1', 'C2', 'F2'], Em: ['E2', 'B2', 'E3'],
};
const bassBar = (c: Chord): string => {
  const [r, f, o] = BASS[c];
  return `${r}! . ${r} ${o} . ${r} ${f}! . ${r} ${o} . ${f}`;
};
const PLUCK: Readonly<Record<Chord, readonly [string, string, string, string]>> = {
  Dm: ['D4', 'F4', 'A4', 'D5'], C: ['C4', 'E4', 'G4', 'C5'], G: ['G3', 'B3', 'D4', 'G4'], Am: ['A3', 'C4', 'E4', 'A4'], F: ['F3', 'A3', 'C4', 'F4'], Em: ['E4', 'G4', 'B4', 'E5'],
};
const pluckBar = (c: Chord): string => {
  const [r, t, f, o] = PLUCK[c];
  return `${r}! ${f} ${t} ${f} ${o} ${f} ${t}! ${f} ${r} ${f} ${t} ${f}`;
};
const DRUMS = bars(
  'k! . t? . t . k . t t? t .',
  'k! . t? . t . k . t . t! .',
  'k! . t? . t . k . t t? t .',
  'k! . t . t . l! . l . l t',
);
const SHAKER = 'r! r? r r? r r? r! r? r r? r r?';

const combatPatterns = Object.fromEntries(
  ORDER.map((p) => {
    const prog = PROG[p]!;
    return [p, {
      drum: DRUMS,
      shaker: SHAKER,
      bass: bars(...prog.map(bassBar)),
      pluck: bars(...prog.map(pluckBar)),
      edge: bars(...prog.map(pluckBar)),
    }];
  }),
);

export const CLUBS_COMBAT: SongDef = {
  id: 'clubs.combat',
  bpm: 56,
  stepsPerBeat: 6,
  echo: { steps: 3, feedback: 0.25 },
  voices: {
    drum: { instrument: 'noise', gain: 0.22 },
    shaker: { instrument: 'noise', gain: 0.11, pan: 0.3 },
    bass: { instrument: 'saw', gain: 0.11, cutoff: 650, attack: 0.004, decay: 0.15, release: 0.05 },
    pluck: { instrument: 'pluck', gain: 0.095, echo: 0.15, pan: -0.2, decay: 0.5, cutoff: 3200 },
    edge: { instrument: 'pulse', gain: 0.022, duty: 0.125, pan: 0.2, cutoff: 1800, decay: 0.1, release: 0.04 },
  },
  patterns: combatPatterns,
  order: ORDER,
};

// ── the table: D minor, 3/4 ───────────────────────────────────────────────────────────────────────
type TChord = 'Dm' | 'Bb' | 'Gm' | 'A';
const TPROG: readonly TChord[] = ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'Bb', 'Gm', 'A'];
const TPAD: Readonly<Record<TChord, string>> = { Dm: 'D3+F3+A3', Bb: 'Bb2+D3+F3', Gm: 'G2+Bb2+D3', A: 'A2+C#3+E3' };
const TROOT: Readonly<Record<TChord, string>> = { Dm: 'D2', Bb: 'Bb1', Gm: 'G1', A: 'A1' };

export const TABLE_SONG: SongDef = {
  id: 'table',
  bpm: 60,
  stepsPerBeat: 4,
  echo: { steps: 3, feedback: 0.4 },
  voices: {
    box: { instrument: 'bell', gain: 0.14, echo: 0.5, pan: 0.15, decay: 2 },
    pad: { instrument: 'pad', gain: 0.066, echo: 0.15, cutoff: 700, attack: 1.2, release: 2 },
    low: { instrument: 'triangle', gain: 0.105, attack: 0.6, release: 1.5 },
  },
  patterns: {
    main: {
      // The Dealer (A G F … D), an answer, then Nil's deal motif once, unresolved.
      box: bars(
        '. . . . A5 - - - G5 - - -',
        'F5 - - - - - - - D5 - - -',
        REST,
        'E5? - - - - - - - . . . .',
        'D5 - F5 - E5 - A5 - - - - -',
        REST,
        'G5? - - - Bb5? - - - A5 - - -',
        held('A4'),
      ),
      pad: bars(...TPROG.map((c) => held(TPAD[c]))),
      low: bars(...TPROG.map((c) => held(TROOT[c]))),
    },
  },
  order: ['main'],
};

/** Every core song. */
export const CORE_SONGS: readonly SongDef[] = [CLUBS_EXPLORE, CLUBS_COMBAT, TABLE_SONG];
