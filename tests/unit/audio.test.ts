// P2-T14: the pure parts of the audio engine (registry fallback, patterns, scheduler timing, DSP, measuring)
// and the core pack's cues and songs.
import { describe, expect, it } from 'vitest';
import { driveCurve, hash01, karplusStrong, noiseSamples, pulseHarmonics, roomImpulse } from '../../src/audio/dsp.ts';
import { muffleSpan, MUFFLE_OPEN } from '../../src/audio/mixer.ts';
import { encodeWav, measure, seamJump } from '../../src/audio/measure.ts';
import {
  compileSong, dueUntil, loopPosition, midiToFreq, noteToMidi, parseSteps, stepDuration, stepTime, tokenize,
} from '../../src/audio/pattern.ts';
import { AudioRegistry, cueCandidates, overrideFiles, type FamilyOf } from '../../src/audio/registry.ts';
import { cachedCurve, cueLength } from '../../src/audio/sfx.ts';
import core from '../../src/content/core/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import type { SongDef } from '../../src/schema/index.ts';

const content = createRegistry([core]);
const familyOf: FamilyOf = (domain, id) => {
  if (domain === 'enemy') {
    const info = content.entityInfo(id);
    return info.kind === 'enemy' ? info.role : undefined;
  }
  return domain === 'weapon' ? 'edge' : undefined;
};
const cueIds = (core.cues ?? []).map((c) => c.id);
const audioReg = (files = new Map<string, string>()): AudioRegistry =>
  new AudioRegistry(content, { familyOf, files, ids: { cues: cueIds, songs: (core.songs ?? []).map((s) => s.id) } });

describe('audio registry: family fallback (ARCH §4.3)', () => {
  it('walks exact → role family → domain generic → trimmed', () => {
    expect(cueCandidates('enemy.lantern-monk.tell', familyOf)).toEqual([
      'enemy.lantern-monk.tell', 'enemy.ranged.tell', 'enemy.tell', 'enemy.lantern-monk',
    ]);
    expect(cueCandidates('player.slash.up')).toEqual(['player.slash.up', 'player.up', 'player.slash']);
    expect(cueCandidates('player.airJump')).toEqual(['player.airJump', 'player.air-jump']);
    expect(cueCandidates('weapon.hammer.hit', familyOf)).toContain('weapon.edge.hit');
    expect(cueCandidates('ui.click')).toEqual(['ui.click']);
  });

  it('resolves through the core pack, then silence', () => {
    const r = audioReg();
    expect(r.cue('enemy.lantern-monk.tell')?.id).toBe('enemy.lantern-monk.tell');
    expect(r.cue('enemy.lantern-monk.hurt')?.id).toBe('enemy.hurt');
    expect(r.cue('enemy.cinderback.attack')?.id).toBe('enemy.ranged.attack'); // a roster ranged enemy
    expect(r.cue('enemy.hornowl.tell')?.id).toBe('enemy.tell'); // a flitter: no flitter family yet
    expect(r.cue('player.slash.side')?.id).toBe('player.slash');
    expect(r.cue('player.airJump')?.id).toBe('player.air-jump');
    expect(r.cue('weapon.cards.hit')?.id).toBe('weapon.edge.hit');
    expect(r.cue('nothing.here')).toBeNull();
  });

  it('every cue the level sim emits today resolves to a sound', () => {
    const r = audioReg();
    const emitted = [
      'player.slash.side', 'player.slash.up', 'player.slash.down', 'player.dash', 'player.jump', 'player.airJump',
      'player.land', 'player.bounce', 'player.pogo', 'level.exit-open', 'level.clear',
    ];
    for (const id of emitted) expect(r.cue(id), id).not.toBeNull();
  });

  it('the interactables, mechanics, boons, respawn, revive and abandon are not silent (P2-T16.0)', () => {
    const r = audioReg();
    const emitted = [
      'shop.buy', 'shop.kazoo', 'reel.pull', 'sanctum.chest', 'level.tablet', 'level.vine', 'level.rope', 'level.flip',
      'boon.achilles', 'boon.sealed', 'player.hazard', 'player.revive', 'player.hurt.heavy', 'run.death-sting',
    ];
    for (const id of emitted) expect(r.cue(id), id).not.toBeNull();
  });

  it('the 2026-12-11 boons and the void form have their own sounds (the user)', () => {
    const r = audioReg();
    const own = [
      'ability.iris', 'ability.atlas', 'ability.atlas.fall', 'ability.atlas.impact', 'ability.athena', 'ability.athena.impact', 'ability.artemis',
      'rage.full', 'rage.unleash', 'rage.end', 'rage.denied', 'rage.claw', 'rage.claw.hit', 'rage.claw.clang', 'rage.beam.charge',
      'rage.beam.fire', 'rage.beam.hit', 'rage.beam.ready',
    ];
    for (const id of own) expect(r.cue(id)?.id, id).toBe(id);
    expect(r.cue('ability.artemis.hit'), 'ability.artemis.hit').not.toBeNull();
  });

  it('an override file beats a synth cue of the same id', () => {
    const files = overrideFiles({ '/assets/uiaudio/audio/player.jump.ogg': '/x/jump.ogg', '/assets/core/README.md': 'no' });
    expect([...files]).toEqual([['player.jump', '/x/jump.ogg']]);
    const r = audioReg(files);
    expect(r.cue('player.jump')).toEqual({ kind: 'file', id: 'player.jump', url: '/x/jump.ogg' });
    expect(r.cue('player.land')?.kind).toBe('synth');
    expect(r.cueIds()).toContain('player.jump');
  });

  it('pairs <x>.explore with <x>.combat', () => {
    const r = audioReg();
    expect(r.combatOf('clubs.explore')?.id).toBe('clubs.combat');
    expect(r.combatOf('table')).toBeNull();
    expect(r.songIds()).toEqual(['clubs.combat', 'clubs.explore', 'table']);
  });
});

