/**
 * Sim → audio (ARCHITECTURE §9): plays the `cue` events the level sim drains each tick, panned around the
 * camera. The sim names cues by the bible's ids (`player.jump`, `level.exit-open`, `enemy.<id>.tell`); unknown
 * ids fall back by family, then silence (`src/audio/registry.ts`). Ducking rides on the cue defs (kills, hurt,
 * the last seal).
 */
import { audio } from '../audio/api.ts';
import { setAudioListener } from '../audio/engine.ts';
import type { SimEvent } from '../schema/index.ts';

/**
 * Plays the cues among `events`. `listener` is the camera centre in level px (for panning and distance);
 * events without a position play centred.
 */
export function playSimEvents(events: readonly SimEvent[], listener?: { readonly x: number; readonly y: number }): void {
  if (listener) setAudioListener(listener.x, listener.y);
  for (const e of events) {
    if (e.kind !== 'cue') continue;
    if (e.x === undefined) audio.play(e.id);
    else audio.play(e.id, e.y === undefined ? { x: e.x } : { x: e.x, y: e.y });
  }
}
