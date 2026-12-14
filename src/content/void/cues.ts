/**
 * The God of Spades' sounds (`boss.god.*`, DESIGN_BIBLE §16.3; P4-SFX, on the boss kit `../core/bossKit.ts`). The Dealer
 * speaks in D minor (§16.2): an organ-like driven saw in a long hall, brass and a choir for his great moments; his cards
 * are crisp snaps grown huge. Every Deal's tell is a card snapped face-up over a gathering drone, ending on a chime that
 * names its suit; each suit resolves in its own colour. Hellfire marks with a whispering hiss and erupts like the Chaos
 * geyser; the Flip tolls a deep bell and the world turns 1.5 s later; the Last Hand's reveal holds brass and choir while
 * he can be hurt. The machine fires `<attack>.tell` / `.attack`, `roar`, `defeat`; `actors.ts` the `shatter`; his shots
 * their `impact`; the brain and its hazards the rest. Pure data.
 */
import type { CueDef, CueLayer } from '../../schema/index.ts';
import { bell, blast, bossCue, choir, chordOf, conjure, dash, defeat, fling, later, noise, roar, semi, shatter, slam, swipe, tone, topOf, type BossVoice } from '../core/bossKit.ts';

const VOICE: BossVoice = { id: 'god', root: 73.4, chord: [0, 3, 7], growl: 'saw', grit: 0.5, hall: 0.6, air: 3000 };
const R = VOICE.root;
const c = (event: string, layers: readonly CueLayer[], o: Partial<Omit<CueDef, 'id' | 'layers'>> = {}, trim = 1): CueDef => bossCue(VOICE, event, layers, o, trim);

/** A card snapped: a crack and a chirp, `k` its size. */
const card = (at = 0, k = 1): CueLayer[] => [noise(5200, 0.05, 0.12 * k, { at, q: 2.2 }), tone('triangle', 1320, 0.09, 0.05 * k, { at, freqEnd: 1760 })];
/** Brass: the chord on saws swelling through an opening lowpass, `oct` octaves up. */
const brass = (len: number, k = 1, oct = 1): CueLayer[] =>
  chordOf(VOICE, oct).map((f, i) => tone('saw', f, len, 0.035 * k, { at: i * 0.02, attack: len * 0.3, hold: len * 0.4, cutoff: 400, cutoffEnd: 2600, vibrato: [5, 8], drive: 0.3 }));
/** Cards scattering: a flutter of `n` snaps. */
const flutter = (at: number, n: number): CueLayer[] => [noise(5200, 0.03, 0.05, { at, q: 2, repeat: { times: n, every: 0.06 } })];

/** The chime that ends each Deal's tell: ♣ the root, ♠ (and J♠ Q♠ K♠) the third, ♦ the fifth, ♥ the octave. */
const SUIT: Readonly<Record<string, number>> = { clubs: 0, spades: 3, diamonds: 7, hearts: 12, lunge: 3, fan: 3, slam: 3 };

/** Every Deal's 0.8 s tell: the card snapped face-up over a gathering drone, then its suit's chime. */
const snap = (deal: string): CueDef => c(`${deal}.tell`, [
  ...card(0, 1.2),
  tone('saw', R, 0.8, 0.07, { attack: 0.5, hold: 0.15, cutoff: 500, cutoffEnd: 1400, drive: 0.4 }),
  tone('sine', semi(R * 2, 3), 0.7, 0.04, { at: 0.12, attack: 0.4, vibrato: [5, 12] }),
  tone('triangle', semi(R * 16, SUIT[deal] ?? 0), 0.3, 0.04, { at: 0.66 }),
  tone('sine', semi(R * 32, SUIT[deal] ?? 0), 0.25, 0.015, { at: 0.67 }),
]);

