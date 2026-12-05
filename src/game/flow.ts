/**
 * The flow FSM (ARCHITECTURE §4.1): plain data + handlers, the only module that knows every system.
 * Handlers stack: the table's (`tableFlow.ts`) and the run's (`runFlow.ts`) may both listen to a state.
 * `state` is the UI store's `flow` signal, so the UI reads it without importing this module.
 */
import { store, type FlowState } from '../ui/store.ts';

/** Legal next states from each state (the "Next" column of ARCHITECTURE §4.1). */
export const EDGES: Readonly<Record<FlowState, readonly FlowState[]>> = {
  BOOT: ['TABLE_IDLE', 'DIVE_IN'],
  TABLE_IDLE: ['SHUFFLING'],
  SHUFFLING: ['SQUARED'],
  SQUARED: ['SHUFFLING', 'AWAIT_FIRST_DRAW'],
  AWAIT_FIRST_DRAW: ['REVEAL'],
  REVEAL: ['PRISM_REEL', 'DIVE_IN'],
  PRISM_REEL: ['DIVE_IN'],
  DIVE_IN: ['LEVEL_PLAY'],
  LEVEL_PLAY: ['LEVEL_CLEAR', 'DEATH', 'SUMMARY'],
  LEVEL_CLEAR: ['PULL_OUT'],
  PULL_OUT: ['DISCARD', 'VOID_REVEAL', 'VICTORY'],
  DISCARD: ['VOID_TRANSITION', 'AUTO_REVEAL'],
  AUTO_REVEAL: ['REVEAL'],
  VOID_TRANSITION: ['VOID_REVEAL'],
  VOID_REVEAL: ['DIVE_IN'],
  VICTORY: ['SUMMARY'],
  DEATH: ['SUMMARY'],
  // `?card` (a direct jump) replays its card after the summary; `goto` (debug) jumps from anywhere.
  SUMMARY: ['TABLE_IDLE', 'DIVE_IN'],
};

/** What a state does on entry, each tick, and on exit. */
export interface StateHandler {
  enter?(from: FlowState): void;
  tick?(): void;
  exit?(to: FlowState): void;
}

export class Flow {
  readonly state = store.flow;
  private readonly handlers: Partial<Record<FlowState, StateHandler[]>> = {};
  /** Ticks spent in the current state (timers come from src/sim/tuning.ts, DESIGN_BIBLE §4). */
  ticksInState = 0;

  constructor(private readonly log: (msg: string) => void = () => {}) {}

  /** Adds a handler for a state (they run in the order they were added). */
  on(state: FlowState, handler: StateHandler): void {
    (this.handlers[state] ??= []).push(handler);
  }

  get current(): FlowState {
    return this.state.value;
  }

  /** Moves to `next` if it is a legal edge; returns false (and logs) otherwise. Debug jumps pass `force`. */
  go(next: FlowState, force = false): boolean {
    const from = this.state.value;
    if (!force && !EDGES[from].includes(next)) {
      this.log(`[flow] illegal ${from} → ${next}`);
      return false;
    }
    for (const h of this.handlers[from] ?? []) h.exit?.(next);
    this.ticksInState = 0;
    this.state.value = next;
    this.log(`[flow] ${from} → ${next}`);
    for (const h of this.handlers[next] ?? []) h.enter?.(from);
    return true;
  }

  tick(): void {
    this.ticksInState++;
    const state = this.state.value;
    for (const h of this.handlers[state] ?? []) {
      h.tick?.();
      if (this.state.value !== state) break; // a handler moved on: the old state's later handlers don't tick
    }
  }
}
