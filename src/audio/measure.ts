/**
 * Pure analysis of rendered audio (offline renders, P2-T14's quality bar): levels, a loop-seam check and a
 * 16-bit WAV encoder. No Web Audio, so Node tests run it.
 */

export interface Levels {
  /** Seconds. */
  readonly duration: number;
  /** Sample peak (0–1+) and in dBFS. */
  readonly peak: number;
  readonly peakDb: number;
  /** RMS over the whole render, dBFS. */
  readonly rmsDb: number;
  /** RMS of the loudest 100 ms window, dBFS (short-term loudness, for comparing cues). */
  readonly loudDb: number;
  /** Samples at or beyond full scale. */
  readonly clipped: number;
}

const db = (x: number): number => (x > 0 ? 20 * Math.log10(x) : -Infinity);
const round = (x: number): number => Math.round(x * 10) / 10;

/** Levels of a multichannel render. */
export function measure(channels: readonly Float32Array[], sampleRate: number): Levels {
  const n = channels[0]?.length ?? 0;
  let peak = 0;
  let sum = 0;
  let clipped = 0;
  const win = Math.max(1, Math.round(sampleRate * 0.1));
  let winSum = 0;
  let loud = 0;
  const sq = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s2 = 0;
    for (const ch of channels) {
      const v = ch[i]!;
      const a = Math.abs(v);
      if (a > peak) peak = a;
      if (a >= 1) clipped++;
      s2 += v * v;
    }
    s2 /= channels.length;
    sq[i] = s2;
    sum += s2;
    winSum += s2;
    if (i >= win) winSum -= sq[i - win]!;
    if (i >= win - 1) loud = Math.max(loud, winSum / win);
  }
  if (n < win) loud = sum / Math.max(1, n);
  return {
    duration: n / sampleRate,
    peak: Math.round(peak * 1000) / 1000,
    peakDb: round(db(peak)),
    rmsDb: round(db(Math.sqrt(sum / Math.max(1, n)))),
    loudDb: round(db(Math.sqrt(loud))),
    clipped,
  };
}

/**
 * A click check around a sample index (a loop seam): the largest sample-to-sample jump within ±`radius`
 * samples, against the median jump of the whole channel. A click shows as a ratio far above the music's own.
 */
export function seamJump(ch: Float32Array, at: number, radius = 256): { readonly maxJump: number; readonly typical: number; readonly ratio: number } {
  const jumps: number[] = [];
  for (let i = 1; i < ch.length; i += 7) jumps.push(Math.abs(ch[i]! - ch[i - 1]!));
  jumps.sort((a, b) => a - b);
  const typical = jumps.length ? jumps[Math.floor(jumps.length * 0.99)]! : 0;
  let maxJump = 0;
  for (let i = Math.max(1, at - radius); i < Math.min(ch.length, at + radius); i++) maxJump = Math.max(maxJump, Math.abs(ch[i]! - ch[i - 1]!));
  return { maxJump, typical, ratio: typical > 0 ? maxJump / typical : 0 };
}

/** Encodes 16-bit PCM WAV bytes. */
export function encodeWav(channels: readonly Float32Array[], sampleRate: number): Uint8Array {
  const nch = channels.length;
  const n = channels[0]?.length ?? 0;
  const data = n * nch * 2;
  const buf = new ArrayBuffer(44 + data);
  const v = new DataView(buf);
  const str = (o: number, s: string): void => {
    for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
  };
  str(0, 'RIFF');
  v.setUint32(4, 36 + data, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, nch, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * nch * 2, true);
  v.setUint16(32, nch * 2, true);
  v.setUint16(34, 16, true);
  str(36, 'data');
  v.setUint32(40, data, true);
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (const ch of channels) {
      const s = Math.max(-1, Math.min(1, ch[i]!));
      v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      o += 2;
    }
  }
  return new Uint8Array(buf);
}
