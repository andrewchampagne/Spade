/**
 * The bus graph (ARCHITECTURE §9), shared by the live engine and offline renders:
 *   music (song gains → volume → duck) ┐
 *   sfx (volume)                       ├→ master (volume) → limiter → destination
 *   ui  (volume × UI_TRIM)             ┘
 */
import type { Volumes } from './api.ts';
import { dbToGain } from './dsp.ts';

/** BIBLE §17.3 defaults. */
export const DEFAULT_VOLUMES: Volumes = { master: 0.8, music: 0.7, sfx: 0.8 };
/** The UI bus follows the sfx volume, a touch quieter. */
const UI_TRIM = 0.85;
/** Duck attack and release (s). */
const DUCK_IN = 0.02;
const DUCK_OUT = 0.3;

export interface Mixer {
  readonly ctx: BaseAudioContext;
  readonly master: GainNode;
  /** Songs connect here. */
  readonly music: GainNode;
  readonly sfx: GainNode;
  readonly ui: GainNode;
  /** Sits after the music volume; ducking ramps it. */
  readonly duckGain: GainNode;
}

export function createMixer(ctx: BaseAudioContext, v: Volumes = DEFAULT_VOLUMES): Mixer {
  // A peak catcher, not a sound: it only acts on stacked hits that would clip.
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -3;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.12;
  limiter.connect(ctx.destination);
  const master = ctx.createGain();
  master.connect(limiter);
  const duckGain = ctx.createGain();
  duckGain.connect(master);
  const music = ctx.createGain();
  music.connect(duckGain);
  const sfx = ctx.createGain();
  sfx.connect(master);
  const ui = ctx.createGain();
  ui.connect(master);
  const m: Mixer = { ctx, master, music, sfx, ui, duckGain };
  setVolumes(m, v);
  return m;
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/** Applies bus volumes with a short ramp (no zipper noise). */
export function setVolumes(m: Mixer, v: Volumes): void {
  const t = m.ctx.currentTime;
  const set = (p: AudioParam, x: number): void => {
    p.cancelScheduledValues(t);
    p.setValueAtTime(p.value, t);
    p.linearRampToValueAtTime(x, t + 0.05);
  };
  set(m.master.gain, clamp01(v.master));
  set(m.music.gain, clamp01(v.music));
  set(m.sfx.gain, clamp01(v.sfx));
  set(m.ui.gain, clamp01(v.sfx) * UI_TRIM);
}

/** Ducking state: the deepest active duck wins; a shallower one that ends sooner is ignored. */
export interface DuckState {
  until: number;
  db: number;
}

/** Ducks the music bus by `db` for `seconds` (BIBLE §16.3), ramping in 20 ms and out 0.3 s. */
export function duck(m: Mixer, state: DuckState, db: number, seconds: number, at = m.ctx.currentTime): void {
  if (db <= 0 || seconds <= 0) return;
  const until = at + seconds;
  if (at < state.until && db <= state.db && until <= state.until) return;
  const depth = at < state.until ? Math.max(db, state.db) : db;
  const end = Math.max(until, at < state.until ? state.until : 0);
  state.db = depth;
  state.until = end;
  const p = m.duckGain.gain;
  p.cancelScheduledValues(at);
  p.setValueAtTime(p.value, at);
  p.linearRampToValueAtTime(dbToGain(-depth), at + DUCK_IN);
  p.setValueAtTime(dbToGain(-depth), end);
  p.linearRampToValueAtTime(1, end + DUCK_OUT);
}
