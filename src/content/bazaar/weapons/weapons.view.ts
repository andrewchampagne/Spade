/**
 * The bazaar weapons in the level view (P3-BZ-T04–T06), view only. The framework's `NilView` always draws the core
 * `nil` sheet and `SlashView` the Edge's arcs (Request #9 asks them to read `WeaponDef.view`), so this skin rides on
 * the scene: the `nil.carddust` VFX (every level's drop-in; re-played here exactly as core plays it) hooks the scene
 * once, and then each frame, after `LevelScene.update`:
 * - Nil's sprite takes `bazaar-nil-<weapon>` while he swings (frames by the swing's own startup / active /
 *   recovery), charges (`charge`), slams (`slam`) or plunges; before the next update it is handed back to `nil`;
 * - the Edge's slash is hidden for ours: the Maul's thick amber arcs and slam burst, the Rapier's thrust streaks
 *   (a long one for the lunge), the Darts' flick; the darts in flight and the shockwaves (`state.weapon.ext`, once
 *   BAZAAR's runtime runs: Request #7);
 * - each landed hit adds the weapon's own impact (ember sparks and a ring for the Maul, a star for the Rapier,
 *   glass shards for the Darts) on top of the framework's spark.
 * Also the runtime's VFX (`bazaar.<weapon>.*`) and Ardor's warm heal burst. Reads the sim only. Math.random is fine.
 */
import type Phaser from 'phaser';
import { registerVfx, type Fx } from '../../../phaser/vfx.ts';
import type { SwingState } from '../../../sim/level/combat.ts';
import type { LevelSim } from '../../../sim/level/sim.ts';
import type { WeaponExtState } from './runtime.ts';

const TS = 16;
const WEAPONS = ['maul', 'darts', 'rapier'] as const;
type Wid = (typeof WEAPONS)[number];
const ATTACK = new Set(['side1', 'side2', 'side3', 'up', 'down']);
const hex = (s: string): number => parseInt(s.slice(1), 16);

/** The bits of `LevelScene` this skin reads (private there: Request #9). */
interface SceneBits {
  d?: { sim: LevelSim };
  nil?: { sprite: Phaser.GameObjects.Sprite };
  slash?: { sprite: Phaser.GameObjects.Sprite };
}

// ---- slash art: generated once per scene as 1-bit-per-colour pixel art (VFX), never scaled.
const W = 112;
const H = 96;
const OX = 56;
const OY = 66;
const FRAMES = 4;
const DEG = Math.PI / 180;
interface Arc { cx: number; cy: number; r: number; a0: number; a1: number; t: number }
interface Streak { dir: 'side' | 'up' | 'down'; y: number; len: number; t: number }
type Shape = Arc | Streak;
const COLORS: Record<Wid, { rim: string; body: string; edge: string }> = {
  maul: { rim: '#ffd98a', body: '#f0a33a', edge: '#7a3e12' },
  darts: { rim: '#eef2f6', body: '#b8c2cf', edge: '#a3303f' },
  rapier: { rim: '#fff6ee', body: '#f7c6b0', edge: '#ff7a2a' },
};
const SHAPES: Record<Wid, Record<string, Shape>> = {
  // The Maul: thick, slow, heavy crescents (the box is 2.4 × 2.25 tiles).
  maul: {
    side1: { cx: 2, cy: -16, r: 36, a0: -120, a1: 40, t: 14 },
    side2: { cx: 2, cy: -12, r: 36, a0: 115, a1: -40, t: 14 },
    up: { cx: 0, cy: -34, r: 28, a0: 185, a1: 355, t: 12 },
    down: { cx: 0, cy: -4, r: 28, a0: -5, a1: 185, t: 12 },
    slam: { cx: 4, cy: 0, r: 34, a0: -150, a1: -20, t: 16 },
  },
  // The Darts: a quick short flick (the 1.6-tile box).
  darts: {
    side1: { cx: 2, cy: -14, r: 22, a0: -70, a1: 60, t: 6 },
    up: { cx: 0, cy: -30, r: 16, a0: 200, a1: 340, t: 5 },
    down: { cx: 0, cy: 2, r: 16, a0: 20, a1: 160, t: 5 },
  },
  // The Rapier: thrust streaks (2.9 tiles) at the blade's height (Nil holds it at the hip), alternating; the lunge's runs the whole frame.
  rapier: {
    side1: { dir: 'side', y: -12, len: 46, t: 4 },
    side2: { dir: 'side', y: -8, len: 46, t: 4 },
    side3: { dir: 'side', y: -12, len: 46, t: 4 },
    lunge: { dir: 'side', y: -14, len: 54, t: 6 },
    up: { dir: 'up', y: 0, len: 44, t: 4 },
    down: { dir: 'down', y: 0, len: 40, t: 4 },
  },
};
const REVEAL: readonly (readonly [number, number])[] = [[0, 0.5], [0, 1], [0.3, 1], [0.7, 1]];

