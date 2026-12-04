/**
 * The audio engine (ARCHITECTURE §9): one AudioContext, buses master → music, sfx, ui (`mixer.ts`), cue
 * playback (`sfx.ts`, or a decoded override file), songs (`sequencer.ts`) with crossfades and the combat layer,
 * ducking. The context is created and resumed on the first gesture (pointerdown / keydown); until then cues are
 * dropped and the wanted song waits. `installAudioEngine()` runs once at boot and installs it behind `audio`.
 */
import { PACKS, registry as content } from '../content/packs.ts';
import { installAudio, type AudioApi, type PlayOpts, type Volumes } from './api.ts';
import { createMixer, DEFAULT_VOLUMES, duck, setVolumes, type DuckState, type Mixer } from './mixer.ts';
import { AudioRegistry, overrideFiles, type FamilyOf } from './registry.ts';
import { Sequencer } from './sequencer.ts';
import { playBuffer, playCue } from './sfx.ts';

/** Scheduler look-ahead (s) and timer period (ms); a hidden tab's timers run ~1 Hz, so it looks further ahead. */
const LOOKAHEAD = 0.1;
const LOOKAHEAD_HIDDEN = 1.5;
const TICK_MS = 25;
/** Song crossfade (s). */
const CROSSFADE = 1.2;
/** The same cue within this many seconds plays once (stacked sim events). */
const RETRIGGER = 0.03;
/** Cap on overlapping cues. */
const MAX_CUES = 40;
/** Panning: level px from the listener to full side (scaled by 0.7), and the distance where cues start to fade. */
const PAN_SPAN = 360;
const NEAR = 320;
const FAR = 960;

export class AudioEngine implements AudioApi {
  private ctx: AudioContext | null = null;
  private mix: Mixer | null = null;
  private vols: Volumes = DEFAULT_VOLUMES;
  private wanted: string | null = null;
  private seq: Sequencer | null = null;
  private combat = false;
  private readonly duckState: DuckState = { until: 0, db: 0 };
  private readonly lastPlayed = new Map<string, number>();
  private ends: number[] = [];
  private listener: { x: number; y: number } | null = null;
  private readonly files = new Map<string, AudioBuffer | 'loading' | 'failed'>();
  private readonly warned = new Set<string>();
  private lookahead = LOOKAHEAD;

  constructor(readonly registry: AudioRegistry) {}

  /** Listens for the first gesture and for tab visibility (browser only). */
  attach(): void {
    const gesture = (): void => this.unlock();
    window.addEventListener('pointerdown', gesture, true);
    window.addEventListener('keydown', gesture, true);
    document.addEventListener('visibilitychange', () => {
      this.lookahead = document.hidden ? LOOKAHEAD_HIDDEN : LOOKAHEAD;
      this.pump();
    });
  }

  /** The live context, if it exists and runs. */
  get context(): AudioContext | null {
    return this.ctx?.state === 'running' ? this.ctx : null;
  }

