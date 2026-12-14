/**
 * The four Queens' boss content (the user, 2026-12-10: "make the queen levels a very fast attacking assassin type"): their
 * `BossDef`s (`lanterns.ts`, `mourning.ts`, `thorns.ts`, `wolves.ts`, on `queenKit.ts`) and their cues. `./index.ts`
 * spreads these into the court pack. One builder voices all four on the boss kit (`../../core/bossKit.ts`, P4-SFX), each
 * Queen in her own key, chord and blade: `<dash|flurry|shadow|sig>[2].tell` and `.attack`, `cut` (every blade stroke),
 * `vanish`, `appear`, `mark` (a mark or a line locking), `roar`, `defeat`, `shatter`, plus each signature's own sounds.
 * Pure data.
 */
import type { BossDef, CueDef, CueLayer } from '../../../schema/index.ts';
import { appear, blast, bossCue, conjure, dash, defeat, glint, howl, later, mark, noise, roar, semi, shatter, swipe, tone, topOf, vanish, withPhase2, type BossVoice } from '../../core/bossKit.ts';
import { QUEEN_LANTERNS_DEF } from './lanterns.ts';
import { QUEEN_MOURNING_DEF } from './mourning.ts';
import { QUEEN_THORNS_DEF } from './thorns.ts';
import { QUEEN_WOLVES_DEF } from './wolves.ts';

/** Q♣ lantern light: A major, a warm triangle. */
const LANTERNS: BossVoice = { id: 'queen-of-lanterns', root: 110, chord: [0, 4, 7], growl: 'triangle', grit: 0.2, hall: 0.3, air: 3400 };
/** Q♠ mourning: C minor, a ghostly sine, a wide hall. */
const MOURNING: BossVoice = { id: 'queen-of-mourning', root: 131, chord: [0, 3, 7], growl: 'sine', grit: 0.15, hall: 0.45, air: 2600 };
/** Q♦ thorns: E with a prickly minor second, a biting saw. */
const THORNS: BossVoice = { id: 'queen-of-thorns', root: 165, chord: [0, 1, 7], growl: 'saw', grit: 0.35, hall: 0.25, air: 4200 };
/** Q♥ wolves: G, an open sus4, a snarling saw. */
const WOLVES: BossVoice = { id: 'queen-of-wolves', root: 98, chord: [0, 5, 7], growl: 'saw', grit: 0.5, hall: 0.3, air: 2400 };

function queenCues(v: BossVoice): CueDef[] {
  const c = (event: string, layers: readonly CueLayer[], o: Partial<Omit<CueDef, 'id' | 'layers'>> = {}, trim = 1): CueDef => bossCue(v, event, layers, o, trim);
  return withPhase2([
    // Dash Slash (60 ticks): the blade drawn and glinting (the line locks with `mark`); the streak; `cut` at its end.
    c('dash.tell', glint(v, 0.5)),
    c('dash.attack', dash(v, 1.1)),
    // Blade Flurry (56): a fencer's two flicks; she closes in; three cuts (`cut`).
    c('flurry.tell', [...glint(v, 0.45), noise(6000, 0.05, 0.05, { at: 0.1, q: 1.6, repeat: { times: 2, every: 0.13 } })]),
    c('flurry.attack', dash(v, 0.7)),
    // Shadow Step (72): a breath; she melts (`vanish` at 18 ticks), the mark locks (`mark` at 40); she re-forms at 48
    // (heard here, 0.4 s in); the cut.
    c('shadow.tell', [tone('sine', v.root, 0.3, 0.07, { attack: 0.1, freqEnd: v.root * 0.7 }), ...later(appear(v), 0.24)], {}, 1.3),
    c('shadow.attack', [noise(v.air * 2, 0.08, 0.06, { q: 1, freqEnd: v.air }), tone('triangle', topOf(v, 4), 0.12, 0.02)], {}, 4),
    // The signature (96): the suit's power gathering; its release (each adds its own sounds below).
    c('sig.tell', conjure(v, 0.8)),
    c('sig.attack', blast(v, 0.8)),
    c('cut', swipe(v)),
    c('vanish', vanish(v)),
    c('appear', appear(v)),
    c('mark', mark(v)),
    roar(v),
    defeat(v),
    shatter(v),
  ], ['dash', 'flurry', 'shadow', 'sig']);
}

