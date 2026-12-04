/**
 * The flow's table states (ARCHITECTURE §4.1): TABLE_IDLE → SHUFFLING → SQUARED → AWAIT_FIRST_DRAW → REVEAL.
 * Glue between the flow FSM, the table scene, the sim deck and the UI prompt (DESIGN_BIBLE §4.1–§4.4):
 * - the sim orders the deck (`deck` stream); the table only animates that order;
 * - actions `riffle` `wash` `gather` `draw` come from the prompt buttons (`store.actions`) and keys R / W / G / D;
 * - holding Space runs the table's timers ×3 (DESIGN_BIBLE §2.2);
 * - a fresh profile gets the RULES card floated onto the deck when the draw begins (§4.4).
 * It stops at REVEAL; the run's states are `runFlow.ts`. The deck lives on the shared `RunCtx` before the run
 * exists: the run starts at the first draw (§4.1), built around the deck the table shuffled.
 */
import { audio } from '../audio/api.ts';
import type { InputSnapshot } from '../core/input.ts';
import { GRID_H, GRID_W } from '../core/scaler.ts';
import type { CardId, DeckState, RunState } from '../schema/index.ts';
import type { RngStreams } from '../core/rng.ts';
import { insertRules, isHolo, previewRiffleCut, shuffle } from '../sim/deck/deck.ts';
import { registry } from '../content/packs.ts';
import { cardLabel, cardName } from '../sim/cards.ts';
import { drawNext } from '../sim/run.ts';
import { FLOW, TICK_HZ } from '../sim/tuning.ts';
import type { TableView } from '../table/index.ts';
import { actions, showBanner, store, type FlowState, type PromptState } from '../ui/store.ts';
import type { Flow } from './flow.ts';

export type TableAction = 'riffle' | 'wash' | 'gather' | 'draw';

/** DESIGN_BIBLE §4.3, verbatim. */
const PROMPTS = {
  idle: {
    caption: 'Shuffle the deck.',
    sub: 'Drag the deck sideways to riffle it, or wash it across the felt.',
    buttons: [{ label: 'RIFFLE', key: 'R', action: 'riffle' }, { label: 'WASH', key: 'W', action: 'wash' }],
  },
  wash: { caption: '', sub: 'Sweep the cards with the mouse.', buttons: [{ label: 'GATHER', key: 'G', action: 'gather' }] },
  squared: {
    caption: 'The deck is ready.',
    sub: 'Shuffle again, or draw your first card.',
    buttons: [
      { label: 'RIFFLE', key: 'R', action: 'riffle' },
      { label: 'WASH', key: 'W', action: 'wash' },
      { label: 'DRAW', key: 'D', action: 'draw' },
    ],
  },
  draw: { caption: 'Draw the top card.', sub: 'Drag it off the deck and let go to turn it over.', buttons: [] },
} as const satisfies Record<string, PromptState>;

const KEYS: Readonly<Record<string, TableAction>> = { KeyR: 'riffle', KeyW: 'wash', KeyG: 'gather', KeyD: 'draw' };

/** The flow states in which the table takes input. */
const TABLE_STATES: readonly FlowState[] = ['TABLE_IDLE', 'SHUFFLING', 'SQUARED', 'AWAIT_FIRST_DRAW'];

/** The run's shared state: the deck exists from boot (shuffling is free), the run from the first draw. */
export interface RunCtx {
  seed: number;
  streams: RngStreams;
  deck: DeckState;
  run: RunState | null;
}

export interface TableFlowDeps {
  readonly flow: Flow;
  readonly table: TableView;
  readonly ctx: RunCtx;
  /** Builds the run around `ctx.deck` at the first draw (flags applied, profile counted). */
  startRun(): RunState;
  /** The stage element (pointer presses on the table canvas). */
  readonly stage: HTMLElement;
  /** A fresh profile: RULES floats onto the deck at the first draw (DESIGN_BIBLE §4.4). */
  rules(): boolean;
  /** `?skipShuffle`: start squared and draw at once. */
  readonly skipShuffle: boolean;
}

