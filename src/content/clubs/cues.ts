/**
 * CLUBS sound effects (cue ids `enemy.<id>.*`, DESIGN_BIBLE §16.3). Synth recipes in the `CueDef` format; audio files
 * may override them by id later. The framework plays `enemy.<id>.hurt` and `.die` itself. Pure data.
 */
import type { CueDef, CueLayer } from '../../schema/index.ts';

type Wave = CueLayer['wave'];
const tone = (wave: Wave, freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave, freq, attack: 0.004, decay, gain, ...o });
const noise = (freq: number, decay: number, gain: number, o: Partial<CueLayer> = {}): CueLayer => ({ wave: 'noise', freq, attack: 0.002, decay, gain, ...o });
const sfx = (id: string, layers: readonly CueLayer[], jitter = 0.06): CueDef => ({ id, bus: 'sfx', layers, jitter });

export const CLUBS_CUES: readonly CueDef[] = [
  // Glowmite: a chitin tick and a squeak when struck; a soft glassy pop and a rising shimmer when its pulse goes off.
  sfx('enemy.glowmite.hurt', [
    noise(3200, 0.05, 0.12, { q: 2 }),
    tone('square', 1320, 0.06, 0.03, { freqEnd: 1760, cutoff: 3000 }),
  ]),
  sfx('enemy.glowmite.die', [
    noise(2400, 0.08, 0.1, { q: 1.5 }),
    tone('sine', 660, 0.35, 0.07, { freqEnd: 1320 }),
    tone('triangle', 1980, 0.5, 0.025, { at: 0.04, freqEnd: 2640 }),
  ]),
  // Wisp: a breathy flicker when struck; the douse is a soft hiss with a falling whistle (the tell), the dive a rushing
  // whoosh, a damp thud when it strikes terrain, and it gutters out like a candle.
  sfx('enemy.wisp.hurt', [noise(4200, 0.05, 0.1, { q: 1.2 }), tone('sine', 1560, 0.08, 0.04, { freqEnd: 1100 })]),
  sfx('enemy.wisp.tell', [
    noise(6000, 0.4, 0.08, { q: 0.8, freqEnd: 1800 }),
    tone('sine', 1760, 0.45, 0.04, { freqEnd: 880 }),
  ], 0.03),
  sfx('enemy.wisp.attack', [noise(1400, 0.3, 0.14, { q: 1, freqEnd: 3800 }), tone('triangle', 330, 0.22, 0.04, { freqEnd: 660 })]),
  sfx('enemy.wisp.impact', [noise(600, 0.08, 0.12, { q: 1.5 }), tone('sine', 180, 0.1, 0.05, { freqEnd: 120 })]),
  sfx('enemy.wisp.die', [
    noise(3000, 0.25, 0.08, { q: 0.7, freqEnd: 600 }),
    tone('sine', 990, 0.4, 0.05, { freqEnd: 330 }),
    tone('triangle', 1980, 0.3, 0.02, { at: 0.05, freqEnd: 2640 }),
  ]),
  // Lantern Monk (tell / attack / impact / die stay core's handbell-and-chant set, `src/content/core/cues.ts`): when
  // struck, a cloth thump and the lantern's glass rattling on its chain.
  sfx('enemy.lantern-monk.hurt', [
    noise(500, 0.07, 0.14, { q: 0.9 }),
    tone('triangle', 1320, 0.12, 0.03, { at: 0.01 }),
    tone('triangle', 1760, 0.1, 0.02, { at: 0.05 }),
  ]),
  // Sporeling (P3-AN-T08): a soft spongy squelch when struck; the tell a damp creak and a rising, bubbling hum as it
  // squashes down; the hop a springy boing; it lands in a wet spore-puff thump with a glassy shimmer; it bursts in a
  // soft pop and a falling sparkle of spores.
  sfx('enemy.sporeling.hurt', [noise(900, 0.06, 0.12, { q: 1.4, freqEnd: 500 }), tone('sine', 520, 0.08, 0.04, { freqEnd: 360 })]),
  sfx('enemy.sporeling.tell', [
    noise(700, 0.3, 0.05, { q: 1.2, freqEnd: 1400 }),
    tone('sine', 220, 0.5, 0.05, { freqEnd: 660 }),
    tone('triangle', 880, 0.3, 0.02, { at: 0.2, freqEnd: 1320 }),
  ], 0.04),
  sfx('enemy.sporeling.attack', [tone('sine', 180, 0.2, 0.08, { freqEnd: 520 }), noise(1600, 0.08, 0.06, { q: 1 })]),
  sfx('enemy.sporeling.impact', [
    tone('sine', 120, 0.22, 0.12, { freqEnd: 60 }),
    noise(1100, 0.25, 0.12, { q: 0.8, freqEnd: 300 }),
    tone('triangle', 1760, 0.3, 0.025, { at: 0.03, freqEnd: 2349 }),
  ], 0.08),
  sfx('enemy.sporeling.die', [
    noise(1400, 0.12, 0.12, { q: 1, freqEnd: 600 }),
    tone('sine', 440, 0.3, 0.06, { freqEnd: 220 }),
    tone('triangle', 2093, 0.45, 0.025, { at: 0.05, freqEnd: 1568 }),
    tone('triangle', 2637, 0.4, 0.018, { at: 0.12, freqEnd: 1976 }),
  ]),
  // Tallow Pilgrim (P3-CL-T25): a soft waxy thud and a flame's hiss when struck; the tell a crackle of wicks flaring
  // over a low, wavering moan (two tones a hair apart); he slumps with a wet sag; the slide a slick rushing smear; it
  // slaps to rest; the reform a sucking slurp, rising; he dies in a long falling sigh as his wicks hiss out.
  sfx('enemy.tallow-pilgrim.hurt', [noise(700, 0.07, 0.12, { q: 1.2, freqEnd: 380 }), tone('sine', 300, 0.1, 0.04, { freqEnd: 210 }), noise(5200, 0.12, 0.03, { q: 0.8 })]),
  sfx('enemy.tallow-pilgrim.tell', [
    noise(5200, 0.45, 0.05, { q: 0.7, freqEnd: 2600 }),
    tone('triangle', 165, 0.6, 0.045, { freqEnd: 139 }),
    tone('sine', 175, 0.55, 0.03, { at: 0.04, freqEnd: 147 }),
  ], 0.04),
  sfx('enemy.tallow-pilgrim.melt', [noise(520, 0.2, 0.12, { q: 0.9, freqEnd: 200 }), tone('sine', 140, 0.22, 0.06, { freqEnd: 70 })]),
  sfx('enemy.tallow-pilgrim.attack', [noise(1800, 0.42, 0.1, { q: 0.8, freqEnd: 650 }), tone('sine', 92, 0.35, 0.04, { freqEnd: 78 })]),
  sfx('enemy.tallow-pilgrim.impact', [noise(900, 0.08, 0.14, { q: 1.2 }), tone('sine', 110, 0.12, 0.07, { freqEnd: 60 })], 0.08),
  sfx('enemy.tallow-pilgrim.reform', [noise(420, 0.42, 0.07, { q: 1.4, freqEnd: 1400 }), tone('sine', 118, 0.4, 0.05, { freqEnd: 262 })]),
  sfx('enemy.tallow-pilgrim.die', [
    noise(4200, 0.55, 0.07, { q: 0.8, freqEnd: 1100 }),
    tone('triangle', 196, 0.8, 0.05, { freqEnd: 98 }),
    noise(600, 0.3, 0.06, { at: 0.1, q: 1, freqEnd: 240 }),
  ]),
  // Mossback (P3-AN-T05): a stony thunk when struck; the tell is a deep groan of grinding stone under a crystal hum
  // rising into the bore; the shot a mortar's thoomp with a chime in the blast; the shell lands in a heavy crash of
  // stone and glass (retriggers are throttled); a wasted shot coughs; it dies in a crumbling collapse, crystal tinkling.
  sfx('enemy.mossback.hurt', [noise(400, 0.06, 0.14, { q: 1 }), tone('triangle', 150, 0.1, 0.05, { freqEnd: 110 })]),
  sfx('enemy.mossback.tell', [
    tone('saw', 70, 1.1, 0.04, { freqEnd: 120, cutoff: 500 }),
    noise(300, 0.5, 0.04, { q: 0.8 }),
    tone('sine', 330, 1.1, 0.03, { at: 0.2, freqEnd: 990 }),
  ], 0.02),
  sfx('enemy.mossback.attack', [
    tone('sine', 110, 0.35, 0.16, { freqEnd: 40 }),
    noise(900, 0.25, 0.14, { q: 0.7, freqEnd: 200 }),
    tone('triangle', 1760, 0.3, 0.03, { at: 0.02, freqEnd: 2640 }),
  ], 0.02),
  sfx('enemy.mossback.impact', [
    tone('sine', 90, 0.4, 0.16, { freqEnd: 35 }),
    noise(1200, 0.35, 0.16, { q: 0.6, freqEnd: 300 }),
    tone('triangle', 2093, 0.4, 0.035, { at: 0.03 }),
    tone('triangle', 2637, 0.35, 0.025, { at: 0.08 }),
  ], 0.1),
  sfx('enemy.mossback.dud', [noise(500, 0.18, 0.1, { q: 1.2, freqEnd: 250 }), tone('square', 140, 0.12, 0.03, { freqEnd: 90, cutoff: 800 })]),
  sfx('enemy.mossback.die', [
    noise(600, 0.6, 0.15, { q: 0.6, freqEnd: 150 }),
    tone('sine', 80, 0.6, 0.12, { freqEnd: 30 }),
    tone('triangle', 2349, 0.4, 0.03, { at: 0.1 }),
    tone('triangle', 3136, 0.35, 0.02, { at: 0.2 }),
  ]),
  // Candlewarden: armour thuds when struck; the shove's tell is a shield scrape with a small handbell, the thrust a
  // heavy whump, the shove landing a dull bump; a blocked hit flares (a bright whoosh of flame on brass), the Maul's
  // break is glass and a ringing clang, and it dies with a candle snuffed under a clatter of plates.
  sfx('enemy.candlewarden.hurt', [noise(700, 0.06, 0.14, { q: 1.2 }), tone('square', 220, 0.08, 0.03, { freqEnd: 180, cutoff: 1200 })]),
  sfx('enemy.candlewarden.tell', [
    noise(1800, 0.35, 0.07, { q: 2, freqEnd: 900 }),
    tone('triangle', 1175, 0.4, 0.035, { at: 0.08 }),
    tone('triangle', 1568, 0.35, 0.02, { at: 0.12 }),
  ], 0.03),
  sfx('enemy.candlewarden.attack', [noise(400, 0.12, 0.16, { q: 0.8 }), tone('sine', 110, 0.15, 0.06, { freqEnd: 70 })]),
  sfx('enemy.candlewarden.impact', [noise(300, 0.1, 0.12, { q: 1 }), tone('sine', 140, 0.12, 0.05, { freqEnd: 90 })]),
  sfx('enemy.candlewarden.flare', [
    noise(2400, 0.3, 0.1, { q: 0.7, freqEnd: 6000 }),
    tone('triangle', 880, 0.25, 0.04, { freqEnd: 1760 }),
    tone('square', 1320, 0.08, 0.02, { cutoff: 2600 }),
  ]),
  sfx('enemy.candlewarden.break', [
    noise(5000, 0.2, 0.12, { q: 1 }),
    tone('triangle', 1760, 0.5, 0.05),
    tone('triangle', 2349, 0.45, 0.03, { at: 0.03 }),
    tone('square', 196, 0.2, 0.04, { cutoff: 1400 }),
  ]),
  sfx('enemy.candlewarden.die', [
    noise(900, 0.35, 0.12, { q: 0.9 }),
    tone('square', 165, 0.3, 0.04, { freqEnd: 110, cutoff: 1000 }),
    noise(5000, 0.25, 0.05, { at: 0.2, q: 0.6, freqEnd: 1200 }),
  ]),
  // Quartz Hulk: a stone thud and a crystal chime when struck; the tell is a fist stamped down with a grinding of
  // quartz, the charge a rumbling rush, a wall a huge crack of stone and shattering glass; its thrown shards tinkle
  // where they land; it dies as a rockslide with a last falling chime.
  sfx('enemy.quartz-hulk.hurt', [noise(500, 0.08, 0.15, { q: 1 }), tone('triangle', 1760, 0.12, 0.03, { at: 0.01 })]),
  sfx('enemy.quartz-hulk.tell', [
    tone('sine', 70, 0.3, 0.12, { freqEnd: 45 }),
    noise(300, 0.25, 0.16, { q: 0.8 }),
    noise(2600, 0.45, 0.06, { at: 0.12, q: 2.5, freqEnd: 1400 }),
  ], 0.03),
  sfx('enemy.quartz-hulk.attack', [noise(250, 0.6, 0.14, { q: 0.7, freqEnd: 500 }), tone('saw', 55, 0.5, 0.04, { cutoff: 400 })]),
  sfx('enemy.quartz-hulk.crash', [
    noise(180, 0.35, 0.24, { q: 0.7 }),
    tone('sine', 60, 0.4, 0.14, { freqEnd: 35 }),
    noise(5200, 0.35, 0.1, { at: 0.03, q: 1.2 }),
    tone('triangle', 2349, 0.4, 0.035, { at: 0.05 }),
    tone('triangle', 3136, 0.35, 0.025, { at: 0.1 }),
  ]),
  sfx('enemy.quartz-hulk.impact', [noise(4200, 0.06, 0.06, { q: 2 }), tone('triangle', 2637, 0.15, 0.025)], 0.12),
  sfx('enemy.quartz-hulk.die', [
    noise(220, 0.7, 0.2, { q: 0.6, freqEnd: 120 }),
    tone('sine', 55, 0.6, 0.1, { freqEnd: 35 }),
    tone('triangle', 1976, 0.6, 0.03, { at: 0.3, freqEnd: 1320 }),
  ]),
  // Lantern Revenant: cloth and a hollow knock when struck, its lantern rattling. Each tell is distinct: the combo a
  // pole drawn back with a creak and a chain's jingle; the slam a rising groan and a bell; the throw a hook's scrape and
  // the lantern's roar; Lights Out a guttering hiss and a low tolling bell, the dark a breath sucked in, each lunge in
  // the dark a sharp ember crackle (the eye's tell) before the rush; the lights return with a soft whoomp. It dies with
  // a long sigh and its lantern's glass breaking.
  sfx('enemy.lantern-revenant.hurt', [noise(600, 0.08, 0.13, { q: 0.9 }), tone('triangle', 196, 0.12, 0.04, { freqEnd: 150 }), tone('triangle', 1568, 0.1, 0.02, { at: 0.03 })]),
  sfx('enemy.lantern-revenant.combo.tell', [noise(900, 0.3, 0.06, { q: 3, freqEnd: 1500 }), tone('triangle', 2093, 0.2, 0.025, { at: 0.1 }), tone('triangle', 2637, 0.15, 0.02, { at: 0.18 })], 0.03),
  sfx('enemy.lantern-revenant.combo', [noise(1200, 0.18, 0.12, { q: 0.8, freqEnd: 3000 }), noise(1400, 0.18, 0.1, { at: 0.25, q: 0.8, freqEnd: 3200 })]),
  sfx('enemy.lantern-revenant.slam.tell', [tone('saw', 98, 0.7, 0.04, { freqEnd: 147, cutoff: 700 }), tone('triangle', 392, 0.8, 0.04, { at: 0.2 })], 0.02),
  sfx('enemy.lantern-revenant.slam', [noise(200, 0.35, 0.22, { q: 0.7 }), tone('sine', 65, 0.4, 0.12, { freqEnd: 40 }), noise(4800, 0.2, 0.06, { q: 1.2 })]),
  sfx('enemy.lantern-revenant.throw.tell', [noise(2200, 0.25, 0.06, { q: 2.5, freqEnd: 900 }), noise(500, 0.45, 0.09, { at: 0.1, q: 0.6, freqEnd: 1200 })], 0.03),
  sfx('enemy.lantern-revenant.throw', [noise(700, 0.3, 0.1, { q: 0.7, freqEnd: 2400 })]),
  sfx('enemy.lantern-revenant.impact', [noise(5200, 0.25, 0.12, { q: 1.1 }), noise(400, 0.4, 0.12, { q: 0.6, freqEnd: 1600 }), tone('triangle', 1760, 0.3, 0.03)]),
  sfx('enemy.lantern-revenant.lightsOut.tell', [
    noise(3000, 0.8, 0.07, { q: 0.8, freqEnd: 600 }),
    tone('sine', 110, 1.2, 0.08),
    tone('triangle', 220, 1.0, 0.03, { at: 0.02 }),
  ], 0.01),
  sfx('enemy.lantern-revenant.lightsOut', [noise(1500, 0.5, 0.1, { q: 0.6, freqEnd: 200 }), tone('sine', 82, 1.4, 0.07, { freqEnd: 55 })], 0.01),
  sfx('enemy.lantern-revenant.lunge.tell', [noise(3800, 0.12, 0.08, { q: 3 }), noise(3200, 0.1, 0.06, { at: 0.12, q: 3 }), tone('square', 880, 0.3, 0.015, { at: 0.05, freqEnd: 1320, cutoff: 2400 })], 0.03),
  sfx('enemy.lantern-revenant.lunge', [noise(900, 0.3, 0.14, { q: 0.8, freqEnd: 2800 }), tone('sine', 140, 0.25, 0.05, { freqEnd: 90 })]),
  sfx('enemy.lantern-revenant.lightsBack', [noise(800, 0.3, 0.1, { q: 0.6, freqEnd: 3000 }), tone('sine', 330, 0.4, 0.03, { freqEnd: 440 })], 0.01),
  sfx('enemy.lantern-revenant.die', [
    noise(1200, 1.0, 0.1, { q: 0.5, freqEnd: 300 }),
    tone('sine', 196, 1.1, 0.06, { freqEnd: 98 }),
    noise(5400, 0.3, 0.1, { at: 0.5, q: 1.2 }),
    tone('triangle', 2349, 0.4, 0.03, { at: 0.52 }),
  ]),
  // Stalactite (hazard): the tell is stone grinding loose with grit trickling and a thin crystal creak; the drop a short
  // falling whistle; the landing a glassy shatter over a stone knock; the regrow a soft rising crystal chime.
  sfx('enemy.stalactite.tell', [
    noise(900, 0.45, 0.1, { q: 0.8, freqEnd: 1400 }),
    tone('triangle', 2093, 0.4, 0.02, { freqEnd: 1976 }),
  ], 0.08),
  sfx('enemy.stalactite.attack', [noise(3000, 0.25, 0.06, { q: 2, freqEnd: 1200 }), tone('sine', 1320, 0.22, 0.03, { freqEnd: 660 })]),
  sfx('enemy.stalactite.impact', [
    noise(4800, 0.18, 0.14, { q: 1.4 }),
    tone('sine', 120, 0.12, 0.08, { freqEnd: 70 }),
    tone('triangle', 2637, 0.25, 0.03, { at: 0.02 }),
    tone('triangle', 3520, 0.2, 0.02, { at: 0.05 }),
  ], 0.1),
  sfx('enemy.stalactite.regrow', [tone('sine', 1047, 0.5, 0.03, { freqEnd: 1568 }), tone('triangle', 2093, 0.4, 0.015, { at: 0.08, freqEnd: 3136 })]),
];
