/**
 * The three god boons in the level view (the user, 2026-12-08): Poseidon's translucent water bubble, Chaos's channelling
 * sigil and void-fire geyser, and Chronos's clock ring (the screen's grey comes from `Juice.mono`, driven by the scene).
 * Reads `sim.boons.state` only; one-shot effects are `vfx` events registered here. Whole pixels throughout (no sprite is
 * scaled or rotated). Colours are the game's own: Poseidon the existing cyan ramp, Chaos the Void palette's `void` and
 * `voidFire` ramps (`src/content/palettes.ts` VOID), Chronos the steel ramp and the glint. View-only: Math.random is fine.
 *
 * Layers: the geyser body sits behind Nil and the enemies (depth 55) so he stays readable standing in it; its halo is
 * additive above the light layer (it glows in the dark); the bubble, sigil and ring are drawn on the front layer.
 */
import type Phaser from 'phaser';
import { BOON } from '../sim/boons.ts';
import type { BoonsState, ChaosState } from '../sim/level/abilities.ts';
import { motes, RAMP, registerVfx } from './vfx.ts';

const TS = 16;

/** Colours: Poseidon (cyan ramp), Chaos (VOID `void` + `voidFire`), Chronos (steel ramp), the universal whites. */
export const GOD_PAL = {
  white: 0xffffff, glint: 0xfff4c8,
  wHi: 0xa8fff0, wMid: 0x5fe3d2, wLo: 0x1f8a7f,
  v2: 0x241338, v3: 0x3d1d5e, v4: 0x6a2fa0, v5: 0xa35cf0, f0: 0x5a1f8a, f1: 0xb04cff, f2: 0xe6b3ff,
  cHi: 0xdfe6f8, cMid: 0x8f8aa8, cLo: 0x3e3a48,
} as const;
const P = GOD_PAL;
/** Void fire, hot → deep (for particles). */
const VOIDFIRE = [P.white, P.f2, P.f1, P.v4, P.v3] as const;

type G = Phaser.GameObjects.Graphics;

/** The layers the god boons draw on. */
export interface GodLayers {
  /** Above everything (depth 111). */
  front: G;
  /** Behind Nil and the enemies, above the terrain (depth 55). */
  back: G;
  /** Additive halo above the light layer. */
  glow: G;
}

/** What the camera sees (px): the geyser draws only these rows. `mapH` is the whole level's height. */
export interface GodViewport {
  top: number;
  bottom: number;
  mapH: number;
}

/** A filled whole-pixel disc. */
export function disc(g: G, cx: number, cy: number, r: number, color: number): void {
  g.fillStyle(color, 1);
  for (let dy = -r; dy <= r; dy++) {
    const h = Math.floor(Math.sqrt(r * r - dy * dy));
    g.fillRect(cx - h, cy + dy, 2 * h + 1, 1);
  }
}

/** A whole-pixel line (Bresenham), `size` px squares. */
export function line(g: G, x0: number, y0: number, x1: number, y1: number, size: number): void {
  x0 = Math.round(x0);
  y0 = Math.round(y0);
  x1 = Math.round(x1);
  y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  const o = Math.floor(size / 2);
  for (let i = 0; i < 400; i++) {
    g.fillRect(x0 - o, y0 - o, size, size);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}

/** Half the width of an ellipse's row `dy` (whole pixels). */
const halfAt = (rx: number, ry: number, dy: number): number => Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy / (ry + 0.5)) ** 2)));

/** A translucent ellipse: a faint fill inside a one-pixel rim (the rim joins the poles, so it reads closed). */
function bubble(g: G, cx: number, cy: number, rx: number, ry: number, fill: number, fillA: number, rim: number, rimA: number): void {
  for (let dy = -ry; dy <= ry; dy++) {
    const h = halfAt(rx, ry, dy);
    if (Math.abs(dy) === ry) {
      g.fillStyle(rim, rimA).fillRect(cx - h, cy + dy, 2 * h + 1, 1);
      continue;
    }
    const toward = dy === 0 ? h : halfAt(rx, ry, dy - Math.sign(dy));
    const w = Math.max(1, Math.min(h, toward - h));
    g.fillStyle(fill, fillA).fillRect(cx - h + w, cy + dy, 2 * (h - w) + 1, 1);
    g.fillStyle(rim, rimA).fillRect(cx - h, cy + dy, w, 1).fillRect(cx + h - w + 1, cy + dy, w, 1);
  }
}