export interface TableFlow {
  /** One tick of table input, timers and physics (`mode === 'table'` only). */
  tick(snap: InputSnapshot, dt: number): void;
  /** Queues an action as if its button were pressed. */
  act(a: TableAction): void;
  /** Draws the top card when the draw is armed (debug and e2e; the player drags it). */
  drawTop(): CardId | null;
  /** Debug: moves a card to the top of the sim deck and the squared stack (idle or squared only). */
  putOnTop(id: CardId): boolean;
  /** Resolves with the next card that lands face-up (the hook P2-T12's REVEAL awaits). */
  revealed(): Promise<{ id: CardId; holo: boolean }>;
  /** The last revealed card, or null. */
  readonly current: CardId | null;
  /** A new run's table (after the gather): idle, or squared and drawing at once under `?skipShuffle`. */
  reset(): void;
}

/** "IV ♣ · The Ambush"; a graybox shows the card's name ("IV ♣ · Four of Clubs"); RULES and Jokers their label. */
export function revealTitle(id: CardId): string {
  const label = cardLabel(id);
  let name = cardName(id);
  try {
    const def = registry.level(id);
    if (!def.test) name = def.name;
  } catch {
    // An unregistered id: the card's name.
  }
  return name && name !== label ? `${label} · ${name}` : label;
}