function slashSheet(scene: Phaser.Scene, w: Wid): string {
  const key = `bazaar-slash-${w}`;
  if (scene.textures.exists(key)) return key;
  const clips = Object.keys(SHAPES[w]);
  const tex = scene.textures.createCanvas(key, W * FRAMES, H * clips.length);
  if (!tex) return key;
  const g = tex.getContext();
  const col = COLORS[w];
  const put = (fx: number, row: number, x: number, y: number, c: string): void => {
    g.fillStyle = c;
    g.fillRect(fx * W + x, row * H + y, 1, 1);
  };
  clips.forEach((clip, row) => {
    const sh = SHAPES[w][clip]!;
    for (let f = 0; f < FRAMES; f++) {
      const [lo, hi] = REVEAL[f]!;
      const fade = f === 3 ? 0.4 : f === 2 ? 0.75 : 1;
      if ('r' in sh) {
        const span = sh.a1 - sh.a0;
        for (let y = 0; y < H; y++)
          for (let x = 0; x < W; x++) {
            const dx = x + 0.5 - (OX + sh.cx);
            const dy = y + 0.5 - (OY + sh.cy);
            const r = Math.hypot(dx, dy);
            let th = Math.atan2(dy, dx) / DEG;
            const mid = (sh.a0 + sh.a1) / 2;
            while (th < mid - 180) th += 360;
            while (th > mid + 180) th -= 360;
            const u = (th - sh.a0) / span;
            if (u < lo || u > hi || u < 0 || u > 1) continue;
            const thick = sh.t * Math.pow(Math.sin(Math.PI * u), 0.8) * fade;
            if (r > sh.r || r < sh.r - thick) continue;
            put(f, row, x, y, r > sh.r - 1.2 ? col.rim : r < sh.r - thick + 1.6 ? col.edge : col.body);
          }
      } else {
        // A streak from the hand outward: a bright tip, a tapering body, an ember tail; frames: out, full, thin, sliver.
        for (let i = 0; i < sh.len; i++) {
          const u = i / sh.len;
          if (u < lo * 0.6 || u > (f === 0 ? 0.6 : 1)) continue;
          const half = Math.max(0, Math.round((sh.t / 2) * Math.sin(Math.PI * Math.min(1, u * 1.15)) * fade));
          for (let k = -half; k <= half; k++) {
            const c = u > 0.9 ? col.rim : Math.abs(k) === half && half > 0 ? col.edge : u < 0.25 ? col.edge : col.body;
            if (sh.dir === 'side') put(f, row, OX + 2 + i, OY + sh.y + k, c);
            else put(f, row, OX + k, sh.dir === 'up' ? OY - 22 - i : OY - 6 + i, c);
          }
        }
      }
      tex.add(`${clip}/${f}`, 0, f * W, row * H, W, H);
    }
  });
  tex.refresh();
  return key;
}