/** A cheap deterministic hash for the embers (the view may flicker, but not shimmer in place). */
const hash = (i: number, salt: number): number => (Math.imul(i + 1, 2654435761) ^ Math.imul(salt + 7, 40503)) >>> 0;

// ---- Poseidon: a quiet water bubble. A pale rim, a faint cyan fill, a glint that sways, a little breathing.
const SHIELD = { rx: 16, ry: 21, lift: 19 } as const;

function drawShield(L: GodLayers, s: BoonsState, nilX: number, feet: number, t: number, reduced: boolean): void {
  const g = L.front;
  const cx = nilX;
  const cy = feet - SHIELD.lift;
  if (s.shield.up) {
    // Breathes in whole steps (a brighter rim every couple of seconds), never a flicker.
    const breath = reduced ? 0 : Math.round(((Math.sin(t * 2.4) + 1) / 2) * 2) / 2;
    bubble(g, cx, cy, SHIELD.rx, SHIELD.ry, P.wMid, 0.09, P.wHi, 0.34 + 0.1 * breath);
    // The glint: two short bright arcs on the upper left, swaying a little; a faint one lower right.
    const sway = reduced ? 0 : Math.sin(t * 0.9) * 0.18;
    g.fillStyle(P.white, 0.85);
    for (const a of [-2.35, -2.2, -2.05]) {
      const aa = a + sway;
      g.fillRect(cx + Math.round((SHIELD.rx - 1) * Math.cos(aa)), cy + Math.round((SHIELD.ry - 1) * Math.sin(aa)), 1, 1);
    }
    g.fillRect(cx + Math.round((SHIELD.rx - 1) * Math.cos(-2.35 + sway)) - 1, cy + Math.round((SHIELD.ry - 1) * Math.sin(-2.35 + sway)) + 1, 1, 2);
    g.fillStyle(P.wHi, 0.4).fillRect(cx + Math.round((SHIELD.rx - 2) * Math.cos(0.7)), cy + Math.round((SHIELD.ry - 2) * Math.sin(0.7)), 2, 1);
  } else if (s.shield.cd > 0 && s.shield.cd < 150) {
    // Re-forming: a faint dotted outline brightens through the last 1.25 s.
    const k = 1 - s.shield.cd / 150;
    g.fillStyle(P.wHi, 0.1 + 0.2 * k);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      if (i % 2 === 0) g.fillRect(cx + Math.round(SHIELD.rx * Math.cos(a)), cy + Math.round(SHIELD.ry * Math.sin(a)), 1, 1);
    }
  }
}

// ---- Chaos: the sigil under Nil's feet while he channels, then the geyser.
function drawSigil(L: GodLayers, c: ChaosState, nilX: number, feet: number, vp: GodViewport, t: number, reduced: boolean): void {
  const X = BOON.chaos;
  const g = L.front;
  const cx = nilX;
  const cy = feet - 1;
  const p = Math.min(1, c.tick / X.channel);
  // A faint pool of void light on the floor, growing with the channel.
  g.fillStyle(P.f1, 0.05 + 0.12 * p);
  for (let dy = -5; dy <= 5; dy++) {
    const h = Math.round(30 * Math.sqrt(1 - (dy / 5.5) ** 2));
    g.fillRect(cx - h, cy + dy, 2 * h + 1, 1);
  }
  // The outer ring: 28 dashes, lit clockwise by the channel's progress; the inner ring turns the other way.
  const N = 28;
  for (let i = 0; i < N; i++) {
    const a = -Math.PI / 2 + (i / N) * Math.PI * 2;
    const lit = i / N < p;
    g.fillStyle(lit ? P.f2 : P.v4, lit ? 1 : 0.7);
    g.fillRect(cx + Math.round(30 * Math.cos(a)), cy + Math.round(5.5 * Math.sin(a)), 2, 1);
  }
  const spin = reduced ? 0 : t * 1.6;
  g.fillStyle(P.f1, 0.9);
  for (let i = 0; i < 4; i++) {
    const a = spin + (i / 4) * Math.PI * 2;
    g.fillRect(cx + Math.round(19 * Math.cos(a)), cy + Math.round(3.5 * Math.sin(a)), 2, 1);
  }
  // The telegraph: dotted edges of the coming geyser, up to the top of the view, brighter as the channel fills.
  const hw = Math.round(X.halfWidth * TS);
  const tx = Math.round(c.x * TS);
  g.fillStyle(P.v5, 0.12 + 0.28 * p);
  const top = Math.max(0, vp.top - 8);
  for (let y = Math.round(cy) - 4; y > top; y -= 8) {
    g.fillRect(tx - hw, y, 1, 4);
    g.fillRect(tx + hw - 1, y, 1, 4);
  }
}

