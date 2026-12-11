/**
 * Menu glue (DESIGN_BIBLE §17.3; ARCHITECTURE §4.4): the UI's `actions` for pause (Esc), settings, the run
 * status (Tab), abandon and the run summary, plus the builders for the `status` and `summary` overlay data.
 * Pausing sets `store.paused`; the loop skips the level sim while it is true.
 */
import { audio } from '../audio/api.ts';
import type { InputSnapshot } from '../core/input.ts';
import type { CardId, RunState, Settings, WeaponId } from '../schema/index.ts';
import { BOON_TRACKS, boon, boonLevel, boonValue } from '../sim/boons.ts';
import { cardLabel, parseCard } from '../sim/cards.ts';
import type { LevelSim } from '../sim/level/sim.ts';
import { tier } from '../sim/run.ts';
import { TICK_HZ } from '../sim/tuning.ts';
import type { PauseData } from '../ui/plain.tsx';
import type { StatusData, SummaryData } from '../ui/registry.ts';
import { actions, store } from '../ui/store.ts';
import type { Flow } from './flow.ts';
import { hudFromRun } from './hud.ts';

/** Weapon names (DESIGN_BIBLE §0, §7.2). */
export const WEAPON_NAMES: Readonly<Record<WeaponId, string>> = {
  edge: 'The Edge', hammer: 'Lantern Hammer', shotgun: 'Diamondback Shotgun', staff: 'Heartwood Staff', cards: 'Razor Deck',
};

const EPITAPHS_LOST: readonly string[] = [
  'The deck remembers every hand.',
  'Blank cards make no promises.',
  'The candle gutters. The table waits.',
  'Shuffle well. The house is patient.',
  'A hand folded, not forgotten.',
  'The Dealer counts in silence.',
  'Ink dries; the game goes on.',
];
const EPITAPHS_WON: readonly string[] = ['A blank card, written at last.', 'The house is quiet tonight.'];

/** The `status` overlay's data (never the hidden order). */
export function buildStatus(run: RunState, sim: LevelSim | null): StatusData {
  const hud = hudFromRun(run, sim);
  // The Q/E actives sit wherever the run claimed them (any of the five can be in either slot); Ra is always R.
  const slotOf = (id: string): 'q' | 'e' | 'r' | undefined => (id === 'ra' ? 'r' : run.slots.q === id ? 'q' : run.slots.e === id ? 'e' : undefined);
  return {
    cardsLeft: run.deck.draw.length,
    card: hud.card,
    n: run.n,
    tier: tier(run) + 1,
    gold: run.gold,
    hearts: run.hearts,
    maxHearts: run.maxHearts,
    potions: run.potions,
    deathDefiance: run.deathDefiance,
    weapon: run.weapon,
    weaponName: WEAPON_NAMES[run.weapon],
    boons: run.boons.map((id) => {
      const def = boon(id);
      const k = slotOf(id);
      const s = k ? hud.cooldowns[k] : null;
      const state = !s ? '' : s.state === 'cooling' ? `${s.secs} s` : s.state;
      // An upgraded boon (the ♦ reward) names its level, and its rule ends on the number it has grown to.
      const lv = boonLevel(run, id);
      const t = BOON_TRACKS[id];
      const rule = lv > 1 && t ? `${def.rule} Lv ${lv}: ${t.stat} ${t.show(boonValue(run, id))}.` : def.rule;
      return { id, name: lv > 1 ? `${def.name} Lv ${lv}` : def.name, rule, state };
    }),
    // Norns' moved cards are not kept on the run yet (P2-T10 records them); the panel lists them once it does.
    norns: [],
  };
}

export interface SummaryOpts {
  readonly won: boolean;
  /** "Felled by the Lantern Monk on IV ♣"; defaults from the card. */
  readonly cause?: string;
  /** Ticks of the level being played that `run.stats.ticks` does not hold yet. */
  readonly levelTicks?: number;
}

/** The `summary` overlay's data: real run stats (DESIGN_BIBLE §17.3). The epitaph is picked by the seed. */
export function buildSummary(run: RunState, opts: SummaryOpts): SummaryData {
  const card = run.deck.current;
  const cleared = run.deck.discard.filter((c) => c !== 'RULES');
  const where = card ? ` on ${cardLabel(card)}` : '';
  const lines = opts.won ? EPITAPHS_WON : EPITAPHS_LOST;
  return {
    won: opts.won,
    n: run.n,
    voidCleared: opts.won ? 4 : run.voidOrder.length ? run.voidIndex : 0,
    cleared,
    boons: [...run.boons],
    gold: run.gold,
    goldEarned: run.stats.goldEarned,
    ...(run.gems ? { gems: run.gems } : {}),
    kills: run.stats.kills,
    seconds: Math.floor((run.stats.ticks + (opts.levelTicks ?? 0)) / TICK_HZ),
    seed: run.seed,
    cause: opts.cause ?? (opts.won ? 'The God of Spades is beaten.' : `Fell${where}`),
    epitaph: lines[run.seed % lines.length]!,
  };
}

