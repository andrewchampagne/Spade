/**
 * Input (ported from the demo; ARCHITECTURE §3): keys and mouse map to actions (DESIGN_BIBLE §2.2), queued
 * and consumed once per sim tick, so a press and release inside one tick still registers as `pressed`.
 * The pointer is reported in 640×360 grid pixels (Zeus aims at it).
 */
import { GRID_H, GRID_W } from './scaler.ts';

export type Action =
  | 'left' | 'right' | 'up' | 'down'
  | 'jump' | 'attack' | 'dash'
  | 'abilityQ' | 'abilityE' | 'abilityR'
  | 'special'
  | 'unleash'
  | 'potion'
  | 'interact' | 'status' | 'pause' | 'skip';

export const ACTIONS: readonly Action[] = [
  'left', 'right', 'up', 'down', 'jump', 'attack', 'dash', 'abilityQ', 'abilityE', 'abilityR',
  'special', 'unleash', 'potion', 'interact', 'status', 'pause', 'skip',
];

/** Default bindings (DESIGN_BIBLE §2.2): KeyboardEvent.code values, plus 'Mouse0' / 'Mouse2'. */
export const DEFAULT_BINDINGS: Record<Action, string[]> = {
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  jump: ['Space'],
  attack: ['Mouse0', 'KeyJ'],
  dash: ['ShiftLeft', 'ShiftRight', 'KeyK'],
  abilityQ: ['KeyQ'],
  abilityE: ['KeyE'],
  abilityR: ['KeyR'],
  special: ['KeyL', 'Mouse2'],
  // The void bar (the user, 2026-12-11: "press a activatable button (x) to unleash it").
  unleash: ['KeyX'],
  potion: ['Digit1'],
  interact: ['KeyF'],
  status: ['Tab'],
  pause: ['Escape'],
  skip: ['Space'],
};

export interface ActionFrame {
  held: boolean;
  pressed: boolean;
  released: boolean;
}

export interface InputSnapshot {
  actions: Record<Action, ActionFrame>;
  /** Pointer in 640×360 grid pixels. */
  pointerX: number;
  pointerY: number;
}

interface QueuedEvent {
  code: string;
  down: boolean;
  t: number;
}

export function blankFrame(): Record<Action, ActionFrame> {
  const out = {} as Record<Action, ActionFrame>;
  for (const a of ACTIONS) out[a] = { held: false, pressed: false, released: false };
  return out;
}

export class Input {
  private bindings: Record<Action, string[]> = structuredClone(DEFAULT_BINDINGS);
  private codeToActions = new Map<string, Action[]>();
  private readonly queue: QueuedEvent[] = [];
  private readonly codesDown = new Set<string>();
  readonly snapshot: InputSnapshot = { actions: blankFrame(), pointerX: 0, pointerY: 0 };
  /** Scripted input (debug API / replays) replaces device input when set. */
  override: Partial<Record<Action, boolean>> | null = null;
  private overridePrev: Partial<Record<Action, boolean>> = {};
  enabled = true;
  private listeners: Array<() => void> = [];

  constructor() {
    this.rebuild();
  }

  setBindings(b: Partial<Record<Action, string[]>>): void {
    this.bindings = { ...structuredClone(DEFAULT_BINDINGS), ...b };
    this.rebuild();
  }

  getBindings(): Record<Action, string[]> {
    return structuredClone(this.bindings);
  }

  private rebuild(): void {
    this.codeToActions.clear();
    for (const a of ACTIONS) {
      for (const code of this.bindings[a]) {
        const list = this.codeToActions.get(code) ?? [];
        list.push(a);
        this.codeToActions.set(code, list);
      }
    }
  }

  attach(target: HTMLElement): void {
    const kd = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (this.codeToActions.has(e.code)) {
        if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
        this.push(e.code, true, e.timeStamp);
      }
    };
    const ku = (e: KeyboardEvent) => this.push(e.code, false, e.timeStamp);
    const md = (e: MouseEvent) => {
      if (e.button === 0 || e.button === 2) this.push(`Mouse${e.button}`, true, e.timeStamp);
    };
    const mu = (e: MouseEvent) => this.push(`Mouse${e.button}`, false, e.timeStamp);
    const mm = (e: PointerEvent) => {
      const r = target.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      this.snapshot.pointerX = ((e.clientX - r.left) * GRID_W) / r.width;
      this.snapshot.pointerY = ((e.clientY - r.top) * GRID_H) / r.height;
    };
    const cm = (e: Event) => e.preventDefault();
    const blur = () => {
      for (const c of [...this.codesDown]) this.push(c, false, performance.now());
    };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    target.addEventListener('mousedown', md);
    window.addEventListener('mouseup', mu);
    window.addEventListener('pointermove', mm);
    target.addEventListener('contextmenu', cm);
    window.addEventListener('blur', blur);
    this.listeners.push(
      () => window.removeEventListener('keydown', kd),
      () => window.removeEventListener('keyup', ku),
      () => target.removeEventListener('mousedown', md),
      () => window.removeEventListener('mouseup', mu),
      () => window.removeEventListener('pointermove', mm),
      () => target.removeEventListener('contextmenu', cm),
      () => window.removeEventListener('blur', blur),
    );
  }

  detach(): void {
    for (const off of this.listeners) off();
    this.listeners = [];
  }

  private push(code: string, down: boolean, t: number): void {
    if (down) this.codesDown.add(code);
    else this.codesDown.delete(code);
    this.queue.push({ code, down, t });
  }

  /** Consume queued events into this tick's snapshot. Call exactly once per sim tick. */
  sample(): InputSnapshot {
    const acts = this.snapshot.actions;
    for (const a of ACTIONS) {
      acts[a].pressed = false;
      acts[a].released = false;
    }
    if (this.override) {
      for (const a of ACTIONS) {
        const now = !!this.override[a];
        const prev = !!this.overridePrev[a];
        acts[a].held = now;
        acts[a].pressed = now && !prev;
        acts[a].released = !now && prev;
      }
      this.overridePrev = { ...this.override };
      this.queue.length = 0;
      return this.snapshot;
    }
    // scripted input is off: forget it, so the next scripted press is a fresh edge (not a held key)
    this.overridePrev = {};
    for (const ev of this.queue) {
      const list = this.codeToActions.get(ev.code);
      if (!list || !this.enabled) continue;
      for (const a of list) {
        if (ev.down) {
          if (!acts[a].held) acts[a].pressed = true;
          acts[a].held = true;
        } else {
          // Still held through another bound key?
          const still = this.bindings[a].some((c) => this.codesDown.has(c));
          if (!still) {
            if (acts[a].held) acts[a].released = true;
            acts[a].held = false;
          }
        }
      }
    }
    this.queue.length = 0;
    return this.snapshot;
  }

  /** Human-readable key for prompts ("F", "Space", "LMB"). */
  label(a: Action): string {
    const code = this.bindings[a][0] ?? '';
    if (code === 'Mouse0') return 'LMB';
    if (code === 'Mouse2') return 'RMB';
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    if (code.startsWith('Shift')) return 'Shift';
    if (code.startsWith('Arrow')) return code.slice(5);
    if (code === 'Escape') return 'Esc';
    return code;
  }
}

