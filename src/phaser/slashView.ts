/**
 * The Edge's slash arcs (P2-T06, DESIGN_BIBLE §2.1 "black blade with a cool edge"): one crescent per clip (side 1
 * high, side 2 low, side 3 wide, up, down). 2026-12-05 (the user: "utilize some of the packs to make the weapons look
 * cooler"): redrawn after the smear slashes of Ansimuz's Grotto-escape-2 FX (Legacy Collection, CC0; reference only,
 * no pixels copied): a heavy bright head with a glint rim, a five-step ramp from white steel into the Edge's violet, a
 * streaked tail that breaks into motion lines, an ink shadow along the inner edge and a few glints flying off the head.
 * P3-AN-T04 (the user, 2026-12-06: "smooth attacks specifically ... more cool particles on attacks"): one frame per
 * swing tick for the first 13 ticks (the head sweeps in over 3 ticks with Nil's blade, then the tail draws in and the
 * band thins), the third hit's crescent doubled by a thin inner echo, and particles from the arc's head as it moves:
 * steel streaks along the sweep, embers that skip, a light at the head, a puff at the feet; the third hit flings gilt
 * sparks off its end and kicks the camera, the up cut throws sparks skyward. Generated once per weapon size: Size
 * Charms (`WeaponState.scale`) grow the arcs about Nil's hand with the hitboxes, redrawn bigger, never scaled at
 * runtime. Drawn from the sim's swing state each frame, attached to Nil's snapped feet; a VFX at depth 110. Reads the
 * sim only.
 */
import type Phaser from 'phaser';
import { EDGE_SIZE } from '../content/core/weapons.ts';
import { WEAPON_PIVOT_Y, type WeaponState } from '../sim/level/combat.ts';
import type { PlayerState } from '../sim/platformer/controller.ts';
import { puff, RAMP, type Fx } from './vfx.ts';

const DEG = Math.PI / 180;
const PAD = 4;

interface Arc {
  /** Centre relative to the feet (px, facing right), radius, sweep from a0 to a1 (deg, y down), max thickness. */
  cx: number;
  cy: number;
  r: number;
  a0: number;
  a1: number;
  t: number;
}

const BASE: Record<string, Arc> = {
  // P2-T16.1 then P2-T16.2: radii ~18% then 33% up with the hitboxes in content/core/weapons.ts.
  // Then 10% bigger radii and 10° more sweep (5° each end), with the hitboxes (the user, 2026-12-08).
  side1: { cx: 1, cy: -17, r: 36, a0: -120, a1: 40, t: 11 },
  side2: { cx: 1, cy: -12, r: 36, a0: 115, a1: -40, t: 11 },
  side3: { cx: -1, cy: -15, r: 44, a0: -90, a1: 90, t: 13 },
  up: { cx: 0, cy: -32, r: 30, a0: 180, a1: 360, t: 11 },
  down: { cx: 0, cy: -4, r: 30, a0: -10, a1: 190, t: 11 },
};
/** The band's extra weight on top of the size (the user, 2026-12-09: "a little thicker"; 2026-12-14: "a thicker area", the gap to Nil smaller). */
const THICKER = 2;
/** The arcs at the Edge's permanent size (`EDGE_SIZE`, with its hitboxes), the band grown with them and a little more. */
const ARCS: Record<string, Arc> = Object.fromEntries(
  Object.entries(BASE).map(([c, a]) => [c, { ...scaled(a, EDGE_SIZE), t: a.t * EDGE_SIZE * THICKER }]),
);
const CLIPS = Object.keys(ARCS);
/**
 * Per swing tick: the part of the sweep that shows [tail, head] (0–1, the head leads) and the band's weight. The head
 * is half way on the first tick (Nil's blade is, `nilRig.ts`), sweeps in by tick 3, then the tail draws in.
 */
const REVEAL: readonly (readonly [number, number, number])[] = [
  [0, 0.5, 1],
  [0, 0.8, 1],
  [0, 0.95, 1],
  [0.06, 1, 1],
  [0.18, 1, 0.94],
  [0.32, 1, 0.86],
  [0.46, 1, 0.78],
  [0.58, 1, 0.68],
  [0.69, 1, 0.58],
  [0.78, 1, 0.5],
  [0.86, 1, 0.42],
  [0.92, 1, 0.34],
  [0.96, 1, 0.28],
];
const TICKS = REVEAL.length;
/** Outer rim → inner edge: glint, white steel, pale steel, cool steel, the Edge's violet; ink shadow inside. */
const RAMP_ARC = ['#fff4c8', '#f4f6ff', '#dfe6f8', '#b8c4e8', '#8f8aa8'] as const;
const INK = '#2b2440';
const SPARK = '#fff4c8';

