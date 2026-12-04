/**
 * The cue synth (ARCHITECTURE §9, DESIGN_BIBLE §16.3): plays a `CueDef` as layered oscillators and filtered
 * noise, each with an attack–hold–decay envelope, pitch or filter sweeps, vibrato and repeats.
 * Works on any `BaseAudioContext`, so offline renders sound exactly like the game. The demo's card cues
 * (C:\dev\Spade\src\audio\sfx.ts) live on as data in src/content/core/cues.ts (`table.*`).
 */
import type { CueDef, CueLayer } from '../schema/index.ts';
import { noiseSamples } from './dsp.ts';

export interface CueOpts {
  /** Context time to start (default: now). */
  readonly when?: number;
  /** Gain multiplier. */
  readonly gain?: number;
  /** Stereo position, −1 … 1. */
  readonly pan?: number;
  /** 0–1 random source for jitter (default Math.random; offline renders pass a seeded one). */
  readonly rand?: () => number;
}

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();

/** Two seconds of shared white noise per context. */
export function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  let b = noiseCache.get(ctx);
  if (!b) {
    const len = ctx.sampleRate * 2;
    b = ctx.createBuffer(1, len, ctx.sampleRate);
    b.getChannelData(0).set(noiseSamples(len));
    noiseCache.set(ctx, b);
  }
  return b;
}

/** Seconds from the cue's start to the end of its last layer (incl. repeats). */
export function cueLength(def: CueDef): number {
  let end = 0;
  for (const l of def.layers) {
    const reps = l.repeat ? (l.repeat.times - 1) * l.repeat.every : 0;
    end = Math.max(end, (l.at ?? 0) + reps + l.attack + (l.hold ?? 0) + l.decay);
  }
  return end;
}

const output = (ctx: BaseAudioContext, dest: AudioNode, gain: number, pan: number): GainNode => {
  const g = ctx.createGain();
  g.gain.value = gain;
  if (pan) {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    g.connect(p).connect(dest);
  } else g.connect(dest);
  return g;
};

/** Plays a cue; returns the context time it ends. */
export function playCue(ctx: BaseAudioContext, dest: AudioNode, def: CueDef, o: CueOpts = {}): number {
  const t0 = o.when ?? ctx.currentTime;
  const rand = o.rand ?? Math.random;
  const out = output(ctx, dest, o.gain ?? 1, o.pan ?? 0);
  const spread = def.jitter ?? 0;
  const base = 1 + (rand() * 2 - 1) * spread;
  let end = t0;
  for (const l of def.layers) {
    if (l.gain <= 0) continue;
    const times = Math.max(1, l.repeat?.times ?? 1);
    for (let r = 0; r < times; r++) {
      const pitch = r === 0 ? base : 1 + (rand() * 2 - 1) * spread;
      const t = t0 + (l.at ?? 0) + r * (l.repeat?.every ?? 0);
      end = Math.max(end, playLayer(ctx, out, l, t, pitch, rand));
    }
  }
  return end;
}

function playLayer(ctx: BaseAudioContext, out: AudioNode, l: CueLayer, t: number, pitch: number, rand: () => number): number {
  const a = Math.max(0.001, l.attack);
  const h = Math.max(0, l.hold ?? 0);
  const d = Math.max(0.005, l.decay);
  const end = t + a + h + d;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(l.gain, t + a);
  if (h > 0) env.gain.setValueAtTime(l.gain, t + a + h);
  env.gain.exponentialRampToValueAtTime(0.0001, end);
  env.connect(out);
  if (l.wave === 'noise') {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    src.loop = true;
    src.playbackRate.value = 0.85 + rand() * 0.3;
    const f = ctx.createBiquadFilter();
    f.type = l.filter ?? 'bandpass';
    f.Q.value = l.q ?? 1;
    f.frequency.setValueAtTime(l.freq * pitch, t);
    if (l.freqEnd) f.frequency.exponentialRampToValueAtTime(l.freqEnd * pitch, end);
    src.connect(f).connect(env);
    src.start(t, rand() * 1.5);
    src.stop(end + 0.02);
    return end;
  }
  const osc = ctx.createOscillator();
  osc.type = l.wave === 'saw' ? 'sawtooth' : l.wave;
  osc.frequency.setValueAtTime(l.freq * pitch, t);
  if (l.freqEnd) osc.frequency.exponentialRampToValueAtTime(l.freqEnd * pitch, end);
  if (l.detune) osc.detune.value = l.detune;
  if (l.vibrato) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = l.vibrato[0];
    const depth = ctx.createGain();
    depth.gain.value = l.vibrato[1];
    lfo.connect(depth).connect(osc.detune);
    lfo.start(t);
    lfo.stop(end + 0.02);
  }
  if (l.cutoff) {
    const f = ctx.createBiquadFilter();
    f.type = l.filter ?? 'lowpass';
    f.Q.value = l.q ?? 1;
    f.frequency.setValueAtTime(l.cutoff, t);
    if (l.cutoffEnd) f.frequency.exponentialRampToValueAtTime(l.cutoffEnd, end);
    osc.connect(f).connect(env);
  } else osc.connect(env);
  osc.start(t);
  osc.stop(end + 0.02);
  return end;
}

/** Plays a decoded audio file (an override); returns the context time it ends. */
export function playBuffer(ctx: BaseAudioContext, dest: AudioNode, buffer: AudioBuffer, o: CueOpts = {}): number {
  const t0 = o.when ?? ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.connect(output(ctx, dest, o.gain ?? 1, o.pan ?? 0));
  src.start(t0);
  return t0 + buffer.duration;
}