describe('patterns', () => {
  it('parses notes, chords, holds, rests, accents and drums', () => {
    expect(noteToMidi('C4')).toBe(60);
    expect(noteToMidi('A4')).toBe(69);
    expect(noteToMidi('F#3')).toBe(54);
    expect(noteToMidi('Bb2')).toBe(46);
    expect(midiToFreq(69)).toBeCloseTo(440);
    expect(tokenize('D4 - | . F4')).toEqual(['D4', '-', '.', 'F4']);
    const p = parseSteps('D4 - - . D3+F3+A3! - k? . -');
    expect(p.length).toBe(9);
    expect(p.events).toEqual([
      { step: 0, len: 3, midi: [62], vel: 1 },
      { step: 4, len: 2, midi: [50, 53, 57], vel: 1.4 },
      { step: 6, len: 1, midi: [], drum: 'k', vel: 0.55 },
    ]);
    expect(() => parseSteps('D4 X9')).toThrow(/X9/);
  });

  it('compiles a song: shorter strings loop, holds cross patterns, missing voices rest', () => {
    const song: SongDef = {
      id: 't', bpm: 120, stepsPerBeat: 4,
      voices: { a: { instrument: 'triangle', gain: 1 }, b: { instrument: 'noise', gain: 1 } },
      patterns: { p: { a: 'C4 . . E4', b: 'k .' }, q: { a: '- - G4 .' } },
      order: ['p', 'q'],
    };
    const c = compileSong(song);
    expect(c.totalSteps).toBe(8);
    expect(c.stepDur).toBeCloseTo(0.125);
    expect(c.loopSeconds).toBeCloseTo(1);
    expect(c.voices['b']!.map((e) => e.step)).toEqual([0, 2]);
    expect(c.voices['a']!.map((e) => [e.step, e.len])).toEqual([[0, 1], [3, 3], [6, 1]]);
    expect(() => compileSong({ ...song, order: ['p', 'zz'] })).toThrow(/zz/);
  });
});

describe('scheduler timing', () => {
  it('steps due before the look-ahead horizon', () => {
    expect(dueUntil(0, 0, 0.25, 1.0)).toBe(4); // steps at 0, .25, .5, .75
    expect(dueUntil(0, 0, 0.25, 1.01)).toBe(5);
    expect(dueUntil(4, 0, 0.25, 0.5)).toBe(4); // never goes backwards
    expect(dueUntil(0, 10, 0.1, 10.35)).toBe(4);
  });

  it('times come from the start, so they never drift', () => {
    const d = stepDuration(56, 6);
    expect(d).toBeCloseTo(60 / 56 / 6);
    expect(stepTime(5, 100000, d)).toBe(5 + 100000 * d);
    expect(loopPosition(337, 336)).toEqual({ pass: 1, step: 1 });
  });
});

