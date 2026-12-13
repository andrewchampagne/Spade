/**
 * Pure signal helpers for the synth and sequencer (no Web Audio, so Node tests can run them):
 * deterministic noise, Karplus–Strong plucks, pulse-wave harmonics, a step hash.
 */

/** Deterministic white noise in −1 … 1 (xorshift32). */
export function noiseSamples(n: number, seed = 0x2545f491): Float32Array {
  const d = new Float32Array(n);
  let s = seed >>> 0 || 1;
  for (let i = 0; i < n; i++) {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    d[i] = (s / 4294967296) * 2 - 1;
  }
  return d;
}

/** A stable 0–1 hash of an integer (drip pitches, humanising) so every loop pass sounds the same. */
export function hash01(n: number): number {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * Karplus–Strong plucked string: a noise burst in a delay line of one period, averaged each pass.
 * `ring`: seconds for the fundamental to fall 60 dB. `brightness` (0–1) lowpasses the excitation (harp ≈ 0.5).
 * Returns a mono buffer normalised to peak 1, with a 10 ms fade at the end.
 */
export function karplusStrong(
  freq: number,
  sampleRate: number,
  seconds: number,
  opts: { readonly ring?: number; readonly brightness?: number; readonly seed?: number } = {},
): Float32Array {
  const ring = opts.ring ?? 2;
  const bright = Math.min(1, Math.max(0.05, opts.brightness ?? 0.5));
  // The two-point average delays half a sample: one period = N + 0.5 samples.
  const n = Math.max(2, Math.round(sampleRate / freq - 0.5));
  const buf = noiseSamples(n, opts.seed ?? 0x1234567 + n);
  let y = 0;
  let mean = 0;
  for (let i = 0; i < n; i++) {
    y += bright * (buf[i]! - y);
    buf[i] = y;
    mean += y;
  }
  mean /= n;
  for (let i = 0; i < n; i++) buf[i] = buf[i]! - mean;
  // Per-period loss so the fundamental decays 60 dB in `ring` s, after the averaging filter's own loss cos(πf/sr).
  const c = Math.cos((Math.PI * freq) / sampleRate);
  const damp = Math.min(1, 0.001 ** (1 / Math.max(1, freq * ring)) / c);
  const len = Math.max(1, Math.round(seconds * sampleRate));
  const out = new Float32Array(len);
  let idx = 0;
  let peak = 0;
  for (let i = 0; i < len; i++) {
    const a = buf[idx]!;
    const next = (idx + 1) % n;
    out[i] = a;
    buf[idx] = damp * 0.5 * (a + buf[next]!);
    idx = next;
    const m = Math.abs(a);
    if (m > peak) peak = m;
  }
  const g = peak > 0 ? 1 / peak : 1;
  const fade = Math.min(len, Math.round(sampleRate * 0.01));
  for (let i = 0; i < len; i++) {
    const f = i >= len - fade ? (len - 1 - i) / fade : 1;
    out[i] = out[i]! * g * f;
  }
  return out;
}

/** Cosine-series harmonics of a pulse wave with the given duty (for `createPeriodicWave`); index 0 is DC (0). */
export function pulseHarmonics(duty: number, count = 64): { readonly real: Float32Array; readonly imag: Float32Array } {
  const real = new Float32Array(count);
  const imag = new Float32Array(count);
  for (let k = 1; k < count; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
  return { real, imag };
}

/** Decibels to a gain factor. */
export function dbToGain(db: number): number {
  return 10 ** (db / 20);
}

/**
 * The shared room's impulse (P4-SFX): two channels of decaying noise, darkening as it fades (a one-pole lowpass
 * that closes from `bright` to a tenth of it), after a short pre-delay, so big hits and bosses get a stone-hall tail.
 * `seconds` is the time to fall 60 dB. Each channel is seeded apart (stereo width) and normalised to unit energy, so a
 * send of 1 returns a tail about as loud as the dry sound (a ConvolverNode with `normalize = false`).
 */
export function roomImpulse(sampleRate: number, seconds = 1.2, opts: { readonly predelay?: number; readonly bright?: number } = {}): Float32Array[] {
  const pre = Math.round((opts.predelay ?? 0.012) * sampleRate);
  const len = pre + Math.round(seconds * sampleRate);
  const bright = opts.bright ?? 0.55;
  return [0x51ade, 0x7ab1e].map((seed) => {
    const n = noiseSamples(len, seed);
    const out = new Float32Array(len);
    let y = 0;
    let energy = 0;
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / sampleRate;
      const env = Math.exp((-6.9 * t) / seconds);
      const k = bright * (1 - 0.9 * Math.min(1, t / seconds));
      y += k * (n[i]! - y);
      out[i] = y * env;
      energy += out[i]! * out[i]!;
    }
    const g = energy > 0 ? 1 / Math.sqrt(energy) : 1;
    for (let i = pre; i < len; i++) out[i] = out[i]! * g;
    return out;
  });
}

/** A tanh waveshaper curve for `drive` 0–1 (gain 1 at 0, hard grit at 1), normalised so ±1 maps to ±1. */
export function driveCurve(drive: number, size = 1024): Float32Array {
  const k = 1 + Math.max(0, Math.min(1, drive)) * 24;
  const norm = Math.tanh(k);
  const c = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    const x = (i / (size - 1)) * 2 - 1;
    c[i] = Math.tanh(k * x) / norm;
  }
  return c;
}
