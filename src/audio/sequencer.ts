/**
 * The music sequencer (ARCHITECTURE §9, DESIGN_BIBLE §16.2): plays a `SongDef` with a look-ahead scheduler
 * (the engine calls `schedule(now + 0.1)` every 25 ms; offline renders call it once for the whole span).
 * A song `<x>.explore` carries `<x>.combat` in lockstep on a second gain, faded by `setCombat`.
 * Each song has one SNES-style echo (a stereo ping-pong delay with a darkening lowpass) that voices send to.
 */
import type { SongDef, VoiceDef } from '../schema/index.ts';
import { compileSong, dueUntil, loopPosition, midiToFreq, stepTime, type NoteEvent } from './pattern.ts';
import { playNote } from './voices.ts';

/** Combat layer fades (DESIGN_BIBLE §16.2): in 1.5 s, out 4 s. */
export const COMBAT_IN = 1.5;
export const COMBAT_OUT = 4;

interface Part {
  readonly song: SongDef;
  readonly stepDur: number;
  readonly total: number;
  /** Events at each loop step: [voice def, voice input node, event]. */
  readonly byStep: readonly (readonly (readonly [VoiceDef, AudioNode, NoteEvent])[])[];
  next: number;
}

/** A stereo ping-pong echo: returns its input node; every node it makes goes into `keep` (for dispose). */
function echoLine(ctx: BaseAudioContext, dest: AudioNode, delay: number, feedback: number, keep: AudioNode[]): AudioNode {
  const input = ctx.createGain();
  input.channelCount = 1;
  input.channelCountMode = 'explicit';
  const dl = ctx.createDelay(4);
  const dr = ctx.createDelay(4);
  dl.delayTime.value = delay;
  dr.delayTime.value = delay;
  const lpl = ctx.createBiquadFilter();
  const lpr = ctx.createBiquadFilter();
  lpl.type = lpr.type = 'lowpass';
  lpl.frequency.value = lpr.frequency.value = 2600;
  const fl = ctx.createGain();
  const fr = ctx.createGain();
  fl.gain.value = fr.gain.value = Math.min(0.85, Math.max(0, feedback));
  input.connect(dl);
  dl.connect(lpl).connect(fl).connect(dr);
  dr.connect(lpr).connect(fr).connect(dl);
  const merge = ctx.createChannelMerger(2);
  dl.connect(merge, 0, 0);
  dr.connect(merge, 0, 1);
  merge.connect(dest);
  keep.push(input, dl, dr, lpl, lpr, fl, fr, merge);
  return input;
}

export class Sequencer {
  /** The song's output: the engine crossfades songs with it. */
  readonly out: GainNode;
  private readonly combatGain: GainNode;
  private readonly parts: Part[] = [];
  /** Every long-lived node (voice gains, pans, sends, echo), disconnected on dispose (the echo loop is a cycle). */
  private readonly nodes: AudioNode[] = [];
  private start = 0;
  private running = false;

  constructor(
    private readonly ctx: BaseAudioContext,
    dest: AudioNode,
    readonly song: SongDef,
    combat: SongDef | null,
    combatOn = false,
  ) {
    this.out = ctx.createGain();
    this.out.connect(dest);
    this.combatGain = ctx.createGain();
    this.combatGain.gain.value = combatOn ? 1 : 0;
    this.combatGain.connect(this.out);
    this.parts.push(this.part(song, this.out));
    if (combat) this.parts.push(this.part(combat, this.combatGain));
  }

  private part(song: SongDef, dest: AudioNode): Part {
    const c = compileSong(song);
    const ctx = this.ctx;
    const keep = this.nodes;
    const echo = echoLine(ctx, dest, (song.echo?.steps ?? 3) * c.stepDur, song.echo?.feedback ?? 0.4, keep);
    const inputs = new Map<string, AudioNode>();
    for (const [name, v] of Object.entries(song.voices)) {
      const g = ctx.createGain();
      g.gain.value = v.gain;
      if (v.pan) {
        const p = ctx.createStereoPanner();
        p.pan.value = v.pan;
        g.connect(p).connect(dest);
        keep.push(p);
      } else g.connect(dest);
      if (v.echo) {
        const s = ctx.createGain();
        s.gain.value = v.echo;
        g.connect(s).connect(echo);
        keep.push(s);
      }
      keep.push(g);
      inputs.set(name, g);
    }
    const byStep: (readonly [VoiceDef, AudioNode, NoteEvent])[][] = Array.from({ length: c.totalSteps }, () => []);
    for (const [name, evs] of Object.entries(c.voices)) {
      const v = song.voices[name]!;
      const node = inputs.get(name)!;
      for (const e of evs) byStep[e.step]!.push([v, node, e]);
    }
    return { song, stepDur: c.stepDur, total: c.totalSteps, byStep, next: 0 };
  }

  /** Seconds in one loop of the main song. */
  get loopSeconds(): number {
    const p = this.parts[0]!;
    return p.total * p.stepDur;
  }

  /** Starts at context time `when`, fading in over `fade` s. */
  begin(when: number, fade = 0): void {
    this.start = when;
    this.running = true;
    for (const p of this.parts) p.next = 0;
    const g = this.out.gain;
    g.setValueAtTime(fade > 0 ? 0 : 1, when);
    if (fade > 0) g.linearRampToValueAtTime(1, when + fade);
  }

  /** Schedules every step that starts before `horizon` (context time). */
  schedule(horizon: number): void {
    if (!this.running) return;
    for (const p of this.parts) {
      const end = dueUntil(p.next, this.start, p.stepDur, horizon);
      for (let k = p.next; k < end; k++) {
        const { step } = loopPosition(k, p.total);
        const when = stepTime(this.start, k, p.stepDur);
        for (const [v, node, e] of p.byStep[step]!) {
          playNote(this.ctx, node, v, {
            freqs: e.midi.map(midiToFreq), ...(e.drum ? { drum: e.drum } : {}), when, gate: e.len * p.stepDur, vel: e.vel, seed: step,
          });
        }
      }
      p.next = end;
    }
  }

  /** Fades the combat layer in (1.5 s) or out (4 s) from context time `at`. */
  setCombat(on: boolean, at = this.ctx.currentTime): void {
    const g = this.combatGain.gain;
    g.cancelScheduledValues(at);
    g.setValueAtTime(g.value, at);
    g.linearRampToValueAtTime(on ? 1 : 0, at + (on ? COMBAT_IN : COMBAT_OUT));
  }

  /** Fades out over `fade` s from `at` and stops scheduling. Returns when it is silent. */
  stop(at = this.ctx.currentTime, fade = 1): number {
    this.running = false;
    const g = this.out.gain;
    g.cancelScheduledValues(at);
    g.setValueAtTime(g.value, at);
    g.linearRampToValueAtTime(0, at + fade);
    return at + fade;
  }

  /** Disconnects the song (after `stop` has faded it). */
  dispose(): void {
    this.running = false;
    for (const n of [this.out, this.combatGain, ...this.nodes]) n.disconnect();
  }
}