/** Frame of a swing by its own timing: 0 startup, 1 active, 2 early recovery, 3 late recovery. */
function swingFrame(sw: SwingState): number {
  const { startup, active, recovery } = sw.def;
  if (sw.tick < startup) return 0;
  if (sw.tick < startup + active) return 1;
  return sw.tick < startup + active + recovery / 3 ? 2 : 3;
}
/** The slash frame: by ticks into the active window (as the Edge's), −1 when hidden. */
function slashFrame(sw: SwingState): number {
  const t = sw.tick - sw.def.startup;
  const n = Math.max(sw.def.active, 8);
  return t < 0 ? -1 : t < n * 0.25 ? 0 : t < n * 0.5 ? 1 : t < n * 0.8 ? 2 : t < n * 1.2 ? 3 : -1;
}

interface Skin {
  readonly scene: Phaser.Scene & SceneBits;
  readonly fx: Fx;
  readonly slash: Phaser.GameObjects.Sprite;
  readonly darts: Phaser.GameObjects.Graphics;
  swapped: boolean;
  hits: number;
}
const skins = new WeakMap<Phaser.Scene, Skin>();

function clipOf(w: Wid, sw: SwingState): string {
  if (sw.kind !== 'side') return sw.kind;
  if (w === 'rapier' && sw.index === 3) return 'lunge';
  return w === 'darts' ? 'side1' : `side${(sw.index % 3) + 1}`;
}

function impact(fx: Fx, w: Wid, x: number, y: number, dir: number): void {
  if (w === 'maul') {
    fx.burst(x, y, { n: 16, colors: [0xffd98a, 0xf0a33a, 0xc26a1e, 0x8f8aa8], speed: [40, 130], angle: dir > 0 ? 0 : Math.PI, spread: 2.2, life: [0.15, 0.4], g: 220, drag: 2, sizes: [[1, 1], [2, 2], [2, 1]] });
    fx.ring(x, y, 3, 16, 0xffd98a, 0.18);
  } else if (w === 'rapier') {
    fx.star(x, y, 7, 0xfff6ee, 0.1);
    fx.burst(x, y, { n: 6, colors: [0xff7a2a, 0xffc04a], speed: [30, 80], angle: dir > 0 ? 0 : Math.PI, spread: 0.7, life: [0.1, 0.22], drag: 4 });
  } else {
    fx.burst(x, y, { n: 8, colors: [0xeef2f6, 0xb8c2cf, 0xa3303f], speed: [30, 90], life: [0.12, 0.28], g: 160, drag: 2 });
  }
}

function install(fx: Fx): void {
  const scene = fx.gfx.scene as Phaser.Scene & SceneBits;
  if (skins.has(scene)) return;
  const skin: Skin = {
    scene, fx,
    slash: scene.add.sprite(0, 0, '__DEFAULT').setOrigin(OX / W, OY / H).setDepth(110).setVisible(false),
    darts: scene.add.graphics().setDepth(110),
    swapped: false,
    hits: 0,
  };
  skins.set(scene, skin);
  for (const w of WEAPONS) slashSheet(scene, w);
  scene.events.on('preupdate', () => {
    // Hand Nil's sprite back to the core sheet before NilView picks this frame's clip.
    const s = scene.nil?.sprite;
    if (skin.swapped && s && scene.textures.exists('nil')) s.setTexture('nil', 'idle/0');
    skin.swapped = false;
  });
  scene.events.on('postupdate', () => draw(skin));
  scene.events.once('shutdown', () => skins.delete(scene));
}

