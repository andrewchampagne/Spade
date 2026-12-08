/**
 * The gamepad bridge (P3-PX-T04): a standard-mapping controller plays SPADE by pressing the keyboard's keys, so every
 * reader (Input's actions, the table's R/W/G/D, the menus' arrows and Enter) works unchanged. Polled once a tick; a
 * button's press sends `keydown` with the code its context maps it to, and its release sends `keyup` for that same
 * code (a context change never swaps a held key). Codes are counted, so the D-pad and the stick share the arrows.
 * Arrows auto-repeat (`repeat: true`, which Input and the table ignore and the menus scroll on). One pad drives at a
 * time: the last one touched. Rumble goes only to that pad, and only while it is the device in use.
 *
 * Level: stick/D-pad move, A jump, X attack, B or RT dash, Y interact, LB/RB/LT abilities Q/E/R, left stick click the
 * potion, right stick click the weapon's special, Start pause, View status. Table: A draw, X riffle, Y wash, B gather, RT hold to hurry. Menus: A Enter,
 * B back (Esc).
 */
import type { RumblePad } from './haptics.ts';

export type PadContext = 'level' | 'table' | 'menu';

/** The parts of a `Gamepad` the bridge reads (a real one fits; tests pass fakes). */
export interface PadLike extends RumblePad {
  readonly index: number;
  readonly mapping: string;
  readonly connected?: boolean;
  readonly buttons: readonly { readonly pressed: boolean; readonly value: number }[];
  readonly axes: readonly number[];
}

/** Standard-mapping button indices (W3C Gamepad §"Remapping"). */
export const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 } as const;
/** The left stick as four virtual buttons. */
const STICK = { LEFT: 100, RIGHT: 101, UP: 102, DOWN: 103 } as const;

const ARROWS: Readonly<Record<number, string>> = {
  [BTN.UP]: 'ArrowUp', [BTN.DOWN]: 'ArrowDown', [BTN.LEFT]: 'ArrowLeft', [BTN.RIGHT]: 'ArrowRight',
  [STICK.UP]: 'ArrowUp', [STICK.DOWN]: 'ArrowDown', [STICK.LEFT]: 'ArrowLeft', [STICK.RIGHT]: 'ArrowRight',
};

export const PAD_MAPS: Readonly<Record<PadContext, Readonly<Record<number, string>>>> = {
  level: {
    ...ARROWS,
    [BTN.A]: 'Space', [BTN.X]: 'KeyJ', [BTN.B]: 'KeyK', [BTN.RT]: 'KeyK', [BTN.Y]: 'KeyF',
    [BTN.LB]: 'KeyQ', [BTN.RB]: 'KeyE', [BTN.LT]: 'KeyR', [BTN.L3]: 'Digit1', [BTN.R3]: 'KeyL',
    [BTN.START]: 'Escape', [BTN.VIEW]: 'Tab',
  },
  table: {
    ...ARROWS,
    [BTN.A]: 'KeyD', [BTN.X]: 'KeyR', [BTN.Y]: 'KeyW', [BTN.B]: 'KeyG', [BTN.RT]: 'Space',
    [BTN.START]: 'Escape', [BTN.VIEW]: 'Tab',
  },
  menu: {
    ...ARROWS,
    [BTN.A]: 'Enter', [BTN.B]: 'Escape', [BTN.START]: 'Escape', [BTN.VIEW]: 'Tab',
  },
};

const KEY_OF: Readonly<Record<string, string>> = { Space: ' ', Enter: 'Enter', Escape: 'Escape', Tab: 'Tab', Digit1: '1' };
const keyOf = (code: string): string => KEY_OF[code] ?? (code.startsWith('Key') ? code.slice(3).toLowerCase() : code);

export const PAD = {
  /** The stick presses a direction past `on` and lets go under `off`. */
  stickOn: 0.5,
  stickOff: 0.3,
  /** Analog triggers likewise. */
  triggerOn: 0.4,
  triggerOff: 0.2,
  /** Arrow auto-repeat (ms). */
  repeatDelay: 380,
  repeatEvery: 110,
} as const;

export interface BridgeOpts {
  /** Where the presses go (the level, the table or an open menu). */
  context: () => PadContext;
  /** The pads (default `navigator.getGamepads()`). */
  pads?: () => readonly (PadLike | null)[];
  /** Sends a key event (default: a synthetic KeyboardEvent on window). */
  emit?: (type: 'keydown' | 'keyup', code: string, repeat: boolean) => void;
}

const defaultPads = (): readonly (PadLike | null)[] =>
  typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];

const defaultEmit = (type: 'keydown' | 'keyup', code: string, repeat: boolean): void => {
  window.dispatchEvent(new KeyboardEvent(type, { code, key: keyOf(code), repeat, bubbles: true, cancelable: true }));
};

