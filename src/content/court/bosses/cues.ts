/**
 * The Kings' sound effects (`boss.<id>.*`, DESIGN_BIBLE §16.3; P4-SFX, on the boss kit `../../core/bossKit.ts`). One
 * builder serves all four, each King in his own voice (a key, a growl, grit and a hall), naming his extra attacks: cues
 * `<slam|cleave|decree|extras>.tell` and `.attack` (phase 2's `…2` copies), `roar`, `defeat`, `shatter`, `block` (the
 * armoured front's clang), `crown` (a pogo on the crown). Pure data.
 */
import type { CueDef, CueLayer } from '../../../schema/index.ts';
import { blast, bossCue, chordOf, defeat, gather, glint, later, noise, roar, semi, shatter, slam, swipe, tone, withPhase2, type BossVoice } from '../../core/bossKit.ts';

/** A great bell tolled `at` s in: the strike, the hum, its inharmonic partials, a slow beat. */
export const toll = (v: BossVoice, at: number, k = 1): CueLayer[] => [
  noise(3000, 0.04, 0.06 * k, { at, q: 1.2 }),
  tone('sine', v.root * 2, 1.4, 0.14 * k, { at }),
  tone('sine', v.root * 2, 1.4, 0.07 * k, { at, detune: 7 }),
  tone('triangle', v.root * 2 * 2.76, 0.9, 0.04 * k, { at }),
  tone('sine', v.root * 2 * 5.4, 0.5, 0.02 * k, { at }),
];

export function kingCues(v: BossVoice, extras: readonly string[] = []): CueDef[] {
  const c = (event: string, layers: readonly CueLayer[], o: Partial<Omit<CueDef, 'id' | 'layers'>> = {}, trim = 1): CueDef => bossCue(v, event, layers, o, trim);
  const out: CueDef[] = [
    // Ground Slam (84 ticks): the maul rising, the floor humming; the crash 8 ticks into the blow: a whoosh, a boom, rubble.
    c('slam.tell', gather(v, 0.7)),
    c('slam.attack', [noise(900, 0.08, 0.1, { attack: 0.04, q: 0.7, freqEnd: 300 }), ...later(slam(v, 1.3), 0.065)], { duck: [6, 0.3] }, 0.65),
    // Overhead Cleave (78): the blade drawn back, glinting; the swing, the hit 8 ticks in.
    c('cleave.tell', glint(v, 0.65)),
    c('cleave.attack', [...swipe(v, 1.2), ...later(slam(v, 0.45), 0.07)], { duck: [4, 0.2] }),
    // Royal Decree (96): a great bell tolled twice over his growl; the hall answering.
    c('decree.tell', [...toll(v, 0), ...toll(v, 0.5, 0.8), tone(v.growl, v.root / 2, 0.9, 0.06, { attack: 0.6, cutoff: 600 })], {}, 0.75),
    c('decree.attack', [...toll(v, 0, 1.2), ...blast(v, 1.1)], { duck: [6, 0.4] }, 0.6),
    roar(v),
    defeat(v),
    shatter(v),
    // The armoured front: a clang (the blow turned aside). The crown: a bright, glassy arpeggio (the weak spot struck).
    c('block', [
      noise(3600, 0.08, 0.16, { q: 2 }),
      tone('square', semi(v.root * 16, 3), 0.18, 0.05, { freqEnd: semi(v.root * 16, 1), cutoff: 3600 }),
      tone('triangle', v.root * 3, 0.25, 0.08),
      tone('sine', v.root, 0.1, 0.12, { freqEnd: v.root / 2, drive: 0.4 }),
    ], { jitter: 0.08, room: v.hall * 0.5 }, 1.6),
    c('crown', [
      ...chordOf(v, 4).map((f, i) => tone('triangle', f, 0.4, 0.06, { at: i * 0.03 })),
      tone('sine', v.root * 48, 0.5, 0.03),
      noise(5000, 0.06, 0.07, { q: 1.6 }),
    ], { jitter: 0.06, room: v.hall * 0.5 }, 2.2),
  ];
  // An extra move is a charge: pawing and snorting (two stamps), then thundering hooves under a growl.
  for (const ex of extras) {
    out.push(c(`${ex}.tell`, [...gather(v, 0.8), ...later(slam(v, 0.35), 0.2), ...later(slam(v, 0.4), 0.5)], {}, 0.65));
    out.push(c(`${ex}.attack`, [
      tone('sine', v.root, 0.14, 0.24, { freqEnd: v.root / 2, repeat: { times: 7, every: 0.24 }, drive: v.grit }),
      noise(2400, 0.04, 0.06, { q: 1.4, repeat: { times: 7, every: 0.24 } }),
      tone(v.growl, v.root, 1.5, 0.07, { attack: 0.1, cutoff: 1400, cutoffEnd: 500, vibrato: [11, 40], drive: v.grit }),
      noise(400, 1.6, 0.12, { attack: 0.1, filter: 'lowpass' }),
    ], { duck: [4, 0.4] }, 0.8));
  }
  return withPhase2(out, ['slam', 'cleave', 'decree', ...extras]);
}
