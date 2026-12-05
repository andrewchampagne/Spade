/**
 * The sequencer's instruments (ARCHITECTURE §9): pulse (duty), triangle, saw, pad, pluck (Karplus–Strong),
 * bell (an FM music box) and noise drums. Each plays one note at a context time into a voice's input node.
 */
import type { VoiceDef } from '../schema/index.ts';
import { hash01, karplusStrong, pulseHarmonics } from './dsp.ts';
import { noiseBuffer } from './sfx.ts';

/** One note to play. */
export interface NoteSpec {
  /** Frequencies (a chord) — empty for drums. */
  readonly freqs: readonly number[];
  /** Drum letter, for noise voices. */
  readonly drum?: string;
  /** Start (context time). */
  readonly when: number;
  /** Seconds the note is held (its steps). */
  readonly gate: number;
  /** Velocity (1 normal). */
  readonly vel: number;
  /** A stable per-note number (the loop step) for deterministic variation. */
  readonly seed: number;
}

interface Env {
  readonly attack: number;
  readonly decay: number;
  readonly sustain: number;
  readonly release: number;
  readonly cutoff: number;
}

const DEFAULTS: Readonly<Record<string, Env>> = {
  pulse: { attack: 0.005, decay: 0.25, sustain: 0.6, release: 0.08, cutoff: 3500 },
  triangle: { attack: 0.005, decay: 0.3, sustain: 0.7, release: 0.1, cutoff: 0 },
  saw: { attack: 0.02, decay: 0.3, sustain: 0.7, release: 0.15, cutoff: 1600 },
  pad: { attack: 0.8, decay: 1, sustain: 0.85, release: 1.5, cutoff: 1000 },
  pluck: { attack: 0, decay: 1.6, sustain: 0, release: 0, cutoff: 0 },
  bell: { attack: 0.002, decay: 1.4, sustain: 0, release: 0, cutoff: 0 },
  noise: { attack: 0, decay: 0, sustain: 0, release: 0, cutoff: 0 },
};

const envOf = (v: VoiceDef): Env => {
  const d = DEFAULTS[v.instrument]!;
  return {
    attack: v.attack ?? d.attack, decay: v.decay ?? d.decay, sustain: d.sustain, release: v.release ?? d.release,
    cutoff: v.cutoff ?? d.cutoff,
  };
};

const waveCache = new WeakMap<BaseAudioContext, Map<number, PeriodicWave>>();
function pulseWave(ctx: BaseAudioContext, duty: number): PeriodicWave {
  let m = waveCache.get(ctx);
  if (!m) waveCache.set(ctx, (m = new Map()));
  let w = m.get(duty);
  if (!w) {
    const { real, imag } = pulseHarmonics(duty);
    w = ctx.createPeriodicWave(real, imag);
    m.set(duty, w);
  }
  return w;
}

const ksCache = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>();
function pluckBuffer(ctx: BaseAudioContext, freq: number, ring: number): AudioBuffer {
  let m = ksCache.get(ctx);
  if (!m) ksCache.set(ctx, (m = new Map()));
  const key = `${freq.toFixed(2)}:${ring}`;
  let b = m.get(key);
  if (!b) {
    const secs = Math.min(4, ring + 0.2);
    const data = karplusStrong(freq, ctx.sampleRate, secs, { ring, brightness: 0.55 });
    b = ctx.createBuffer(1, data.length, ctx.sampleRate);
    b.getChannelData(0).set(data);
    m.set(key, b);
  }
  return b;
}

/** Attack, decay to sustain, then release from the gate's end (sustained instruments). Returns the stop time. */
function adsr(p: AudioParam, t: number, peak: number, e: Env, gate: number): number {
  const off = Math.max(t + e.attack + 0.01, t + gate);
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + e.attack);
  p.setTargetAtTime(peak * e.sustain, t + e.attack, Math.max(0.01, e.decay / 3));
  p.setTargetAtTime(0, off, Math.max(0.01, e.release / 4));
  return off + e.release * 1.6 + 0.02;
}

/** Plays a note on a voice into `dest`. */
export function playNote(ctx: BaseAudioContext, dest: AudioNode, v: VoiceDef, n: NoteSpec): void {
  if (v.instrument === 'noise') {
    if (n.drum) drum(ctx, dest, n.drum, n.when, n.vel, n.seed);
    return;
  }
  const e = envOf(v);
  const per = n.vel / Math.max(1, Math.sqrt(n.freqs.length));
  for (const f of n.freqs) {
    switch (v.instrument) {
      case 'pluck':
        pluck(ctx, dest, f, n.when, per, e);
        break;
      case 'bell':
        bell(ctx, dest, f, n.when, per, e);
        break;
      case 'pad':
        pad(ctx, dest, f, n, per, e);
        break;
      default:
        tone(ctx, dest, v, f, n, per, e);
    }
  }
}

function filtered(ctx: BaseAudioContext, src: AudioNode, cutoff: number, q = 0.7): AudioNode {
  if (!cutoff) return src;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = cutoff;
  f.Q.value = q;
  src.connect(f);
  return f;
}

