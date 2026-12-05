/**
 * The UI kit (DESIGN_BIBLE §17.3; Phase 2 builds it, UIAUDIO polishes it): Panel, CardButton, KeyCap, Tooltip,
 * Bar, IconSlot, Toast, Banner, Floater, Prompt, Slider, Toggle, plus Icon and SuitText.
 *
 * Pixel rules (hard rule 3): everything is laid out in whole grid px inside the 640×360 root, which the scaler
 * scales by a whole number. Text uses the three pixel fonts at native sizes (Silkscreen 8/16, Jacquarda 13/26,
 * Pixelify Sans 11); the `#px-crisp` filter (`CrispDefs`) thresholds glyph edges so they stay hard at any scale.
 * Frames are 9-slices painted from icon grids; icons are `<img>`s with `image-rendering: pixelated`.
 */
import type { ComponentChildren, CSSProperties } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { audio } from '../audio/api.ts';
import { ICONS, iconUrl, paintGrid } from './icons.ts';
import './kit.css';

// ── Primitives ─────────────────────────────────────────────────────────────────────────────────────────────

/** The SVG filter every pixel-text container uses (mounted once by the root). */
export function CrispDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <filter id="px-crisp" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feComponentTransfer>
          <feFuncA type="discrete" tableValues="0 1" />
        </feComponentTransfer>
      </filter>
    </svg>
  );
}

/** A pixel icon at native size (or a whole multiple). */
export function Icon(props: { id: string; scale?: number; class?: string; title?: string }) {
  const g = ICONS[props.id];
  const s = props.scale ?? 1;
  return (
    <img
      class={`px ${props.class ?? ''}`}
      src={iconUrl(props.id)}
      width={(g?.w ?? 5) * s}
      height={(g?.h ?? 5) * s}
      draggable={false}
      alt=""
      title={props.title}
    />
  );
}

const SUIT_OF: Readonly<Record<string, string>> = { '♠': 'S', '♣': 'C', '♥': 'H', '♦': 'D' };

/** Text with the suit glyphs drawn as pixel pips (the fonts have none). `pip`: 5 for 8 px caps, 7 for titles. */
export function SuitText(props: { text: string; pip?: 5 | 7; scale?: number; gilt?: boolean }) {
  const parts = props.text.split(/([♠♣♥♦])/);
  const pip = props.pip ?? 5;
  return (
    <>
      {parts.map((p, i) => {
        const s = SUIT_OF[p];
        if (!s) return p;
        return <Icon key={i} id={`pip${pip}-${s}${props.gilt ? '-gilt' : ''}`} scale={props.scale ?? 1} class="pip" />;
      })}
    </>
  );
}

/** Plays a UI cue (silent until the audio engine lands). */
export function uiCue(id: 'hover' | 'click' | 'open' | 'close' | 'error' | 'toast'): void {
  audio.play(`ui.${id}`);
}

// ── 9-slices (painted once from grids) ─────────────────────────────────────────────────────────────────────

const PANEL_FRAME = paintFrame([
  '..GGGGGGG..',
  '.GkkkkkkkG.',
  'GkYgggggYkG',
  'Gkgqqqqqgkg',
  'Gkgqqqqqgkg',
  'Gkgqqqqqgkg',
  'Gkgqqqqqgkg',
  'Gkgqqqqqgkg',
  'GkYgggggYkg',
  '.gkkkkkkkg.',
  '..ggggggg..',
]);
const CARD_FRAME = paintFrame(['.ggg.', 'gpppg', 'gpppg', 'gpppg', '.ggg.']);
const CARD_FRAME_HOT = paintFrame(['.GGG.', 'GpppG', 'GpppG', 'GpppG', '.GGG.']);
const CHIP_FRAME = paintFrame(['.ggg.', 'gqqqg', 'gqqqg', 'gqqqg', '.ggg.']);
const CHIP_FRAME_GILT = paintFrame(['.GGG.', 'GqqqG', 'GqqqG', 'GqqqG', '.GGG.']);

function paintFrame(rows: string[]): string {
  if (typeof document === 'undefined') return '';
  return `url(${paintGrid({ w: rows[0]!.length, h: rows.length, rows })})`;
}

const frame = (img: string, slice: number): CSSProperties => ({
  borderStyle: 'solid',
  borderWidth: `${slice}px`,
  borderImageSource: img,
  borderImageSlice: `${slice} fill`,
  borderImageRepeat: 'stretch',
});

// ── Panel, Tooltip, chips ──────────────────────────────────────────────────────────────────────────────────

