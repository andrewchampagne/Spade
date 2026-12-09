/**
 * The God of Spades' sounds (`boss.god.*`, DESIGN_BIBLE §16.3, the `CueDef` synth format). The Dealer's voice is low
 * and hollow (an organ-like saw under a sine), his cards crisp: every Deal's tell is a card snapped face-up over a
 * drone; each suit resolves in its own colour. Hellfire marks with a whispering hiss and erupts like the Chaos geyser;
 * the Flip warns with a deep bell (§15.2). The machine fires `<attack>.tell` / `.attack`, `roar`, `defeat`; the brain
 * and its hazards fire the rest. Pure data.
 */
import type { CueDef, CueLayer } from '../../schema/index.ts';

type Wave = CueLayer['wave'];
const tone = (wave: Wave, freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave, freq, attack: 0.004, decay, gain, ...o });
const noise = (freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave: 'noise', freq, attack: 0.002, decay, gain, ...o });
const cue = (id: string, layers: readonly CueLayer[], o: Partial<CueDef> = {}): CueDef => ({ id, bus: 'sfx', layers, jitter: 0.04, ...o });

const B = 'boss.god';
/** D minor, the Dealer's key (§16.2): his low D and the ♭3 above. */
const D2 = 73.4;
const F3 = 174.6;

/** A card snapped face-up over a gathering drone (every Deal's 0.8 s tell). */
const snap = (id: string): CueDef =>
  cue(id, [
    noise(5200, 0.05, 0.12, { q: 2.2 }),
    tone('triangle', 1320, 0.09, 0.05, { freqEnd: 1760 }),
    tone('saw', D2, 0.8, 0.07, { attack: 0.5, hold: 0.15, cutoff: 500, cutoffEnd: 1400 }),
    tone('sine', F3, 0.7, 0.04, { at: 0.12, attack: 0.4, vibrato: [5, 12] }),
  ]);

const DEAL_IDS = ['clubs', 'spades', 'diamonds', 'hearts', 'lunge', 'fan', 'slam'];