describe('dsp and measuring', () => {
  it('noise and hashes are deterministic', () => {
    expect(noiseSamples(8)).toEqual(noiseSamples(8));
    expect(Math.max(...noiseSamples(1000).map(Math.abs))).toBeLessThanOrEqual(1);
    expect(hash01(5)).toBe(hash01(5));
    expect(hash01(5)).not.toBe(hash01(6));
  });

  it('Karplus–Strong plucks at the right pitch and decays', () => {
    const sr = 44100;
    const f = 220;
    const s = karplusStrong(f, sr, 1, { ring: 1.5 });
    expect(Math.max(...s.map(Math.abs))).toBeCloseTo(1, 5);
    expect(s[s.length - 1]).toBe(0);
    // Autocorrelation peak near one period.
    const seg = s.subarray(2000, 6000);
    let best = 0;
    let lag = 0;
    for (let l = 150; l < 250; l++) {
      let c = 0;
      for (let i = 0; i + l < seg.length; i++) c += seg[i]! * seg[i + l]!;
      if (c > best) [best, lag] = [c, l];
    }
    expect(Math.abs(sr / lag - f)).toBeLessThan(2);
    const rms = (a: Float32Array): number => Math.sqrt(a.reduce((x, v) => x + v * v, 0) / a.length);
    expect(rms(s.subarray(30000, 34000))).toBeLessThan(rms(s.subarray(0, 4000)) * 0.5);
  });

  it('a square pulse has no even harmonics', () => {
    const { real } = pulseHarmonics(0.5, 8);
    expect(real[2]).toBeCloseTo(0);
    expect(real[1]).toBeCloseTo(2 / Math.PI);
    expect(pulseHarmonics(0.125, 8).real[2]).toBeGreaterThan(0.1);
  });

  it('measures levels, finds clicks and writes WAV', () => {
    const sr = 8000;
    const sine = new Float32Array(sr).map((_, i) => 0.5 * Math.sin((2 * Math.PI * 440 * i) / sr));
    const l = measure([sine, sine], sr);
    expect(l.peakDb).toBeCloseTo(-6, 0);
    expect(l.rmsDb).toBeCloseTo(-9, 0);
    expect(l.clipped).toBe(0);
    const clicked = sine.slice();
    clicked[4000] = 0.99;
    clicked[4001] = -0.99;
    expect(seamJump(clicked, 4000).ratio).toBeGreaterThan(3);
    expect(seamJump(sine, 4000).ratio).toBeLessThan(1.5);
    const wav = encodeWav([sine], sr);
    expect(wav.length).toBe(44 + sr * 2);
    expect(String.fromCharCode(...wav.subarray(0, 4))).toBe('RIFF');
  });
});

