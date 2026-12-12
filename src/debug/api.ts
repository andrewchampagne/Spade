/**
 * `window.__SPADE__` (ARCHITECTURE §10): dev or `?debug`. Playwright drives e2e runs through it.
 * P2-T01 ships the skeleton; each later task fills its entries in (`stub` names the task that does).
 */
import { audio } from '../audio/api.ts';
import { audioCatalog } from '../audio/engine.ts';
import type { Action } from '../core/input.ts';
import type { Flags } from './flags.ts';

export interface SpadeDebugApi {
  /** A plain snapshot of the game for tests and the console. */
  state(): unknown;
  clearLevel(): void;
  giveBoon(id: string): void;
  /** P2-T10: Excommunicate now (`secs`, default 8): the boon sealed, or null. */
  excommunicate(secs?: number): string | null;
  setWeapon(id: string): void;
  teleport(x: number, y: number): void;
  god(on: boolean): void;
  gold(n: number): void;
  hearts(n: number): void;
  killAll(): void;
  /** Nil takes a fatal hit (god mode off): the DEATH flow (P2-T12). */
  kill(): void;
  /** Jumps straight into a card's level, like `?card` (P2-T12). */
  goto(cardId: string): void;
  seed(): number;
  /** Pauses the fixed loop (rendering continues, VFX stop); `step(n)` still advances. For frame-exact snaps (P2-T06). */
  freeze?(on: boolean): void;
  /** Drops a training dummy `dx` tiles (default 2) in front of Nil, standing at his feet (P2-T06). */
  dummy?(dx?: number): void;
  /** Spawns an enemy or boss by id `dx` tiles (default 4) in front of Nil, at his feet; returns its uid (P2-T07). */
  spawn?(id: string, dx?: number): number | null;
  /** The God's Flip on Nil and every actor (P2-T08); `flip()` toggles. */
  flip?(on?: boolean): void;
  /** Breaks seal `i` (index into the level's seals; nests and carried seals too) as a hit would (P2-T08). */
  breakSeal?(i: number): void;
  /** P3-PX: plays VFX `id` at Nil + (dx, dy) tiles (default 2, −1) with `dir` (default his facing): effect review. Returns its screen position (grid px). */
  vfx?(id: string, dx?: number, dy?: number, dir?: number): { x: number; y: number } | null;
  /** The void bar (2026-12-11): sets it to `v` (0–1, default 1: full, so X unleashes it); returns the bar. */
  rage?(v?: number): number;
  /** The objective kit's state: seals (kind, live cell, standing), the locked arena, the threat (P2-T08). */
  objectives?(): unknown;
  /** Advance exactly n sim ticks (works while paused). */
  step(n: number): void;
  /** Scripted input (held actions) replacing the devices; null hands control back. Playwright drives play with it. */
  input(actions: Partial<Record<Action, boolean>> | null): void;
  /** Audition a cue by id (unlocks audio first; P2-T14). */
  play(id: string): void;
  /** Start a song (null stops it); `combat` sets its combat layer (P2-T14). */
  music(id: string | null, combat?: boolean): void;
  /** Registered cue and song ids, and what plays now (P2-T14). */
  cues(): ReturnType<typeof audioCatalog>;
  /** Resolves when boot has finished. */
  ready: Promise<void>;
  /** The parsed URL flags. */
  flags: Flags;
  /** The table (P2-T11): the prompt's actions, and `drawTop` drags the top card off once the draw is armed. */
  table?: {
    riffle(): void;
    wash(): void;
    gather(): void;
    draw(): void;
    drawTop(): string | null;
    /** Moves a card to the top of the deck (sim and table) while it is squared; for snaps and e2e. */
    putOnTop(id: string): boolean;
    /** Keeps only the top `keep` cards of the draw pile (reach the Void hand fast; e2e and snaps). */
    thin(keep: number): void;
  };
}

declare global {
  interface Window {
    __SPADE__?: SpadeDebugApi;
  }
}

const stub = (name: string, task: string) => (): void => console.warn(`[__SPADE__] ${name}() arrives in ${task}`);

export function installDebugApi(flags: Flags): { api: SpadeDebugApi; resolveReady: () => void } {
  let resolveReady = (): void => {};
  const ready = new Promise<void>((r) => (resolveReady = r));
  const api: SpadeDebugApi = {
    state: () => ({}),
    clearLevel: stub('clearLevel', 'P2-T08'),
    giveBoon: stub('giveBoon', 'P2-T10'),
    excommunicate: () => null,
    setWeapon: stub('setWeapon', 'P2-T06'),
    teleport: stub('teleport', 'P2-T04'),
    god: stub('god', 'P2-T05'),
    gold: stub('gold', 'P2-T02'),
    hearts: stub('hearts', 'P2-T05'),
    killAll: stub('killAll', 'P2-T07'),
    kill: stub('kill', 'P2-T12'),
    goto: stub('goto', 'P2-T12'),
    seed: () => 0,
    step: stub('step', 'P2-T01'),
    input: stub('input', 'P2-T04'),
    play: (id) => {
      audio.unlock();
      audio.play(id);
    },
    music: (id, combat) => {
      audio.unlock();
      audio.music(id);
      if (combat !== undefined) audio.layer('combat', combat);
    },
    cues: () => audioCatalog(),
    ready,
    flags,
  };
  if (import.meta.env.DEV || flags.debug) window.__SPADE__ = api;
  return { api, resolveReady };
}
