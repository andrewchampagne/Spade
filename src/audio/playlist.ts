/**
 * The game's music (the user, 2026-12-10: "loop between these two audios the entire game"): two recorded tracks,
 * `assets/uiaudio/music/*.mp3`, played back to back forever with an equal-power crossfade. It replaces the
 * per-card sequencer songs; song ids passed to `audio.music()` no longer pick the music.
 *
 * "Freshened" live, on the way to the music bus:
 *   - each track's lead-in and tail silence is trimmed, and its loudness is matched to the other's (gated RMS);
 *   - one shared master chain: rumble high-pass, a small low-mid cut (mud), a touch of presence and air,
 *     and a gentle glue compressor.
 * Only the compressed bytes stay in memory; a track is decoded shortly before it plays and dropped after.
 */
import mainTheme from '../../assets/uiaudio/music/main-theme.mp3?url';
import feltPiano from '../../assets/uiaudio/music/felt-piano-motif.mp3?url';

export interface Track {
  readonly id: string;
  readonly url: string;
}

/** The loop, in order. */
export const TRACKS: readonly Track[] = [
  { id: 'main-theme', url: mainTheme },
  { id: 'felt-piano-motif', url: feltPiano },
];

/** Crossfade between tracks (s), the very first fade-in (s), and how early the next track is decoded (s). */
const XFADE = 4;
const FIRST_FADE = 1.5;
const PREP_AHEAD = 20;
/** Loudness target (gated RMS, dBFS) and the clamp on the matching gain. */
const TARGET_DB = -18;
const MIN_GAIN = 0.25;
const MAX_GAIN = 3;
/** Below this a sample counts as silence for trimming (dBFS). */
const SILENCE_DB = -55;

const db = (x: number): number => 10 ** (x / 20);

interface Prepared {
  readonly buf: AudioBuffer;
  /** Where the music starts and how long it runs, after trimming (s). */
  readonly offset: number;
  readonly length: number;
  readonly gain: number;
}

/** Trims silence and measures loudness (pure, on the decoded samples). */
export function analyse(channels: readonly Float32Array[], rate: number): { offset: number; length: number; gain: number } {
  const n = channels[0]?.length ?? 0;
  const floor = db(SILENCE_DB);
  const loud = (i: number): boolean => channels.some((c) => Math.abs(c[i]!) > floor);
  let a = 0;
  while (a < n && !loud(a)) a++;
  let b = n - 1;
  while (b > a && !loud(b)) b--;
  if (b <= a) return { offset: 0, length: n / rate, gain: 1 };
  // Gated RMS: 400 ms blocks, quiet blocks (below -50 dBFS) left out so long fades don't skew it.
  const block = Math.max(1, Math.round(rate * 0.4));
  const gate = db(-50) ** 2;
  let sum = 0;
  let count = 0;
  for (let s = a; s <= b; s += block) {
    const e = Math.min(b + 1, s + block);
    let acc = 0;
    for (const c of channels) for (let i = s; i < e; i++) acc += c[i]! * c[i]!;
    const ms = acc / ((e - s) * channels.length);
    if (ms > gate) {
      sum += ms;
      count++;
    }
  }
  const rms = count ? Math.sqrt(sum / count) : 0;
  const gain = rms > 0 ? Math.min(MAX_GAIN, Math.max(MIN_GAIN, db(TARGET_DB) / rms)) : 1;
  return { offset: a / rate, length: (b + 1 - a) / rate, gain };
}

/** The shared "freshen" chain: input node in, `dest` out. */
function masterChain(ctx: BaseAudioContext, dest: AudioNode): { input: AudioNode; nodes: AudioNode[] } {
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 30;
  hp.Q.value = 0.7;
  const mud = ctx.createBiquadFilter();
  mud.type = 'peaking';
  mud.frequency.value = 260;
  mud.Q.value = 0.9;
  mud.gain.value = -2;
  const presence = ctx.createBiquadFilter();
  presence.type = 'peaking';
  presence.frequency.value = 3200;
  presence.Q.value = 0.8;
  presence.gain.value = 1.2;
  const air = ctx.createBiquadFilter();
  air.type = 'highshelf';
  air.frequency.value = 10000;
  air.gain.value = 2.5;
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -22;
  glue.knee.value = 10;
  glue.ratio.value = 2;
  glue.attack.value = 0.025;
  glue.release.value = 0.3;
  const makeup = ctx.createGain();
  makeup.gain.value = db(2.5);
  hp.connect(mud).connect(presence).connect(air).connect(glue).connect(makeup).connect(dest);
  return { input: hp, nodes: [hp, mud, presence, air, glue, makeup] };
}

