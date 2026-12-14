import { describe, expect, it } from 'vitest';
import { FixedLoop, TICK_HZ } from '../../src/core/loop.ts';
import { Rng, RngStreams } from '../../src/core/rng.ts';
import { parseFlags } from '../../src/debug/flags.ts';
import { EDGES, Flow } from '../../src/game/flow.ts';

describe('URL flags (ARCHITECTURE §10)', () => {
  it('parses every flag, typed', () => {
    const f = parseFlags('?card=4c&seed=42&skipShuffle&fresh&boons=Iris,%20fujin&weapon=hammer&hearts=3&gold=500&tier=2&void=bishop&god&hitboxes&overview&save=local&debug');
    expect(f).toEqual({
      card: '4C', seed: 42, skipShuffle: true, fresh: true, boons: ['iris', 'fujin'], weapon: 'hammer', hearts: 3, gold: 500,
      tier: 2, void: 'bishop', god: true, hitboxes: true, overview: true, save: 'local', hair: false, debug: true, sounds: false,
    });
  });

  it('defaults, and warns on unknown or bad values', () => {
    const warns: string[] = [];
    const f = parseFlags('?cards=4C&tier=5&card=11C&void=dealer&seed=x', (m) => warns.push(m));
    expect(f.card).toBeNull();
    expect(f.tier).toBeNull();
    expect(f.void).toBeNull();
    expect(f.seed).toBeNull();
    expect(f.save).toBe('memory');
    expect(warns.length).toBe(5);
  });

  it('accepts every card id form', () => {
    for (const id of ['2C', '10H', 'JS', 'QD', 'KC', 'AH', 'JK1', 'JK2', 'JKL3', 'RULES', 'V-BISHOP', 'V-CULTIST', 'V-HORROR', 'GOD']) {
      expect(parseFlags(`?card=${id}`).card).toBe(id);
    }
  });
});

describe('FixedLoop (ARCHITECTURE §3)', () => {
  it('ticks at 120 Hz, clamps long frames, interpolates', () => {
    let ticks = 0;
    let alpha = -1;
    const loop = new FixedLoop({ tick: () => ticks++, render: (a) => (alpha = a) });
    let t = 0;
    loop.frame(t);
    for (let i = 0; i < 60; i++) loop.frame((t += 1000 / 60));
    expect(ticks).toBeGreaterThanOrEqual(TICK_HZ - 2);
    expect(ticks).toBeLessThanOrEqual(TICK_HZ + 2);
    expect(alpha).toBeGreaterThanOrEqual(0);
    expect(alpha).toBeLessThan(1);
    ticks = 0;
    loop.frame((t += 5000)); // a stall: clamped to 100 ms, at most 8 ticks
    expect(ticks).toBe(8);
  });

  it('timeScale 3 runs three times the ticks; paused runs none; step(n) runs n', () => {
    let ticks = 0;
    const loop = new FixedLoop({ tick: () => ticks++, render: () => {} });
    loop.timeScale = 3;
    let t = 0;
    loop.frame(t);
    for (let i = 0; i < 60; i++) loop.frame((t += 1000 / 60));
    expect(ticks).toBeGreaterThan(300);
    ticks = 0;
    loop.paused = true;
    loop.frame((t += 16));
    expect(ticks).toBe(0);
    loop.step(5);
    expect(ticks).toBe(5);
  });
});

describe('RNG (ported)', () => {
  it('is deterministic per seed and stream; peekRemix previews remix without installing it', () => {
    expect(new Rng(7).nextU32()).toBe(new Rng(7).nextU32());
    const a = new RngStreams(1);
    const b = new RngStreams(1);
    expect(a.get('deck').nextU32()).toBe(b.get('deck').nextU32());
    expect(a.get('deck').nextU32()).not.toBe(a.get('shop').nextU32());
    const peek = a.peekRemix('deck', 99).nextU32();
    const before = b.get('deck').getState();
    expect(a.remix('deck', 99).nextU32()).toBe(peek);
    expect(b.get('deck').getState()).toEqual(before);
  });
});

describe('flow FSM (ARCHITECTURE §4.1)', () => {
  it('walks legal edges and refuses illegal ones', () => {
    const flow = new Flow();
    expect(flow.current).toBe('BOOT');
    const entered: string[] = [];
    flow.on('TABLE_IDLE', { enter: (from) => entered.push(from) });
    expect(flow.go('TABLE_IDLE')).toBe(true);
    expect(entered).toEqual(['BOOT']);
    expect(flow.go('LEVEL_PLAY')).toBe(false);
    expect(flow.go('LEVEL_PLAY', true)).toBe(true);
    flow.tick();
    flow.tick();
    expect(flow.ticksInState).toBe(2);
  });

  it('every edge target is a state', () => {
    const states = Object.keys(EDGES);
    for (const next of Object.values(EDGES).flat()) expect(states).toContain(next);
  });
});