export class GamepadBridge {
  private readonly pads: () => readonly (PadLike | null)[];
  private readonly emit: (type: 'keydown' | 'keyup', code: string, repeat: boolean) => void;
  private active: number | null = null;
  /** Held virtual buttons → the code their press sent. */
  private readonly held = new Map<number, string>();
  /** Codes down → how many buttons hold them. */
  private readonly counts = new Map<string, number>();
  private readonly repeatAt = new Map<string, number>();
  private padAt = -Infinity;
  private keysAt = -Infinity;
  private offs: (() => void)[] = [];

  constructor(private readonly opts: BridgeOpts) {
    this.pads = opts.pads ?? defaultPads;
    this.emit = opts.emit ?? defaultEmit;
  }

  /** Real keyboard or mouse use makes the keyboard the device in use (no rumble); a blur lets every key go. */
  attach(): void {
    const used = (e: Event): void => {
      if (e.isTrusted) this.keyboardUsed(performance.now());
    };
    const blur = (): void => this.releaseAll();
    window.addEventListener('keydown', used, true);
    window.addEventListener('mousedown', used, true);
    window.addEventListener('blur', blur);
    this.offs.push(
      () => window.removeEventListener('keydown', used, true),
      () => window.removeEventListener('mousedown', used, true),
      () => window.removeEventListener('blur', blur),
    );
  }

  detach(): void {
    for (const off of this.offs) off();
    this.offs = [];
    this.releaseAll();
  }

  keyboardUsed(now: number): void {
    this.keysAt = now;
  }

  /** The pad in use, for rumble (none while the keyboard was used last). */
  rumblePads(): readonly RumblePad[] {
    if (this.active === null || this.keysAt > this.padAt) return [];
    const p = this.pads()[this.active];
    return p ? [p] : [];
  }

  get usingPad(): boolean {
    return this.active !== null && this.padAt >= this.keysAt;
  }

  /** Once a tick (`now` ms): reads the pads and turns edges into key events. */
  poll(now: number): void {
    const list = this.pads();
    // The last pad touched drives; switching lets the old one's keys go.
    for (const p of list) {
      if (!p || p.mapping !== 'standard' || p.connected === false || p.index === this.active) continue;
      if (this.touched(p)) {
        this.releaseAll();
        this.active = p.index;
        break;
      }
    }
    if (this.active === null) return;
    const pad = list[this.active];
    if (!pad || pad.connected === false) {
      this.releaseAll();
      this.active = null;
      return;
    }
    const down = this.read(pad);
    if (down.size) this.padAt = now;
    for (const [b, code] of [...this.held]) if (!down.has(b)) this.release(b, code);
    const map = PAD_MAPS[this.opts.context()];
    for (const b of down) {
      if (this.held.has(b)) continue;
      const code = map[b];
      if (!code) continue;
      this.held.set(b, code);
      this.press(code, now);
    }
    // Arrow auto-repeat.
    for (const [code, at] of this.repeatAt) {
      if (now < at) continue;
      this.emit('keydown', code, true);
      this.repeatAt.set(code, now + PAD.repeatEvery);
    }
  }

  /** Every held key goes up (blur, a pad switch or unplugged). */
  releaseAll(): void {
    for (const [b, code] of [...this.held]) this.release(b, code);
  }

  private press(code: string, now: number): void {
    const n = this.counts.get(code) ?? 0;
    this.counts.set(code, n + 1);
    if (n > 0) return;
    this.emit('keydown', code, false);
    if (code.startsWith('Arrow')) this.repeatAt.set(code, now + PAD.repeatDelay);
  }

  private release(b: number, code: string): void {
    this.held.delete(b);
    const n = (this.counts.get(code) ?? 1) - 1;
    if (n > 0) {
      this.counts.set(code, n);
      return;
    }
    this.counts.delete(code);
    this.repeatAt.delete(code);
    this.emit('keyup', code, false);
  }

  private touched(p: PadLike): boolean {
    return p.buttons.some((b) => b.pressed || b.value > PAD.triggerOn) || p.axes.some((a, i) => i < 2 && Math.abs(a) > PAD.stickOn);
  }

  /** The virtual buttons down now, with hysteresis on the stick and the triggers. */
  private read(p: PadLike): Set<number> {
    const out = new Set<number>();
    p.buttons.forEach((btn, i) => {
      if (i === BTN.LT || i === BTN.RT) {
        if (btn.value > (this.held.has(i) ? PAD.triggerOff : PAD.triggerOn) || (btn.pressed && btn.value === 0)) out.add(i);
      } else if (btn.pressed) out.add(i);
    });
    const x = p.axes[0] ?? 0;
    const y = p.axes[1] ?? 0;
    const dir = (v: number, b: number): void => {
      if (v > (this.held.has(b) ? PAD.stickOff : PAD.stickOn)) out.add(b);
    };
    dir(-x, STICK.LEFT);
    dir(x, STICK.RIGHT);
    dir(-y, STICK.UP);
    dir(y, STICK.DOWN);
    return out;
  }
}