export const GOD_CUES: readonly CueDef[] = [
  ...['clubs', 'spades', 'diamonds', 'hearts', 'lunge', 'fan', 'slam'].map(snap),
  // ♣ orbs: soft glassy blooms.
  c('clubs.attack', [...chordOf(VOICE, 3).map((f, i) => tone('sine', f, 0.5, 0.06, { at: i * 0.06, freqEnd: f * 0.75, vibrato: [6, 20] })), tone('sine', R, 0.3, 0.12, { freqEnd: R / 2 })], {}, 1.7),
  // ♠ scythes: a whistle cutting the air.
  c('spades.attack', [noise(2600, 0.35, 0.14, { q: 6, freqEnd: 900 }), ...swipe(VOICE, 0.8)]),
  // ♦ arrows: a bow-string thrum and a hiss of shafts.
  c('diamonds.attack', [tone('triangle', R * 2.67, 0.18, 0.14, { freqEnd: R * 1.33, drive: 0.3 }), noise(4200, 0.4, 0.08, { at: 0.05, q: 1.4, repeat: { times: 3, every: 0.06 } })]),
  // ♥ harpies: a shriek falling.
  c('hearts.attack', [
    tone('saw', 1500, 0.4, 0.06, { freqEnd: 500, cutoff: 2600, vibrato: [18, 60] }),
    tone('saw', 1580, 0.4, 0.04, { freqEnd: 530, cutoff: 2400, vibrato: [16, 50] }),
    noise(3000, 0.3, 0.06, { q: 3 }),
  ], {}, 3),
  // J♠ the Lunge, Q♠ the Bullet fan, K♠ the Ground Slam, in miniature.
  c('lunge.attack', dash(VOICE, 1.1)),
  c('fan.attack', [0, 0.05, 0.1].flatMap((at) => later(fling(VOICE), at)), {}, 1.4),
  c('slam.attack', slam(VOICE, 1.2), { duck: [6, 0.3] }, 0.65),
  // Hellfire: his arms rise (brass and choir swelling); the volley begins; each outline whispers, each geyser roars up.
  c('hellfire.tell', [...brass(0.6), ...choir(VOICE, 0.6, 0.8, 2)], {}, 0.75),
  c('hellfire.attack', blast(VOICE, 0.8), {}, 0.65),
  c('hellfire.mark', [noise(6000, 0.5, 0.06, { attack: 0.3, q: 4, freqEnd: 9000 }), tone('sine', semi(R * 16, 7), 0.4, 0.025, { attack: 0.3 })], {}, 1.7),
  c('hellfire.erupt', [
    noise(900, 0.7, 0.22, { q: 0.6, freqEnd: 3800 }),
    tone('saw', R * 0.8, 0.6, 0.12, { freqEnd: R * 1.6, cutoff: 900, drive: 0.6 }),
    tone('sine', R * 3, 0.4, 0.06, { freqEnd: R * 6 }),
    noise(2600, 0.04, 0.04, { at: 0.08, q: 1.2, repeat: { times: 5, every: 0.07 } }),
  ], { duck: [4, 0.2] }),
  // The draw: a card slid from the deck.
  c('draw', [noise(3800, 0.12, 0.08, { q: 1.8, freqEnd: 6200 })], {}, 3),
  // The Flip: a deep bell; 1.5 s later (the warning's end) the world turns: a rush and a thud.
  c('flip.warn', [...bell(VOICE, 0, 1.6, 0), noise(500, 1.5, 0.12, { attack: 1.3, q: 0.6, freqEnd: 3000 }), ...later(slam(VOICE, 0.8), 1.5)], { duck: [5, 0.6], jitter: 0 }),
  // Spade blades: a high ringing scrape (0.6 s); the sweep along the floor.
  c('blade.tell', [tone('triangle', 2400, 0.5, 0.04, { attack: 0.3, freqEnd: 3200 }), noise(7000, 0.4, 0.04, { attack: 0.3, q: 6 }), tone('sine', topOf(VOICE, 4), 0.2, 0.03, { at: 0.5 })], {}, 1.8),
  c('blade', [noise(2000, 0.5, 0.16, { q: 3, freqEnd: 600 }), ...swipe(VOICE)]),
  // The Last Hand: a card turning; he reaches through it (brass and choir held while the weak point is open, 3 s); the
  // card flipped; the ward (a dull glassy knock); the pyre catching.
  c('reveal.tell', [...card(0, 1.2), ...conjure(VOICE, 0.6)]),
  c('reveal.attack', [...brass(2.6, 1, 0), ...choir(VOICE, 2.8, 1, 1), tone('sine', R / 2, 2.8, 0.1, { attack: 0.3, hold: 1.6 })]),
  c('reveal.flip', card(0, 1.4), {}, 2.2),
  c('ward', [tone('triangle', R * 4.5, 0.12, 0.08, { freqEnd: R * 4 }), noise(2400, 0.06, 0.05, { q: 3 })], { jitter: 0.08 }, 3.5),
  c('pyre', [
    noise(700, 1.2, 0.14, { attack: 0.4, q: 0.5, freqEnd: 2400 }),
    tone('saw', R, 1, 0.06, { attack: 0.5, cutoff: 500, drive: 0.4 }),
    noise(3000, 0.03, 0.04, { at: 0.3, q: 1.2, repeat: { times: 8, every: 0.09 } }),
  ]),
  // The Ace of Spades: a long rising scrape, the choir climbing (1.5 s); the sweep across the whole arena.
  c('ace.tell', [tone('saw', R, 1.5, 0.08, { attack: 1.2, freqEnd: R * 4, cutoff: 400, cutoffEnd: 3000, drive: 0.4 }), noise(5000, 1.4, 0.05, { attack: 1.2, q: 5 }), ...choir(VOICE, 1.5, 0.8, 1)]),
  c('ace.attack', [noise(1500, 0.8, 0.26, { q: 1.2, freqEnd: 300 }), ...slam(VOICE, 1.2), ...swipe(VOICE, 1.3)], { duck: [7, 0.5], muffle: [1600, 0.05, 0.5] }, 0.6),
  // His shots striking: a soft void pop.
  c('impact', [noise(2400, 0.06, 0.08, { q: 1.4, freqEnd: 900 }), tone('sine', R * 4, 0.08, 0.05, { freqEnd: R * 2 })], { jitter: 0.12, room: 0.2 }, 2.9),
  // The roar: his laugh, low and doubled; the fall: the deck scattering, the choir, the world far away; the shatter.
  roar(VOICE, [tone('saw', R * 1.5, 0.12, 0.05, { at: 0.35, cutoff: 900, repeat: { times: 4, every: 0.17 }, drive: 0.4 })]),
  { ...defeat(VOICE, [...flutter(0.2, 14), ...choir(VOICE, 2, 0.8, 1)]), duck: [10, 2], muffle: [500, 0.5, 2] },
  shatter(VOICE, flutter(0.1, 10)),
];
