/**
 * The Kings' sound effects (`boss.<id>.*`, DESIGN_BIBLE §16.3, the `CueDef` synth format; style: `clubs/cues.ts`). One
 * builder serves all three: each King sets a voice (its low note, its bright note) and names its extra attacks. Cues:
 * `<slam|cleave|decree|extras>.tell` and `.attack`, `roar`, `defeat`, `shatter`, `block` (the armoured front's clang),
 * `crown` (a pogo on the crown). Pure data.
 */
import type { CueDef, CueLayer } from '../../../schema/index.ts';

type Wave = CueLayer['wave'];
const tone = (wave: Wave, freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave, freq, attack: 0.004, decay, gain, ...o });
const noise = (freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave: 'noise', freq, attack: 0.002, decay, gain, ...o });
const cue = (id: string, layers: readonly CueLayer[], o: Partial<CueDef> = {}): CueDef => ({ id, bus: 'sfx', layers, jitter: 0.05, ...o });

export interface KingVoice {
  /** The deep note (Hz) and a bright overtone (Hz). */
  readonly low: number;
  readonly bright: number;
  /** A wave for his growl: 'saw' (iron), 'triangle' (stone), 'sine' (ghost). */
  readonly growl: Wave;
}

/** A tell that gathers: a low swell rising, grit swelling, the overtone shivering in. */
const gather = (id: string, v: KingVoice, len: number): CueDef =>
  cue(id, [
    tone(v.growl, v.low, len, 0.09, { attack: len * 0.6, hold: len * 0.2, freqEnd: v.low * 1.5, cutoff: 700, cutoffEnd: 2200 }),
    noise(900, len, 0.07, { attack: len * 0.7, q: 0.8, freqEnd: 3200 }),
    tone('triangle', v.bright, len * 0.8, 0.03, { at: len * 0.3, attack: len * 0.4, freqEnd: v.bright * 1.25, vibrato: [7, 25] }),
  ], { jitter: 0.03 });

