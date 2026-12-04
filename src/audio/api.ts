/**
 * The audio API (ARCHITECTURE §9, a frozen contract after the `slice` tag). Everyone imports `audio` from
 * here; the engine (P2-T14) installs itself with `installAudio()` at boot. Before that (and in Node tests)
 * every call is a silent no-op, so callers never guard.
 */

/** Options for one cue: a world position in level px (for panning) and a gain multiplier. */
export interface PlayOpts {
  readonly x?: number;
  readonly y?: number;
  readonly gain?: number;
}

/** Bus volumes, 0–1 (DESIGN_BIBLE §17.3 defaults: master 0.8, music 0.7, sfx 0.8). */
export interface Volumes {
  readonly master: number;
  readonly music: number;
  readonly sfx: number;
}

export interface AudioApi {
  /** Plays a cue by id (`<domain>.<id>[.<event>]`, DESIGN_BIBLE §16.3); unknown ids fall back by family, then silence. */
  play(cueId: string, opts?: PlayOpts): void;
  /** Starts a song by id (`table`, `clubs.explore`…), crossfading from the current one; null stops the music. */
  music(songId: string | null): void;
  /** Fades a named layer of the current song in or out (`combat`: in 1.5 s, out 4 s; DESIGN_BIBLE §16.2). */
  layer(name: 'combat', on: boolean): void;
  /** Ducks the music bus by `db` decibels for `seconds` (DESIGN_BIBLE §16.3). */
  duck(db: number, seconds: number): void;
  /** Sets bus volumes (any subset). */
  setVolumes(v: Partial<Volumes>): void;
  /** Resumes the AudioContext; call on the first user gesture. */
  unlock(): void;
}

let impl: AudioApi | null = null;

/** Installs the engine behind `audio` (P2-T14's `engine.ts` calls this once at boot). */
export function installAudio(engine: AudioApi): void {
  impl = engine;
}

/** The game-wide audio handle. Safe to call before the engine exists. */
export const audio: AudioApi = {
  play: (cueId, opts) => impl?.play(cueId, opts),
  music: (songId) => impl?.music(songId),
  layer: (name, on) => impl?.layer(name, on),
  duck: (db, seconds) => impl?.duck(db, seconds),
  setVolumes: (v) => impl?.setVolumes(v),
  unlock: () => impl?.unlock(),
};