export const GOD_CUES: readonly CueDef[] = [
  ...DEAL_IDS.map((id) => snap(`${B}.${id}.tell`)),
  // ♣ orbs: soft glassy blooms.
  cue(`${B}.clubs.attack`, [tone('sine', 880, 0.5, 0.08, { freqEnd: 660, vibrato: [6, 20] }), tone('triangle', 1320, 0.35, 0.04, { at: 0.06 })]),
  // ♠ scythes: a whistle cutting the air.
  cue(`${B}.spades.attack`, [noise(2600, 0.35, 0.1, { q: 6, freqEnd: 900 }), tone('sine', 520, 0.3, 0.04, { freqEnd: 260 })]),
  // ♦ arrows: a bow-string thrum and a hiss of shafts.
  cue(`${B}.diamonds.attack`, [tone('triangle', 196, 0.18, 0.12, { freqEnd: 98 }), noise(4200, 0.4, 0.07, { at: 0.05, q: 1.4 })]),
  // ♥ harpies: a shriek falling.
  cue(`${B}.hearts.attack`, [tone('saw', 1500, 0.4, 0.05, { freqEnd: 500, cutoff: 2600, vibrato: [18, 60] }), noise(3000, 0.3, 0.05, { q: 3 })]),
  cue(`${B}.lunge.attack`, [noise(1800, 0.3, 0.14, { q: 1, freqEnd: 500 }), tone('saw', 110, 0.3, 0.08, { freqEnd: 70, cutoff: 600 })]),
  cue(`${B}.fan.attack`, [tone('square', 660, 0.12, 0.05, { freqEnd: 990, cutoff: 2400 }), tone('square', 990, 0.12, 0.04, { at: 0.16, cutoff: 2400 })]),
  cue(`${B}.slam.attack`, [tone('sine', 90, 0.6, 0.26, { freqEnd: 34 }), noise(1200, 0.4, 0.2, { q: 0.7, freqEnd: 240 })], { duck: [6, 0.3] }),
  // Hellfire: the God's arms rise (a choir-like swell), each outline whispers, each geyser roars up.
  cue(`${B}.hellfire.tell`, [tone('saw', D2 * 2, 0.7, 0.07, { attack: 0.45, cutoff: 600, cutoffEnd: 2400 }), tone('sine', F3 * 2, 0.6, 0.04, { attack: 0.4, vibrato: [6, 18] })]),
  cue(`${B}.hellfire.mark`, [noise(6000, 0.5, 0.05, { attack: 0.3, q: 4, freqEnd: 9000 }), tone('sine', 1174, 0.4, 0.02, { attack: 0.3 })]),
  cue(`${B}.hellfire.erupt`, [noise(900, 0.7, 0.2, { q: 0.6, freqEnd: 3800 }), tone('saw', 58, 0.6, 0.12, { freqEnd: 116, cutoff: 900 }), tone('sine', 220, 0.4, 0.06, { freqEnd: 440 })], { duck: [4, 0.2] }),
  // The draw: a card slid from the deck.
  cue(`${B}.draw`, [noise(3800, 0.12, 0.08, { q: 1.8, freqEnd: 6200 })]),
  // The Flip: a deep bell, then the world turning.
  cue(`${B}.flip.warn`, [tone('sine', D2, 2.2, 0.22, { attack: 0.01 }), tone('sine', D2 * 2.76, 1.6, 0.08), tone('sine', D2 * 5.4, 0.9, 0.04)], { duck: [5, 0.6], jitter: 0 }),
  cue(`${B}.blade.tell`, [tone('triangle', 2400, 0.5, 0.04, { attack: 0.3, freqEnd: 3200 }), noise(7000, 0.4, 0.03, { attack: 0.3, q: 6 })]),
  cue(`${B}.blade`, [noise(2000, 0.5, 0.16, { q: 3, freqEnd: 600 }), tone('saw', 220, 0.4, 0.05, { freqEnd: 110, cutoff: 1200 })]),
  // The Last Hand: a card turning; the weak point's ward (a dull glassy knock); the pyre catching.
  cue(`${B}.reveal.tell`, [noise(4800, 0.06, 0.1, { q: 2 }), tone('sine', 587, 0.6, 0.06, { at: 0.05, vibrato: [4, 10] })]),
  cue(`${B}.reveal.flip`, [noise(5200, 0.05, 0.1, { q: 2.2 })]),
  cue(`${B}.ward`, [tone('triangle', 330, 0.12, 0.08, { freqEnd: 300 }), noise(2400, 0.06, 0.05, { q: 3 })], { jitter: 0.08 }),
  cue(`${B}.pyre`, [noise(700, 1.2, 0.14, { attack: 0.4, q: 0.5, freqEnd: 2400 }), tone('saw', D2, 1.0, 0.06, { attack: 0.5, cutoff: 500 })]),
  // The Ace of Spades: a long rising scrape, then the sweep.
  cue(`${B}.ace.tell`, [tone('saw', D2, 1.5, 0.08, { attack: 1.2, freqEnd: D2 * 4, cutoff: 400, cutoffEnd: 3000 }), noise(5000, 1.4, 0.05, { attack: 1.2, q: 5 })]),
  cue(`${B}.ace.attack`, [noise(1500, 0.8, 0.24, { q: 1.2, freqEnd: 300 }), tone('sine', 110, 0.8, 0.2, { freqEnd: 40 })], { duck: [6, 0.4] }),
  // The roar: his laugh, low and doubled; the defeat: the deck scattering into silence.
  cue(`${B}.roar`, [tone('saw', D2, 0.9, 0.14, { freqEnd: D2 * 0.75, cutoff: 700, vibrato: [5, 18] }), tone('saw', D2 * 1.5, 0.9, 0.08, { cutoff: 900, vibrato: [5.5, 22] }), noise(500, 0.8, 0.1, { q: 0.6 })], { duck: [6, 0.5], jitter: 0 }),
  cue(`${B}.defeat`, [tone('sine', F3, 2.4, 0.16, { freqEnd: D2 }), noise(6000, 1.6, 0.08, { q: 1.5, freqEnd: 1200 }), tone('triangle', 1760, 1.2, 0.04, { at: 0.3 })], { duck: [9, 1.2], jitter: 0 }),
];