/** A stable 0–1 hash of a pixel (the streaks and glints are the same every build). */
const hash = (x: number, y: number, s: number): number => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

interface Sheet {
  readonly key: string;
  readonly ox: number;
  readonly oy: number;
  readonly w: number;
  readonly h: number;
}

/** The arcs grown by `k` about Nil's hand (as `scaleBox` grows the hitboxes). */
function scaled(a: Arc, k: number): Arc {
  return { ...a, cx: a.cx * k, cy: WEAPON_PIVOT_Y + (a.cy - WEAPON_PIVOT_Y) * k, r: a.r * k, t: a.t * Math.sqrt(k) };
}

/** One crescent into the frame at (fx, fy): the band from `lo` to `hi` of the sweep, `weight` its thickness. */
function crescent(
  put: (x: number, y: number, c: string) => void,
  a: Arc,
  frame: { x: number; y: number; w: number; h: number; ox: number; oy: number },
  lo: number,
  hi: number,
  weight: number,
  opts: { glints: boolean; seed: number; k: number; ramp: readonly string[]; ink: boolean },
): void {
  const span = a.a1 - a.a0;
  const mid = (a.a0 + a.a1) / 2;
  for (let y = 0; y < frame.h; y++)
    for (let x = 0; x < frame.w; x++) {
      const dx = x + 0.5 - (frame.ox + a.cx);
      const dy = y + 0.5 - (frame.oy + a.cy);
      const r = Math.hypot(dx, dy);
      let th = Math.atan2(dy, dx) / DEG;
      while (th < mid - 180) th += 360;
      while (th > mid + 180) th -= 360;
      const u = (th - a.a0) / span;
      if (u < 0 || u > 1) continue;
      const px = frame.x + x;
      const py = frame.y + y;
      // Glints flung off the head while it sweeps: a few pixels just outside the rim.
      if (opts.glints && u > hi - 0.18 && u <= hi && r > a.r + 1 && r < a.r + 5 * Math.sqrt(opts.k) && hash(x, y, opts.seed) < 0.035) {
        put(px, py, SPARK);
        continue;
      }
      if (u < lo || u > hi) continue;
      // d: 0 at the head, 1 at the tail end of what shows. The head is heavy, the tail thins to a point.
      const d = (hi - u) / Math.max(1e-6, hi - lo);
      const shape = Math.pow(Math.sin(Math.PI * u), 0.7);
      const thick = a.t * shape * (0.45 + 0.55 * (1 - d)) * weight;
      const depth = a.r - r; // 0 at the rim
      if (depth < -0.01 || depth > thick + 1) continue;
      if (depth > thick) {
        // The ink shadow along the inner edge (the black blade), only where the band is solid.
        if (opts.ink && d < 0.6 && thick > 2) put(px, py, INK);
        continue;
      }
      // The tail breaks into motion streaks (concentric gaps), more of them toward its end.
      const streak = Math.floor(r + hash(0, Math.floor(r), opts.seed) * 2) % 3 === 0;
      if (d > 0.35 && depth > 1.2 && streak && hash(x, y, opts.seed + 7) < (d - 0.25) * 1.6) continue;
      const q = depth / Math.max(1, thick); // 0 rim → 1 inner edge
      const step = depth < 1.2 ? (d < 0.5 ? 0 : 1) : Math.min(4, 1 + Math.floor(q * 3.2 + d * 1.4));
      put(px, py, opts.ramp[Math.min(step, opts.ramp.length - 1)]!);
    }
}