/** Equal-power fade curves. */
function curve(up: boolean): Float32Array {
  const n = 64;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    c[i] = up ? Math.sin((t * Math.PI) / 2) : Math.cos((t * Math.PI) / 2);
  }
  return c;
}

export class Playlist {
  private readonly input: AudioNode;
  private readonly bytes = new Map<string, Promise<ArrayBuffer>>();
  private index = 0;
  /** When the next track starts (its fade-in overlapping the current one's fade-out), or null before the first. */
  private nextAt: number | null = null;
  private preparing: Promise<Prepared | null> | null = null;
  private started = false;
  /** The track playing now (debug). */
  current: string | null = null;

  constructor(
    private readonly ctx: AudioContext,
    dest: AudioNode,
    private readonly tracks: readonly Track[] = TRACKS,
    private readonly warn: (msg: string) => void = console.warn,
  ) {
    this.input = masterChain(ctx, dest).input;
  }

  /** Starts the loop (idempotent). */
  start(): void {
    if (this.started || !this.tracks.length) return;
    this.started = true;
    // Warm the byte cache for every track; the first one plays as soon as it decodes.
    for (const t of this.tracks) this.fetch(t);
    this.preparing = this.prepare(this.tracks[0]!);
    void this.preparing.then((p) => this.play(p, this.ctx.currentTime + 0.05, FIRST_FADE));
  }

  /** Called on the engine's timer: decodes the next track ahead of its slot and schedules it. */
  pump(): void {
    if (this.nextAt === null || this.preparing) return;
    if (this.ctx.currentTime < this.nextAt - PREP_AHEAD) return;
    const at = this.nextAt;
    this.preparing = this.prepare(this.tracks[this.index]!);
    void this.preparing.then((p) => this.play(p, Math.max(at, this.ctx.currentTime + 0.05), XFADE));
  }

  private fetch(t: Track): Promise<ArrayBuffer> {
    let b = this.bytes.get(t.url);
    if (!b) {
      b = fetch(t.url).then((r) => {
        if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
        return r.arrayBuffer();
      });
      this.bytes.set(t.url, b);
      b.catch(() => this.bytes.delete(t.url)); // retry on the next lap
    }
    return b;
  }

  private async prepare(t: Track): Promise<Prepared | null> {
    try {
      // decodeAudioData detaches its argument: decode a copy so the compressed bytes stay for the next lap.
      const buf = await this.ctx.decodeAudioData((await this.fetch(t)).slice(0));
      const channels = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i));
      return { buf, ...analyse(channels, buf.sampleRate) };
    } catch (e) {
      this.warn(`[audio] could not load music '${t.id}': ${String(e)}`);
      return null;
    }
  }

  private play(p: Prepared | null, when: number, fadeIn: number): void {
    this.preparing = null;
    const track = this.tracks[this.index]!;
    this.index = (this.index + 1) % this.tracks.length;
    if (!p) {
      // Skip a track that failed; try the next one a little later.
      this.nextAt = when + 5;
      return;
    }
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = p.buf;
    const g = ctx.createGain();
    src.connect(g).connect(this.input);
    const fade = Math.min(XFADE, p.length / 3);
    // Curves only (no other events at their edges: overlapping automation throws).
    g.gain.value = 0;
    g.gain.setValueCurveAtTime(curve(true).map((v) => v * p.gain), when, Math.min(fadeIn, p.length / 3));
    const outAt = when + p.length - fade;
    g.gain.setValueCurveAtTime(curve(false).map((v) => v * p.gain), outAt, fade);
    src.start(when, p.offset, p.length);
    src.onended = () => {
      src.disconnect();
      g.disconnect();
    };
    setTimeout(() => (this.current = track.id), Math.max(0, (when - ctx.currentTime) * 1000));
    this.nextAt = outAt;
  }
}
