/**
 * SPADES sound effects (cue ids `enemy.<id>.*` and `spades.*`, DESIGN_BIBLE §16.3): ink, bone, bells and heavy steel.
 * Synth recipes in the `CueDef` format; audio files may override them by id later. The framework plays
 * `enemy.<id>.hurt` and `.die` itself; projectiles play their owner's `.impact`. Pure data.
 */
import type { CueDef, CueLayer } from '../../schema/index.ts';

type Wave = CueLayer['wave'];
export const tone = (wave: Wave, freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave, freq, attack: 0.004, decay, gain, ...o });
export const noise = (freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave: 'noise', freq, attack: 0.002, decay, gain, ...o });
export const sfx = (id: string, layers: readonly CueLayer[], jitter = 0.06): CueDef => ({ id, bus: 'sfx', layers, jitter });

export const SPADES_CUES: readonly CueDef[] = [];