/** An ink panel with a gilt 9-slice frame. */
export function Panel(props: { children?: ComponentChildren; class?: string; style?: CSSProperties; title?: string }) {
  return (
    <div class={`panel ${props.class ?? ''}`} style={{ ...frame(PANEL_FRAME, 4), ...props.style }}>
      {props.title ? (
        <div class="panel-title f-title">
          <SuitText text={props.title} pip={7} />
        </div>
      ) : null}
      {props.children}
    </div>
  );
}

/** A small ink chip (objective, toasts); `gilt` for the bright frame. */
export function Chip(props: { children?: ComponentChildren; gilt?: boolean; class?: string; style?: CSSProperties }) {
  return (
    <div class={`chip ${props.class ?? ''}`} style={{ ...frame(props.gilt ? CHIP_FRAME_GILT : CHIP_FRAME, 2), ...props.style }}>
      {props.children}
    </div>
  );
}

/** A tooltip: a small panel with a name, a rule and an optional footer line. */
export function Tooltip(props: { title: string; body?: string; footer?: ComponentChildren; icon?: string; style?: CSSProperties }) {
  return (
    <Panel class="tooltip" style={props.style}>
      <div class="tooltip-head">
        {props.icon ? <Icon id={props.icon} /> : null}
        <span class="f-title">{props.title}</span>
      </div>
      {props.body ? <div class="f-body tooltip-body">{props.body}</div> : null}
      {props.footer ? <div class="tooltip-foot f-caps">{props.footer}</div> : null}
    </Panel>
  );
}

// ── Buttons and keys ───────────────────────────────────────────────────────────────────────────────────────

/** A key cap ("Q", "Esc", "1"). */
export function KeyCap(props: { k: string; dim?: boolean }) {
  return <span class={`keycap f-caps ${props.dim ? 'dim' : ''}`}>{props.k}</span>;
}

/** A small card-shaped button with an optional key cap. Non-focusable (Space stays the game's). */
export function CardButton(props: {
  label: string;
  k?: string;
  onPress: () => void;
  hot?: boolean;
  danger?: boolean;
  wide?: boolean;
  onHover?: () => void;
}) {
  const [over, setOver] = useState(false);
  const hot = props.hot || over;
  return (
    <div
      class={`card-btn ${hot ? 'hot' : ''} ${props.danger ? 'danger' : ''} ${props.wide ? 'wide' : ''}`}
      style={frame(hot ? CARD_FRAME_HOT : CARD_FRAME, 2)}
      onPointerEnter={() => {
        setOver(true);
        props.onHover?.();
        uiCue('hover');
      }}
      onPointerLeave={() => setOver(false)}
      onPointerDown={(e) => {
        e.preventDefault();
        uiCue('click');
        props.onPress();
      }}
    >
      {hot ? <span class="card-btn-mark" /> : null}
      <span class="f-caps card-btn-label">{props.label}</span>
      {props.k ? <KeyCap k={props.k} /> : null}
    </div>
  );
}

/** An action hint: key cap + label ("F Buy"). */
export function Prompt(props: { k: string; label: string }) {
  return (
    <span class="prompt-hint">
      <KeyCap k={props.k} />
      <span class="f-caps">{props.label}</span>
    </span>
  );
}

// ── Bars ───────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * A pixel bar: `w`×`h` inside a 1-px frame. Damage leaves a pale "lag" segment that drains after 0.4 s.
 * `notches` (fractions) draw phase ticks (the God's bar).
 */
export function Bar(props: { w: number; h: number; value: number; max: number; notches?: readonly number[]; color?: 'red' | 'gold' }) {
  const frac = props.max > 0 ? Math.max(0, Math.min(1, props.value / props.max)) : 0;
  const fill = Math.round(frac * props.w);
  const [lag, setLag] = useState(fill);
  useEffect(() => {
    if (fill >= lag) {
      setLag(fill);
      return;
    }
    const t = setTimeout(() => setLag(fill), 400);
    return () => clearTimeout(t);
  }, [fill]);
  return (
    <div class={`bar ${props.color ?? 'red'}`} style={{ width: `${props.w + 2}px`, height: `${props.h + 2}px` }}>
      <div class="bar-lag" style={{ width: `${Math.max(fill, lag)}px`, height: `${props.h}px` }} />
      <div class="bar-fill" style={{ width: `${fill}px`, height: `${props.h}px` }}>
        <div class="bar-shine" />
      </div>
      {(props.notches ?? []).map((n) => (
        <div class="bar-notch" key={n} style={{ left: `${1 + Math.round(n * props.w)}px`, height: `${props.h + 4}px` }} />
      ))}
    </div>
  );
}

// ── Icon slot (Q/E/R cards, potions) ───────────────────────────────────────────────────────────────────────

/** Paints a whole-pixel cooldown sweep (clockwise from 12 o'clock) into a data URL; cached per step. */
const sweepCache = new Map<string, string>();
function sweepUrl(w: number, h: number, frac: number): string {
  const step = Math.round(frac * 48);
  const key = `${w}x${h}:${step}`;
  const hit = sweepCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(13,10,16,0.62)';
  const cx = w / 2;
  const cy = h / 2;
  const limit = (step / 48) * Math.PI * 2;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      // Angle from 12 o'clock, clockwise; the unswept (still cooling) part is dark.
      let a = Math.atan2(x + 0.5 - cx, -(y + 0.5 - cy));
      if (a < 0) a += Math.PI * 2;
      if (a >= Math.PI * 2 - limit) g.fillRect(x, y, 1, 1);
    }
  const url = c.toDataURL();
  sweepCache.set(key, url);
  return url;
}

