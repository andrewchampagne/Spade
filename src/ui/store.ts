/**
 * The UI store (ARCHITECTURE §4.4; a contract file, frozen at the `slice` tag). Preact signals:
 * the game writes, the UI reads. UI → game only through `actions`, which the game sets at boot.
 * Components never import game modules. The notify helpers at the bottom (`showBanner`, `toast`, `floater`)
 * are how the game raises the HUD's transient messages; they expire on their own.
 */
import { signal } from '@preact/signals';
import type { BoonId, CardId, Settings, WeaponId } from '../schema/index.ts';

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

/** The ability keys: Q Valkyrie, E Zeus, R Ra (DESIGN_BIBLE §8.2). */
export type AbilityKey = 'q' | 'e' | 'r';

/** One Q/E/R card slot (DESIGN_BIBLE §17.2). */
export interface AbilitySlot {
  /** The boon on this key (Q/E: the run's slots; null when none is claimed). */
  readonly boon?: string | null;
  /**
   * `unclaimed`: the boon is not owned (a face-down card). `ready`. `cooling`: recharging.
   * `sealed`: Excommunicated by the Void Bishop. `spent`: Ra after its one use.
   */
  readonly state: 'unclaimed' | 'ready' | 'cooling' | 'sealed' | 'spent';
  /** Fraction of the recharge (or seal) still to go: 1 = just cast, 0 = ready. */
  readonly cooldown: number;
  /** Whole seconds left while cooling or sealed (shown on the card). */
  readonly secs: number;
}

/** The objective chip (DESIGN_BIBLE §6.2, §17.2): "Seals 3/7", then "The way is open". */
export interface ObjectiveChip {
  readonly text: string;
  /** True once the exit is open (the chip turns gilt). */
  readonly open: boolean;
}

/** Everything the HUD shows (DESIGN_BIBLE §17.2). `src/game/hud.ts` fills it from `RunState` and the level sim. */
export interface HudState {
  hearts: number;
  maxHearts: number;
  gold: number;
  /** Gems won this run (the ♣ reward, a placeholder currency); the HUD shows them once there are any. */
  gems: number;
  /** The card being played (its badge), or null between cards. */
  card: CardId | null;
  /** The Void card's place in the hand (0–2) for its badge ("Void II"), else null. */
  voidIndex: number | null;
  /** Playing cards drawn so far, of 54. */
  n: number;
  /** 1–3. */
  tier: number;
  /** Invincibility potions held (0–2; key 1 drinks). */
  potions: number;
  deathDefiance: boolean;
  weapon: WeaponId;
  /** Owned boons, in purchase order. */
  boons: readonly BoonId[];
  /** The Q/E/R slots. */
  cooldowns: Readonly<Record<AbilityKey, AbilitySlot>>;
  /** The weapon's special on L (the Edge's Whirling Blade): `unclaimed` when the weapon has none. */
  special: AbilitySlot;
  /** The void bar (`run.rage`, 0–1; full = X unleashes it). */
  rage: number;
  /** While unleashed: the share of its 15 s left (0–1), else null. */
  unleash: number | null;
  /** The objective chip, or null when the level has none. */
  objective: ObjectiveChip | null;
  /** Screen direction to the nearest seal in radians (0 = right, y down) when 1–2 remain, else null. */
  sealArrow: number | null;
}

export interface BossBarState {
  name: string;
  hp: number;
  max: number;
  /** Phase thresholds as fractions of max (the God's notches). A non-empty list draws the 220×7 bar. */
  phases: readonly number[];
}

export interface Banner {
  /** "IV ♣ · The Ambush" (suit glyphs are drawn as pixel pips). */
  readonly text: string;
  /** A small line under it (the biome's name). */
  readonly sub?: string;
  readonly id: number;
}

export interface Toast {
  readonly text: string;
  readonly id: number;
}

/** What a floater says, which picks its colour: "+5" heal, "+9" gold, "CRIT", "-1" hurt. */
export type FloaterKind = 'heal' | 'gold' | 'crit' | 'hurt';