const CUES: CueDef[] = [
  ...[LANTERNS, MOURNING, THORNS, WOLVES].flatMap(queenCues),
  // Q♣ Lights Out: the air sucked out of every flame, a low drone, the world dulled a moment; a lantern flare kindling.
  bossCue(LANTERNS, 'dark', [
    noise(3000, 0.7, 0.14, { q: 0.6, freqEnd: 150 }),
    tone('sine', LANTERNS.root / 2, 2.4, 0.12, { attack: 0.4 }),
    tone('triangle', LANTERNS.root * 8, 1.2, 0.02, { at: 0.3, freqEnd: LANTERNS.root * 4, vibrato: [4, 20] }),
    tone('triangle', semi(LANTERNS.root * 4, 4), 1.4, 0.015, { at: 0.35, freqEnd: semi(LANTERNS.root * 2, 4) }),
  ], { duck: [4, 0.4], muffle: [1200, 0.4, 1.2] }, 1.8),
  bossCue(LANTERNS, 'flare', [
    noise(1800, 0.35, 0.08, { attack: 0.05, q: 1.1, freqEnd: 3800 }),
    tone('sine', LANTERNS.root * 4, 0.4, 0.05, { attack: 0.1, freqEnd: LANTERNS.root * 6 }),
    tone('triangle', topOf(LANTERNS, 4), 0.3, 0.02, { at: 0.12 }),
  ], { jitter: 0.1 }, 1.9),
  // Q♠ a crescent of ink: a long heavy swoosh over a hum.
  bossCue(MOURNING, 'crescent', [
    ...swipe(MOURNING, 1.1),
    noise(1800, 0.45, 0.12, { q: 0.7, freqEnd: 320 }),
    tone('sine', MOURNING.root * 1.5, 0.5, 0.08, { freqEnd: MOURNING.root * 0.75 }),
  ], { jitter: 0.06 }),
  // Q♦ the thorns erupt: a burst of quick cuts and a crunch.
  bossCue(THORNS, 'thorns', [
    noise(5600, 0.07, 0.11, { q: 1, repeat: { times: 5, every: 0.035 } }),
    tone('triangle', semi(THORNS.root * 16, 1), 0.25, 0.035, { freqEnd: THORNS.root * 16 }),
    tone('sine', THORNS.root * 1.33, 0.2, 0.1, { freqEnd: THORNS.root * 0.66, drive: 0.5 }),
  ], { jitter: 0.06 }, 1.7),
  // Q♥ the howl rising; the pounce, a snarl and a rush of air.
  bossCue(WOLVES, 'howl', howl(WOLVES, 1.1), { jitter: 0.03 }),
  bossCue(WOLVES, 'pounce', [
    ...dash(WOLVES, 1.2),
    tone('saw', WOLVES.root * 0.84, 0.3, 0.07, { freqEnd: WOLVES.root * 0.66, cutoff: 700, vibrato: [24, 10], drive: 0.6 }),
  ], { jitter: 0.08 }),
];

export const QUEEN_CONTENT: { readonly bosses: readonly BossDef<never>[]; readonly cues: readonly CueDef[] } = {
  bosses: [QUEEN_LANTERNS_DEF, QUEEN_MOURNING_DEF, QUEEN_THORNS_DEF, QUEEN_WOLVES_DEF] as unknown as BossDef<never>[],
  cues: CUES,
};

/** The Queen rooms: card id → the boss each places (the arenas read this; `../levels/queens.ts`). */
export const QUEEN_BOSSES = { QC: 'queen-of-lanterns', QS: 'queen-of-mourning', QD: 'queen-of-thorns', QH: 'queen-of-wolves' } as const;