function drawGeyser(L: GodLayers, c: ChaosState, vp: GodViewport, t: number, reduced: boolean): void {
  const X = BOON.chaos;
  const cx = Math.round(c.x * TS);
  const hw = Math.round(X.halfWidth * TS);
  const H = vp.mapH;
  const T = reduced ? 0 : t;
  const u = Math.min(1, c.tick / X.rise);
  const frontY = Math.round(H * (1 - u));
  const fadeK = Math.max(0, Math.min(1, (c.tick - X.rise - X.hold) / X.fade));
  // Fades in four whole steps and narrows to half.
  const A = fadeK > 0 ? Math.ceil((1 - fadeK) * 4) / 4 : 1;
  const sc = 1 - 0.5 * fadeK;
  const y0 = Math.max(frontY, vp.top - 8);
  const y1 = Math.min(H, vp.bottom + 8);
  if (y1 > y0) {
    const b = L.back;
    const gl = L.glow;
    // Bands of 4 px; the tongues wobble the edges in whole pixels.
    for (let y = y0 - (((y0 % 4) + 4) % 4); y < y1; y += 4) {
      const tongue = Math.sin(y * 0.09 + T * 14) * 3 + Math.sin(y * 0.23 - T * 23) * 2;
      const half = Math.max(4, Math.round(hw * sc + tongue));
      const mid = Math.max(2, Math.round(half * 0.68 + Math.sin(y * 0.17 - T * 19) * 2));
      const core = Math.max(1, Math.round(half * 0.34 + Math.sin(y * 0.31 + T * 27)));
      b.fillStyle(P.v3, 0.5 * A).fillRect(cx - half - 5, y, 2 * (half + 5), 4);
      b.fillStyle(P.v4, A).fillRect(cx - half, y, 2 * half, 4);
      b.fillStyle(P.f1, A).fillRect(cx - mid, y, 2 * mid, 4);
      b.fillStyle(P.f2, A).fillRect(cx - core, y, 2 * core, 4);
      if (((y >> 2) + Math.floor(T * 20)) % 3 !== 0) b.fillStyle(P.white, A).fillRect(cx - 1, y, 2, 4);
      gl.fillStyle(P.v5, 0.17 * A).fillRect(cx - half - 9, y, 2 * (half + 9), 4);
    }
    // Streaks of bright fire racing up the column.
    for (let i = 0; i < 10; i++) {
      const speed = 220 + (i % 4) * 40;
      const period = 120 + (i % 3) * 50;
      const x = cx + Math.round((((i * 5) % 9) - 4) / 4 * hw * sc * 0.72);
      const phase = (T * speed + i * 47) % period;
      b.fillStyle(i % 2 ? P.f2 : P.white, 0.95 * A);
      for (let yy = y1 + period - phase; yy > y0 - 12; yy -= period) if (yy >= frontY) b.fillRect(x, Math.round(yy), 2, 8 + (i % 3) * 3);
    }
    // The head of the rising front: a hot cap and a flare.
    if (u < 1) {
      b.fillStyle(P.white, 1).fillRect(cx - Math.round(hw * 0.6), frontY, Math.round(hw * 1.2), 3);
      b.fillStyle(P.f2, 1).fillRect(cx - hw, frontY + 3, 2 * hw, 3);
      gl.fillStyle(P.f1, 0.3).fillRect(cx - hw - 14, frontY - 8, 2 * hw + 28, 16);
    }
    // Embers drifting off both edges.
    const span = vp.bottom - vp.top + 48;
    for (let i = 0; i < 26; i++) {
      const h1 = hash(i, 1);
      const side = h1 & 1 ? 1 : -1;
      const dx = hw * sc + 4 + ((h1 >>> 3) % 22);
      const yy = vp.bottom + 24 - ((T * (60 + ((h1 >>> 8) % 80)) + ((h1 >>> 12) % span)) % span);
      if (yy < frontY) continue;
      b.fillStyle(i % 3 === 0 ? P.white : P.f2, 0.9 * A).fillRect(cx + side * Math.round(dx), Math.round(yy), 2, 2);
    }
  }
}

