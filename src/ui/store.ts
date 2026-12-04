/**
 * The UI store (ARCHITECTURE §4.4; a contract file, frozen at the `slice` tag). Preact signals:
 * the game writes, the UI reads. UI → game only through `actions`, which the game sets at boot.
 * Components never import game modules.
 */
import { signal } from '@preact/signals';
import type { Settings } from '../schema/index.ts';

/** The flow FSM's states (ARCHITECTURE §4.1). */
export type FlowState =
  | 'BOOT' | 'TABLE_IDLE' | 'SHUFFLING' | 'SQUARED' | 'AWAIT_FIRST_DRAW' | 'REVEAL' | 'PRISM_REEL'
  | 'DIVE_IN' | 'LEVEL_PLAY' | 'LEVEL_CLEAR' | 'PULL_OUT' | 'DISCARD' | 'AUTO_REVEAL'
  | 'VOID_TRANSITION' | 'VOID_REVEAL' | 'VICTORY' | 'DEATH' | 'SUMMARY';

/** A button on the table prompt (a small card with a key cap). */
export interface PromptButton {
  readonly label: string;
  /** The key cap shown on it ("R", "D"). */
  readonly key?: string;
  /** The `actions` entry it calls. */
  readonly action: keyof UiActions;
}

/** The table's lower-third caption (DESIGN_BIBLE §4.3). */
export interface PromptState {
  readonly caption: string;
  readonly sub?: string;
  readonly buttons: readonly PromptButton[];
}

/** Everything the HUD shows (DESIGN_BIBLE §17.2). */
export interface HudState {
  hearts: number;
  maxHearts: number;
  gold: number;
  /** The card being played. */
  card: string | null;
  /** Playing cards drawn so far, of 54. */
  n: number;
  /** 1–3. */
  tier: number;
  potions: number;
  deathDefiance: boolean;
  weapon: string;
  boons: readonly string[];
  /** Q/E/R cooldowns: 0 = ready, 1 = just cast; `sealed` while Excommunicated; null when unclaimed. */
  cooldowns: { q: number | null; e: number | null; r: number | null; sealed: readonly ('q' | 'e' | 'r')[] };
  /** "Seals 3/7", "The way is open", or null. */
  objective: string | null;
  /** Direction to the nearest seal in radians when ≤ 2 remain, else null. */
  sealArrow: number | null;
}

export interface BossBarState {
  name: string;
  hp: number;
  max: number;
  /** Phase thresholds as fractions of max (the God's notches). */
  phases: readonly number[];
}

export interface Banner {
  readonly text: string;
  readonly sub?: string;
  readonly id: number;
}

export interface Toast {
  readonly text: string;
  readonly id: number;
}

/** A "+5" or "CRIT" pop at a grid position. */
export interface Floater {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly color: string;
  readonly id: number;
}

/** UI → game. The game replaces these at boot; until then they do nothing. */
export interface UiActions {
  riffle(): void;
  wash(): void;
  gather(): void;
  draw(): void;
  pause(): void;
  resume(): void;
  abandon(): void;
  continue(): void;
  toggleStatus(): void;
  setSettings(partial: Partial<Settings>): void;
  buy(id: string): void;
  closeOverlay(): void;
}

const noop = (): void => {};

export const actions: UiActions = {
  riffle: noop, wash: noop, gather: noop, draw: noop, pause: noop, resume: noop, abandon: noop,
  continue: noop, toggleStatus: noop, setSettings: noop, buy: noop, closeOverlay: noop,
};

export function blankHud(): HudState {
  return {
    hearts: 10, maxHearts: 10, gold: 0, card: null, n: 0, tier: 1, potions: 0, deathDefiance: false,
    weapon: 'edge', boons: [], cooldowns: { q: null, e: null, r: null, sealed: [] }, objective: null, sealArrow: null,
  };
}

export const store = {
  flow: signal<FlowState>('BOOT'),
  prompt: signal<PromptState | null>(null),
  hud: signal<HudState | null>(null),
  bossBar: signal<BossBarState | null>(null),
  banner: signal<Banner | null>(null),
  toasts: signal<readonly Toast[]>([]),
  floaters: signal<readonly Floater[]>([]),
  overlay: signal<{ id: string; data?: unknown } | null>(null),
  settings: signal<Settings>({ master: 0.8, music: 0.7, sfx: 0.8, shake: 1, reducedMotion: false, fullscreen: false }),
  paused: signal<boolean>(false),
  /** The debug overlay (`?debug`, or F3 in dev): null when hidden. */
  debug: signal<{ tick: number; tps: number; fps: number; mode: string; scale: number; note: string } | null>(null),
};