function draw(skin: Skin): void {
  const { scene } = skin;
  const sim = scene.d?.sim;
  const nil = scene.nil?.sprite;
  skin.darts.clear();
  if (!sim || !nil) return;
  const w = sim.state.weapon.id as Wid;
  if (!WEAPONS.includes(w)) {
    skin.slash.setVisible(false);
    return;
  }
  scene.slash?.sprite.setVisible(false);
  const sw = sim.state.weapon.swing;
  const ext = (sim.state.weapon as { ext?: WeaponExtState }).ext;
  const n = sim.state.nil;
  const sheet = `bazaar-nil-${w}`;
  // Nil's clip.
  let clip: string | null = null;
  let frame = 0;
  if (ext && ext.charge >= 0) [clip, frame] = ['charge', Math.floor(ext.charge / 8) % 2];
  else if (ext && ext.plunging) [clip, frame] = ['down', 1];
  else if (ext && ext.slam >= 0) [clip, frame] = ['slam', Math.min(3, Math.floor(ext.slam / 10))];
  else if (sw && ATTACK.has(n.clip)) [clip, frame] = [clipOf(w, sw), swingFrame(sw)];
  if (clip && scene.textures.exists(sheet) && scene.textures.get(sheet).has(`${clip}/${frame}`) && nil.visible) {
    nil.setTexture(sheet, `${clip}/${frame}`);
    skin.swapped = true;
  }
  // The slash.
  const x = nil.x;
  const feet = nil.originY === 1 ? nil.y : nil.y + 16;
  const flip = sim.state.player.facing < 0;
  const key = `bazaar-slash-${w}`;
  let sf = -1;
  let sclip = '';
  if (ext && ext.slam >= 0 && w === 'maul') {
    sclip = 'slam';
    sf = ext.slam < 6 ? -1 : Math.min(3, Math.floor((ext.slam - 6) / 4));
  } else if (sw) {
    sclip = clipOf(w, sw);
    sf = slashFrame(sw);
    if (w === 'darts' && sw.def.damage === 0) sf = -1; // a throw, not a flick
    if (sf === 0 && sim.state.hitstop > 0) sf = 1;
  }
  if (sf >= 0 && scene.textures.get(key).has(`${sclip}/${sf}`)) skin.slash.setTexture(key, `${sclip}/${sf}`).setPosition(x, feet).setFlipX(flip && (!sw || sw.kind === 'side' || sclip === 'slam')).setVisible(true);
  else skin.slash.setVisible(false);
  // Landed hits: the weapon's own impact at the front of the live box.
  const landed = sim.state.weapon.hitsLanded;
  if (landed > skin.hits) {
    const b = sim.attackBox();
    const dir = flip ? -1 : 1;
    const hx = b ? (dir > 0 ? b.x1 - 0.4 : b.x0 + 0.4) * TS : x + dir * 24;
    const hy = b ? ((b.y0 + b.y1) / 2) * TS : feet - 14;
    if (!(w === 'darts' && ext)) impact(skin.fx, w, hx, hy, dir);
  }
  skin.hits = landed;
  // The darts in flight (glass, a pale 1-px trail) and the shockwaves (BAZAAR's runtime only).
  if (ext) {
    const g = skin.darts;
    for (const d of ext.darts) {
      const px = Math.round(d.x * TS);
      const py = Math.round(d.y * TS);
      const sp = Math.hypot(d.vx, d.vy) || 1;
      const ux = d.vx / sp;
      const uy = d.vy / sp;
      g.fillStyle(0xb8c2cf, 0.5);
      for (let i = 4; i < 9; i++) g.fillRect(Math.round(px - ux * i), Math.round(py - uy * i), 1, 1);
      g.fillStyle(0xa3303f, 1);
      g.fillRect(Math.round(px - ux * 3), Math.round(py - uy * 3), 1, 1);
      g.fillStyle(0xeef2f6, 1);
      for (let i = 0; i < 3; i++) g.fillRect(Math.round(px - ux * i), Math.round(py - uy * i), 1, 1);
    }
    for (const wv of ext.waves) {
      if (!wv.alive) continue;
      const px = Math.round(wv.x * TS);
      const py = Math.round(wv.feet * TS);
      const h = 10 - Math.round((wv.dist / 3) * 5);
      g.fillStyle(0xf0a33a, 0.9);
      for (let i = 0; i < h; i++) g.fillRect(px - wv.dir * Math.round(i * 0.6), py - i - 1, 2, 1);
      g.fillStyle(0xffd98a, 1);
      g.fillRect(px, py - h, 2, 2);
      if (Math.random() < 0.5) skin.fx.burst(px, py - 1, { n: 2, colors: [0x5e4232, 0x3e2a24, 0xf0a33a], speed: [20, 50], angle: -Math.PI / 2, spread: 1.2, life: [0.15, 0.3], g: 200 });
    }
  }
}

