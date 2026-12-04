/** The flow FSM (ARCHITECTURE §4.1): legal edges, stacked handlers (table + run), tick order. */
import { describe, expect, it } from 'vitest';
import { EDGES, Flow } from '../../src/game/flow.ts';

describe('flow FSM', () => {
  it('refuses an illegal edge unless forced', () => {
    const f = new Flow();
    f.go('TABLE_IDLE', true);
    expect(f.go('LEVEL_PLAY')).toBe(false);
    expect(f.current).toBe('TABLE_IDLE');
    expect(f.go('LEVEL_PLAY', true)).toBe(true);
  });

  it('runs every handler of a state, in order, and resets the state timer', () => {
    const f = new Flow();
    const log: string[] = [];
    f.on('REVEAL', { enter: () => log.push('table'), exit: () => log.push('table-exit') });
    f.on('REVEAL', { enter: (from) => log.push(`run<-${from}`), tick: () => log.push('tick') });
    f.go('AWAIT_FIRST_DRAW', true);
    f.go('REVEAL');
    f.tick();
    f.tick();
    expect(f.ticksInState).toBe(2);
    f.go('DIVE_IN');
    expect(log).toEqual(['table', 'run<-AWAIT_FIRST_DRAW', 'tick', 'tick', 'table-exit']);
    expect(f.ticksInState).toBe(0);
  });

  it('stops ticking a state once a handler moves on', () => {
    const f = new Flow();
    const ticked: string[] = [];
    f.on('DISCARD', { tick: () => (ticked.push('a'), f.go('AUTO_REVEAL')) });
    f.on('DISCARD', { tick: () => ticked.push('b') });
    f.go('DISCARD', true);
    f.tick();
    expect(ticked).toEqual(['a']);
    expect(f.current).toBe('AUTO_REVEAL');
  });

  it('the run loop closes: every state reaches SUMMARY and SUMMARY reaches the table', () => {
    const reach = new Set<string>(['SUMMARY']);
    for (let changed = true; changed; ) {
      changed = false;
      for (const [s, next] of Object.entries(EDGES)) if (!reach.has(s) && next.some((n) => reach.has(n))) reach.add(s), (changed = true);
    }
    for (const s of Object.keys(EDGES)) if (s !== 'BOOT' && !s.startsWith('TABLE') && s !== 'SHUFFLING' && s !== 'SQUARED' && s !== 'AWAIT_FIRST_DRAW') expect(reach.has(s), s).toBe(true);
    expect(EDGES.SUMMARY).toContain('TABLE_IDLE');
  });
});
