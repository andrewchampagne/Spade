/**
 * The bus graph (ARCHITECTURE §9), shared by the live engine and offline renders:
 *   music (song gains → volume → duck → muffle)          ┐
 *   sfx → muffle ┐                                        │
 *   room → tail ─┘→ (muffle) → sfx volume ───────────────├→ master (volume) → limiter → destination
 *   sfxClear (cues that muffle the world) → sfx volume   │
 *   ui  (volume × UI_TRIM)                                ┘
 * The muffles are lowpass filters resting open; a cue's `muffle` closes them (the Hollow Knight hit, P4-SFX).
 */
import type { CueDef } from '../schema/index.ts';
import type { Volumes } from './api.ts';
import { dbToGain, roomImpulse } from './dsp.ts';

/** BIBLE §17.3 defaults. */
export const DEFAULT_VOLUMES: Volumes = { master: 0.8, music: 0.7, sfx: 0.8 };
/** The UI bus follows the sfx volume, a touch quieter. */
const UI_TRIM = 0.85;
/** Duck attack and release (s). */
const DUCK_IN = 0.02;
const DUCK_OUT = 0.3;

/** The muffle filters' resting cutoff (Hz): open. */
export const MUFFLE_OPEN = 20000;
/** Muffle close time (s). */
const MUFFLE_IN = 0.015;
/** The room's return level, and the highpass (Hz) on its send. */
const ROOM_RETURN = 1;
const ROOM_CUT = 250;

export interface Mixer {
  readonly ctx: BaseAudioContext;
  readonly master: GainNode;
  /** Songs connect here. */
  readonly music: GainNode;
  /** Cues connect here (through the sfx muffle). */
  readonly sfx: GainNode;
  /** Cues that muffle the world connect here, so they stay clear. */
  readonly sfxClear: GainNode;
  /** The sfx volume (after the muffle). */
  readonly sfxVol: GainNode;
  /** The shared room's send input (a cue's `room`). */
  readonly room: GainNode;
  readonly ui: GainNode;
  /** Sits after the music volume; ducking ramps it. */
  readonly duckGain: GainNode;
  /** Lowpass filters on the music and sfx buses (open at rest). */
  readonly muffles: readonly BiquadFilterNode[];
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
  const lowpass = (): BiquadFilterNode => {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = MUFFLE_OPEN;
    f.Q.value = 0.9;
    return f;
  };
  const musicMuffle = lowpass();
  musicMuffle.connect(master);
  const duckGain = ctx.createGain();
  duckGain.connect(musicMuffle);
  const music = ctx.createGain();
  music.connect(duckGain);
  const sfxVol = ctx.createGain();
  sfxVol.connect(master);
  const sfxMuffle = lowpass();
  sfxMuffle.connect(sfxVol);
  const sfx = ctx.createGain();
  sfx.connect(sfxMuffle);
  const sfxClear = ctx.createGain();
  sfxClear.connect(sfxVol);
  const room = ctx.createGain();
  const verb = ctx.createConvolver();
  verb.normalize = false;
  const ir = roomImpulse(ctx.sampleRate);
  const buf = ctx.createBuffer(2, ir[0]!.length, ctx.sampleRate);
  ir.forEach((ch, i) => buf.getChannelData(i).set(ch));
  verb.buffer = buf;
  const ret = ctx.createGain();
  ret.gain.value = ROOM_RETURN;
  // No sub-bass into the hall: it only muddies the tail (and a sustained boom would swell it).
  const roomCut = ctx.createBiquadFilter();
  roomCut.type = 'highpass';
  roomCut.frequency.value = ROOM_CUT;
  roomCut.Q.value = 0.7;
  room.connect(roomCut).connect(verb).connect(ret).connect(sfx);
  const ui = ctx.createGain();
  ui.connect(master);
  const m: Mixer = { ctx, master, music, sfx, sfxClear, sfxVol, room, ui, duckGain, muffles: [musicMuffle, sfxMuffle] };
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
  set(m.sfxVol.gain, clamp01(v.sfx));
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

/** Muffle state: the lowest cutoff while it holds, and when the hold and the glide end. */
export interface MuffleState {
  cutoff: number;
  holdUntil: number;
  until: number;
}

/** A muffle to schedule, or null when a deeper, longer one already covers it. Pure. */
export function muffleSpan(
  state: MuffleState,
  cutoff: number,
  hold: number,
  release: number,
  at: number,
): { readonly cutoff: number; readonly holdUntil: number; readonly until: number } | null {
  const active = at < state.until;
  if (active && cutoff >= state.cutoff && at + hold <= state.holdUntil && at + hold + release <= state.until) return null;
  const depth = active ? Math.min(cutoff, state.cutoff) : cutoff;
  const holdUntil = Math.max(at + MUFFLE_IN + hold, active ? state.holdUntil : 0);
  const until = Math.max(holdUntil + release, active ? state.until : 0);
  return { cutoff: depth, holdUntil, until };
}

/** Closes the music and sfx muffles to `cutoff` Hz for `hold` s, then glides them open over `release` s. */
export function muffle(m: Mixer, state: MuffleState, cutoff: number, hold: number, release: number, at = m.ctx.currentTime): void {
  if (cutoff <= 0 || cutoff >= MUFFLE_OPEN) return;
  const s = muffleSpan(state, cutoff, hold, release, at);
  if (!s) return;
  state.cutoff = s.cutoff;
  state.holdUntil = s.holdUntil;
  state.until = s.until;
  for (const f of m.muffles) {
    const p = f.frequency;
    p.cancelScheduledValues(at);
    p.setValueAtTime(Math.max(20, p.value), at);
    p.exponentialRampToValueAtTime(s.cutoff, at + MUFFLE_IN);
    p.setValueAtTime(s.cutoff, s.holdUntil);
    p.exponentialRampToValueAtTime(MUFFLE_OPEN, s.until);
  }
}

/** Mix state the live engine and offline renders keep per context. */
export interface MixState {
  readonly duck: DuckState;
  readonly muffle: MuffleState;
}

export const newMixState = (): MixState => ({ duck: { until: 0, db: 0 }, muffle: { cutoff: MUFFLE_OPEN, holdUntil: 0, until: 0 } });

/** The bus a cue plays into: ui, the clear sfx input (it muffles the world), or the sfx bus. */
export function cueBus(m: Mixer, def: CueDef | undefined, id: string): GainNode {
  if ((def?.bus ?? (id.startsWith('ui.') ? 'ui' : 'sfx')) === 'ui') return m.ui;
  return def?.muffle ? m.sfxClear : m.sfx;
}

/** A cue's effect on the mix as it plays at `at`: its duck and its muffle. */
export function cueMix(m: Mixer, st: MixState, def: CueDef | undefined, at = m.ctx.currentTime): void {
  if (def?.duck) duck(m, st.duck, def.duck[0], def.duck[1], at);
  if (def?.muffle) muffle(m, st.muffle, def.muffle[0], def.muffle[1], def.muffle[2], at);
}