// ---- Chronos: the god's own dial around Nil (the user, 2026-12-10: "more mysterious and mystical, as if it were
// Chronos himself giving you this power"). A ring of runes turns slowly against the clock; inside it the dial's beads
// burn away clockwise behind a glinting ember with a fading tail; an hourglass hangs over his head and drains with
// the seconds; sand motes spiral in toward him. Steel ramp and the glint only (the screen is grey meanwhile).
/** Twelve 3×3 runes (bit 8 = top-left … bit 0 = bottom-right), the dial's hours. */
const RUNES = [0b010111010, 0b101010101, 0b111001111, 0b100111001, 0b011110011, 0b111101111,
  0b010101010, 0b110010011, 0b001111100, 0b101111101, 0b010110010, 0b111010111] as const;
function rune(g: G, x: number, y: number, bits: number): void {
  for (let i = 0; i < 9; i++) if (bits & (1 << (8 - i))) g.fillRect(x + (i % 3), y + Math.floor(i / 3), 1, 1);
}
function drawClock(L: GodLayers, s: BoonsState, nilX: number, feet: number, t: number, reduced: boolean): void {
  const k = s.chronos;
  if (!k) return;
  const g = L.front;
  const used = k.total - k.left;
  const ease = Math.min(1, used / 14);
  const fadeOut = Math.min(1, k.left / 12);
  const R = Math.round(26 * (1.7 - 0.7 * (1 - (1 - ease) ** 2)));
  const cx = nilX;
  const cy = feet - 19;
  const frac = k.left / k.total;
  const slow = reduced ? 0 : t;
  // The last half second: the dial gutters (a steady dim one under reduced motion).
  const blink = k.left < 30 && !reduced && Math.floor(t * 10) % 2 === 0;
  const A = (blink ? 0.5 : 1) * fadeOut;
  // The runes: twelve hours turning slowly backward, each breathing in its own time.
  const RR = R + 9;
  for (let h = 0; h < 12; h++) {
    const a = -Math.PI / 2 + (h / 12) * Math.PI * 2 - slow * 0.35;
    const glow = 0.65 + 0.3 * Math.sin(slow * 2.2 + h * 1.7);
    g.fillStyle(h % 3 === 0 ? P.glint : P.cHi, glow * A * ease);
    rune(g, cx + Math.round(RR * Math.cos(a)) - 1, cy + Math.round(RR * Math.sin(a)) - 1, RUNES[h]!);
  }
  // The dial: beads still to come shine and breathe; spent ones linger as ash.
  const N = 48;
  for (let i = 0; i < N; i++) {
    const a = -Math.PI / 2 + (i / N) * Math.PI * 2;
    const live = i / N < frac;
    const px = cx + Math.round(R * Math.cos(a));
    const py = cy + Math.round(R * Math.sin(a));
    if (live) g.fillStyle(P.cHi, (0.7 + 0.25 * Math.sin(slow * 3 + i * 0.5)) * A);
    else g.fillStyle(P.cLo, 0.35 * A);
    g.fillRect(px, py, live && i % 4 === 0 ? 2 : 1, live && i % 4 === 0 ? 2 : 1);
  }
  // The ember at the burn front, with its tail of cooling sparks behind it (counter-clockwise, where time went).
  const fa = -Math.PI / 2 + frac * Math.PI * 2;
  for (let j = 1; j <= 6; j++) {
    const a = fa + j * 0.06;
    g.fillStyle(j < 3 ? P.glint : P.cMid, (0.8 - j * 0.12) * A);
    g.fillRect(cx + Math.round(R * Math.cos(a)), cy + Math.round(R * Math.sin(a)), 1, 1);
  }
  const ex = cx + Math.round(R * Math.cos(fa));
  const ey = cy + Math.round(R * Math.sin(fa));
  g.fillStyle(P.white, A).fillRect(ex - 1, ey, 3, 1).fillRect(ex, ey - 1, 1, 3);
  g.fillStyle(P.glint, 0.35 * A).fillRect(ex - 2, ey, 1, 1).fillRect(ex + 2, ey, 1, 1).fillRect(ex, ey - 2, 1, 1).fillRect(ex, ey + 2, 1, 1);
  // The hourglass inside the dial, over his head: the top bulb empties as the bottom fills, a thread of sand between.
  const hx = cx - 3;
  const hy = cy - 21 - (reduced ? 0 : Math.round(Math.sin(t * 1.6)));
  // Rows 0 and 9 are the caps; [left wall, right wall] per row between; the neck is rows 4–5.
  const WALLS: readonly (readonly [number, number])[] = [[1, 5], [1, 5], [2, 4], [3, 3], [3, 3], [2, 4], [1, 5], [1, 5]];
  g.fillStyle(P.cHi, A).fillRect(hx, hy, 7, 1).fillRect(hx, hy + 9, 7, 1);
  g.fillStyle(P.cMid, A);
  WALLS.forEach(([l, r], i) => {
    g.fillRect(hx + l, hy + 1 + i, 1, 1);
    if (r !== l) g.fillRect(hx + r, hy + 1 + i, 1, 1);
  });
  // Sand (glint): the top bulb (rows 1–3) empties from its top, the bottom (rows 6–8) fills from its floor.
  g.fillStyle(P.glint, A);
  const sand = (row: number): void => {
    const [l, r] = WALLS[row - 1]!;
    g.fillRect(hx + l + 1, hy + row, Math.max(1, r - l - 1), 1);
  };
  const top = Math.ceil(frac * 3);
  for (let row = 4 - top; row <= 3; row++) sand(row);
  const bot = Math.min(3, Math.floor((1 - frac) * 3.2));
  for (let row = 8; row > 8 - bot; row--) sand(row);
  if (frac > 0.02 && (reduced || Math.floor(t * 12) % 3 !== 0)) g.fillRect(hx + 3, hy + 4, 1, 2);
  // Sand motes drifting in on a slow spiral, from the runes to his heart.
  if (!reduced) {
    for (let m = 0; m < 10; m++) {
      const life = (t * 0.6 + m / 10) % 1;
      const rr = RR - life * (RR - 6);
      const a = m * 2.399 + life * 2.4;
      g.fillStyle(m % 2 ? P.glint : P.cHi, Math.sin(life * Math.PI) * 0.8 * A);
      g.fillRect(cx + Math.round(rr * Math.cos(a)), cy + Math.round(rr * Math.sin(a)), 1, 1);
    }
  }
}

