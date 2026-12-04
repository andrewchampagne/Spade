/**
 * Offline renders (P2-T14's quality bar; UIAUDIO's audition tool in Phase 3): renders a cue or a song through
 * the same buses as the game into an `OfflineAudioContext`, deterministically (seeded jitter), and measures it.
 * Browser only. From a Playwright page on the dev server: `const m = await import('/src/audio/offline.ts')`.
 */
import { createMixer, duck } from './mixer.ts';
import { encodeWav, measure, seamJump, type Levels } from './measure.ts';
import { audioRegistry } from './engine.ts';
import { Sequencer } from './sequencer.ts';
import { cueLength, playCue } from './sfx.ts';

const RATE = 44100;

const seeded = (seed: number): (() => number) => {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

const channels = (b: AudioBuffer): Float32Array[] => Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i));

/** Renders one cue (through sfx/ui bus, master and limiter at default volumes). */
export async function renderCue(id: string, seed = 1): Promise<AudioBuffer> {
  const r = audioRegistry().cue(id);
  if (!r || r.kind !== 'synth') throw new Error(`no synth cue '${id}'`);
  const len = cueLength(r.def) + 0.35;
  const ctx = new OfflineAudioContext(2, Math.ceil(len * RATE), RATE);
  const mix = createMixer(ctx);
  playCue(ctx, r.def.bus === 'ui' ? mix.ui : mix.sfx, r.def, { when: 0.02, rand: seeded(seed) });
  return ctx.startRendering();
}

/**
 * Renders a song for `seconds` (its combat layer on from the start, or faded in at `combatAt` s), plus any cues
 * at given times (to hear music under sfx and the duck).
 */
export async function renderSong(
  id: string,
  seconds: number,
  o: { readonly combat?: boolean; readonly combatAt?: number; readonly cues?: readonly (readonly [string, number])[] } = {},
): Promise<AudioBuffer> {
  const reg = audioRegistry();
  const song = reg.song(id);
  if (!song) throw new Error(`no song '${id}'`);
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
  const mix = createMixer(ctx);
  const seq = new Sequencer(ctx, mix.music, song, reg.combatOf(id), o.combat ?? false);
  seq.begin(0);
  if (o.combatAt !== undefined) seq.setCombat(true, o.combatAt);
  seq.schedule(seconds);
  const rand = seeded(7);
  const ducking = { until: 0, db: 0 };
  for (const [cid, at] of o.cues ?? []) {
    const r = reg.cue(cid);
    if (r?.kind !== 'synth') continue;
    playCue(ctx, r.def.bus === 'ui' ? mix.ui : mix.sfx, r.def, { when: at, rand });
    if (r.def.duck) duck(mix, ducking, r.def.duck[0], r.def.duck[1], at);
  }
  return ctx.startRendering();
}

/** Levels of a render. */
export function levels(b: AudioBuffer): Levels {
  return measure(channels(b), b.sampleRate);
}

/** Loop-seam click check at `seconds` (left channel). */
export function seam(b: AudioBuffer, seconds: number): ReturnType<typeof seamJump> {
  return seamJump(b.getChannelData(0), Math.round(seconds * b.sampleRate));
}

/** Levels of `[from, to)` seconds of a render. */
export function levelsOf(b: AudioBuffer, from: number, to: number): Levels {
  const a = Math.round(from * b.sampleRate);
  const z = Math.round(to * b.sampleRate);
  return measure(channels(b).map((c) => c.subarray(a, z)), b.sampleRate);
}

/** The render as base64 16-bit WAV (for Playwright to write to disk). */
export function wavBase64(b: AudioBuffer): string {
  const bytes = encodeWav(channels(b), b.sampleRate);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