export interface MenuHooks {
  readonly flow: Flow;
  run(): RunState | null;
  sim(): LevelSim | null;
  /** The level being played, for the pause line ("IV ♣ · The Ambush"). */
  levelName(): string;
  /** True while Esc may pause (a level is being played). */
  canPause(): boolean;
  /** Leaves the summary for the table (P2-T12 adds the gather). */
  toTable(): void;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** Applies settings: the store, the audio buses, fullscreen. */
export function applySettings(partial: Partial<Settings>): void {
  const prev = store.settings.value;
  const next: Settings = { ...prev, ...partial };
  for (const k of ['master', 'music', 'sfx', 'shake'] as const) next[k] = clamp01(next[k]);
  store.settings.value = next;
  audio.setVolumes({ master: next.master, music: next.music, sfx: next.sfx });
  if (next.fullscreen !== prev.fullscreen && typeof document !== 'undefined') {
    // Needs the user's gesture: the settings click or key press that called this.
    if (next.fullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    if (!next.fullscreen && document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  }
}

/** Installs the menu actions; returns the per-tick key handler (Esc, Tab). */
export function installMenus(h: MenuHooks): { input(snap: InputSnapshot): void } {
  const open = (id: string, data?: unknown): void => {
    store.overlay.value = data === undefined ? { id } : { id, data };
  };
  const pauseData = (): PauseData => {
    const run = h.run();
    const card = h.sim()?.level.card.id ?? run?.deck.current ?? null;
    const name = h.levelName();
    return {
      ...(card ? { line: name ? `${cardLabel(card)} · ${name}` : cardLabel(card) } : {}),
      ...(run ? { seed: run.seed } : {}),
    };
  };

  // P2-T08: the shop tooltip is a passive overlay; pause and status may replace it (it returns after).
  const blocking = (): boolean => !!store.overlay.value && store.overlay.value.id !== 'shop.tooltip';
  actions.pause = () => {
    if (blocking() || !h.canPause()) return;
    store.paused.value = true;
    open('pause', pauseData());
    audio.play('ui.open');
  };
  actions.resume = () => {
    if (store.overlay.value?.id === 'summary') return;
    store.overlay.value = null;
    store.paused.value = false;
    audio.play('ui.close');
  };
  actions.openSettings = () => {
    open('settings');
    audio.play('ui.open');
  };
  actions.closeOverlay = () => {
    const id = store.overlay.value?.id;
    if (id === 'settings') {
      open('pause', pauseData());
      audio.play('ui.close');
    } else if (id === 'pause' || id === 'status') actions.resume();
    else if (id !== 'summary') store.overlay.value = null;
  };
  actions.toggleStatus = () => {
    const run = h.run();
    if (store.overlay.value?.id === 'status') return actions.resume();
    if (blocking() || !run || !h.canPause()) return;
    store.paused.value = true;
    open('status', buildStatus(run, h.sim()));
    audio.play('ui.open');
  };
  actions.setSettings = (partial) => applySettings(partial);
  actions.abandon = () => {
    const run = h.run();
    if (!run) return;
    const sim = h.sim();
    const card: CardId | null = sim?.level.card.id ?? run.deck.current;
    const name = h.levelName();
    const where = card ? ` on ${cardLabel(card)}${name && parseCard(card).kind === 'number' ? ` · ${name}` : ''}` : '';
    store.paused.value = true;
    open('summary', buildSummary(run, { won: false, cause: `Abandoned${where}`, levelTicks: sim?.state.tick ?? 0 }));
    h.flow.go('SUMMARY', true);
    audio.play('run.death-sting');
  };
  actions.continue = () => {
    if (store.overlay.value?.id !== 'summary') return;
    store.overlay.value = null;
    store.paused.value = false;
    audio.play('ui.click');
    h.toTable();
  };

  applySettings({});
  // The browser leaves fullscreen on its own (Esc, F11): keep the toggle honest.
  if (typeof document !== 'undefined') {
    document.addEventListener('fullscreenchange', () => {
      const on = !!document.fullscreenElement;
      if (store.settings.value.fullscreen !== on) store.settings.value = { ...store.settings.value, fullscreen: on };
    });
  }

  return {
    input(snap) {
      const o = store.overlay.value?.id === 'shop.tooltip' ? undefined : store.overlay.value?.id;
      if (snap.actions.pause.pressed) {
        // One key per tick: Esc wins over a Tab pressed in the same tick.
        if (o === 'settings' || o === 'pause' || o === 'status' || o === 'rules-face' || o === 'credits') actions.closeOverlay();
        else if (!o) actions.pause();
        return;
      }
      if (snap.actions.status.pressed && (!o || o === 'status')) actions.toggleStatus();
    },
  };
}
