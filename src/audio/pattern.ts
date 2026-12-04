/**
 * Song patterns and scheduler timing (ARCHITECTURE §9): the pure half of the sequencer, unit-tested in Node.
 * Step-string grammar: `SongDef` in src/schema/pack.ts.
 */
import type { SongDef } from '../schema/index.ts';

/** One note (or chord, or drum hit) on the song's step grid. */
export interface NoteEvent {
  /** Step index in the compiled timeline (0 … totalSteps − 1). */
  readonly step: number;
  /** Steps held: 1 plus the '-' tokens after it. */
  readonly len: number;
  /** MIDI notes (empty for a drum hit). */
  readonly midi: readonly number[];
  /** Drum letter, for noise voices. */
  readonly drum?: string;
  /** Velocity: 1, accent 1.4, soft 0.55. */
  readonly vel: number;
}

/** A song flattened to one timeline per voice, ready for the scheduler. */
export interface CompiledSong {
  /** Seconds per step. */
  readonly stepDur: number;
  /** Steps in one loop. */
  readonly totalSteps: number;
  /** Seconds in one loop. */
  readonly loopSeconds: number;
  /** Events per voice, sorted by step. */
  readonly voices: Readonly<Record<string, readonly NoteEvent[]>>;
}

export const DRUMS = 'ktshrld';
const NOTE_RE = /^([A-G])([#b]?)(\d)$/;
const SEMITONE: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const ACCENT = 1.4;
const SOFT = 0.55;

/** 'C4' → 60, 'A4' → 69, 'F#3' → 54, 'Bb2' → 46. Throws on anything else. */
export function noteToMidi(name: string): number {
  const m = NOTE_RE.exec(name);
  if (!m) throw new Error(`[audio] bad note '${name}'`);
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return SEMITONE[m[1]!]! + acc + (Number(m[3]) + 1) * 12;
}

/** Equal temperament, A4 = 440 Hz. */
export function midiToFreq(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Splits a step string into tokens ('|' bar lines dropped). */
export function tokenize(src: string): string[] {
  return src.split(/\s+/).filter((t) => t !== '' && t !== '|');
}

/** Parses a token list into events. Throws on a bad token (the message names it). */
export function parseTokens(tokens: readonly string[], where = ''): NoteEvent[] {
  const out: { step: number; len: number; midi: number[]; drum?: string; vel: number }[] = [];
  let last: (typeof out)[number] | null = null;
  tokens.forEach((raw, step) => {
    if (raw === '-') {
      if (last) last.len++;
      return;
    }
    last = null;
    if (raw === '.') return;
    let tok = raw;
    let vel = 1;
    if (tok.endsWith('!')) {
      vel = ACCENT;
      tok = tok.slice(0, -1);
    } else if (tok.endsWith('?')) {
      vel = SOFT;
      tok = tok.slice(0, -1);
    }
    if (tok.length === 1 && DRUMS.includes(tok)) {
      last = { step, len: 1, midi: [], drum: tok, vel };
    } else {
      try {
        last = { step, len: 1, midi: tok.split('+').map(noteToMidi), vel };
      } catch {
        throw new Error(`[audio] bad token '${raw}' at step ${step}${where ? ` in ${where}` : ''}`);
      }
    }
    out.push(last);
  });
  return out;
}

/** Parses one step string. */
export function parseSteps(src: string): { readonly length: number; readonly events: readonly NoteEvent[] } {
  const tokens = tokenize(src);
  return { length: tokens.length, events: parseTokens(tokens) };
}

/** Seconds per step. */
export function stepDuration(bpm: number, stepsPerBeat: number): number {
  return 60 / bpm / stepsPerBeat;
}

/**
 * Flattens a song: each pattern in `order` lasts as long as its longest voice string; a shorter string loops
 * inside it; a voice missing from a pattern rests. Holds carry across pattern boundaries.
 */
export function compileSong(song: SongDef): CompiledSong {
  const names = Object.keys(song.voices);
  const lines: Record<string, string[]> = Object.fromEntries(names.map((n) => [n, [] as string[]]));
  let total = 0;
  for (const pid of song.order) {
    const pat = song.patterns[pid];
    if (!pat) throw new Error(`[audio] ${song.id}: pattern '${pid}' is in the order but not defined`);
    for (const v of Object.keys(pat)) if (!song.voices[v]) throw new Error(`[audio] ${song.id}: pattern '${pid}' uses unknown voice '${v}'`);
    const toks = Object.fromEntries(Object.entries(pat).map(([v, s]) => [v, tokenize(s)]));
    const len = Math.max(0, ...Object.values(toks).map((t) => t.length));
    for (const n of names) {
      const t = toks[n] ?? [];
      const line = lines[n]!;
      for (let i = 0; i < len; i++) line.push(t.length ? t[i % t.length]! : '.');
    }
    total += len;
  }
  const voices: Record<string, NoteEvent[]> = {};
  for (const n of names) voices[n] = parseTokens(lines[n]!, `${song.id} voice '${n}'`);
  const stepDur = stepDuration(song.bpm, song.stepsPerBeat);
  return { stepDur, totalSteps: total, loopSeconds: total * stepDur, voices };
}

/** Start time of global step `k` (computed from the start, never accumulated, so it never drifts). */
export function stepTime(start: number, k: number, stepDur: number): number {
  return start + k * stepDur;
}

/**
 * The look-ahead window: the exclusive end of the global steps, from `next`, that start before `horizon`
 * (= now + look-ahead). Schedule steps `next … result − 1`, then set `next = result`.
 */
export function dueUntil(next: number, start: number, stepDur: number, horizon: number): number {
  return Math.max(next, Math.ceil((horizon - start) / stepDur - 1e-9));
}

/** A global step's position in the loop: which loop pass and which step of the timeline. */
export function loopPosition(k: number, totalSteps: number): { readonly pass: number; readonly step: number } {
  return { pass: Math.floor(k / totalSteps), step: ((k % totalSteps) + totalSteps) % totalSteps };
}