function makeSheet(scene: Phaser.Scene, k: number): Sheet {
  const arcs = CLIPS.map((c) => scaled(ARCS[c]!, k));
  // Symmetric about Nil's centre: flipX mirrors the texture, so the feet must sit mid-frame.
  const half = Math.ceil(Math.max(...arcs.map((a) => Math.abs(a.cx) + a.r))) + PAD;
  const y0 = Math.floor(Math.min(...arcs.map((a) => a.cy - a.r))) - PAD;
  const y1 = Math.ceil(Math.max(...arcs.map((a) => a.cy + a.r))) + PAD;
  const sheet: Sheet = { key: `fx-slash-edge2@${k.toFixed(2)}`, ox: half, oy: -y0, w: 2 * half, h: y1 - y0 };
  if (scene.textures.exists(sheet.key)) return sheet;
  const { w: W, h: H } = sheet;
  const tex = scene.textures.createCanvas(sheet.key, W * TICKS, H * CLIPS.length);
  if (!tex) return sheet;
  const g = tex.getContext();
  const put = (x: number, y: number, c: string): void => {
    g.fillStyle = c;
    g.fillRect(x, y, 1, 1);
  };
  arcs.forEach((a, row) => {
    for (let f = 0; f < TICKS; f++) {
      const [lo, hi, weight] = REVEAL[f]!;
      const frame = { x: f * W, y: row * H, w: W, h: H, ox: sheet.ox, oy: sheet.oy };
      // The finisher: a thin inner echo a step behind the main crescent, in the paler steels.
      if (CLIPS[row] === 'side3') {
        const echo: Arc = { ...a, r: a.r * 0.74, t: a.t * 0.42 };
        crescent(put, echo, frame, Math.min(1, lo + 0.08), Math.max(0, hi - 0.1), weight * 0.9, { glints: false, seed: row + 31, k, ramp: RAMP_ARC.slice(1), ink: false });
      }
      crescent(put, a, frame, lo, hi, weight, { glints: f <= 3, seed: row, k, ramp: RAMP_ARC, ink: true });
      tex.add(`${CLIPS[row]}/${f}`, 0, f * W, row * H, W, H);
    }
  });
  tex.refresh();
  return sheet;
}

/** The head's place along the sweep (0–1) at swing tick `t` (−1: not yet). */
const headAt = (t: number): number => (t < 0 ? 0 : REVEAL[Math.min(t, TICKS - 1)]![1]);