// The hook: core's `nil.carddust` replayed exactly (src/phaser/vfx.ts), then the skin installed on this scene.
registerVfx('nil.carddust', (fx, x, y) => {
  fx.burst(x, y - 14, { n: 26, colors: [0xc9a352, 0xf0d38a, 0xece6dc], speed: [4, 16], life: [0.2, 0.5], g: 20, jitter: 12 });
  install(fx);
});

// ---- the runtime's VFX (Request #7) and Ardor.
const nilAt = (fx: Fx): { x: number; y: number } | null => {
  const s = (fx.gfx.scene as Phaser.Scene & SceneBits).nil?.sprite;
  return s ? { x: s.x, y: s.y } : null;
};
registerVfx('bazaar.maul.charged', (fx, x, y) => {
  fx.star(x + 6, y - 30, 6, hex('#fff4c8'), 0.12);
  fx.burst(x + 6, y - 30, { n: 8, colors: [0xffd98a, 0xf0a33a], speed: [20, 50], life: [0.15, 0.3], drag: 3 });
});
registerVfx('bazaar.maul.plunge', (fx, x, y) => fx.burst(x, y - 20, { n: 10, colors: [0xf0a33a, 0x8f8aa8], speed: [30, 60], angle: -Math.PI / 2, spread: 0.6, life: [0.1, 0.25], drag: 3 }));
registerVfx('bazaar.maul.slam', (fx, x, y, dir) => {
  fx.ring(x + dir * 18, y - 2, 4, 40, 0xffd98a, 0.25);
  fx.burst(x + dir * 18, y - 2, { n: 30, colors: [0xffd98a, 0xf0a33a, 0xc26a1e, 0x5e4232, 0x3e2a24], speed: [50, 160], angle: -Math.PI / 2, spread: 2.4, life: [0.2, 0.55], g: 300, drag: 1.5, sizes: [[1, 1], [2, 2], [3, 2]] });
});
registerVfx('bazaar.darts.throw', (fx, x, y, dir) => fx.burst(x + dir * 8, y - 17, { n: 4, colors: [0xeef2f6, 0xb8c2cf], speed: [20, 40], angle: dir > 0 ? 0 : Math.PI, spread: 0.6, life: [0.06, 0.14], drag: 5 }));
registerVfx('bazaar.darts.stick', (fx, x, y) => fx.burst(x, y, { n: 4, colors: [0xb8c2cf, 0x7a8494], speed: [10, 40], life: [0.1, 0.25], g: 120 }));
registerVfx('bazaar.darts.bounce', (fx, x, y) => {
  fx.ring(x, y, 2, 12, 0xeef2f6, 0.14);
  fx.burst(x, y, { n: 8, colors: [0xeef2f6, 0xa3303f], speed: [30, 70], angle: Math.PI / 2, spread: 1.6, life: [0.1, 0.25], drag: 3 });
});
registerVfx('bazaar.rapier.ardor', (fx, x, y) => {
  const at = x < 0 ? nilAt(fx) : { x, y };
  if (!at) return;
  fx.ring(at.x, at.y - 12, 3, 22, 0xffc04a, 0.35);
  fx.burst(at.x, at.y - 12, { n: 22, colors: [0xff7a2a, 0xffc04a, 0xffb3a0, 0xfff6ee], speed: [10, 40], angle: -Math.PI / 2, spread: 1.4, life: [0.4, 0.9], g: -40, drag: 1.5, jitter: 6 });
});
