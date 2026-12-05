/**
 * The Edge's slash arcs (P2-T06, DESIGN_BIBLE §2.1 "black blade with a cool edge"): one crescent per clip (side 1
 * high, side 2 low, side 3 wide, up, down), 4 frames each (sweep in, full, full with the tail gone, the last sliver).
 * 2026-12-05 (the user: "utilize some of the packs to make the weapons look cooler"): redrawn after the smear slashes
 * of Ansimuz's Grotto-escape-2 FX (Legacy Collection, CC0; reference only, no pixels copied): a heavy bright head with
 * a glint rim, a five-step ramp from white steel into the Edge's violet, a streaked tail that breaks into motion lines,
 * an ink shadow along the inner edge and a few glints flying off the head. Generated once per weapon size: Size Charms
 * (`WeaponState.scale`) grow the arcs about Nil's hand with the hitboxes, redrawn bigger, never scaled at runtime.
 * Drawn from the sim's swing state each frame, attached to Nil's snapped feet; a VFX at depth 110. Reads the sim only.
 */
import type Phaser from 'phaser';
import { WEAPON_PIVOT_Y, type WeaponState } from '../sim/level/combat.ts';
import type { PlayerState } from '../sim/platformer/controller.ts';

const FRAMES = 4;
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

const ARCS: Record<string, Arc> = {
  // P2-T16.1 then P2-T16.2: radii ~18% then 33% up with the hitboxes in content/core/weapons.ts.
  side1: { cx: 1, cy: -17, r: 33, a0: -115, a1: 35, t: 10 },
  side2: { cx: 1, cy: -12, r: 33, a0: 110, a1: -35, t: 10 },
  side3: { cx: -1, cy: -15, r: 40, a0: -85, a1: 85, t: 12 },
  up: { cx: 0, cy: -32, r: 27, a0: 185, a1: 355, t: 10 },
  down: { cx: 0, cy: -4, r: 27, a0: -5, a1: 185, t: 10 },
};
const CLIPS = Object.keys(ARCS);
/** Visible part of the sweep per frame: [from, to] in 0–1 of the arc (the head leads at `to`). */
const REVEAL: readonly (readonly [number, number])[] = [[0, 0.55], [0, 1], [0.3, 1], [0.7, 1]];
/** Outer rim → inner edge: glint, white steel, pale steel, cool steel, the Edge's violet; ink shadow inside. */
const RAMP = ['#fff4c8', '#f4f6ff', '#dfe6f8', '#b8c4e8', '#8f8aa8'] as const;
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

function makeSheet(scene: Phaser.Scene, k: number): Sheet {
  const arcs = CLIPS.map((c) => scaled(ARCS[c]!, k));
  // Symmetric about Nil's centre: flipX mirrors the texture, so the feet must sit mid-frame.
  const half = Math.ceil(Math.max(...arcs.map((a) => Math.abs(a.cx) + a.r))) + PAD;
  const x0 = -half;
  const x1 = half;
  const y0 = Math.floor(Math.min(...arcs.map((a) => a.cy - a.r))) - PAD;
  const y1 = Math.ceil(Math.max(...arcs.map((a) => a.cy + a.r))) + PAD;
  const sheet: Sheet = { key: `fx-slash-edge@${k.toFixed(2)}`, ox: -x0, oy: -y0, w: x1 - x0, h: y1 - y0 };
  if (scene.textures.exists(sheet.key)) return sheet;
  const { w: W, h: H, ox: OX, oy: OY } = sheet;
  const tex = scene.textures.createCanvas(sheet.key, W * FRAMES, H * CLIPS.length);
  if (!tex) return sheet;
  const g = tex.getContext();
  const put = (x: number, y: number, c: string): void => {
    g.fillStyle = c;
    g.fillRect(x, y, 1, 1);
  };
  arcs.forEach((a, row) => {
    const span = a.a1 - a.a0;
    const mid = (a.a0 + a.a1) / 2;
    for (let f = 0; f < FRAMES; f++) {
      const [lo, hi] = REVEAL[f]!;
      const fade = f === 3 ? 0.4 : f === 2 ? 0.75 : 1;
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const dx = x + 0.5 - (OX + a.cx);
          const dy = y + 0.5 - (OY + a.cy);
          const r = Math.hypot(dx, dy);
          let th = Math.atan2(dy, dx) / DEG;
          while (th < mid - 180) th += 360;
          while (th > mid + 180) th -= 360;
          const u = (th - a.a0) / span;
          if (u < 0 || u > 1) continue;
          const px = f * W + x;
          const py = row * H + y;
          // Glints flung off the head (full frames only): a few pixels just outside the rim.
          if (f <= 1 && u > hi - 0.18 && u <= hi && r > a.r + 1 && r < a.r + 5 * Math.sqrt(k) && hash(x, y, row) < 0.035) {
            put(px, py, SPARK);
            continue;
          }
          if (u < lo || u > hi) continue;
          // d: 0 at the head, 1 at the tail end of what shows. The head is heavy, the tail thins to a point.
          const d = (hi - u) / Math.max(1e-6, hi - lo);
          const shape = Math.pow(Math.sin(Math.PI * u), 0.7);
          const thick = a.t * shape * (0.45 + 0.55 * (1 - d)) * fade;
          const depth = a.r - r; // 0 at the rim
          if (depth < -0.01 || depth > thick + 1) continue;
          if (depth > thick) {
            // The ink shadow along the inner edge (the black blade), only where the band is solid.
            if (d < 0.6 && thick > 2) put(px, py, INK);
            continue;
          }
          // The tail breaks into motion streaks (concentric gaps), more of them toward its end.
          const streak = Math.floor(r + hash(0, Math.floor(r), row) * 2) % 3 === 0;
          if (d > 0.35 && depth > 1.2 && streak && hash(x, y, row + 7) < (d - 0.25) * 1.6) continue;
          const q = depth / Math.max(1, thick); // 0 rim → 1 inner edge
          const step = depth < 1.2 ? (d < 0.5 ? 0 : 1) : Math.min(4, 1 + Math.floor(q * 3.2 + d * 1.4));
          put(px, py, RAMP[step]!);
        }
      tex.add(`${CLIPS[row]}/${f}`, 0, f * W, row * H, W, H);
    }
  });
  tex.refresh();
  return sheet;
}

export class SlashView {
  private readonly sprite: Phaser.GameObjects.Sprite;
  private sheet: Sheet;
  private scale = 1;

  constructor(private readonly scene: Phaser.Scene) {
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
    // Frames by tick into the active window: 0–1 sweep in, 2–3 full, 4–6 the tail goes, 7–9 the sliver.
    let frame = t < 0 ? -1 : t < 2 ? 0 : t < 4 ? 1 : t < 7 ? 2 : t < 10 ? 3 : -1;
    // A hit on the first tick freezes the swing there: hold the full arc through the hit-stop, not the half sweep.
    if (frame === 0 && hitstop > 0) frame = 1;
    if (!sw || frame < 0) {
      this.sprite.setVisible(false);
      return;
    }
    const clip = sw.kind === 'side' ? `side${(sw.index % 3) + 1}` : sw.kind;
    this.sprite.setVisible(true).setFrame(`${clip}/${frame}`).setPosition(x, feet).setFlipX(sw.kind === 'side' && p.facing < 0);
  }
}
