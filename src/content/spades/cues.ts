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

export const SPADES_CUES: readonly CueDef[] = [
  // Inkling: wet ink. The tell a thick squelch drawn in (a falling gurgle), the hop a pop off the floor, the landing a
  // splat, struck a slap of ink, the split a burst and two little blips (the inklets), death a wet burst.
  sfx('enemy.inkling.tell', [tone('sine', 260, 0.22, 0.05, { freqEnd: 140, vibrato: [18, 30] }), noise(700, 0.18, 0.05, { q: 2, freqEnd: 300 })], 0.08),
  sfx('enemy.inkling.attack', [tone('sine', 180, 0.07, 0.06, { freqEnd: 420 }), noise(1400, 0.05, 0.05, { q: 1.5 })], 0.1),
  sfx('enemy.inkling.impact', [noise(900, 0.09, 0.09, { q: 1, freqEnd: 300 }), tone('sine', 110, 0.08, 0.05, { freqEnd: 70 })], 0.1),
  sfx('enemy.inkling.hurt', [noise(1100, 0.07, 0.1, { q: 1.2, freqEnd: 500 }), tone('triangle', 330, 0.06, 0.03, { freqEnd: 200 })]),
  sfx('enemy.inkling.split', [noise(800, 0.14, 0.1, { q: 0.9, freqEnd: 260 }), tone('sine', 520, 0.05, 0.03, { at: 0.08, freqEnd: 760 }), tone('sine', 600, 0.05, 0.03, { at: 0.14, freqEnd: 880 })]),
  sfx('enemy.inkling.die', [noise(600, 0.2, 0.12, { q: 0.8, freqEnd: 180 }), tone('sine', 200, 0.16, 0.05, { freqEnd: 60 })]),
  // Inklet: the same ink, smaller and higher.
  sfx('enemy.inklet.tell', [tone('sine', 420, 0.16, 0.035, { freqEnd: 240, vibrato: [22, 30] })], 0.1),
  sfx('enemy.inklet.attack', [tone('sine', 300, 0.05, 0.04, { freqEnd: 640 }), noise(2000, 0.04, 0.03, { q: 1.5 })], 0.1),
  sfx('enemy.inklet.impact', [noise(1500, 0.06, 0.06, { q: 1, freqEnd: 600 })], 0.12),
  sfx('enemy.inklet.hurt', [noise(1600, 0.05, 0.07, { q: 1.2, freqEnd: 800 }), tone('triangle', 520, 0.05, 0.025, { freqEnd: 330 })]),
  sfx('enemy.inklet.die', [noise(1000, 0.12, 0.08, { q: 0.8, freqEnd: 300 }), tone('sine', 400, 0.1, 0.03, { freqEnd: 120 })]),
  // Gravedigger: bone, iron and heavy earth. The tell a deep grunt and the spade's iron scraping up off the cloud (the
  // sexton's: the chain's rattle and the lantern's creak), the slam's whoosh, its impact a heavy thud of iron into earth
  // with a crunch, the sweep a long low chain-whoosh, the wrench a sucking tear; struck a dull thump in the coat; he dies
  // with a long breath out and the iron ringing on the cloud.
  sfx('enemy.gravedigger.tell', [
    tone('saw', 82, 0.32, 0.05, { freqEnd: 62, cutoff: 500 }),
    noise(2600, 0.3, 0.05, { q: 4, freqEnd: 4200, at: 0.1 }),
  ], 0.04),
  sfx('enemy.gravedigger.tell.sexton', [
    tone('saw', 90, 0.26, 0.04, { freqEnd: 70, cutoff: 500 }),
    noise(5200, 0.05, 0.04, { q: 5, at: 0.06, repeat: { times: 4, every: 0.05 } }),
  ], 0.04),
  sfx('enemy.gravedigger.attack', [noise(700, 0.2, 0.12, { q: 0.7, freqEnd: 1800 }), tone('sine', 140, 0.16, 0.04, { freqEnd: 90 })]),
  sfx('enemy.gravedigger.impact', [
    tone('sine', 70, 0.34, 0.12, { freqEnd: 38 }),
    noise(380, 0.28, 0.16, { q: 0.7, freqEnd: 140 }),
    tone('triangle', 620, 0.22, 0.03, { at: 0.01, freqEnd: 560 }),
  ], 0.04),
  sfx('enemy.gravedigger.sweep', [noise(900, 0.3, 0.11, { q: 0.8, freqEnd: 2600 }), noise(5200, 0.04, 0.035, { q: 5, at: 0.04, repeat: { times: 5, every: 0.05 } })]),
  sfx('enemy.gravedigger.wrench', [noise(500, 0.18, 0.1, { q: 1, freqEnd: 1200 }), tone('triangle', 300, 0.12, 0.03, { freqEnd: 520 })]),
  sfx('enemy.gravedigger.hurt', [noise(420, 0.08, 0.13, { q: 1 }), tone('triangle', 130, 0.08, 0.04, { freqEnd: 100 })]),
  sfx('enemy.gravedigger.die', [
    tone('saw', 110, 0.5, 0.05, { freqEnd: 55, cutoff: 600 }),
    noise(300, 0.3, 0.12, { q: 0.8, at: 0.25, freqEnd: 120 }),
    tone('triangle', 740, 0.4, 0.025, { at: 0.3, freqEnd: 700 }),
  ]),
  // The pogo bell: a deep bronze toll (the hum an octave down, the strike, the prime, the minor-third tierce and the
  // nominal ringing on), each hit a step down a descending chime: A, G, F, E.
  ...[220, 196, 174.6, 164.8].map((f, i) =>
    sfx(i === 0 ? 'enemy.bell.ring' : `enemy.bell.ring.${i + 1}`, [
      noise(3200, 0.03, 0.05, { q: 2 }),
      tone('sine', f / 2, 1.6, 0.05),
      tone('sine', f, 1.3, 0.07),
      tone('triangle', f * 1.2, 0.7, 0.022),
      tone('sine', f * 2, 0.9, 0.035, { vibrato: [5, 4] }),
    ], 0.02)),
  // Archangel: a choir and pearl light. The Judgement tell a choral swell (an open fifth and its octave, voices
  // drifting in with vibrato), the dive a bright rush, the spear lodging a deep thud with a ringing strike; the Sanctus
  // tell a higher swell rising, the lock a small chime, the column a bright strike (a crack of air, a bell-bright
  // chord); the climb a beat of wings; struck a dull ring of plate; it dies on a falling choir and a glassy shimmer.
  sfx('enemy.archangel.tell', [
    tone('triangle', 220, 0.5, 0.035, { attack: 0.28, hold: 0.2, vibrato: [5, 12], cutoff: 1800 }),
    tone('triangle', 330, 0.5, 0.03, { attack: 0.32, hold: 0.18, vibrato: [5.5, 10], detune: 6, cutoff: 2000 }),
    tone('sine', 440, 0.5, 0.025, { attack: 0.36, hold: 0.14, vibrato: [6, 8] }),
    noise(3000, 0.4, 0.012, { attack: 0.3, q: 0.8 }),
  ], 0.02),
  sfx('enemy.archangel.attack', [noise(1200, 0.26, 0.11, { q: 0.7, freqEnd: 3600 }), tone('triangle', 1320, 0.16, 0.035, { freqEnd: 1760 }), tone('sine', 660, 0.2, 0.03, { freqEnd: 880 })]),
  sfx('enemy.archangel.impact', [
    tone('sine', 72, 0.3, 0.11, { freqEnd: 40 }),
    noise(420, 0.22, 0.12, { q: 0.8, freqEnd: 160 }),
    tone('triangle', 1480, 0.5, 0.03, { at: 0.01, vibrato: [7, 6] }),
    tone('sine', 988, 0.6, 0.025, { at: 0.01 }),
  ], 0.03),
  sfx('enemy.archangel.pillar', [
    tone('triangle', 330, 0.6, 0.03, { attack: 0.3, hold: 0.15, freqEnd: 349, vibrato: [5, 10], cutoff: 2200 }),
    tone('triangle', 494, 0.6, 0.026, { attack: 0.34, hold: 0.12, freqEnd: 523, vibrato: [5.5, 8], detune: 5, cutoff: 2400 }),
    tone('sine', 660, 0.6, 0.02, { attack: 0.4, hold: 0.1, freqEnd: 698, vibrato: [6, 6] }),
  ], 0.02),
  sfx('enemy.archangel.lock', [tone('sine', 1760, 0.32, 0.03), tone('sine', 2637, 0.22, 0.015, { at: 0.02 })], 0.02),
  sfx('enemy.archangel.smite', [
    noise(5000, 0.08, 0.1, { q: 0.6 }),
    tone('sine', 880, 0.7, 0.04),
    tone('sine', 1320, 0.6, 0.03, { vibrato: [6, 5] }),
    tone('triangle', 1760, 0.4, 0.02),
    tone('sine', 60, 0.4, 0.08, { freqEnd: 36 }),
  ], 0.02),
  sfx('enemy.archangel.rise', [noise(700, 0.2, 0.06, { q: 0.8, freqEnd: 300 }), noise(600, 0.18, 0.05, { q: 0.8, freqEnd: 260, at: 0.3 })], 0.08),
  sfx('enemy.archangel.hurt', [noise(2400, 0.06, 0.08, { q: 2 }), tone('triangle', 740, 0.14, 0.035, { freqEnd: 620 }), tone('sine', 180, 0.08, 0.04, { freqEnd: 120 })]),
  sfx('enemy.archangel.die', [
    tone('triangle', 440, 0.9, 0.035, { attack: 0.05, freqEnd: 220, vibrato: [5, 14] }),
    tone('triangle', 659, 0.9, 0.028, { attack: 0.06, freqEnd: 330, vibrato: [5.5, 12], detune: 7 }),
    noise(6000, 0.6, 0.04, { q: 3, freqEnd: 3000, at: 0.05 }),
    tone('sine', 1976, 0.3, 0.015, { at: 0.1, repeat: { times: 4, every: 0.07 } }),
  ]),
  // Mourning Angel: grinding stone and a mourning choir. The tell a low choral swell over stone grinding as the sword
  // comes up out of the cloud; the cleave a heavy rush of air; the impact a thunderous crack of stone into cloud (a deep
  // thump, a long noise crack, a low bell); the wrench a scrape of stone; the turn a long grind; struck a dry chip of
  // stone; it dies in a crumbling rumble with a falling choir.
  sfx('enemy.mourning-angel.tell', [
    tone('triangle', 147, 0.7, 0.04, { attack: 0.35, hold: 0.25, vibrato: [4.5, 10], cutoff: 1400 }),
    tone('triangle', 220, 0.7, 0.03, { attack: 0.4, hold: 0.2, vibrato: [5, 8], detune: 6, cutoff: 1600 }),
    noise(380, 0.6, 0.05, { q: 1.2, freqEnd: 520 }),
  ], 0.02),
  sfx('enemy.mourning-angel.attack', [noise(600, 0.24, 0.13, { q: 0.6, freqEnd: 1600 }), tone('sine', 110, 0.2, 0.05, { freqEnd: 70 })]),
  sfx('enemy.mourning-angel.impact', [
    tone('sine', 55, 0.45, 0.14, { freqEnd: 32 }),
    noise(300, 0.5, 0.14, { q: 0.7, freqEnd: 110 }),
    noise(2400, 0.12, 0.06, { q: 1, freqEnd: 900 }),
    tone('triangle', 220, 0.9, 0.03, { at: 0.02, vibrato: [4, 6] }),
  ], 0.03),
  sfx('enemy.mourning-angel.wrench', [noise(700, 0.3, 0.09, { q: 1.4, freqEnd: 1400 }), tone('saw', 70, 0.25, 0.03, { freqEnd: 95, cutoff: 500 })]),
  sfx('enemy.mourning-angel.turn', [noise(320, 0.7, 0.06, { q: 1.6, freqEnd: 260 }), tone('saw', 55, 0.6, 0.025, { freqEnd: 50, cutoff: 360 })], 0.05),
  sfx('enemy.mourning-angel.hurt', [noise(3200, 0.05, 0.1, { q: 2.5 }), tone('triangle', 260, 0.08, 0.035, { freqEnd: 180 }), noise(900, 0.1, 0.05, { q: 1 })]),
  sfx('enemy.mourning-angel.die', [
    noise(240, 1.1, 0.14, { q: 0.7, freqEnd: 90 }),
    noise(1400, 0.08, 0.05, { q: 2, at: 0.1, repeat: { times: 6, every: 0.09 } }),
    tone('triangle', 330, 1, 0.03, { attack: 0.05, freqEnd: 165, vibrato: [5, 12] }),
    tone('triangle', 494, 1, 0.022, { attack: 0.06, freqEnd: 247, vibrato: [5.5, 10], detune: 7 }),
  ]),
  // Gloom Totem: a low drone and a hush. The wake a slow breath of a choir drawn in under a stone hum, the gloom a
  // deep falling whoosh that hangs (the dark spreading), struck a small chip of stone, it dies in a crumble and a sigh.
  sfx('enemy.gloom-totem.tell', [
    tone('sine', 98, 0.6, 0.04, { attack: 0.3, hold: 0.2, vibrato: [3, 6] }),
    tone('triangle', 147, 0.5, 0.02, { attack: 0.35, hold: 0.15, vibrato: [4, 8], detune: 8, cutoff: 1200 }),
    noise(1800, 0.5, 0.025, { attack: 0.3, q: 2, freqEnd: 900 }),
  ], 0.03),
  sfx('enemy.gloom-totem.attack', [noise(500, 0.9, 0.09, { q: 0.8, freqEnd: 140 }), tone('sine', 82, 1, 0.05, { freqEnd: 55, vibrato: [2, 4] })], 0.03),
  sfx('enemy.gloom-totem.hurt', [noise(3600, 0.04, 0.08, { q: 2.5 }), tone('triangle', 330, 0.06, 0.025, { freqEnd: 240 })]),
  sfx('enemy.gloom-totem.die', [noise(300, 0.7, 0.11, { q: 0.8, freqEnd: 100 }), noise(1600, 0.06, 0.04, { q: 2, at: 0.08, repeat: { times: 4, every: 0.08 } }), tone('sine', 196, 0.8, 0.025, { freqEnd: 98, vibrato: [4, 8] })]),
  // Bell Warden: bronze and a deep breath. The toll's tell a low grunt under the bell's yoke creaking up (the censer's:
  // the chain rattling round), the toll a great funeral bell (the hum an octave down, the strike, a minor-third tierce,
  // the nominal ringing long; the censer's a lighter, higher bell), the daze a thin ringing in the ears; the bash's tell
  // a grunt and a scrape of bronze, its whoosh, the impact a heavy bronze clang and thud; a blow on the bell a bright
  // clang (the bell sings); struck a dull thump in the robe; he dies on a long breath out, the bell rolling on the cloud.
  sfx('enemy.bell-warden.tell', [tone('saw', 78, 0.3, 0.045, { freqEnd: 64, cutoff: 480 }), noise(1400, 0.28, 0.035, { q: 5, freqEnd: 900, at: 0.06 })], 0.04),
  sfx('enemy.bell-warden.tell.censer', [tone('saw', 88, 0.26, 0.04, { freqEnd: 70, cutoff: 500 }), noise(5200, 0.05, 0.04, { q: 5, at: 0.04, repeat: { times: 6, every: 0.06 } })], 0.04),
  sfx('enemy.bell-warden.toll', [
    noise(2400, 0.04, 0.08, { q: 1.5 }),
    tone('sine', 65.4, 2.4, 0.09),
    tone('sine', 130.8, 2, 0.1),
    tone('triangle', 155.6, 1.1, 0.03),
    tone('sine', 261.6, 1.6, 0.045, { vibrato: [4, 4] }),
    tone('sine', 392, 0.8, 0.015),
  ], 0.01),
  sfx('enemy.bell-warden.toll.censer', [
    noise(3600, 0.03, 0.06, { q: 2 }),
    tone('sine', 196, 1.4, 0.07),
    tone('triangle', 233, 0.7, 0.025),
    tone('sine', 392, 1.1, 0.04, { vibrato: [5, 4] }),
  ], 0.01),
  sfx('enemy.bell-warden.daze', [tone('sine', 2637, 0.6, 0.014, { attack: 0.03, vibrato: [7, 10] }), tone('sine', 3136, 0.5, 0.008, { at: 0.04 })], 0.02),
  sfx('enemy.bell-warden.tell.bash', [tone('saw', 92, 0.28, 0.05, { freqEnd: 70, cutoff: 520 }), noise(2200, 0.22, 0.04, { q: 3, freqEnd: 3400, at: 0.08 })], 0.04),
  sfx('enemy.bell-warden.attack', [noise(650, 0.2, 0.12, { q: 0.7, freqEnd: 1700 }), tone('sine', 130, 0.16, 0.04, { freqEnd: 85 })]),
  sfx('enemy.bell-warden.impact', [
    tone('sine', 74, 0.3, 0.11, { freqEnd: 44 }),
    noise(500, 0.2, 0.12, { q: 0.8, freqEnd: 200 }),
    tone('triangle', 466, 0.6, 0.035, { at: 0.005, vibrato: [5, 5] }),
    tone('sine', 233, 0.7, 0.04, { at: 0.005 }),
  ], 0.03),
  sfx('enemy.bell-warden.block', [noise(4200, 0.03, 0.06, { q: 2.5 }), tone('triangle', 880, 0.45, 0.04, { vibrato: [6, 5] }), tone('sine', 440, 0.6, 0.035), tone('sine', 1047, 0.3, 0.015)], 0.05),
  sfx('enemy.bell-warden.hurt', [noise(420, 0.08, 0.12, { q: 1 }), tone('triangle', 120, 0.09, 0.04, { freqEnd: 92 })]),
  sfx('enemy.bell-warden.die', [
    tone('saw', 104, 0.55, 0.05, { freqEnd: 52, cutoff: 560 }),
    tone('sine', 196, 1.2, 0.04, { at: 0.3, vibrato: [3, 6] }),
    noise(320, 0.3, 0.1, { q: 0.8, at: 0.3, freqEnd: 120 }),
    tone('triangle', 392, 0.9, 0.018, { at: 0.32 }),
  ]),
  // Scythebearer: weight and iron. The tell a deep grunt as he sets his feet and a long rasp of iron drawn round (the
  // headsman's: a grunt and a creak of the haft lifted high); the sweep a vast low whoosh (the chop a shorter, heavier
  // one); the impact a heavy thud into the cloud and an iron ring (the chop's a harder bite); the cut a soft tearing hush
  // of cloud; the wave a low rumble running along the floor; the turn a heavy shuffle; struck a dull thump in the
  // cassock; he dies on a long groan, the iron ringing as it falls.
  sfx('enemy.scythebearer.tell', [tone('saw', 70, 0.34, 0.05, { freqEnd: 58, cutoff: 460 }), noise(2600, 0.5, 0.035, { attack: 0.12, q: 4, freqEnd: 1500, at: 0.08 })], 0.04),
  sfx('enemy.scythebearer.tell.chop', [tone('saw', 74, 0.3, 0.05, { freqEnd: 60, cutoff: 480 }), noise(900, 0.18, 0.03, { q: 3, at: 0.1, repeat: { times: 2, every: 0.12 } })], 0.04),
  sfx('enemy.scythebearer.attack', [noise(420, 0.34, 0.13, { attack: 0.03, q: 0.6, freqEnd: 1500 }), tone('sine', 110, 0.24, 0.04, { freqEnd: 70 })]),
  sfx('enemy.scythebearer.attack.chop', [noise(600, 0.2, 0.13, { q: 0.7, freqEnd: 1800 }), tone('sine', 120, 0.16, 0.04, { freqEnd: 80 })]),
  sfx('enemy.scythebearer.impact', [
    tone('sine', 66, 0.34, 0.12, { freqEnd: 40 }),
    noise(380, 0.26, 0.12, { q: 0.8, freqEnd: 150 }),
    tone('triangle', 622, 0.5, 0.025, { at: 0.004, vibrato: [5, 4] }),
  ], 0.03),
  sfx('enemy.scythebearer.impact.chop', [
    tone('sine', 58, 0.4, 0.13, { freqEnd: 36 }),
    noise(300, 0.3, 0.13, { q: 0.8, freqEnd: 110 }),
    noise(2400, 0.05, 0.06, { q: 2 }),
    tone('triangle', 554, 0.4, 0.025, { at: 0.004 }),
  ], 0.03),
  sfx('enemy.scythebearer.cut', [noise(3400, 0.35, 0.05, { attack: 0.01, q: 1.2, freqEnd: 1200 }), tone('sine', 880, 0.3, 0.01, { vibrato: [6, 8] })], 0.05),
  sfx('enemy.scythebearer.wave', [tone('sine', 52, 0.45, 0.09, { freqEnd: 40 }), noise(200, 0.4, 0.09, { q: 0.7, freqEnd: 90 })], 0.03),
  sfx('enemy.scythebearer.turn', [noise(500, 0.16, 0.05, { q: 0.9, freqEnd: 300 }), tone('saw', 82, 0.14, 0.02, { cutoff: 400 })]),
  sfx('enemy.scythebearer.hurt', [noise(380, 0.09, 0.12, { q: 1 }), tone('triangle', 104, 0.1, 0.04, { freqEnd: 80 })]),
  sfx('enemy.scythebearer.die', [
    tone('saw', 92, 0.7, 0.05, { freqEnd: 46, cutoff: 520 }),
    noise(280, 0.4, 0.1, { q: 0.8, at: 0.35, freqEnd: 100 }),
    tone('triangle', 622, 0.8, 0.02, { at: 0.38, vibrato: [5, 5] }),
    tone('sine', 311, 0.9, 0.025, { at: 0.38 }),
  ]),
  // Hollow Reaper: a fallen choir. The intro and the rise a deep hollow chord swelling out of a wet gurgle of ink; the
  // pool's tell a bubbling ink and a low choir note; the combo's tell a breath drawn through the mask and steel drawn
  // back, each slash a long airy whoosh; the reap's tell a rising choir over beating wings, the reap a heavy whoosh, its
  // impact a deep thud into the cloud and a cracked bell; the Reaping Line's tell a long swelling choir chord with a thin
  // ringing edge, the sweep a vast low hiss along the floor; struck a hollow knock on porcelain; it dies on a falling
  // choir and the porcelain's shatter.
  sfx('enemy.hollow-reaper.intro', [
    noise(500, 0.6, 0.06, { attack: 0.05, q: 1.2, freqEnd: 180 }),
    tone('triangle', 110, 1.1, 0.04, { attack: 0.35, vibrato: [4, 6] }),
    tone('sine', 165, 1.0, 0.025, { attack: 0.4, detune: 6 }),
  ], 0.02),
  sfx('enemy.hollow-reaper.pool.tell', [noise(700, 0.5, 0.05, { q: 1.5, freqEnd: 260, repeat: { times: 3, every: 0.14 } }), tone('triangle', 98, 0.6, 0.03, { attack: 0.2, vibrato: [5, 8] })], 0.04),
  sfx('enemy.hollow-reaper.pool', [noise(420, 0.35, 0.08, { attack: 0.02, q: 1, freqEnd: 160 }), tone('sine', 147, 0.6, 0.03, { attack: 0.15, freqEnd: 196 })], 0.04),
  sfx('enemy.hollow-reaper.combo.tell', [noise(1800, 0.45, 0.04, { attack: 0.25, q: 3, freqEnd: 2800 }), noise(4200, 0.3, 0.025, { attack: 0.1, q: 6, at: 0.15, freqEnd: 6000 })], 0.04),
  sfx('enemy.hollow-reaper.combo', [noise(2200, 0.22, 0.1, { q: 1.2, freqEnd: 800 }), tone('sine', 220, 0.14, 0.02, { freqEnd: 140 })]),
  sfx('enemy.hollow-reaper.reap.tell', [
    tone('triangle', 131, 0.7, 0.035, { attack: 0.3, freqEnd: 175, vibrato: [5, 8] }),
    noise(300, 0.12, 0.05, { q: 0.8, repeat: { times: 3, every: 0.2 } }),
  ], 0.03),
  sfx('enemy.hollow-reaper.reap', [noise(380, 0.32, 0.13, { attack: 0.02, q: 0.6, freqEnd: 1600 }), tone('sine', 98, 0.24, 0.04, { freqEnd: 60 })]),
  sfx('enemy.hollow-reaper.reap.impact', [
    tone('sine', 55, 0.45, 0.14, { freqEnd: 34 }),
    noise(320, 0.3, 0.13, { q: 0.8, freqEnd: 110 }),
    tone('triangle', 466, 0.7, 0.025, { at: 0.004, vibrato: [5, 5], detune: 14 }),
  ], 0.03),
  sfx('enemy.hollow-reaper.line.tell', [
    tone('triangle', 110, 0.9, 0.035, { attack: 0.5, vibrato: [4, 6] }),
    tone('sine', 165, 0.9, 0.025, { attack: 0.55, detune: 7 }),
    tone('sine', 1760, 0.6, 0.008, { attack: 0.6, vibrato: [7, 10] }),
  ], 0.02),
  sfx('enemy.hollow-reaper.line', [noise(900, 0.4, 0.12, { attack: 0.01, q: 0.5, freqEnd: 3000 }), tone('sine', 82, 0.3, 0.05, { freqEnd: 55 })]),
  sfx('enemy.hollow-reaper.line.impact', [noise(260, 0.5, 0.1, { q: 0.7, freqEnd: 90 }), tone('sine', 49, 0.5, 0.1, { freqEnd: 36 })], 0.03),
  sfx('enemy.hollow-reaper.hurt', [noise(900, 0.08, 0.1, { q: 1.4, freqEnd: 500 }), tone('triangle', 330, 0.12, 0.03, { freqEnd: 260 })]),
  sfx('enemy.hollow-reaper.die', [
    tone('triangle', 220, 1.2, 0.04, { freqEnd: 82, vibrato: [4, 10] }),
    tone('sine', 330, 1.1, 0.025, { freqEnd: 123, detune: 8 }),
    noise(4800, 0.3, 0.06, { q: 2, at: 0.3, freqEnd: 2000 }),
    tone('sine', 1568, 0.6, 0.012, { at: 0.5, vibrato: [6, 6] }),
  ]),
  // Wraith: a hollow whisper. The tell a breath drawn in through a mask (a rising filtered hush over a low hollow
  // tone with a slow vibrato), the lunge a sharp whispered hiss, the fade a cold airy shimmer, struck a dry rasp, it
  // dies on a long falling sigh and a thin bell-like shimmer (the soul).
  sfx('enemy.wraith.tell', [
    noise(1600, 0.5, 0.05, { attack: 0.3, q: 3, freqEnd: 2600 }),
    tone('sine', 174, 0.5, 0.03, { attack: 0.25, vibrato: [4, 10], freqEnd: 196 }),
    tone('triangle', 349, 0.4, 0.012, { attack: 0.3, vibrato: [5, 8], detune: 9 }),
  ], 0.04),
  sfx('enemy.wraith.attack', [noise(3200, 0.22, 0.09, { q: 1.4, freqEnd: 1200 }), tone('sine', 520, 0.14, 0.02, { freqEnd: 260 })]),
  sfx('enemy.wraith.fade', [noise(5200, 0.4, 0.03, { attack: 0.08, q: 4, freqEnd: 7600 }), tone('sine', 1245, 0.35, 0.012, { vibrato: [7, 12] })], 0.05),
  sfx('enemy.wraith.hurt', [noise(2000, 0.08, 0.09, { q: 1.6, freqEnd: 900 }), tone('triangle', 260, 0.08, 0.025, { freqEnd: 180 })]),
  sfx('enemy.wraith.die', [
    noise(1400, 0.8, 0.07, { attack: 0.02, q: 2.5, freqEnd: 400 }),
    tone('sine', 220, 0.8, 0.03, { freqEnd: 110, vibrato: [4, 14] }),
    tone('sine', 1568, 0.5, 0.012, { at: 0.2, vibrato: [6, 6] }),
  ]),
  // Scythe Acolyte: a whispered chant and moon-steel. The tell a low murmured hum rising under a thin scrape of the
  // blade drawn back, the throw a sharp airy whoosh, the catch a bright ringing clasp of steel, struck a dry rasp in
  // the robe, it dies on a breathy falling chant and a thin soul-shimmer.
  sfx('enemy.scythe-acolyte.tell', [
    tone('triangle', 196, 0.55, 0.03, { attack: 0.2, vibrato: [5, 9], freqEnd: 233 }),
    tone('sine', 294, 0.5, 0.015, { attack: 0.25, vibrato: [4, 7], detune: 7 }),
    noise(4200, 0.35, 0.025, { attack: 0.15, q: 6, freqEnd: 6400 }),
  ], 0.04),
  sfx('enemy.scythe-acolyte.attack', [noise(2400, 0.2, 0.09, { q: 1.2, freqEnd: 900 }), tone('sine', 660, 0.12, 0.02, { freqEnd: 330 })]),
  sfx('enemy.scythe-acolyte.catch', [tone('triangle', 1760, 0.22, 0.035), tone('sine', 2637, 0.18, 0.015, { at: 0.01 }), noise(5000, 0.05, 0.04, { q: 3 })], 0.03),
  sfx('enemy.scythe-acolyte.hurt', [noise(1800, 0.08, 0.09, { q: 1.5, freqEnd: 800 }), tone('triangle', 294, 0.08, 0.025, { freqEnd: 196 })]),
  sfx('enemy.scythe-acolyte.die', [
    noise(1200, 0.7, 0.06, { attack: 0.02, q: 2.2, freqEnd: 380 }),
    tone('triangle', 247, 0.7, 0.03, { freqEnd: 123, vibrato: [5, 12] }),
    tone('sine', 1760, 0.45, 0.012, { at: 0.2, vibrato: [6, 6] }),
  ]),
  // Its scythe: a whirring spin (a soft rising whoosh each turn), a high ring as it turns back.
  sfx('enemy.acolyte-scythe.whirr', [noise(1800, 0.18, 0.035, { attack: 0.05, q: 2.5, freqEnd: 2600 })], 0.1),
  sfx('enemy.acolyte-scythe.turn', [tone('sine', 1319, 0.2, 0.018, { vibrato: [9, 10] }), noise(3000, 0.12, 0.02, { q: 3 })], 0.05),
];
