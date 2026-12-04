/**
 * The Edge's slash arcs (P2-T06, DESIGN_BIBLE §2.1 "black blade with a cool edge"): one crescent per clip (side 1
 * high, side 2 low, side 3 wide, up, down), 4 frames each (sweep in, full, full with the tail gone, the last sliver),
 * generated once as 1-bit pixel art (a glint rim, a pale steel body, a steel inner edge). Drawn from the sim's swing
 * state each frame, attached to Nil's snapped feet, so it never trails behind him; a VFX, so it sits at depth 110
 * above the darkness. Reads the sim only. Other weapons (BAZAAR) bring their own `slashSheet`; until then they reuse it.
 */
import type Phaser from 'phaser';
import type { WeaponState } from '../sim/level/combat.ts';
import type { PlayerState } from '../sim/platformer/controller.ts';

const KEY = 'fx-slash-edge';
const W = 96;
const H = 96;
/** Nil's feet in the texture. */
const OX = 48;
const OY = 66;
const FRAMES = 4;
const DEG = Math.PI / 180;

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
  // P2-T16.1 then P2-T16.2: radii ~18% then 33% up with the hitboxes in content/core/weapons.ts (redrawn bigger,
  // never scaled at runtime).
  side1: { cx: 1, cy: -17, r: 33, a0: -115, a1: 35, t: 9 },
  side2: { cx: 1, cy: -12, r: 33, a0: 110, a1: -35, t: 9 },
  side3: { cx: -1, cy: -15, r: 40, a0: -85, a1: 85, t: 11 },
  up: { cx: 0, cy: -32, r: 27, a0: 185, a1: 355, t: 9 },
  down: { cx: 0, cy: -4, r: 27, a0: -5, a1: 185, t: 9 },
};
const CLIPS = Object.keys(ARCS);
/** Visible part of the sweep per frame: [from, to] in 0–1 of the arc. */
const REVEAL: readonly (readonly [number, number])[] = [[0, 0.5], [0, 1], [0.3, 1], [0.7, 1]];
const COLORS = { rim: '#fff4c8', body: '#dfe6f8', edge: '#8f8aa8' };

function makeSheet(scene: Phaser.Scene): void {
  if (scene.textures.exists(KEY)) return;
  const tex = scene.textures.createCanvas(KEY, W * FRAMES, H * CLIPS.length);
  if (!tex) return;
  const g = tex.getContext();
  CLIPS.forEach((clip, row) => {
    const a = ARCS[clip]!;
    const span = a.a1 - a.a0;
    for (let f = 0; f < FRAMES; f++) {
      const [lo, hi] = REVEAL[f]!;
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const dx = x + 0.5 - (OX + a.cx);
          const dy = y + 0.5 - (OY + a.cy);
          const r = Math.hypot(dx, dy);
          let th = Math.atan2(dy, dx) / DEG;
          // Put the angle in the arc's own range (arcs may pass ±180).
          const mid = (a.a0 + a.a1) / 2;
          while (th < mid - 180) th += 360;
          while (th > mid + 180) th -= 360;
          const u = (th - a.a0) / span;
          if (u < lo || u > hi || u < 0 || u > 1) continue;
          // Thickest just past the middle, tapering to points; the last frame is a thin sliver.
          const thick = a.t * Math.pow(Math.sin(Math.PI * u), 0.8) * (f === 3 ? 0.4 : f === 2 ? 0.75 : 1);
          if (r > a.r || r < a.r - thick) continue;
          g.fillStyle = r > a.r - 1.2 ? COLORS.rim : r < a.r - thick + 1.4 ? COLORS.edge : COLORS.body;
          g.fillRect(f * W + x, row * H + y, 1, 1);
        }
      tex.add(`${clip}/${f}`, 0, f * W, row * H, W, H);
    }
  });
  tex.refresh();
}

export class SlashView {
  private readonly sprite: Phaser.GameObjects.Sprite;

  constructor(scene: Phaser.Scene) {
    makeSheet(scene);
    this.sprite = scene.add.sprite(0, 0, KEY, 'side1/0').setOrigin(OX / W, OY / H).setDepth(110).setVisible(false);
  }

  /** x = Nil's centre, feet = his feet (px, snapped). */
  update(w: WeaponState, p: PlayerState, x: number, feet: number, hitstop: number): void {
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