/**
 * A framed icon: the Q/E/R card slots and the potion slot. `cooldown` (0–1) darkens a clockwise sweep;
 * when it reaches 0 the slot flashes once ("ready").
 */
export function IconSlot(props: {
  icon: string;
  k?: string;
  cooldown?: number;
  label?: string;
  count?: number;
  state?: 'ready' | 'cooling' | 'sealed' | 'spent' | 'unclaimed';
  title?: string;
}) {
  const g = ICONS[props.icon];
  const w = g?.w ?? 16;
  const h = g?.h ?? 22;
  const cd = props.cooldown ?? 0;
  const prev = useRef(cd);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    if (prev.current > 0 && cd === 0) {
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 360);
      prev.current = cd;
      return () => clearTimeout(t);
    }
    prev.current = cd;
    return undefined;
  }, [cd]);
  const state = props.state ?? 'ready';
  return (
    <div class={`slot ${state} ${flash ? 'flash' : ''}`} style={{ width: `${w}px`, height: `${h}px` }} title={props.title}>
      <Icon id={props.icon} />
      {cd > 0 && state === 'cooling' ? <img class="px slot-sweep" src={sweepUrl(w, h, cd)} width={w} height={h} alt="" /> : null}
      {state === 'sealed' ? <Icon id="wax-seal" class="slot-seal" /> : null}
      {props.label ? <div class="slot-label f-caps">{props.label}</div> : null}
      {props.count !== undefined ? <div class="slot-count f-caps">{props.count}</div> : null}
      {props.k ? (
        // A one-letter cap is 11 px wide: place it on a whole pixel (flex centring would land on a half).
        <div class="slot-key" style={{ left: `${Math.floor((w - 11) / 2)}px` }}>
          <KeyCap k={props.k} dim={state === 'unclaimed' || state === 'spent'} />
        </div>
      ) : null}
    </div>
  );
}

// ── Transient messages ─────────────────────────────────────────────────────────────────────────────────────

/** A toast line. */
export function Toast(props: { text: string }) {
  return (
    <Chip class="toast">
      <span class="f-caps">
        <SuitText text={props.text} />
      </span>
    </Chip>
  );
}

/**
 * The level banner: "IV ♣ · The Ambush" at 2× (the card label in Silkscreen, so roman numerals stay legible;
 * the name in Jacquarda), a gilt hairline, a small line under, on a soft ink band so it reads over bright biomes.
 */
export function Banner(props: { text: string; sub?: string }) {
  return (
    <div class="banner-band">
      <div class="banner crisp">
        <CardTitle text={props.text} />
        <div class="banner-rule" />
        {props.sub ? <div class="banner-sub f-caps">{props.sub}</div> : null}
      </div>
    </div>
  );
}

/**
 * A 2× title "IV ♣ · The Ambush": the card label in Silkscreen 24 with gilt pips, a gilt lozenge, the name in
 * Jacquarda 26. The pips are the 7×7 set at 2× (the name's pixel size, 14 px ≈ the 15 px caps): at 5×5 ×3 the
 * ♦ stepped into a plus and the ♠ into an arrow (P2-T16.0).
 */
