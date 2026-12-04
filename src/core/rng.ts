/**
 * Deterministic RNG: sfc32 seeded through splitmix32 (ported from the demo; `peekRemix` from v1).
 * Pure TypeScript: safe in src/sim (no wall clock, no Math.random).
 *
 * Streams (ARCHITECTURE §4.2): `deck` (order, holo), `void` (the Void order), `level`, `actors`, `loot`,
 * `shop`, `reel`, each derived from the run seed. `vfx` is presentation-only and may diverge.
 */

/** The named streams; `<name>:<suffix>` derives a sub-stream (e.g. `level:4C`). */
export type RngStreamName = 'deck' | 'void' | 'level' | 'actors' | 'loot' | 'shop' | 'reel' | 'vfx' | `${string}:${string}`;

export function splitmix32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x9e3779b9) >>> 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
    return (z ^ (z >>> 16)) >>> 0;
  };
}

/** FNV-1a 32-bit hash of a string. */
export function hashString(str: string, seed = 0x811c9dc5): number {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Mix two 32-bit values into one well-distributed seed. */
export function mixSeed(a: number, b: number): number {
  const sm = splitmix32((a ^ Math.imul(b >>> 0, 0x9e3779b1)) >>> 0);
  sm();
  return sm();
}

export type RngState = [number, number, number, number];

export class Rng {
  private a: number;
  private b: number;
  private c: number;
  private d: number;

  constructor(seed: number) {
    const sm = splitmix32(seed);
    this.a = sm();
    this.b = sm();
    this.c = sm();
    this.d = sm();
    for (let i = 0; i < 12; i++) this.nextU32();
  }

  static fromState(state: RngState): Rng {
    const r = new Rng(0);
    r.setState(state);
    return r;
  }

  getState(): RngState {
    return [this.a, this.b, this.c, this.d];
  }

  setState(s: RngState): void {
    this.a = s[0] >>> 0;
    this.b = s[1] >>> 0;
    this.c = s[2] >>> 0;
    this.d = s[3] >>> 0;
  }

  /** Raw 32-bit unsigned integer. */
  nextU32(): number {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return t >>> 0;
  }

  /** Uniform float in [0, 1). */
  next(): number {
    return this.nextU32() / 4294967296;
  }

  /** Uniform integer in [0, n). */
  int(n: number): number {
    if (n <= 1) return 0;
    return Math.floor(this.next() * n);
  }

  /** Uniform integer in [min, max] inclusive. */
  intRange(min: number, max: number): number {
    return min + this.int(max - min + 1);
  }

  /** Uniform float in [min, max). */
  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  sign(): 1 | -1 {
    return this.next() < 0.5 ? -1 : 1;
  }

  pick<T>(arr: readonly T[]): T {
    if (arr.length === 0) throw new Error('Rng.pick on empty array');
    return arr[this.int(arr.length)]!;
  }

  /** Fisher–Yates, in place. */
  shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      const t = arr[i]!;
      arr[i] = arr[j]!;
      arr[j] = t;
    }
    return arr;
  }

  /** Approximate standard normal (sum of uniforms; deterministic and cheap). */
  gauss(): number {
    let s = 0;
    for (let i = 0; i < 6; i++) s += this.next();
    return (s - 3) / Math.SQRT1_2; // sum of 6 U(0,1): mean 3, variance 0.5
  }

  /** Binomial(n, p) by direct trials (n is small in our uses). */
  binomial(n: number, p: number): number {
    let k = 0;
    for (let i = 0; i < n; i++) if (this.next() < p) k++;
    return k;
  }
}

/** Named, independent RNG streams derived from one run seed. */
export class RngStreams {
  private readonly streams = new Map<string, Rng>();
  constructor(public readonly seed: number) {}

  get(name: RngStreamName): Rng {
    let r = this.streams.get(name);
    if (!r) {
      r = new Rng(mixSeed(this.seed, hashString(name)));
      this.streams.set(name, r);
    }
    return r;
  }

  /** Re-mix a stream with extra entropy (e.g. each riffle/wash re-mixes `deck`). */
  remix(name: RngStreamName, entropy: number): Rng {
    const r = this.peekRemix(name, entropy);
    this.streams.set(name, r);
    return r;
  }

  /** The stream `remix(name, entropy)` would install, without installing it (a preview that changes nothing). */
  peekRemix(name: RngStreamName, entropy: number): Rng {
    const s = this.get(name).getState();
    return new Rng(mixSeed(s[0] ^ s[2], (entropy ^ s[1] ^ s[3]) >>> 0));
  }

  snapshot(): Record<string, RngState> {
    const out: Record<string, RngState> = {};
    for (const [k, v] of this.streams) out[k] = v.getState();
    return out;
  }

  restore(snap: Record<string, RngState>): void {
    this.streams.clear();
    for (const k of Object.keys(snap)) this.streams.set(k, Rng.fromState(snap[k]!));
  }
}

/** Seed for a new run when none is forced: derived from an entropy value supplied by the caller. */
export function seedFromEntropy(entropy: number): number {
  return mixSeed(entropy >>> 0, 0x5bade) >>> 0;
}