export function wireTableFlow(d: TableFlowDeps): TableFlow {
  const { flow, table, ctx } = d;
  const scene = table.scene;
  const intents: TableAction[] = [];
  let desired: PromptState | null = null;
  let current: CardId | null = null;
  let waiters: ((r: { id: CardId; holo: boolean }) => void)[] = [];
  let pressed = false;
  let released = false;
  let pointerSeen = false;

  scene.holoOf = (id) => isHolo(ctx.deck, id);
  scene.setRiffleHooks({
    cut: () => previewRiffleCut(ctx.deck, ctx.streams),
    commit: () => ({ result: shuffle(ctx.deck, ctx.streams, 'riffle')!, order: [...ctx.deck.draw] }),
  });
  scene.setStack(ctx.deck.draw);

  const setPrompt = (p: PromptState | null): void => {
    desired = p;
  };

  // ---------------------------------------------------------------- flow states

  flow.on('TABLE_IDLE', { enter: () => setPrompt(PROMPTS.idle) });
  flow.on('SHUFFLING', { enter: () => setPrompt(null) });
  flow.on('SQUARED', { enter: () => setPrompt(PROMPTS.squared) });
  flow.on('AWAIT_FIRST_DRAW', {
    enter: () => {
      setPrompt(null);
      const ready = (): void => {
        if (flow.current !== 'AWAIT_FIRST_DRAW') return;
        scene.enableDraw();
        setPrompt(PROMPTS.draw);
        if (d.skipShuffle) scene.drawTop();
      };
      if (d.rules() && !ctx.deck.draw.includes('RULES')) {
        // §4.4: RULES floats onto the top when the draw begins, so no shuffle touches it.
        insertRules(ctx.deck);
        scene.mode = 'busy';
        scene.placeOnTop('RULES', ready);
      } else ready();
    },
  });
  flow.on('REVEAL', { enter: () => setPrompt(null) });

  // ---------------------------------------------------------------- table events

  scene.events.on('shuffleStart', ({ kind }) => {
    if (flow.current === 'TABLE_IDLE' || flow.current === 'SQUARED') flow.go('SHUFFLING');
    setPrompt(kind === 'wash' ? PROMPTS.wash : null);
  });
  const squared = (): void => {
    if (flow.current === 'SHUFFLING') flow.go('SQUARED');
    else setPrompt(PROMPTS.squared);
  };
  scene.events.on('riffleDone', squared);
  scene.events.on('gathered', squared);
  scene.events.on('drawn', ({ id }) => {
    // The sim draws the same card the table drew; the run starts at its first draw (§4.1).
    const first = !ctx.run;
    const run = ctx.run ?? (ctx.run = d.startRun());
    const simId = drawNext(run);
    if (simId !== id) console.error(`[table] deck desync: the table drew ${id}, the sim drew ${simId ?? 'nothing'}`);
    flow.go('REVEAL');
    if (first) {
      scene.dealerEyes();
      audio.play('run.start');
    }
  });
  // The revealed card's title (DESIGN_BIBLE §4.2 "banner", §17.2 "IV ♣ · The Ambush").
  scene.events.on('revealed', ({ id }) => showBanner(revealTitle(id), undefined, (FLOW.banner / TICK_HZ) * 1000));
  scene.events.on('revealed', (r) => {
    current = r.id;
    const w = waiters;
    waiters = [];
    for (const fn of w) fn(r);
  });

  // ---------------------------------------------------------------- actions

  const canShuffle = (): boolean => (flow.current === 'TABLE_IDLE' || flow.current === 'SQUARED') && scene.mode === 'idle';
  const apply = (a: TableAction): void => {
    audio.unlock();
    if (a === 'riffle' && canShuffle()) scene.autoRiffle();
    else if (a === 'wash' && canShuffle()) scene.startWash();
    else if (a === 'gather' && scene.mode === 'wash') {
      // The sim washes the draw pile; the table gathers into that order.
      shuffle(ctx.deck, ctx.streams, 'wash');
      setPrompt(null);
      scene.gather(ctx.deck.draw);
    } else if (a === 'draw' && flow.current === 'SQUARED' && scene.mode === 'idle') flow.go('AWAIT_FIRST_DRAW');
  };
  actions.riffle = () => intents.push('riffle');
  actions.wash = () => intents.push('wash');
  actions.gather = () => intents.push('gather');
  actions.draw = () => intents.push('draw');

  const inTable = (): boolean => TABLE_STATES.includes(flow.current);
  window.addEventListener('keydown', (e) => {
    const a = KEYS[e.code];
    if (!a || e.repeat || !inTable()) return;
    intents.push(a);
  });
  // Presses on the table canvas only (the prompt's buttons sit above it in #ui).
  d.stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target !== table.canvas) return;
    audio.unlock();
    pressed = true;
  });
  window.addEventListener('pointerup', (e) => {
    if (e.button === 0) released = true;
  });
  window.addEventListener('pointermove', () => (pointerSeen = true), { once: true });

  const start = (): void => {
    if (d.skipShuffle) {
      // ?skipShuffle: the seeded deal as built, straight to the draw.
      flow.go('SQUARED', true);
      flow.go('AWAIT_FIRST_DRAW');
    } else flow.go('TABLE_IDLE', true);
  };
  if (d.skipShuffle) start();

  let shown: PromptState | null = null;
  return {
    tick(snap, dt) {
      for (const a of intents.splice(0)) apply(a);
      scene.interactive = inTable();
      // Until the mouse first moves the pointer is the screen's centre, so the camera rests at its base.
      if (pointerSeen) scene.setPointer(((snap.pointerX + 0.5) / GRID_W) * 2 - 1, 1 - ((snap.pointerY + 0.5) / GRID_H) * 2);
      if (pressed) scene.pointerPressed();
      if (released) scene.pointerReleased();
      pressed = released = false;
      const speed = snap.actions.skip.held ? FLOW.spaceHoldScale : 1;
      scene.tick(dt, speed);
      // The caption steps aside while the deck is split by hand (the demo's).
      const want = scene.mode === 'riffleSplit' ? null : desired;
      if (want !== shown) store.prompt.value = shown = want;
    },
    act: (a) => intents.push(a),
    drawTop: () => scene.drawTop(),
    putOnTop: (id) => {
      const deck = ctx.deck;
      const at = deck.draw.indexOf(id);
      if (at < 0 || !canShuffle()) return false;
      deck.draw.splice(at, 1);
      deck.draw.unshift(id);
      scene.setStack(deck.draw);
      return true;
    },
    revealed: () => new Promise((resolve) => waiters.push(resolve)),
    get current() {
      return current;
    },
    reset() {
      intents.length = 0;
      current = null;
      start();
    },
  };
}
