/**
 * The table's lower-third prompt (DESIGN_BIBLE §4.3, §17.1; ARCHITECTURE §13: the demo's TablePrompt in pixel
 * fonts). The caption sits on the demo's one bold motif, the **ink brush-sweep** (0.55 s), then a **gilt hairline**
 * draws in under it (0.3 s); a sub-caption; buttons are small cards with key caps. Everything is on the 640×360
 * grid: the brush and the hairline are 1× pixel art (dithered, 1-bit alpha) revealed in whole-pixel steps, and the
 * fonts render at native sizes (or whole multiples) inside the integer-scaled UI root. Honours reduced motion.
 * Reads `store` only; buttons call `actions` (non-focusable divs, so Space stays the game's).
 */
import './tablePrompt.css';
import { actions, store, type PromptButton } from './store.ts';

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** The brush's and the hairline's size in grid px (fixed: no runtime scaling of pixel art). */
export const BRUSH = { w: 248, h: 32 } as const;
export const RULE = { w: 168, h: 1 } as const;
const INK = [5, 3, 8] as const; // the room's black, #050308
const GILT = [0xc9, 0xa3, 0x52] as const;
const GILT_DARK = [0x7a, 0x5a, 0x24] as const;

/** A tiny deterministic hash (presentation only). */
function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function toUrl(w: number, h: number, paint: (d: Uint8ClampedArray) => void): string {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const img = g.createImageData(w, h);
  paint(img.data);
  g.putImageData(img, 0, 0);
  return c.toDataURL();
}

let brushUrl: string | null = null;
let ruleUrl: string | null = null;

/**
 * The ink brush: a horizontal stroke, heavy where it starts on the left and dragging out into bristle streaks on
 * the right, its body ordered-dithered so a little of the table shows through, its edges feathered by the dither.
 */
function brush(): string {
  return (brushUrl ??= toUrl(BRUSH.w, BRUSH.h, (d) => {
    const { w, h } = BRUSH;
    const cy = (h - 1) / 2;
    for (let y = 0; y < h; y++) {
      // Each row is a bristle: its own start, its own trailing end, its own load of ink.
      const start = 6 + hash(y) * 14;
      const end = w - 4 - hash(y + 40) * hash(y + 80) * 70;
      const load = 0.82 + 0.18 * hash(y + 120);
      const ny = Math.abs(y - cy) / (h / 2);
      const vy = ny < 0.5 ? 1 : Math.max(0, 1 - (ny - 0.5) / 0.4);
      for (let x = 0; x < w; x++) {
        const inL = Math.min(1, Math.max(0, (x - start) / 10));
        const inR = Math.min(1, Math.max(0, (end - x) / 34));
        const k = vy * vy * inL * inR * load * 0.93;
        if (k * 16 <= BAYER4[(y & 3) * 4 + (x & 3)]! + 0.5) continue;
        const i = (y * w + x) * 4;
        d[i] = INK[0];
        d[i + 1] = INK[1];
        d[i + 2] = INK[2];
        d[i + 3] = 255;
      }
    }
  }));
}

/** The gilt hairline: solid in the middle, dithered out to gilt-dark tips. */
function rule(): string {
  return (ruleUrl ??= toUrl(RULE.w, RULE.h, (d) => {
    const { w } = RULE;
    for (let x = 0; x < w; x++) {
      const t = Math.abs(x - (w - 1) / 2) / (w / 2);
      let c: readonly number[] | null = t < 0.55 ? GILT : t < 0.8 ? (x % 2 === 0 ? GILT : GILT_DARK) : t < 0.95 ? (x % 2 === 0 ? GILT_DARK : null) : null;
      if (t >= 0.8 && t < 0.95 && x % 4 === 2) c = null;
      if (!c) continue;
      d[x * 4] = c[0]!;
      d[x * 4 + 1] = c[1]!;
      d[x * 4 + 2] = c[2]!;
      d[x * 4 + 3] = 255;
    }
  }));
}

function CardButton({ b }: { b: PromptButton }) {
  return (
    <div class="tp-btn" onPointerDown={() => (actions[b.action] as () => void)()}>
      <span class="tp-btn-label">{b.label}</span>
      {b.key ? <span class="tp-key">{b.key}</span> : null}
    </div>
  );
}

export function TablePrompt() {
  const p = store.prompt.value;
  if (!p) return null;
  const still = store.settings.value.reducedMotion;
  return (
    <div class={still ? 'tp tp-still' : 'tp'} key={`${p.caption}|${p.sub ?? ''}`}>
      {p.caption ? (
        <div class="tp-cap">
          <img class="tp-brush" src={brush()} width={BRUSH.w} height={BRUSH.h} alt="" />
          <div class="tp-caption">{p.caption}</div>
          <img class="tp-rule" src={rule()} width={RULE.w} height={RULE.h} alt="" />
        </div>
      ) : null}
      {p.sub ? <div class="tp-sub">{p.sub}</div> : null}
      {p.buttons.length ? (
        <div class="tp-buttons">
          {p.buttons.map((b) => (
            <CardButton key={b.label} b={b} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