/** A "+5" or "CRIT" pop at a grid position (640×360 px). */
export interface Floater {
  readonly text: string;
  readonly kind: FloaterKind;
  readonly x: number;
  readonly y: number;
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
  /** Abandon the run (counts as a death; DESIGN_BIBLE §4.1). */
  abandon(): void;
  /** Leave the run summary (→ gather → table). */
  continue(): void;
  toggleStatus(): void;
  /** Open the settings panel (from pause). */
  openSettings(): void;
  setSettings(partial: Partial<Settings>): void;
  buy(id: string): void;
  /** Take card `index` of the open `reward` overlay (the exit gate's reward). */
  takeReward(index: number): void;
  /** Close the open overlay (settings returns to pause). */
  closeOverlay(): void;
}

const noop = (): void => {};

export const actions: UiActions = {
  riffle: noop, wash: noop, gather: noop, draw: noop, pause: noop, resume: noop, abandon: noop,
  continue: noop, toggleStatus: noop, openSettings: noop, setSettings: noop, buy: noop, takeReward: noop, closeOverlay: noop,
};

const UNCLAIMED: AbilitySlot = { state: 'unclaimed', cooldown: 0, secs: 0 };

export function blankHud(): HudState {
  return {
    hearts: 10, maxHearts: 10, gold: 0, gems: 0, card: null, voidIndex: null, n: 0, tier: 1, potions: 0, deathDefiance: false,
    weapon: 'edge', boons: [], cooldowns: { q: UNCLAIMED, e: UNCLAIMED, r: UNCLAIMED }, special: UNCLAIMED, objective: null, sealArrow: null,
    rage: 0, unleash: null,
  };
}

/** DESIGN_BIBLE §17.3 defaults. */
export const DEFAULT_SETTINGS: Settings = { master: 0.8, music: 0.7, sfx: 0.8, shake: 1, reducedMotion: false, fullscreen: false, hair: false };

export const store = {
  flow: signal<FlowState>('BOOT'),
  prompt: signal<PromptState | null>(null),
  /** The HUD; null hides it (the table, menus between runs). */
  hud: signal<HudState | null>(null),
  bossBar: signal<BossBarState | null>(null),
  banner: signal<Banner | null>(null),
  toasts: signal<readonly Toast[]>([]),
  floaters: signal<readonly Floater[]>([]),
  /** The one open overlay (`src/ui/registry.ts` ids and data types), or null. */
  overlay: signal<{ id: string; data?: unknown } | null>(null),
  settings: signal<Settings>({ ...DEFAULT_SETTINGS }),
  /** True while the level sim is paused (pause menu, settings, run status). The loop checks it. */
  paused: signal<boolean>(false),
  /** The debug overlay (`?debug`, or F3 in dev): null when hidden. */
  debug: signal<{ tick: number; tps: number; fps: number; mode: string; scale: number; note: string } | null>(null),
};

// ── Notify helpers (the game calls these; each message removes itself) ─────────────────────────────────────

let nextId = 1;

/** The level banner (DESIGN_BIBLE §17.2): 1.5 s by default. */
export function showBanner(text: string, sub?: string, ms = 1500): void {
  const b: Banner = { text, ...(sub ? { sub } : {}), id: nextId++ };
  store.banner.value = b;
  setTimeout(() => {
    if (store.banner.value?.id === b.id) store.banner.value = null;
  }, ms);
}

/** A toast (2 s; at most 3 on screen, oldest dropped). */
export function toast(text: string, ms = 2000): void {
  const t: Toast = { text, id: nextId++ };
  store.toasts.value = [...store.toasts.value.slice(-2), t];
  setTimeout(() => {
    store.toasts.value = store.toasts.value.filter((x) => x.id !== t.id);
  }, ms);
}

/** A floater at a grid position (0.8 s). */
export function floater(kind: FloaterKind, text: string, x: number, y: number, ms = 800): void {
  const f: Floater = { kind, text, x: Math.round(x), y: Math.round(y), id: nextId++ };
  store.floaters.value = [...store.floaters.value.slice(-11), f];
  setTimeout(() => {
    store.floaters.value = store.floaters.value.filter((x) => x.id !== f.id);
  }, ms);
}
