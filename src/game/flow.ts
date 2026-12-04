/**
 * The flow FSM (ARCHITECTURE §4.1): plain data + handlers, the only module that knows every system.
 * P2-T01 ships the states and legal edges with stub handlers; P2-T12 fills the handlers in.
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
  SUMMARY: ['TABLE_IDLE'],
};

/** What a state does on entry, each tick, and on exit. */
export interface StateHandler {
  enter?(from: FlowState): void;
  tick?(): void;
  exit?(to: FlowState): void;
}

export class Flow {
  readonly state = store.flow;
  private readonly handlers: Partial<Record<FlowState, StateHandler>> = {};
  /** Ticks spent in the current state (timers come from src/sim/tuning.ts, DESIGN_BIBLE §4). */
  ticksInState = 0;

  constructor(private readonly log: (msg: string) => void = () => {}) {}

  /** Installs the handler for a state (P2-T12 registers the real ones). */
  on(state: FlowState, handler: StateHandler): void {
    this.handlers[state] = handler;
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
    this.handlers[from]?.exit?.(next);
    this.ticksInState = 0;
    this.state.value = next;
    this.log(`[flow] ${from} → ${next}`);
    this.handlers[next]?.enter?.(from);
    return true;
  }

  tick(): void {
    this.ticksInState++;
    this.handlers[this.state.value]?.tick?.();
  }
}