export class SlashView {
  private readonly sprite: Phaser.GameObjects.Sprite;
  private sheet: Sheet;
  private scale = 1;
  /** The last swing tick that shed particles, and which swing it was. */
  private lastT = -1;
  private lastKey = '';

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly fx?: Fx,
  ) {
    this.sheet = makeSheet(scene, 1);
    this.sprite = scene.add.sprite(0, 0, this.sheet.key, 'side1/0').setDepth(110).setVisible(false);
    this.sprite.setOrigin(this.sheet.ox / this.sheet.w, this.sheet.oy / this.sheet.h);
  }

  /** x = Nil's centre, feet = his feet (px, snapped). */
  update(w: WeaponState, p: PlayerState, x: number, feet: number, hitstop: number): void {
    if (w.scale !== this.scale) {
      // A Size Charm: draw the arcs at the new size once (cached by size).
      this.scale = w.scale;
      this.sheet = makeSheet(this.scene, w.scale);
      this.sprite.setTexture(this.sheet.key, 'side1/0').setOrigin(this.sheet.ox / this.sheet.w, this.sheet.oy / this.sheet.h);
    }
    const sw = w.swing;
    const t = sw ? sw.tick - sw.def.startup : -1;
    let frame = t >= 0 && t < TICKS ? t : -1;
    // A hit in the first ticks freezes the swing there: hold the full arc through the hit-stop, not the half sweep.
    if (frame >= 0 && frame < 2 && hitstop > 0) frame = 2;
    if (!sw || frame < 0) {
      this.sprite.setVisible(false);
      if (!sw) this.lastT = -1;
      return;
    }
    const clip = sw.kind === 'side' ? `side${(sw.index % 3) + 1}` : sw.kind;
    const mirror = sw.kind === 'side' && p.facing < 0;
    this.sprite.setVisible(true).setFrame(`${clip}/${frame}`).setPosition(x, feet).setFlipX(mirror);
    if (this.fx && w.id === 'edge') this.shed(clip, sw.index, t, x, feet, mirror ? -1 : 1, p, w.scale);
  }

  /** Particles for every swing tick since the last frame (none twice, none in hit-stop: the tick stands still). */
  private shed(clip: string, index: number, t: number, x: number, feet: number, dir: number, p: PlayerState, k: number): void {
    const key = `${clip}:${index}`;
    if (key !== this.lastKey || t < this.lastT) {
      this.lastKey = key;
      this.lastT = -1;
    }
    const fx = this.fx!;
    const a = scaled(ARCS[clip]!, k);
    const span = a.a1 - a.a0;
    const sgn = Math.sign(span);
    const at = (u: number, dr = 0): { x: number; y: number; th: number } => {
      const th = (a.a0 + span * u) * DEG;
      return { x: x + dir * (a.cx + (a.r + dr) * Math.cos(th)), y: feet + a.cy + (a.r + dr) * Math.sin(th), th };
    };
    const finisher = clip === 'side3';
    for (let tick = this.lastT + 1; tick <= Math.min(t, 5); tick++) {
      const h0 = headAt(tick - 1);
      const h1 = headAt(tick);
      if (h1 > h0) {
        // A spray of steel streaks thrown off the head as it moves (a grinder's sparks): on along the sweep, out from it.
        const n = finisher ? 9 : 6;
        for (let i = 0; i < n; i++) {
          const u = h0 + ((h1 - h0) * (i + Math.random())) / n;
          const q = at(u, Math.random() * 3.5 - 0.5);
          const tx = dir * -Math.sin(q.th) * sgn;
          const ty = Math.cos(q.th) * sgn;
          const out = 0.25 + Math.random() * 0.45;
          const ang = Math.atan2(ty + Math.sin(q.th) * out, tx + dir * Math.cos(q.th) * out);
          fx.burst(q.x, q.y, { n: 1, ramp: RAMP.steel, speed: [140, 290], angle: ang, spread: 0.25, life: [0.1, 0.26], drag: 5, streak: 0.026, glow: 1, bounce: 0.3 });
        }
        // Glitter left in the wake: slow motes that twinkle out where the blade passed.
        for (let i = 0; i < (finisher ? 4 : 2); i++) {
          const q = at(h0 + (h1 - h0) * Math.random(), Math.random() * 5 - 2.5);
          fx.burst(q.x, q.y, { n: 1, ramp: RAMP.steel, cool: 0.15, speed: [8, 36], life: [0.35, 0.65], drag: 2.5, glow: 1, flicker: 12, bounce: 0.3 });
        }
        // An ember or two that skip off the floor and cool.
        const e = at(h1, 1);
        fx.burst(e.x, e.y, { n: finisher ? 3 : 1, ramp: RAMP.heat, cool: 0.3, speed: [50, 130], angle: Math.atan2(Math.cos(e.th) * sgn, dir * -Math.sin(e.th) * sgn), spread: 1.2, life: [0.35, 0.7], g: 480, drag: 1.2, bounce: 0.45, glow: 1, flicker: 9 });
        // The blade lights the dark as it passes: at its head, and a broad wash from the arc's middle on the cut.
        fx.light(e.x, e.y, 24 * Math.sqrt(k), 0xdfe6f8, 0.08);
        if (tick === 0) {
          const m = at(0.5);
          fx.light(m.x, m.y, (finisher ? 46 : 36) * Math.sqrt(k), 0xdfe6f8, finisher ? 0.16 : 0.12);
        }
        if (tick === 1) fx.star(e.x, e.y, finisher ? 4 : 3, 0xffffff, 0.06);
      }
      if (tick === 0) {
        // The cut's breath: a puff kicked back from the feet (grounded), a whisper of dust.
        if (p.grounded && clip !== 'up') puff(fx, x - dir * 4, feet - 1, -dir * 30, -4, 1, 3, 0.24);
        if (clip === 'down') fx.burst(x, feet + 6, { n: 6, ramp: RAMP.steel, speed: [140, 240], angle: Math.PI / 2, spread: 0.7, life: [0.1, 0.2], drag: 6, streak: 0.024, glow: 1, bounce: 0.3 });
      }
      if (tick === 2 && finisher) {
        // The third hit: gilt sparks flung off the crescent's end, a flash of light, the camera leans with the blow.
        const end = at(1, 1);
        fx.burst(end.x, end.y, { n: 10, ramp: RAMP.gilt, speed: [120, 260], angle: Math.atan2(Math.cos(end.th) * sgn, dir * -Math.sin(end.th) * sgn), spread: 0.9, life: [0.16, 0.34], drag: 4, streak: 0.02, glow: 1, sizes: [[1, 1], [2, 1]], bounce: 0.3 });
        fx.burst(x + dir * 10, feet - 14, { n: 6, ramp: RAMP.gilt, speed: [20, 60], life: [0.3, 0.6], drag: 2, glow: 1, flicker: 7, jitter: 10 });
        fx.light(x + dir * 18, feet - 16, 46 * Math.sqrt(k), 0xfff4c8, 0.16);
        fx.lines(x + dir * 8, feet - 15, 7, 12 * k, 34 * k, 0xfff4c8, 0.1, dir > 0 ? 0 : Math.PI, 0.9);
        fx.juice.kick(dir, 0);
        fx.juice.rumble(0.12, 0.3, 40);
      }
      if (tick === 1 && clip === 'up') {
        const top = at(0.55, 1);
        fx.burst(top.x, top.y, { n: 7, ramp: RAMP.steel, speed: [120, 230], angle: -Math.PI / 2, spread: 1.1, life: [0.12, 0.26], drag: 5, streak: 0.022, glow: 1, bounce: 0.3 });
      }
    }
    this.lastT = Math.max(this.lastT, t);
  }
}