export function CardTitle(props: { text: string }) {
  const cut = props.text.indexOf(' · ');
  const label = cut >= 0 ? props.text.slice(0, cut) : '';
  const name = cut >= 0 ? props.text.slice(cut + 3) : props.text;
  return (
    <div class="banner-title">
      {label ? (
        <>
          <span class="f-caps3 banner-label">
            <SuitText text={label} pip={7} scale={2} gilt />
          </span>
          <Icon id="tier-on" scale={2} class="banner-dot" />
        </>
      ) : null}
      <span class="f-title2">{name}</span>
    </div>
  );
}

/** A "+5" / "+9" / "CRIT" pop that rises 8 px in whole-pixel steps and fades. */
export function Floater(props: { text: string; kind: 'heal' | 'gold' | 'crit' | 'hurt'; x: number; y: number }) {
  return (
    <div class={`floater crisp ${props.kind} ${props.kind === 'crit' ? 'f-caps2' : 'f-caps'}`} style={{ left: `${props.x}px`, top: `${props.y}px` }}>
      {props.text}
    </div>
  );
}

// ── Settings controls ──────────────────────────────────────────────────────────────────────────────────────

/** A pixel slider (0–1 in steps of `step`); drag or click on the track, arrows when `hot`. */
export function Slider(props: { value: number; onChange: (v: number) => void; w?: number; step?: number; hot?: boolean }) {
  const w = props.w ?? 80;
  const step = props.step ?? 0.1;
  const track = useRef<HTMLDivElement>(null);
  const snap = (v: number): number => Math.round(Math.max(0, Math.min(1, v)) / step) * step;
  const fromPointer = (e: PointerEvent): void => {
    const el = track.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const v = snap((e.clientX - r.left) / r.width);
    if (Math.abs(v - props.value) > 1e-6) {
      props.onChange(Number(v.toFixed(2)));
      uiCue('hover');
    }
  };
  const x = Math.round(props.value * (w - 1));
  return (
    <div
      class={`slider ${props.hot ? 'hot' : ''}`}
      ref={track}
      style={{ width: `${w}px` }}
      onPointerDown={(e) => {
        e.preventDefault();
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        fromPointer(e);
      }}
      onPointerMove={(e) => {
        if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) fromPointer(e);
      }}
    >
      <div class="slider-track" />
      <div class="slider-fill" style={{ width: `${x + 1}px` }} />
      <div class="slider-knob" style={{ left: `${x - 2}px` }} />
    </div>
  );
}

/** A pixel check box. */
export function Toggle(props: { on: boolean; onChange: (on: boolean) => void; hot?: boolean }) {
  return (
    <div
      class={`toggle ${props.on ? 'on' : ''} ${props.hot ? 'hot' : ''}`}
      onPointerDown={(e) => {
        e.preventDefault();
        uiCue('click');
        props.onChange(!props.on);
      }}
    >
      <div class="toggle-box">{props.on ? <div class="toggle-dot" /> : null}</div>
      <span class="f-caps">{props.on ? 'On' : 'Off'}</span>
    </div>
  );
}

// ── Keyboard navigation for menus ──────────────────────────────────────────────────────────────────────────

/**
 * Up/Down (W/S, arrows) move a highlight through `count` rows; Enter/Space/F activates; Left/Right (A/D)
 * call `onAdjust`. Listens on window while mounted (the level sim is paused under every menu).
 */
export function useMenuNav(count: number, onActivate: (i: number) => void, onAdjust?: (i: number, dir: -1 | 1) => void): [number, (i: number) => void] {
  const [sel, setSel] = useState(0);
  const selRef = useRef(sel);
  selRef.current = sel;
  const cb = useRef({ onActivate, onAdjust });
  cb.current = { onActivate, onAdjust };
  useEffect(() => {
    const kd = (e: KeyboardEvent): void => {
      if (e.repeat && (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyF')) return;
      const move = (d: number): void => {
        e.preventDefault();
        setSel((s) => (s + d + count) % count);
        uiCue('hover');
      };
      switch (e.code) {
        case 'ArrowUp':
        case 'KeyW':
          return move(-1);
        case 'ArrowDown':
        case 'KeyS':
          return move(1);
        case 'ArrowLeft':
        case 'KeyA':
          e.preventDefault();
          cb.current.onAdjust?.(selRef.current, -1);
          return;
        case 'ArrowRight':
        case 'KeyD':
          e.preventDefault();
          cb.current.onAdjust?.(selRef.current, 1);
          return;
        case 'Enter':
        case 'Space':
        case 'KeyF':
          e.preventDefault();
          uiCue('click');
          cb.current.onActivate(selRef.current);
          return;
      }
    };
    window.addEventListener('keydown', kd);
    return () => window.removeEventListener('keydown', kd);
  }, [count]);
  return [sel, setSel];
}