/** Draws every god boon for this frame (`vp` in px; `t` seconds). The caller clears the layers first. */
export function drawGodBoons(L: GodLayers, s: BoonsState, nilX: number, feet: number, vp: GodViewport, t: number, reduced: boolean): void {
  drawShield(L, s, nilX, feet, t, reduced);
  if (s.chaos?.phase === 'channel') drawSigil(L, s.chaos, nilX, feet, vp, t, reduced);
  else if (s.chaos) drawGeyser(L, s.chaos, vp, t, reduced);
  drawClock(L, s, nilX, feet, t, reduced);
}

// ---- One-shot effects (sim `vfx` events, x/y in px here).
registerVfx('boon.poseidon.pop', (fx, x, y) => {
  fx.ring(x, y, 12, 36, P.wHi, 0.3, 2);
  fx.burst(x, y, { n: 24, ramp: RAMP.cyan, speed: [50, 160], life: [0.3, 0.65], g: 360, drag: 1.2, glow: 1, sizes: [[2, 1], [1, 2], [1, 1]], bounce: 0.2 });
  fx.burst(x, y, { n: 10, ramp: RAMP.cyan, speed: [90, 200], life: [0.1, 0.22], drag: 5, streak: 0.02, glow: 1 });
  fx.light(x, y, 46, 0x8fe6ff, 0.3);
  fx.juice.rumble(0.35, 0.5, 90);
});
registerVfx('boon.poseidon.ready', (fx, x, y) => {
  fx.ring(x, y, 34, 14, P.wMid, 0.3, 1);
  motes(fx, x, y + 10, 8, RAMP.cyan, 24, 10);
  fx.light(x, y, 32, 0x8fe6ff, 0.25);
});
registerVfx('boon.chaos.charge', (fx, x, y) => {
  fx.ring(x, y - 2, 4, 32, P.f1, 0.35, 2);
  fx.burst(x, y - 2, { n: 12, ramp: VOIDFIRE, speed: [10, 40], angle: -Math.PI / 2, spread: Math.PI * 0.8, life: [0.5, 0.9], g: -50, glow: 1, shape: 'mote', jitter: 14 });
  fx.light(x, y - 6, 60, 0xb04cff, 0.5);
  fx.juice.rumble(0.12, 0.35, 160);
});
registerVfx('boon.chaos.pulse', (fx, x, y, k) => {
  // `k` carries the channel's progress (0–1): the motes climb faster and the controller hums harder.
  fx.burst(x, y - 2, { n: 4 + Math.round(8 * k), ramp: VOIDFIRE, speed: [20, 60 + 60 * k], angle: -Math.PI / 2, spread: 1.0, life: [0.4, 0.8], g: -80, glow: 1, shape: 'mote', jitter: 18 });
  fx.juice.rumble(0.1 + 0.3 * k, 0.2 + 0.4 * k, 120);
});
registerVfx('boon.chaos.break', (fx, x, y) => {
  fx.ring(x, y - 2, 30, 6, P.v4, 0.25, 2);
  fx.burst(x, y - 2, { n: 14, colors: [P.v4, P.v3, P.f0], speed: [20, 70], life: [0.3, 0.6], g: 160, drag: 2, jitter: 12 });
  fx.juice.rumble(0.25, 0.1, 140);
});
registerVfx('boon.chaos.erupt', (fx, x, y) => {
  fx.ring(x, y - 2, 6, 80, P.f2, 0.4, 2);
  fx.shock(x, y - 8, 100, P.f1, 0.5, 300);
  fx.lines(x, y - 8, 18, 16, 120, P.f2, 0.3, -Math.PI / 2, Math.PI);
  fx.star(x, y - 12, 12, P.white, 0.2);
  fx.burst(x, y - 8, { n: 60, ramp: VOIDFIRE, speed: [120, 380], angle: -Math.PI / 2, spread: 0.6, life: [0.4, 1.0], g: 80, drag: 1.5, streak: 0.025, glow: 1 });
  fx.light(x, y - 20, 170, 0xb04cff, 1.0);
  fx.juice.split(2, 0.3);
  fx.juice.kick(0, 4);
  fx.juice.rumble(0.95, 0.8, 900);
});
registerVfx('boon.chaos.hit', (fx, x, y) => {
  fx.star(x, y, 9, P.white, 0.14);
  fx.zap(x, y - 60, x, y, P.f1, 0.09);
  fx.burst(x, y, { n: 20, ramp: VOIDFIRE, speed: [80, 230], life: [0.15, 0.4], drag: 4, streak: 0.022, glow: 1 });
  fx.light(x, y, 50, 0xb04cff, 0.4);
  fx.juice.rumble(0.3, 0.6, 90);
});
registerVfx('boon.chronos.cast', (fx, x, y) => {
  fx.ring(x, y, 4, 160, P.cHi, 0.5, 2);
  fx.ring(x, y, 4, 96, P.white, 0.35);
  fx.lines(x, y, 24, 12, 120, P.glint, 0.3);
  fx.star(x, y, 10, P.white, 0.2);
  fx.burst(x, y, { n: 26, ramp: RAMP.steel, speed: [60, 220], life: [0.3, 0.7], drag: 3, streak: 0.02, glow: 1 });
  fx.light(x, y, 110, 0xdfe6f8, 0.6);
  fx.juice.pulse(0x0d0a10, 0.5, 3);
  fx.juice.rumble(0.5, 0.2, 300);
});
registerVfx('boon.chronos.shot', (fx, x, y) => {
  fx.star(x, y, 4, P.white, 0.1);
  fx.burst(x, y, { n: 6, ramp: RAMP.steel, speed: [20, 70], life: [0.2, 0.4], drag: 4, glow: 1 });
});
registerVfx('boon.chronos.end', (fx, x, y) => {
  fx.ring(x, y, 80, 8, P.cHi, 0.3, 2);
  motes(fx, x, y + 14, 10, RAMP.steel, 20, 14);
  fx.juice.rumble(0.2, 0.1, 120);
});