export function kingCues(id: string, v: KingVoice, extras: readonly string[]): CueDef[] {
  const b = `boss.${id}`;
  const out: CueDef[] = [
    // Ground Slam: the maul rising (a swell); the crash, a boom with a crack and rubble.
    gather(`${b}.slam.tell`, v, 0.9),
    cue(`${b}.slam.attack`, [
      tone('sine', v.low * 1.2, 0.5, 0.24, { freqEnd: v.low * 0.45 }),
      noise(1400, 0.35, 0.22, { q: 0.7, freqEnd: 260 }),
      noise(5200, 0.12, 0.09, { q: 1.2 }),
      tone(v.growl, v.low * 0.5, 0.6, 0.1, { cutoff: 500 }),
    ], { duck: [6, 0.3], jitter: 0.04 }),
    // Overhead Cleave: a whoosh drawn back; the swing, a heavy rush and a hit.
    cue(`${b}.cleave.tell`, [
      noise(700, 0.7, 0.08, { attack: 0.5, q: 0.7, freqEnd: 2600 }),
      tone(v.growl, v.low * 1.4, 0.7, 0.06, { attack: 0.5, freqEnd: v.low * 2, cutoff: 1200 }),
    ], { jitter: 0.03 }),
    cue(`${b}.cleave.attack`, [
      noise(2600, 0.25, 0.2, { q: 0.6, freqEnd: 500 }),
      tone('sine', v.low * 1.5, 0.3, 0.18, { freqEnd: v.low * 0.6 }),
      noise(4200, 0.07, 0.1, { at: 0.12, q: 1.4 }),
    ], { duck: [4, 0.2] }),
    // Royal Decree: a great bell tolled twice, then the hall answering.
    cue(`${b}.decree.tell`, [
      tone('sine', v.low * 2, 1.4, 0.14, { repeat: { times: 2, every: 0.55 } }),
      tone('triangle', v.low * 2 * 2.76, 0.9, 0.05, { repeat: { times: 2, every: 0.55 } }),
      tone('sine', v.bright, 1.1, 0.04, { at: 0.04, repeat: { times: 2, every: 0.55 } }),
      tone(v.growl, v.low * 0.5, 1.6, 0.07, { attack: 0.8, cutoff: 600 }),
    ], { jitter: 0.02 }),
    cue(`${b}.decree.attack`, [
      tone('sine', v.low * 2, 1.6, 0.2, { freqEnd: v.low * 1.9 }),
      tone('triangle', v.low * 5.52, 1.0, 0.07),
      noise(800, 0.5, 0.18, { q: 0.6, freqEnd: 180 }),
      tone(v.growl, v.low * 0.5, 0.9, 0.12, { cutoff: 500 }),
    ], { duck: [6, 0.4], jitter: 0.02 }),
    // The phase change: a roar, the armour bursting off.
    cue(`${b}.roar`, [
      tone(v.growl, v.low * 1.3, 0.9, 0.2, { freqEnd: v.low * 0.7, cutoff: 1400, vibrato: [11, 60] }),
      noise(1800, 0.7, 0.18, { q: 0.5, freqEnd: 400 }),
      noise(5200, 0.25, 0.1, { at: 0.12, q: 1.1 }),
      tone('sine', v.low * 0.5, 1.0, 0.18, { freqEnd: v.low * 0.3 }),
    ], { duck: [8, 0.7], jitter: 0.03 }),
    // The king falls: a long falling groan under a crumbling.
    cue(`${b}.defeat`, [
      tone(v.growl, v.low * 1.2, 1.4, 0.18, { freqEnd: v.low * 0.3, cutoff: 900 }),
      noise(2200, 1.1, 0.14, { q: 0.5, freqEnd: 300 }),
      tone('sine', v.bright, 1.2, 0.05, { freqEnd: v.bright * 0.5 }),
    ], { duck: [8, 0.8] }),
    cue(`${b}.shatter`, [
      noise(4800, 0.9, 0.2, { q: 0.6, freqEnd: 900 }),
      tone('triangle', v.bright * 1.5, 0.7, 0.08, { freqEnd: v.bright * 0.6 }),
      tone('sine', v.low * 0.6, 1.0, 0.18, { freqEnd: v.low * 0.25 }),
      tone('triangle', v.bright * 2.2, 0.6, 0.04, { at: 0.08, freqEnd: v.bright }),
    ], { duck: [8, 0.8] }),
    // The armoured front: a clang. The crown: a bright, glassy ping.
    cue(`${b}.block`, [
      noise(3600, 0.1, 0.16, { q: 2 }),
      tone('square', v.bright * 1.4, 0.18, 0.06, { freqEnd: v.bright * 1.1, cutoff: 3600 }),
      tone('triangle', v.low * 3, 0.25, 0.08),
    ], { jitter: 0.08 }),
    cue(`${b}.crown`, [
      tone('triangle', v.bright * 2, 0.4, 0.1, { freqEnd: v.bright * 1.7 }),
      tone('sine', v.bright * 3.01, 0.5, 0.05),
      noise(5000, 0.06, 0.07, { q: 1.6 }),
    ], { jitter: 0.1 }),
  ];
  for (const ex of extras) {
    out.push(gather(`${b}.${ex}.tell`, v, 1.0));
    out.push(cue(`${b}.${ex}.attack`, [
      tone('saw', v.bright * 0.5, 0.6, 0.12, { freqEnd: v.bright * 0.9, cutoff: 3000, vibrato: [14, 40] }),
      noise(3000, 0.55, 0.1, { q: 0.7, freqEnd: 900 }),
      tone('sine', v.low, 0.5, 0.14, { freqEnd: v.low * 0.7 }),
    ], { duck: [4, 0.4] }));
  }
  // Phase 2's variants are their own attack ids (`slam2`, …): the same tells and blows.
  const move = new RegExp(`^${b.replace(/[.-]/g, '\\$&')}\\.(slam|cleave|decree|${extras.join('|') || '-'})\\.(tell|attack)$`);
  for (const c of [...out]) {
    const m = move.exec(c.id);
    if (m) out.push({ ...c, id: `${b}.${m[1]}2.${m[2]}` });
  }
  return out;
}