  unlock(): void {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext({ latencyHint: 'interactive' });
      } catch (e) {
        this.warn('ctx', `[audio] no AudioContext: ${String(e)}`);
        return;
      }
      this.mix = createMixer(this.ctx, this.vols);
      setInterval(() => this.pump(), TICK_MS);
    }
    const ctx = this.ctx;
    if (ctx.state === 'running') this.startWanted();
    else void ctx.resume().then(() => this.startWanted(), () => {});
  }

  play(cueId: string, opts: PlayOpts = {}): void {
    const ctx = this.context;
    const mix = this.mix;
    if (!ctx || !mix) return;
    const r = this.registry.cue(cueId);
    if (!r) {
      this.warn(`cue:${cueId}`, `[audio] no cue '${cueId}' (silence)`);
      return;
    }
    const now = ctx.currentTime;
    const last = this.lastPlayed.get(r.id);
    if (last !== undefined && now - last < RETRIGGER) return;
    this.ends = this.ends.filter((t) => t > now);
    if (this.ends.length >= MAX_CUES) return;
    this.lastPlayed.set(r.id, now);
    const def = r.kind === 'synth' ? r.def : content.cue(r.id);
    const bus = (def?.bus ?? (r.id.startsWith('ui.') ? 'ui' : 'sfx')) === 'ui' ? mix.ui : mix.sfx;
    const { pan, gain } = this.place(opts);
    let end = now;
    if (r.kind === 'file') {
      const buf = this.file(ctx, r.url);
      if (buf) end = playBuffer(ctx, bus, buf, { pan, gain });
      else if (def) end = playCue(ctx, bus, def, { pan, gain }); // still decoding: the synth stands in once
    } else end = playCue(ctx, bus, r.def, { pan, gain });
    this.ends.push(end);
    if (def?.duck) this.duck(def.duck[0], def.duck[1]);
  }

  /** Pan and distance gain for a world position, relative to the listener (the camera centre). */
  private place(o: PlayOpts): { pan: number; gain: number } {
    let pan = 0;
    let gain = o.gain ?? 1;
    if (this.listener && o.x !== undefined) {
      const dx = o.x - this.listener.x;
      const dy = (o.y ?? this.listener.y) - this.listener.y;
      pan = Math.max(-1, Math.min(1, dx / PAN_SPAN)) * 0.7;
      const d = Math.hypot(dx, dy);
      if (d > NEAR) gain *= Math.max(0.3, 1 - ((d - NEAR) / (FAR - NEAR)) * 0.7);
    }
    return { pan, gain };
  }

  /** A decoded override file, or null while it loads (or if it failed). */
  private file(ctx: AudioContext, url: string): AudioBuffer | null {
    const f = this.files.get(url);
    if (f instanceof AudioBuffer) return f;
    if (!f) {
      this.files.set(url, 'loading');
      void fetch(url)
        .then((r) => r.arrayBuffer())
        .then((b) => ctx.decodeAudioData(b))
        .then((buf) => this.files.set(url, buf))
        .catch((e: unknown) => {
          this.files.set(url, 'failed');
          this.warn(url, `[audio] could not load ${url}: ${String(e)}`);
        });
    }
    return null;
  }

  /** Sets the listener (the camera centre, level px) for panning. */
  setListener(x: number, y: number): void {
    this.listener = { x, y };
  }

  music(songId: string | null): void {
    // A new song starts calm: the level re-signals combat when an aware enemy is near (BIBLE §16.2).
    if (songId !== this.wanted) this.combat = false;
    this.wanted = songId;
    if (this.context) this.startWanted();
  }

  private startWanted(): void {
    const ctx = this.context;
    const mix = this.mix;
    if (!ctx || !mix) return;
    const id = this.wanted;
    if ((this.seq?.song.id ?? null) === id) return;
    const now = ctx.currentTime;
    const had = this.seq !== null;
    if (this.seq) {
      const old = this.seq;
      const silent = old.stop(now, CROSSFADE);
      setTimeout(() => old.dispose(), (silent - now) * 1000 + 250);
      this.seq = null;
    }
    if (id === null) return;
    const song = this.registry.song(id);
    if (!song) {
      this.warn(`song:${id}`, `[audio] no song '${id}' (silence)`);
      return;
    }
    try {
      const seq = new Sequencer(ctx, mix.music, song, this.registry.combatOf(id), this.combat);
      seq.begin(now + 0.05, had ? CROSSFADE : 0.4);
      seq.schedule(now + this.lookahead);
      this.seq = seq;
    } catch (e) {
      this.warn(`song-err:${id}`, `[audio] song '${id}' failed: ${String(e)}`);
    }
  }

  private pump(): void {
    const ctx = this.context;
    if (ctx) this.seq?.schedule(ctx.currentTime + this.lookahead);
  }

  layer(_name: 'combat', on: boolean): void {
    if (on === this.combat) return;
    this.combat = on;
    if (this.context) this.seq?.setCombat(on);
  }

  duck(db: number, seconds: number): void {
    if (this.mix && this.context) duck(this.mix, this.duckState, db, seconds);
  }

  setVolumes(v: Partial<Volumes>): void {
    this.vols = { ...this.vols, ...v };
    if (this.mix) setVolumes(this.mix, this.vols);
  }

  /** The current song id and combat state (debug). */
  status(): { song: string | null; combat: boolean; state: string } {
    return { song: this.seq?.song.id ?? null, combat: this.combat, state: this.ctx?.state ?? 'none' };
  }

  private warn(key: string, msg: string): void {
    if (this.warned.has(key)) return;
    this.warned.add(key);
    console.warn(msg);
  }
}

let reg: AudioRegistry | null = null;

/** The game's audio registry (content packs + override files), built once. */
export function audioRegistry(): AudioRegistry {
  if (reg) return reg;
  const files = overrideFiles(import.meta.glob<string>('/assets/*/audio/*.ogg', { query: '?url', import: 'default', eager: true }));
  const familyOf: FamilyOf = (domain, id) => {
    if (domain === 'enemy') {
      const info = content.entityInfo(id);
      return info.kind === 'enemy' ? info.role : undefined;
    }
    return domain === 'weapon' ? 'edge' : undefined;
  };
  const ids = {
    cues: PACKS.flatMap((p) => (p.cues ?? []).map((c) => c.id)),
    songs: PACKS.flatMap((p) => (p.songs ?? []).map((s) => s.id)),
  };
  reg = new AudioRegistry(content, { familyOf, files, ids });
  return reg;
}

let engine: AudioEngine | null = null;

/** Boot (src/main.ts): builds the engine, installs it behind `audio` and listens for the first gesture. */
export function installAudioEngine(): AudioEngine {
  if (engine) return engine;
  engine = new AudioEngine(audioRegistry());
  installAudio(engine);
  engine.attach();
  return engine;
}

/** Sets the panning listener (the camera centre, level px). No-op before install. */
export function setAudioListener(x: number, y: number): void {
  engine?.setListener(x, y);
}

/** Registered cue and song ids, and what plays now (`__SPADE__.cues()`). */
export function audioCatalog(): { cues: string[]; songs: string[]; status: ReturnType<AudioEngine['status']> | null } {
  const r = audioRegistry();
  return { cues: r.cueIds(), songs: r.songIds(), status: engine?.status() ?? null };
}