describe('core cues and songs (BIBLE §16)', () => {
  const REQUIRED = [
    'table.riffle.tick', 'table.riffle.burst', 'table.snap', 'table.slide', 'table.flip', 'table.whoosh', 'table.wash',
    'table.gather', 'table.discard', 'table.holo',
    'player.step', 'player.jump', 'player.double-jump', 'player.land', 'player.dash', 'player.slash', 'player.slash.2',
    'player.slash.3', 'player.hit', 'player.kill', 'player.pogo', 'player.hurt', 'player.death', 'player.dropin', 'player.drink',
    'weapon.edge.swing', 'weapon.edge.hit', 'ability.valkyrie', 'ability.zeus', 'ability.ra',
    'level.seal', 'level.lastseal', 'level.exit-open', 'level.gate', 'level.crumble', 'level.bounce', 'level.updraft',
    'level.glowbloom', 'level.gust', 'level.rope', 'level.urn', 'level.coin',
    'enemy.tell', 'enemy.attack', 'enemy.impact', 'enemy.hurt', 'enemy.die', 'enemy.ranged.tell', 'enemy.ranged.attack',
    'enemy.lantern-monk.tell', 'enemy.lantern-monk.attack', 'enemy.lantern-monk.die',
    'ui.hover', 'ui.click', 'ui.open', 'ui.close', 'ui.error', 'ui.toast', 'ui.boon',
    'run.start', 'run.death', 'run.victory', 'fountain.gulp', 'fountain.sip',
  ];

  it('registers every slice cue once, with sane layers', () => {
    for (const id of REQUIRED) expect(cueIds, id).toContain(id);
    expect(new Set(cueIds).size).toBe(cueIds.length);
    for (const c of core.cues ?? []) {
      expect(c.layers.length, c.id).toBeGreaterThan(0);
      for (const l of c.layers) {
        expect(l.gain, c.id).toBeGreaterThan(0);
        expect(l.gain, c.id).toBeLessThanOrEqual(1);
        expect(l.freq, c.id).toBeGreaterThan(20);
      }
      expect(c.bus).toBe(c.id.startsWith('ui.') ? 'ui' : 'sfx');
    }
  });

  it('the sip at full health is wimpier than the gulp (BIBLE §10)', () => {
    const gulp = content.cue('fountain.gulp')!;
    const sip = content.cue('fountain.sip')!;
    expect(cueLength(sip)).toBeLessThan(cueLength(gulp) / 2);
    expect(sip.layers.length).toBeLessThan(gulp.layers.length / 5);
    expect(sip.duck).toBeUndefined();
    expect(gulp.duck).toBeDefined();
  });

  it('the kill ducks the music 6 dB (BIBLE §16.3)', () => {
    expect(content.cue('player.kill')!.duck).toEqual([6, 0.25]);
  });

  it('songs compile, bars line up, and the ♣ theme is a 60 s loop with a lockstep combat layer', () => {
    for (const s of core.songs ?? []) {
      const bar = 12; // 6/8 in sixteenths and 3/4 in sixteenths both have 12 steps a bar
      for (const [pid, pat] of Object.entries(s.patterns)) {
        const lens = Object.values(pat).map((v) => tokenize(v).length);
        const len = Math.max(...lens);
        expect(len % bar, `${s.id}/${pid}`).toBe(0);
        for (const l of lens) expect(len % l, `${s.id}/${pid}`).toBe(0);
      }
      expect(() => compileSong(s), s.id).not.toThrow();
    }
    const explore = compileSong(content.song('clubs.explore')!);
    const combat = compileSong(content.song('clubs.combat')!);
    expect(explore.loopSeconds).toBeCloseTo(60, 1);
    expect(combat.totalSteps).toBe(explore.totalSteps);
    expect(combat.stepDur).toBe(explore.stepDur);
    // Nil's deal motif (1, ♭3, 2, 5 = D F E A) opens theme A on the music box.
    const box = explore.voices['box']!.map((e) => e.midi[0]);
    const motif = [74, 77, 76, 81];
    const at = box.findIndex((_, i) => motif.every((m, j) => box[i + j] === m));
    expect(at).toBeGreaterThanOrEqual(0);
  });
});

describe('the P4-SFX mix tools: muffle, room, drive (the user, 2026-12-12)', () => {
  it('a deeper or longer muffle wins; a shallower, shorter one inside it is ignored', () => {
    const idle = { cutoff: MUFFLE_OPEN, holdUntil: 0, until: 0 };
    const a = muffleSpan(idle, 400, 0.2, 0.5, 1)!;
    expect(a.cutoff).toBe(400);
    expect(a.until).toBeCloseTo(1 + 0.015 + 0.2 + 0.5, 6);
    const st = { ...a };
    expect(muffleSpan(st, 800, 0.05, 0.1, 1.05)).toBeNull();
    const deeper = muffleSpan(st, 300, 0.05, 0.1, 1.05)!;
    expect(deeper.cutoff).toBe(300);
    expect(deeper.until).toBeCloseTo(a.until, 6);
    const longer = muffleSpan(st, 800, 0.6, 0.6, 1.1)!;
    expect(longer.cutoff).toBe(400);
    expect(longer.until).toBeGreaterThan(a.until);
    expect(muffleSpan(st, 900, 0.1, 0.1, 5)!.cutoff).toBe(900);
  });
  it('the room is a stereo tail that decays and darkens', () => {
    const [l, r] = roomImpulse(8000, 1.2);
    expect(l!.length).toBe(r!.length);
    expect(l!.some((x, i) => x !== r![i])).toBe(true);
    const rms = (a: Float32Array, from: number, to: number): number => Math.sqrt(a.subarray(from, to).reduce((s, x) => s + x * x, 0) / (to - from));
    expect(rms(l!, 100, 1000)).toBeGreaterThan(rms(l!, 8000, 9000) * 20);
    expect(l!.reduce((s, x) => s + x * x, 0)).toBeCloseTo(1, 5);
  });
  it('drive saturates but keeps the ends at ±1; curves are cached', () => {
    const clean = driveCurve(0);
    const hot = driveCurve(1);
    expect(hot[hot.length - 1]).toBeCloseTo(1, 6);
    expect(hot[0]).toBeCloseTo(-1, 6);
    const q = Math.round(clean.length * 0.6);
    expect(hot[q]!).toBeGreaterThan(clean[q]! * 2);
    expect(cachedCurve(0.51)).toBe(cachedCurve(0.5));
  });
});
