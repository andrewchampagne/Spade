/**
 * DIAMONDS sound effects (cue ids `enemy.<id>.*`, DESIGN_BIBLE §16.3): steel, wings and bowstrings. Synth recipes in
 * the `CueDef` format; audio files may override them by id later. The framework plays `enemy.<id>.hurt` and `.die`
 * itself; projectiles play their owner's `.impact`. Pure data.
 */
import type { CueDef, CueLayer } from '../../schema/index.ts';

type Wave = CueLayer['wave'];
const tone = (wave: Wave, freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave, freq, attack: 0.004, decay, gain, ...o });
const noise = (freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave: 'noise', freq, attack: 0.002, decay, gain, ...o });
const sfx = (id: string, layers: readonly CueLayer[], jitter = 0.06): CueDef => ({ id, bus: 'sfx', layers, jitter });

export const DIAMONDS_CUES: readonly CueDef[] = [
  // Squire: mail and plate when struck; the tell is a blade drawn back against its scabbard (a bright scrape with a
  // ring), the jab a quick swish and stamp; the buckler breaking is a wooden crack under a dull steel clang; it dies
  // in a clatter of plates.
  sfx('enemy.squire.hurt', [noise(900, 0.06, 0.13, { q: 1.4 }), tone('square', 330, 0.07, 0.025, { freqEnd: 260, cutoff: 1400 })]),
  sfx('enemy.squire.tell', [
    noise(3800, 0.32, 0.07, { q: 3, freqEnd: 6200 }),
    tone('triangle', 2093, 0.3, 0.03, { at: 0.06 }),
  ], 0.03),
  sfx('enemy.squire.attack', [noise(2200, 0.12, 0.13, { q: 0.9, freqEnd: 900 }), tone('sine', 140, 0.08, 0.05, { freqEnd: 90 })]),
  sfx('enemy.squire.break', [
    noise(700, 0.12, 0.16, { q: 1.1 }),
    noise(2600, 0.05, 0.1, { q: 2, at: 0.01 }),
    tone('square', 523, 0.25, 0.03, { cutoff: 2200, detune: 18 }),
    tone('triangle', 1567, 0.2, 0.02, { at: 0.02 }),
  ], 0.04),
  sfx('enemy.squire.die', [
    noise(1200, 0.18, 0.14, { q: 1 }),
    tone('square', 392, 0.12, 0.03, { at: 0.03, cutoff: 1800 }),
    tone('square', 311, 0.12, 0.025, { at: 0.11, cutoff: 1500 }),
    noise(500, 0.2, 0.1, { q: 0.8, at: 0.16 }),
  ]),
  // Brigand: leather and a grunt when struck; the tell a knife whetted on a whetstone (two quick bright scrapes), the
  // rush a low whoosh with scuffing feet, the footpad's hop a grunt and his smash a dull thud on the earth; he dies with
  // a gasp and his blades in the dirt.
  sfx('enemy.brigand.hurt', [noise(500, 0.06, 0.13, { q: 1.2 }), tone('triangle', 220, 0.06, 0.03, { freqEnd: 170 })]),
  sfx('enemy.brigand.tell', [
    noise(4200, 0.09, 0.08, { q: 3, freqEnd: 5600 }),
    noise(4600, 0.12, 0.08, { q: 3, freqEnd: 6400, at: 0.12 }),
    tone('triangle', 2637, 0.18, 0.02, { at: 0.14 }),
  ], 0.03),
  sfx('enemy.brigand.attack', [noise(1600, 0.22, 0.14, { q: 0.8, freqEnd: 600 }), noise(300, 0.06, 0.08, { q: 1, at: 0.04, repeat: { times: 3, every: 0.06 } })]),
  sfx('enemy.brigand.hop', [tone('triangle', 180, 0.08, 0.04, { freqEnd: 240 }), noise(800, 0.08, 0.06, { q: 1 })]),
  sfx('enemy.brigand.smash', [tone('sine', 90, 0.2, 0.08, { freqEnd: 50 }), noise(400, 0.18, 0.14, { q: 0.8 })], 0.05),
  sfx('enemy.brigand.die', [
    tone('triangle', 196, 0.18, 0.04, { freqEnd: 120 }),
    noise(2400, 0.05, 0.08, { q: 2, at: 0.12 }),
    noise(600, 0.18, 0.1, { q: 0.8, at: 0.16 }),
  ]),
  // War Hawk: a ruffle and a chirp when struck; the tell is the raptor's screech (a falling, rasping scream over wing
  // beats), the stoop a rising rush of air, a thump of feathers on stone, and a last cry under scattering feathers.
  sfx('enemy.war-hawk.hurt', [noise(3000, 0.07, 0.1, { q: 1 }), tone('square', 1760, 0.06, 0.02, { freqEnd: 1320, cutoff: 3200 })]),
  sfx('enemy.war-hawk.tell', [
    tone('saw', 2640, 0.42, 0.035, { freqEnd: 1480, cutoff: 4200, vibrato: [38, 60] }),
    noise(4800, 0.4, 0.045, { q: 2.5, freqEnd: 2600 }),
    noise(600, 0.06, 0.06, { q: 1, at: 0.1, repeat: { times: 3, every: 0.12 } }),
  ], 0.04),
  sfx('enemy.war-hawk.attack', [noise(900, 0.45, 0.12, { q: 0.8, freqEnd: 4200 }), tone('sine', 330, 0.3, 0.025, { freqEnd: 880 })]),
  sfx('enemy.war-hawk.impact', [noise(450, 0.09, 0.13, { q: 1.1 }), noise(2600, 0.12, 0.05, { q: 1, at: 0.02 })]),
  sfx('enemy.war-hawk.die', [
    tone('saw', 1980, 0.35, 0.03, { freqEnd: 990, cutoff: 3600, vibrato: [30, 40] }),
    noise(3400, 0.35, 0.07, { q: 0.8, freqEnd: 900 }),
  ]),
  // Longbow Archer: a leather thump when struck; the tell is the bow's creak as it bends (a low wooden groan, rising)
  // with a soft click of the nock; the longbow's loose a taut twang and a hiss; the crossbow's a hard iron clack and a
  // heavy thrum; the fire arrow's a twang under a whoosh of flame; arrows strike with a dry thock; it dies with a
  // cry and the bow clattering down.
  sfx('enemy.longbow-archer.hurt', [noise(800, 0.07, 0.12, { q: 1 }), tone('triangle', 392, 0.08, 0.03, { freqEnd: 330 })]),
  sfx('enemy.longbow-archer.tell', [
    tone('saw', 110, 0.5, 0.03, { freqEnd: 165, cutoff: 700, vibrato: [14, 30] }),
    noise(1400, 0.45, 0.04, { q: 4, freqEnd: 2000 }),
    tone('square', 1760, 0.03, 0.02, { cutoff: 3000 }),
  ], 0.03),
  sfx('enemy.longbow-archer.attack', [
    tone('triangle', 196, 0.22, 0.06, { freqEnd: 150, vibrato: [22, 25] }),
    noise(5200, 0.18, 0.05, { q: 1.5, freqEnd: 3000 }),
  ]),
  sfx('enemy.longbow-archer.crossbow', [
    noise(1800, 0.05, 0.16, { q: 2 }),
    tone('square', 98, 0.2, 0.05, { freqEnd: 82, cutoff: 600 }),
    noise(3600, 0.14, 0.05, { q: 1.2, at: 0.02 }),
  ], 0.04),
  sfx('enemy.longbow-archer.fire', [
    tone('triangle', 196, 0.2, 0.05, { freqEnd: 150 }),
    noise(900, 0.4, 0.09, { q: 0.7, freqEnd: 2200 }),
  ]),
  sfx('enemy.longbow-archer.impact', [noise(1100, 0.05, 0.12, { q: 2.5 }), tone('sine', 220, 0.05, 0.03, { freqEnd: 160 })], 0.1),
  sfx('enemy.longbow-archer.die', [
    tone('triangle', 330, 0.3, 0.04, { freqEnd: 196 }),
    noise(900, 0.12, 0.1, { q: 1, at: 0.12 }),
    tone('square', 262, 0.08, 0.02, { at: 0.18, cutoff: 1200 }),
  ]),
  // Pendulum Axe (a hazard: no hurt or die): the chain creaks as it turns at each end of its swing (a low rasp, an iron
  // groan sliding down); the blade whooshes through the bottom (a band of air sweeping up). Kept quiet: several axes
  // can swing at once.
  sfx('enemy.pendulum.tell', [
    noise(500, 0.16, 0.05, { q: 4, freqEnd: 380 }),
    tone('square', 147, 0.14, 0.012, { freqEnd: 123, cutoff: 700 }),
  ], 0.08),
  sfx('enemy.pendulum.attack', [noise(700, 0.24, 0.07, { q: 1.2, freqEnd: 2600 })], 0.08),
  // Ballista: a dry timber knock when struck; the tell is the windlass's ratchet (a run of hard clicks over a rising
  // creak of rope); the loose a deep thrum and a slap of the arms; the repeater's iron rack a harder clack; a bolt
  // hits with a heavy thock; one sticking in a wall quivers (a low, wobbling buzz); it dies in falling timbers.
  sfx('enemy.ballista.hurt', [noise(600, 0.07, 0.14, { q: 1.6 }), tone('triangle', 196, 0.07, 0.03, { freqEnd: 150 })]),
  sfx('enemy.ballista.tell', [
    noise(2400, 0.02, 0.1, { q: 3, repeat: { times: 7, every: 0.11 } }),
    tone('saw', 90, 0.8, 0.025, { freqEnd: 140, cutoff: 600, vibrato: [9, 12] }),
  ], 0.03),
  sfx('enemy.ballista.attack', [
    tone('triangle', 82, 0.3, 0.08, { freqEnd: 55, vibrato: [26, 20] }),
    noise(800, 0.08, 0.15, { q: 1.1 }),
    noise(3600, 0.2, 0.05, { q: 1.2, freqEnd: 1800, at: 0.02 }),
  ]),
  sfx('enemy.ballista.impact', [noise(500, 0.07, 0.16, { q: 2 }), tone('sine', 110, 0.08, 0.05, { freqEnd: 70 })], 0.08),
  sfx('enemy.ballista.stick', [
    noise(700, 0.05, 0.14, { q: 2.5 }),
    tone('square', 98, 0.45, 0.03, { cutoff: 500, vibrato: [22, 16] }),
  ], 0.06),
  sfx('enemy.ballista.die', [
    noise(500, 0.25, 0.15, { q: 0.9 }),
    tone('triangle', 147, 0.12, 0.04, { at: 0.05, freqEnd: 110 }),
    noise(900, 0.06, 0.1, { q: 1.5, at: 0.14, repeat: { times: 3, every: 0.09 } }),
  ]),
  // Shieldbearer: plate rings dully when struck; the tell is a grunt under a scrape of steel on the shield's rim (the
  // brace, or the pike drawn back along it); the bash a heavy wooden boom with a scuff of feet, the thrust a sharp
  // hiss; the shove lands with a thud; a blocked blow is a deep, flat clank off the shield; he dies in a fall of plate.
  sfx('enemy.shieldbearer.hurt', [noise(1000, 0.06, 0.13, { q: 1.3 }), tone('square', 247, 0.08, 0.025, { freqEnd: 196, cutoff: 1300 })]),
  sfx('enemy.shieldbearer.tell', [
    tone('saw', 110, 0.22, 0.035, { freqEnd: 92, cutoff: 500 }),
    noise(3000, 0.4, 0.06, { q: 3.5, freqEnd: 5200, at: 0.05 }),
  ], 0.03),
  sfx('enemy.shieldbearer.attack', [noise(1600, 0.14, 0.12, { q: 0.8, freqEnd: 700 }), tone('sine', 98, 0.12, 0.06, { freqEnd: 65 })]),
  sfx('enemy.shieldbearer.impact', [noise(400, 0.1, 0.16, { q: 1.2 }), tone('triangle', 82, 0.12, 0.06, { freqEnd: 55 })], 0.05),
  sfx('enemy.shieldbearer.block', [
    noise(1300, 0.05, 0.13, { q: 2 }),
    tone('square', 185, 0.16, 0.03, { cutoff: 1100, detune: 14 }),
    tone('triangle', 740, 0.1, 0.015, { at: 0.01 }),
  ], 0.05),
  sfx('enemy.shieldbearer.die', [
    noise(1100, 0.2, 0.14, { q: 1 }),
    tone('square', 330, 0.12, 0.03, { at: 0.04, cutoff: 1600 }),
    noise(450, 0.25, 0.12, { q: 0.8, at: 0.2 }),
  ]),
  // Lancer Knight: plate and a horse's snort when struck; the tell is the destrier's whinny (a rising, wavering neigh)
  // over the lance's scrape as it lowers; the charge a drum of hooves under a rush of air; the lance driven into a
  // wall a splintering crack and a heavy iron clang; he dies with a falling neigh and a crash of plate.
  sfx('enemy.lancer-knight.hurt', [noise(900, 0.07, 0.13, { q: 1.2 }), tone('saw', 220, 0.12, 0.02, { freqEnd: 165, cutoff: 900 })]),
  sfx('enemy.lancer-knight.tell', [
    tone('saw', 520, 0.55, 0.03, { freqEnd: 880, cutoff: 2400, vibrato: [11, 40] }),
    noise(2600, 0.35, 0.05, { q: 3, freqEnd: 4400, at: 0.1 }),
  ], 0.03),
  sfx('enemy.lancer-knight.attack', [
    noise(300, 0.06, 0.16, { q: 1.2, repeat: { times: 6, every: 0.1 } }),
    noise(1800, 0.6, 0.05, { q: 0.8, freqEnd: 900 }),
  ], 0.04),
  sfx('enemy.lancer-knight.impact', [
    noise(700, 0.12, 0.18, { q: 1 }),
    noise(2400, 0.08, 0.12, { q: 2, at: 0.01 }),
    tone('square', 131, 0.3, 0.05, { freqEnd: 98, cutoff: 900, detune: 20 }),
  ], 0.04),
  sfx('enemy.lancer-knight.die', [
    tone('saw', 700, 0.5, 0.03, { freqEnd: 330, cutoff: 2000, vibrato: [9, 30] }),
    noise(600, 0.3, 0.15, { q: 0.9, at: 0.25 }),
    tone('square', 196, 0.15, 0.03, { at: 0.3, cutoff: 1200 }),
  ]),
  // Knight-Errant: heavy plate when struck; the tell is a blade drawn against the shield's rim (a long bright scrape
  // over a low horn-like drone: the champion's challenge); the attack a broad swish; the parry a high, ringing bell of
  // steel on steel; the shield meeting a wall a deep clang and a grunt; he dies with a slow ringing fall of plate.
  sfx('enemy.knight-errant.hurt', [noise(800, 0.08, 0.14, { q: 1.2 }), tone('square', 196, 0.1, 0.025, { freqEnd: 147, cutoff: 1100 })]),
  sfx('enemy.knight-errant.tell', [
    noise(3400, 0.36, 0.07, { q: 3.2, freqEnd: 6000 }),
    tone('saw', 147, 0.4, 0.03, { cutoff: 700, vibrato: [5, 6] }),
    tone('triangle', 1760, 0.28, 0.02, { at: 0.08 }),
  ], 0.03),
  sfx('enemy.knight-errant.attack', [noise(1900, 0.14, 0.13, { q: 0.8, freqEnd: 700 }), tone('sine', 120, 0.1, 0.05, { freqEnd: 80 })]),
  sfx('enemy.knight-errant.parry', [
    noise(4200, 0.05, 0.12, { q: 2.5 }),
    tone('triangle', 2349, 0.5, 0.04, { detune: 8 }),
    tone('square', 1175, 0.3, 0.02, { cutoff: 3000, at: 0.005 }),
  ], 0.03),
  sfx('enemy.knight-errant.impact', [
    noise(500, 0.14, 0.18, { q: 1 }),
    tone('square', 110, 0.3, 0.05, { freqEnd: 82, cutoff: 800, detune: 18 }),
    tone('saw', 165, 0.12, 0.02, { at: 0.05, freqEnd: 120, cutoff: 600 }),
  ], 0.04),
  sfx('enemy.knight-errant.die', [
    noise(900, 0.3, 0.14, { q: 0.9 }),
    tone('triangle', 880, 0.8, 0.025, { at: 0.05, freqEnd: 660 }),
    noise(400, 0.35, 0.14, { q: 0.8, at: 0.35 }),
  ]),
];