function tone(ctx: BaseAudioContext, dest: AudioNode, v: VoiceDef, f: number, n: NoteSpec, gain: number, e: Env): void {
  const o = ctx.createOscillator();
  if (v.instrument === 'pulse') o.setPeriodicWave(pulseWave(ctx, v.duty ?? 0.25));
  else o.type = v.instrument === 'saw' ? 'sawtooth' : 'triangle';
  o.frequency.value = f;
  const g = ctx.createGain();
  filtered(ctx, o, e.cutoff).connect(g).connect(dest);
  const stop = adsr(g.gain, n.when, gain, e, n.gate);
  o.start(n.when);
  o.stop(stop);
}

function pad(ctx: BaseAudioContext, dest: AudioNode, f: number, n: NoteSpec, gain: number, e: Env): void {
  const g = ctx.createGain();
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = e.cutoff;
  lp.Q.value = 0.5;
  lp.connect(g).connect(dest);
  const stop = adsr(g.gain, n.when, gain, e, n.gate);
  const parts: readonly [OscillatorType, number, number][] = [['sawtooth', -8, 0.36], ['sawtooth', 8, 0.36], ['triangle', 0, 0.5]];
  for (const [type, cents, level] of parts) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.detune.value = cents;
    const lg = ctx.createGain();
    lg.gain.value = level;
    o.connect(lg).connect(lp);
    o.start(n.when);
    o.stop(stop);
  }
}

function pluck(ctx: BaseAudioContext, dest: AudioNode, f: number, t: number, gain: number, e: Env): void {
  const src = ctx.createBufferSource();
  src.buffer = pluckBuffer(ctx, f, Math.round(e.decay * 10) / 10);
  const g = ctx.createGain();
  g.gain.value = gain;
  filtered(ctx, src, e.cutoff).connect(g).connect(dest);
  src.start(t);
}

/** FM music box: a sine carrier, a 3.5× modulator whose index falls fast (the tine's ping), and a soft octave. */
function bell(ctx: BaseAudioContext, dest: AudioNode, f: number, t: number, gain: number, e: Env): void {
  const end = t + e.attack + e.decay;
  const car = ctx.createOscillator();
  car.frequency.value = f;
  const mod = ctx.createOscillator();
  mod.frequency.value = f * 3.5;
  const idx = ctx.createGain();
  idx.gain.setValueAtTime(f * 1.6, t);
  idx.gain.exponentialRampToValueAtTime(f * 0.08, t + 0.18);
  idx.gain.exponentialRampToValueAtTime(f * 0.02, end);
  mod.connect(idx).connect(car.frequency);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + e.attack);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  car.connect(g).connect(dest);
  const oct = ctx.createOscillator();
  oct.frequency.value = f * 2.002;
  const og = ctx.createGain();
  og.gain.setValueAtTime(0, t);
  og.gain.linearRampToValueAtTime(gain * 0.22, t + e.attack);
  og.gain.exponentialRampToValueAtTime(0.0001, t + e.attack + e.decay * 0.35);
  oct.connect(og).connect(dest);
  for (const o of [car, mod, oct]) {
    o.start(t);
    o.stop(end + 0.02);
  }
}

/** A noise burst through a filter with an exponential decay. */
function burst(ctx: BaseAudioContext, dest: AudioNode, t: number, type: BiquadFilterType, freq: number, q: number, gain: number, decay: number, attack = 0.001): void {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  src.connect(f).connect(g).connect(dest);
  src.start(t, (hash01(Math.round(t * 1000)) * 1.5));
  src.stop(t + attack + decay + 0.02);
}

/** A sine with a pitch drop (drum bodies) or rise (drips). */
function chirp(ctx: BaseAudioContext, dest: AudioNode, t: number, f0: number, f1: number, sweep: number, gain: number, decay: number): void {
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + sweep);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + decay + 0.02);
}

/** Drum kit for noise voices (DESIGN_BIBLE §16.2: frame drums for ♣ combat). */
function drum(ctx: BaseAudioContext, dest: AudioNode, kind: string, t: number, vel: number, seed: number): void {
  const v = vel;
  switch (kind) {
    case 'k': // doum: the frame drum's low centre stroke
      chirp(ctx, dest, t, 120, 52, 0.12, 0.9 * v, 0.42);
      burst(ctx, dest, t, 'lowpass', 260, 0.7, 0.35 * v, 0.09);
      break;
    case 't': // tek: the rim slap
      burst(ctx, dest, t, 'bandpass', 2600, 1.4, 0.55 * v, 0.06);
      chirp(ctx, dest, t, 420, 300, 0.03, 0.18 * v, 0.05);
      break;
    case 's': // snare
      burst(ctx, dest, t, 'highpass', 1500, 0.7, 0.45 * v, 0.16);
      chirp(ctx, dest, t, 210, 160, 0.05, 0.35 * v, 0.09);
      break;
    case 'h': // hat
      burst(ctx, dest, t, 'highpass', 7000, 0.8, 0.22 * v, 0.035);
      break;
    case 'r': // shaker
      burst(ctx, dest, t, 'highpass', 4500, 0.9, 0.16 * v, 0.07, 0.025);
      break;
    case 'l': // low tom
      chirp(ctx, dest, t, 170, 95, 0.15, 0.7 * v, 0.35);
      burst(ctx, dest, t, 'lowpass', 600, 0.7, 0.15 * v, 0.06);
      break;
    case 'd': { // a water drip: a fast upward sine chirp, its pitch varying by step
      const f = 600 + hash01(seed) * 700;
      chirp(ctx, dest, t, f, f * 2.3, 0.045, 0.45 * v, 0.14);
      break;
    }
  }
}
