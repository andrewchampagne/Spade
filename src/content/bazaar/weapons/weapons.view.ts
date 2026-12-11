/**
 * The bazaar weapons in the level view (the Hammer, the Diamondback Shotgun, the Razor Deck and the Heartwood Staff; the
 * user, 2026-12-08: "make them all look cool, and go easy on the flashing lights"; 2026-12-11: "make the visuals of
 * the new weapon super cool"), view only. The framework's `NilView` always draws the core
 * `nil` sheet and `SlashView` the Edge's arcs, so this skin rides on the scene: the `nil.carddust` VFX (every level's
 * drop-in; re-played here exactly as core plays it) hooks the scene once, and then each frame, after `LevelScene.update`:
 * - Nil's sprite takes `bazaar-nil-<weapon>` in every clip that sheet holds: the weapon is in his hand when he idles,
 *   runs and jumps, and the swing's own four frames (startup, active, recovery) while he swings; before the next
 *   update it is handed back to `nil`;
 * - the Edge's slash is hidden for ours: the Hammer's amber crescents, a green or steel streak for the down pokes;
 * - the shots in flight (`state.weapon.shots`): the Razor Deck's spinning, steel-edged cards, the Staff's lances of
 *   light (a straight beam, a white-hot head, a glare of rays, a soft light) and the small burst where each one ends;
 * - the Staff's glowing orb (found by its brightest green in the sheet's frame): a soft halo and a few motes;
 * - the Hammer's Red Laser (`state.laser`): a charge at the raised head (a ring drawing in, a dotted aim line) and the
 *   beam of Crimson Weald red that fades over 0.4 s;
 * - the Stun Grenade (`state.grenade`; the user, 2026-12-09: "more of a fiery projectile rather than the flask"): a
 *   fireball with a streaming tail of flame and embers, the burst's fire and smoke, a ring of embers for as long as the
 *   stun lasts, and a halo of dazed amber sparks over every stunned enemy;
 * - the Shotgun: white-hot pellet tracers cooling to ember red, a muzzle blast along the shot (a fire cone, side jets,
 *   speed lines, a rolling smoke plume), a crimson shell flipped out on the pump that bounces and settles;
 * - the Cannonball (`state.cannon`): the fuse glowing at the barrel, a spinning iron ball with a molten trailing edge,
 *   a bow shock ahead of it and a tail of fire and smoke behind; speed lines and dust behind every enemy it sends
 *   flying; the shot's and the burst's shockwaves, fire, debris and smoke;
 * - the Razor Deck's Trump Card (`state.trump`): the card swelling over his head through three stages, whirling
 *   through the air on a gilt streak, and its burst (below, `drawTrump`).
 * Photosensitivity: no screen flashes, no flicker; glows swell and fall smoothly (under 2 Hz), and the rumble carries
 * the weight. Also the effects (`hammer.*`, `staff.*`, `cards.*`, `grenade.*`) and Heartwood's heal burst. Reads the sim
 * only. Math.random is fine.
 */
import type Phaser from 'phaser';
import { puff, registerVfx, CARD_RAMPS, RAMP, chips, sparks, type Fx } from '../../../phaser/vfx.ts';
import { store } from '../../../ui/store.ts';
import { nilSheetKey, weaponSheetKey } from '../../../phaser/nilLook.ts';
import type { SwingState } from '../../../sim/level/combat.ts';
import type { LevelSim } from '../../../sim/level/sim.ts';
import type { GrenadeState } from '../../../sim/level/grenade.ts';
import type { Shot } from '../../../sim/level/shots.ts';
import { CANNON, GRENADE, LASER, TRUMP } from '../../../sim/tuning.ts';
import type { CannonBall } from '../../../sim/level/cannon.ts';

const TS = 16;
const WEAPONS = ['hammer', 'shotgun', 'cards', 'staff'] as const;
type Wid = (typeof WEAPONS)[number];
const ATTACK = new Set(['side1', 'up', 'down']);

/** The Staff's greens, bright → deep (the sheet's own two, plus a pale heart and a shadow). */
const GREEN = [0xffffff, 0xd8ffe6, 0x8dffb4, 0x2f7a52, 0x12382a] as const;
/** The fireball's flame, white-hot → ember-dark, and the smoke it leaves. */
const FIRE = [0xffffff, 0xfff4c8, 0xffd98a, 0xff8a3a, 0xc8401e, 0x5e1a10] as const;
const SOOT = [0x5e4232, 0x3f2f2a, 0x2b2228] as const;
/** The Crimson Weald's red (DIAMONDS foliage and rose gold), hot → deep: the Hammer's laser. */
const RED = [0xffffff, 0xf2a0a8, 0xc8504f, 0xa3303f, 0x7a1f30, 0x571424] as const;
/** The Hammer's ember: white-hot, amber, orange, the dark of its lantern. */
const EMBER = [0xfff4c8, 0xffd98a, 0xff8a3a, 0xc26a1e, 0x5e4232] as const;
/** The Shotgun's powder flash, white-hot → gold → orange → ember, and its gunsmoke (a cool blue-grey that drifts). */
const BLAST = [0xffffff, 0xfff4c8, 0xffd98a, 0xffb84a, 0xff8a3a, 0xc8401e] as const;
const SMOKE = [0x8a8698, 0x5f5a70, 0x3e3a48] as const;
/** A spent shell: crimson hull, its dark, brass at the base. */
const SHELL = [0xb9524f, 0x8e3039, 0x5a1e27] as const;
/** The cannonball's iron, lit → shadow, and its glint. */
const IRON = { glint: 0xdfe6f8, lit: 0x8f8aa8, mid: 0x3e3a48, body: 0x2b2834, dark: 0x1b1922, ink: 0x0d0a10 } as const;

/** The bits of `LevelScene` this skin reads (private there: Request #9). */
interface SceneBits {
  d?: { sim: LevelSim };
  nil?: { sprite: Phaser.GameObjects.Sprite };
  slash?: { sprite: Phaser.GameObjects.Sprite };
  alpha?: number;
}

// ---- slash art: generated once per scene as 1-bit-per-colour pixel art (VFX), never scaled.
const W = 144;
const H = 128;
const OX = 72;
const OY = 86;
const DEG = Math.PI / 180;
interface Arc { cx: number; cy: number; r: number; a0: number; a1: number; t: number }
interface Streak { dir: 'side' | 'up' | 'down'; y: number; len: number; t: number }
type Shape = Arc | Streak;
const COLORS: Record<Wid, { rim: string; body: string; edge: string }> = {
  hammer: { rim: '#fff4c8', body: '#ffa84a', edge: '#8a3d12' },
  shotgun: { rim: '#fff4c8', body: '#ffb84a', edge: '#c8401e' },
  cards: { rim: '#f4f6ff', body: '#b8c4e8', edge: '#6a4a8a' },
  staff: { rim: '#d8ffe6', body: '#7dffa8', edge: '#2f7a52' },
};
const SHAPES: Record<Wid, Record<string, Shape>> = {
  // The Hammer: thick, slow, heavy crescents that follow the head: from over the shoulder down into the floor ahead
  // (1.3× its first cut with the boxes, `HAMMER_SIZE`; the user, 2026-12-09: "bigger").
  hammer: {
    side1: { cx: 3, cy: -20, r: 40, a0: -112, a1: 38, t: 12 },
    up: { cx: 0, cy: -38, r: 36, a0: 150, a1: 355, t: 12 },
    down: { cx: 0, cy: -2, r: 36, a0: -5, a1: 190, t: 12 },
  },
  // The Razor Deck, the Shotgun and the Staff throw from the hand: only the down pokes have a streak of their own (the
  // Shotgun's: a cone of powder flame under the feet).
  shotgun: { down: { dir: 'down', y: 0, len: 30, t: 9 } },
  cards: { down: { dir: 'down', y: 0, len: 26, t: 3 } },
  staff: { down: { dir: 'down', y: 0, len: 34, t: 5 } },
};
/** Per slash frame: the part of the sweep that shows [tail, head] and the band's weight. The Hammer sweeps in eight (smoother). */
type Reveal = readonly (readonly [number, number, number])[];
const REVEAL4: Reveal = [[0, 0.5, 1], [0, 1, 1], [0.3, 1, 0.75], [0.7, 1, 0.4]];
const REVEAL8: Reveal = [[0, 0.3, 1], [0, 0.6, 1], [0, 0.85, 1], [0, 1, 1], [0.15, 1, 0.92], [0.35, 1, 0.78], [0.55, 1, 0.6], [0.75, 1, 0.4]];
const REVEALS: Record<Wid, Reveal> = { hammer: REVEAL8, shotgun: REVEAL4, cards: REVEAL4, staff: REVEAL4 };
/** Nil's swing frames in each weapon's sheet (`assets/bazaar/nilkit.ts`, `SWING_FRAMES`). */
const SWING_FRAMES: Record<Wid, number> = { hammer: 8, shotgun: 4, cards: 4, staff: 4 };

function slashSheet(scene: Phaser.Scene, w: Wid): string {
  const key = `bazaar-slash-${w}`;
  if (scene.textures.exists(key)) return key;
  const clips = Object.keys(SHAPES[w]);
  const reveal = REVEALS[w];
  const FRAMES = reveal.length;
  const tex = scene.textures.createCanvas(key, W * FRAMES, H * Math.max(1, clips.length));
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
      const [lo, hi, fade] = reveal[f]!;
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
        // A streak from the hand outward: a bright tip, a tapering body; frames: out, full, thin, sliver.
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

/**
 * Frame of a swing by its own timing: 0 startup, 1 active, 2 early recovery, 3 late recovery. The Hammer's eight:
 * lifted and cocked back (startup), three down through the arc (active), held, lifted (recovery).
 */
function swingFrame(sw: SwingState, frames: number): number {
  const { startup, active, recovery } = sw.def;
  const t = sw.tick;
  if (frames === 8) {
    if (t < startup) return t < startup / 2 ? 0 : 1;
    if (t < startup + active) return t < startup + active * 0.25 ? 2 : t < startup + active * 0.5 ? 3 : 4;
    const r = t - startup - active;
    return r < recovery * 0.3 ? 5 : r < recovery * 0.65 ? 6 : 7;
  }
  if (t < startup) return 0;
  if (t < startup + active) return 1;
  return t < startup + active + recovery / 3 ? 2 : 3;
}
/** The slash frame: by ticks into the active window, −1 when hidden (eight frames for the Hammer, over the same span). */
function slashFrame(sw: SwingState, frames: number): number {
  const t = sw.tick - sw.def.startup;
  const n = Math.max(sw.def.active, 8);
  if (t < 0) return -1;
  if (frames === 8) {
    const f = Math.floor(t / ((n * 1.3) / 8));
    return f < 8 ? f : -1;
  }
  return t < n * 0.25 ? 0 : t < n * 0.5 ? 1 : t < n * 0.8 ? 2 : t < n * 1.2 ? 3 : -1;
}

interface Skin {
  readonly scene: Phaser.Scene & SceneBits;
  readonly fx: Fx;
  readonly slash: Phaser.GameObjects.Sprite;
  /** Whole-pixel art over the world (shots, the stun halos, the gas ring). */
  readonly gfx: Phaser.GameObjects.Graphics;
  /** Soft additive glows (a missile's halo, the orb, the cloud). */
  readonly glow: Phaser.GameObjects.Graphics;
  /** Where each frame of the Staff's sheet keeps its orb (frame name → px from the sprite's origin). */
  readonly orbs: Map<string, { x: number; y: number } | null>;
  swapped: boolean;
  hits: number;
  t: number;
  lastBurst: number;
  /** Shells due out of the Shotgun on the pump (skin time). */
  shells: number[];
  /** Skin time of the last Cannonball blow: enemies sliding fast within ~0.6 s get speed lines. */
  cannonAt: number;
}
const skins = new WeakMap<Phaser.Scene, Skin>();

const clipOf = (sw: SwingState): string => (sw.kind === 'side' ? 'side1' : sw.kind);

/** A melee hit's own impact on top of the framework's spark (the Hammer's embers, the pokes' green and steel). */
function impact(fx: Fx, w: Wid, x: number, y: number, dir: number): void {
  if (w === 'hammer') {
    fx.burst(x, y, { n: 14, ramp: EMBER, speed: [40, 150], angle: dir > 0 ? 0 : Math.PI, spread: 2.2, life: [0.18, 0.45], g: 240, drag: 2, glow: 1, streak: 0.016 });
    fx.ring(x, y, 3, 18, 0xffd98a, 0.18);
  } else if (w === 'staff') {
    fx.star(x, y, 6, 0xd8ffe6, 0.1);
    fx.burst(x, y, { n: 8, ramp: GREEN, speed: [30, 100], life: [0.15, 0.35], drag: 3, glow: 1 });
  } else if (w === 'shotgun') {
    fx.star(x, y, 5, 0xfff4c8, 0.07);
    fx.burst(x, y, { n: 10, ramp: BLAST, speed: [50, 170], angle: Math.PI / 2, spread: 2.4, life: [0.1, 0.3], g: 200, drag: 3, glow: 1, streak: 0.016 });
  } else {
    fx.burst(x, y, { n: 6, ramp: RAMP.steel, speed: [30, 100], life: [0.1, 0.25], g: 160, drag: 3, glow: 1 });
  }
}

function install(fx: Fx): void {
  const scene = fx.gfx.scene as Phaser.Scene & SceneBits;
  if (skins.has(scene)) return;
  const skin: Skin = {
    scene, fx,
    slash: scene.add.sprite(0, 0, '__DEFAULT').setOrigin(OX / W, OY / H).setDepth(110).setVisible(false),
    gfx: scene.add.graphics().setDepth(110),
    glow: scene.add.graphics().setDepth(109).setBlendMode('ADD'),
    orbs: new Map(),
    swapped: false,
    hits: 0,
    t: 0,
    lastBurst: 0,
    shells: [],
    cannonAt: -9,
  };
  skins.set(scene, skin);
  for (const w of WEAPONS) slashSheet(scene, w);
  scene.events.on('preupdate', () => {
    // Hand Nil's sprite back to the core sheet before NilView picks this frame's clip.
    const s = scene.nil?.sprite;
    if (skin.swapped && s && scene.textures.exists(nilSheetKey())) s.setTexture(nilSheetKey(), 'idle/0');
    skin.swapped = false;
  });
  scene.events.on('postupdate', (_t: number, dt: number) => draw(skin, (dt || 16) / 1000));
  scene.events.once('shutdown', () => skins.delete(scene));
}

/** The brightest green pixel of a Staff frame: its orb (cached per frame; px from the sprite's origin). */
function orbOf(skin: Skin, sheet: string, name: string): { x: number; y: number } | null {
  const hit = skin.orbs.get(name);
  if (hit !== undefined) return hit;
  let out: { x: number; y: number } | null = null;
  try {
    const tex = skin.scene.textures.get(sheet);
    const fr = tex.get(name);
    const c = document.createElement('canvas');
    c.width = fr.cutWidth;
    c.height = fr.cutHeight;
    const g = c.getContext('2d');
    if (g) {
      g.drawImage(tex.getSourceImage() as CanvasImageSource, fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, 0, 0, fr.cutWidth, fr.cutHeight);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let sx = 0;
      let sy = 0;
      let n = 0;
      for (let y = 0; y < c.height; y++)
        for (let x = 0; x < c.width; x++) {
          const i = (y * c.width + x) * 4;
          if (d[i + 3]! > 0 && d[i] === 0x8d && d[i + 1] === 0xff && d[i + 2] === 0xb4) {
            sx += x;
            sy += y;
            n++;
          }
        }
      // The origin is (0.5, 52/60): the feet row of Nil's 48 × 60 frame.
      if (n > 0) out = { x: sx / n + 0.5 - c.width / 2, y: sy / n + 0.5 - (c.height * 52) / 60 };
    }
  } catch {
    out = null;
  }
  skin.orbs.set(name, out);
  return out;
}

/** A filled whole-pixel disc. */
function disc(g: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number, color: number, alpha: number): void {
  g.fillStyle(color, alpha);
  for (let dy = -r; dy <= r; dy++) {
    const h = Math.floor(Math.sqrt(r * r - dy * dy));
    g.fillRect(cx - h, cy + dy, 2 * h + 1, 1);
  }
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** The luminous trail's cyan, hot → cold (the same family as the rest of the Deck's glints). */
const LUMEN = [0xe8fffb, 0xa8fff0, 0x5fe3d2, 0x1f8a7f, 0x0f3b3f] as const;

/**
 * One card in flight (the user: "like the gatling gun in terraria with luminite bullets"): a short ivory card with a
 * steel leading edge, turned along its curving heading, trailing a luminous streak of cyan that thins and cools behind
 * it (whole pixels from the sim's trail), with a faint halo.
 */
function drawCard(skin: Skin, s: Shot, x: number, y: number): void {
  const g = skin.gfx;
  const n = s.trail.length / 2;
  for (let i = 0; i < n - 1; i++) {
    const f = i / Math.max(1, n - 1);
    const tx = Math.round(s.trail[i * 2]! * TS);
    const ty = Math.round(s.trail[i * 2 + 1]! * TS);
    g.fillStyle(LUMEN[f > 0.75 ? 1 : f > 0.5 ? 2 : f > 0.25 ? 3 : 4]!, 0.25 + 0.65 * f);
    const w = f > 0.6 ? 2 : 1;
    g.fillRect(tx, ty, w, w);
  }
  const ux = Math.cos(s.a);
  const uy = Math.sin(s.a);
  // The card: 7 long, 3 wide, along the heading (a pixel is the card when it lies inside that rectangle).
  for (let dy = -5; dy <= 5; dy++)
    for (let dx = -5; dx <= 5; dx++) {
      const along = dx * ux + dy * uy;
      const across = -dx * uy + dy * ux;
      if (Math.abs(along) > 3.6 || Math.abs(across) > 1.9) continue;
      const edge = Math.abs(across) > 1.1 || along > 2.6;
      g.fillStyle(along > 2.6 ? 0xffffff : edge ? 0xdfe6f8 : s.id % 2 ? 0xece6dc : 0xf2d5d8, 1);
      g.fillRect(x + dx, y + dy, 1, 1);
    }
  // A crimson or ink pip on its face, and the halo.
  g.fillStyle(s.id % 2 ? 0x8e3039 : 0x2b2834, 1);
  g.fillRect(Math.round(x - ux), Math.round(y - uy), 1, 1);
  disc(skin.glow, x, y, 3, 0x1f8a7f, 0.1);
}

/**
 * One lance of light in flight (the user, 2026-12-09: "a straight glaring light towards the enemy"): a dead-straight
 * beam from where it was a few ticks ago to the head, deep green at the tail through pale green to a white core, a
 * white-hot head drawn out along the line of flight, a glare of short rays across it and a long spike ahead, and a
 * soft green halo and light. Whole pixels; nothing flickers.
 */
function drawBolt(skin: Skin, s: Shot, x: number, y: number, hold: boolean): void {
  const { gfx: g, glow, fx } = skin;
  const reduced = store.settings.value.reducedMotion;
  const ux = Math.cos(s.a);
  const uy = Math.sin(s.a);
  // The beam: back along the line of flight to the oldest trail point (at most 44 px), widening toward the head.
  const tx = s.trail[0]! * TS;
  const ty = s.trail[1]! * TS;
  const len = Math.min(44, Math.hypot(x - tx, y - ty));
  for (let i = 0; i <= len; i++) {
    const f = len > 0 ? 1 - i / len : 1; // 1 at the head, 0 at the tail
    const px = Math.round(x - ux * i);
    const py = Math.round(y - uy * i);
    const half = f > 0.45 ? 1 : 0;
    g.fillStyle(f > 0.7 ? 0xd8ffe6 : f > 0.35 ? 0x8dffb4 : 0x2f7a52, 0.2 + 0.7 * f);
    g.fillRect(px - half, py - half, 1 + 2 * half, 1 + 2 * half);
    if (f > 0.55) {
      g.fillStyle(0xffffff, f);
      g.fillRect(px, py, 1, 1);
    }
    if (i % 5 === 0) disc(glow, px, py, 3, 0x4fbf86, 0.07 * f);
  }
  // The head: white-hot, drawn out along the flight (5 px ahead and behind, 2 across), pale green at its edge.
  for (let dy = -6; dy <= 6; dy++)
    for (let dx = -6; dx <= 6; dx++) {
      const along = dx * ux + dy * uy;
      const across = Math.abs(-dx * uy + dy * ux);
      if (Math.abs(along) > 5.2) continue;
      const w = 2.4 * (1 - Math.max(0, Math.abs(along) - 1.5) / 4.2);
      if (across > w) continue;
      g.fillStyle(across < w * 0.45 ? 0xffffff : across < w * 0.8 ? 0xd8ffe6 : 0x8dffb4, 1);
      g.fillRect(x + dx, y + dy, 1, 1);
    }
  // The glare: a long spike ahead and short rays across the head, fading out.
  const ray = (dx: number, dy: number, from: number, len: number): void => {
    for (let k = from; k <= len; k++) {
      g.fillStyle(k > len - 2 ? 0x8dffb4 : 0xd8ffe6, 0.95 - (0.6 * (k - from)) / Math.max(1, len - from));
      g.fillRect(Math.round(x + dx * k), Math.round(y + dy * k), 1, 1);
    }
  };
  ray(ux, uy, 6, 11);
  ray(-uy, ux, 3, 7);
  ray(uy, -ux, 3, 7);
  disc(glow, x, y, 8, 0x2f7a52, 0.1);
  disc(glow, x, y, 4, 0xd8ffe6, 0.14);
  if (hold) return;
  fx.light(x, y, 36, 0xa8ffcf, 0.08);
  // A few pale motes shed off the beam.
  if (Math.random() < (reduced ? 0.08 : 0.25)) fx.burst(x - ux * 8, y - uy * 8, { n: 1, ramp: GREEN, speed: [4, 18], life: [0.25, 0.5], drag: 2, glow: 1, shape: 'mote', jitter: 2 });
}

/**
 * One pellet in flight: a white-hot head on a short tracer that cools to gold, orange and ember red behind it (it grows
 * out of the muzzle over its first ticks), with a small warm halo. Whole pixels.
 */
function drawPellet(skin: Skin, s: Shot, x: number, y: number): void {
  const g = skin.gfx;
  const ux = Math.cos(s.a);
  const uy = Math.sin(s.a);
  const len = Math.min(9, 2 + s.t * 2);
  for (let i = Math.round(len); i >= 1; i--) {
    const f = i / len;
    g.fillStyle(f < 0.3 ? BLAST[1] : f < 0.55 ? BLAST[3] : f < 0.8 ? BLAST[4] : BLAST[5], 1 - 0.65 * f);
    g.fillRect(Math.round(x - ux * i), Math.round(y - uy * i), 1, 1);
  }
  g.fillStyle(0xffffff, 1);
  g.fillRect(x, y, 1, 1);
  g.fillRect(Math.round(x + ux), Math.round(y + uy), 1, 1);
  disc(skin.glow, x, y, 2, 0xff8a3a, 0.16);
}

/** The barrel's tip while the Cannonball's fuse burns (px): Nil's hand, then along the shouldered gun. */
function cannonMuzzle(sim: LevelSim): { x: number; y: number } {
  const p = sim.state.player;
  const SUB = 32;
  return {
    x: Math.round(((p.x + p.w / 2) / SUB + p.facing * (CANNON.ahead + CANNON.barrel)) * TS),
    y: Math.round(((p.y + p.h) / SUB - CANNON.height) * TS),
  };
}

/**
 * The Cannonball in flight: a tail of fire then smoke streaming back along its arc; a bow shock of pale air ahead of
 * it; the ball itself, iron lit from the top left with a glint, a molten orange-to-red edge on its trailing side and a
 * dark seam turning as it rolls; a warm halo and light, and embers shed off the back. Whole pixels; nothing flickers.
 */
function drawCannonball(skin: Skin, b: CannonBall, x: number, y: number, hold: boolean): void {
  const { gfx: g, glow, fx } = skin;
  const R = Math.max(3, Math.round(4 * b.scale));
  const sp = Math.hypot(b.vx, b.vy) || 1;
  const ux = b.vx / sp;
  const uy = b.vy / sp;
  // The tail: smoke at the far end, then fire, thickening toward the ball.
  const n = b.trail.length / 2;
  for (let i = 0; i < n - 1; i++) {
    const f = i / Math.max(1, n - 1);
    const tx = Math.round(b.trail[i * 2]! * TS);
    const ty = Math.round(b.trail[i * 2 + 1]! * TS);
    if (f < 0.45) disc(g, tx, Math.round(ty - (1 - f) * 3), Math.round(1 + 3 * f), SMOKE[f < 0.2 ? 2 : 1], 0.18 + 0.4 * f);
    else disc(g, tx, ty, Math.round(1 + (R - 1) * (f - 0.3)), f > 0.85 ? BLAST[2] : f > 0.65 ? BLAST[4] : BLAST[5], 0.35 + 0.55 * f);
  }
  // The bow shock: a thin pale arc a few px ahead, ±70°.
  for (let k = -7; k <= 7; k++) {
    const a = Math.atan2(uy, ux) + (k / 7) * 1.22;
    const r = R + 3 + Math.abs(k) * 0.35;
    g.fillStyle(0xdfe6f8, 0.4 - Math.abs(k) * 0.035);
    g.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 1, 1);
  }
  // The ball: ink rim, iron body lit from the top left, a molten trailing edge, the rolling seam, the glint.
  const seamA = b.spin * Math.PI * 2;
  for (let dy = -R - 1; dy <= R + 1; dy++)
    for (let dx = -R - 1; dx <= R + 1; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > R + 0.5) continue;
      let c: number;
      if (d > R - 0.5) c = IRON.ink;
      else {
        const lit = (-dx - dy) / (R * 1.41);
        const back = -(dx * ux + dy * uy) / R;
        const seam = Math.abs(dx * Math.sin(seamA) - dy * Math.cos(seamA)) < 0.6 && d < R - 1;
        if (back > 0.55 && d > R - 2.2) c = back > 0.8 ? BLAST[3] : BLAST[5];
        else if (seam) c = IRON.dark;
        else c = lit > 0.45 ? IRON.lit : lit > 0 ? IRON.mid : IRON.body;
      }
      g.fillStyle(c, 1);
      g.fillRect(x + dx, y + dy, 1, 1);
    }
  g.fillStyle(IRON.glint, 1);
  g.fillRect(x - Math.round(R * 0.45), y - Math.round(R * 0.45), 1, 1);
  disc(glow, x, y, R + 6, 0xc8401e, 0.12);
  disc(glow, Math.round(x - ux * R), Math.round(y - uy * R), R, 0xffb84a, 0.14);
  if (hold) return;
  fx.light(x, y, 48, 0xffb84a, 0.1);
  if (Math.random() < (store.settings.value.reducedMotion ? 0.3 : 0.7)) {
    fx.burst(x - ux * R, y - uy * R, { n: 1, ramp: BLAST, cool: 0.3, speed: [20, 60], angle: Math.atan2(-uy, -ux), spread: 1, life: [0.2, 0.45], g: 60, drag: 2, glow: 1, shape: 'mote', jitter: 2 });
  }
}

/** The fuse at the barrel, the ball, the burst's haze, and speed lines behind whatever it sent flying. */
function drawCannon(skin: Skin, sim: LevelSim, alpha: number, hold: boolean): void {
  const { gfx: g, glow, fx } = skin;
  const c = sim.state.cannon;
  if (c.charge) {
    const u = Math.min(1, c.charge.tick / CANNON.charge);
    const m = cannonMuzzle(sim);
    // The barrel heats: a swelling glow, a ring of sparks drawing in, a white-hot point.
    disc(glow, m.x, m.y, Math.round(3 + 6 * u), 0xc8401e, 0.16 + 0.14 * u);
    disc(glow, m.x, m.y, Math.round(1 + 3 * u), 0xffd98a, 0.2 + 0.2 * u);
    const rr = Math.round(14 * (1 - u) + 3);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - u * 2.4;
      g.fillStyle(i % 3 ? BLAST[3] : BLAST[1], 0.85);
      g.fillRect(Math.round(m.x + Math.cos(a) * rr), Math.round(m.y + Math.sin(a) * rr), 1, 1);
    }
    g.fillStyle(0xffffff, u);
    g.fillRect(m.x, m.y, 1, 1);
    if (!hold) fx.light(m.x, m.y, 26 + 20 * u, 0xff8a3a, 0.06);
  }
  const b = c.ball;
  if (b) drawCannonball(skin, b, Math.round(lerp(b.prevX, b.x, alpha) * TS), Math.round(lerp(b.prevY, b.y, alpha) * TS), hold);
  const bu = c.burst;
  if (bu) {
    const t = bu.tick / CANNON.burstLife;
    const R = Math.round(bu.radius * TS * (0.55 + 0.45 * Math.min(1, t * 3)));
    disc(glow, Math.round(bu.x * TS), Math.round(bu.y * TS), R, 0x5e1a10, 0.1 * (1 - t));
    disc(glow, Math.round(bu.x * TS), Math.round(bu.y * TS), Math.round(R * 0.5), 0xff8a3a, 0.08 * (1 - t));
  }
  // Speed lines behind every enemy sliding fast after a blow (a cannon's shove), and dust kicked up at its feet.
  if (skin.t - skin.cannonAt > 0.7) return;
  for (const a of sim.state.actors) {
    const vx = a.x - a.prevX;
    if (Math.abs(vx) < 0.11 || a.kind === 'boss') continue;
    const px = lerp(a.prevX, a.x, alpha) * TS;
    const py = lerp(a.prevY, a.y, alpha) * TS;
    const back = vx > 0 ? -1 : 1;
    const h = a.hitbox.h;
    const k = Math.min(1, Math.abs(vx) / 0.4);
    for (let j = 0; j < 3; j++) {
      const ly = Math.round(py - h * (0.25 + j * 0.25));
      const x0 = Math.round(px + back * (a.hitbox.w / 2 + 2 + j * 2));
      const len = Math.round((6 + 6 * k) * (j === 1 ? 1.3 : 1));
      g.fillStyle(j === 1 ? 0xfff4c8 : 0xdfe6f8, 0.5 * k);
      g.fillRect(back < 0 ? x0 - len : x0, ly, len, 1);
    }
    if (!hold && Math.random() < 0.35 * k) puff(fx, px + back * 3, py - 1, back * 12, -8, 1, 4, 0.35);
  }
}

// ---- ♦ The Razor Deck's Trump Card (the user, 2026-12-11: "a charge of a card that becomes bigger and bigger (like 3
// stages) where the buildup is super big and the release determines the size, blast radius, and damage"): one card
// held over his head that pops bigger at each stage (an overshoot), a dotted ring filling toward the next stage, gilt
// motes circling faster and light drawn in harder as it grows, a glint sweeping its face; thrown, it whirls along its
// heading trailing a gilt streak; its burst is a ring of gilt racing out to the stage's radius.

/** The card's size (px) at each stage: a pip, a hand-card, a card as tall as he is. */
const TRUMP_W = [7, 13, 21] as const;
const TRUMP_H = [10, 18, 29] as const;
/** Its pip at each stage (`#` ink). */
const TRUMP_PIP: readonly (readonly string[])[] = [
  ['.#.', '###', '.#.'],
  ['..#..', '.###.', '#####', '#####', '#.#.#', '..#..', '.###.'],
  ['....#....', '...###...', '..#####..', '.#######.', '#########', '#########', '#########', '.###.###.', '....#....', '...###...'],
];
/** Spin (rad per sim tick) in flight: the small card whirls fastest. */
const TRUMP_SPIN = [0.32, 0.24, 0.17] as const;
const GILT_TRAIL = [0x8a6a2a, 0xc9a352, 0xf0d38a, 0xfff4c8] as const;

const easeBack = (u: number): number => {
  const c = 2.2;
  return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2;
};

/**
 * The card, `w` × `h`, turned by `angle` (each pixel tested inside the turned rectangle: procedural, never a scaled
 * sprite): a dark gilt edge, a gilt rim, ivory, an inner gilt line on the big card, the stage's spade; a glint band
 * crosses its face at `shine` (−1 none).
 */
function trumpCard(g: Phaser.GameObjects.Graphics, cx: number, cy: number, w: number, h: number, angle: number, stage: number, shine: number): void {
  const R = Math.ceil(Math.hypot(w, h) / 2) + 1;
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const hw = w / 2;
  const hh = h / 2;
  const pip = TRUMP_PIP[stage]!;
  const pw = pip[0]!.length;
  const ph = pip.length;
  for (let dy = -R; dy <= R; dy++)
    for (let dx = -R; dx <= R; dx++) {
      const lx = (dx + 0.5) * ca + (dy + 0.5) * sa;
      const ly = -(dx + 0.5) * sa + (dy + 0.5) * ca;
      if (Math.abs(lx) > hw || Math.abs(ly) > hh) continue;
      const ex = hw - Math.abs(lx);
      const ey = hh - Math.abs(ly);
      let c: number;
      if (ex < 1 || ey < 1) c = 0x8a6a2a;
      else if (ex < 2 || ey < 2) c = 0xf0d38a;
      else if (stage === 2 && (Math.floor(ex) === 3 || Math.floor(ey) === 3) && ex >= 3 && ey >= 3) c = 0xc9a352;
      else {
        const px = Math.floor(lx + pw / 2);
        const py = Math.floor(ly + ph / 2);
        c = px >= 0 && py >= 0 && px < pw && py < ph && pip[py]![px] === '#' ? 0x0d0a10 : 0xece6dc;
      }
      if (shine >= 0 && Math.abs(lx + ly - shine) < 1.2 && c !== 0x0d0a10) c = c === 0xece6dc ? 0xffffff : 0xfff4c8;
      g.fillStyle(c, 1).fillRect(cx + dx, cy + dy, 1, 1);
    }
}

function drawTrump(skin: Skin, sim: LevelSim, alpha: number, hold: boolean): void {
  const tr = sim.state.trump;
  const { gfx: g, glow, fx } = skin;
  const nil = skin.scene.nil?.sprite;
  const reduced = store.settings.value.reducedMotion;
  const T = skin.t;
  if (tr.charge && nil) {
    const ch = tr.charge;
    const st = ch.stage;
    const feet = nil.flipY ? nil.y + 16 : nil.y;
    const cx = Math.round(nil.x + sim.state.player.facing * TRUMP.ahead * TS);
    const cy = Math.round(feet - TRUMP.height * TS + (reduced ? 0 : Math.round(Math.sin(T * 4))));
    // The pop: from the last stage's size to this one's with an overshoot, over 8 ticks.
    const at = TRUMP.stages[st]!.at;
    const pop = st === 0 ? Math.min(1, ch.tick / 8) : Math.min(1, (ch.tick - at) / 8);
    const k = easeBack(pop);
    const w0 = st === 0 ? 2 : TRUMP_W[st - 1]!;
    const h0 = st === 0 ? 3 : TRUMP_H[st - 1]!;
    const w = Math.max(2, Math.round(w0 + (TRUMP_W[st]! - w0) * k));
    const h = Math.max(3, Math.round(h0 + (TRUMP_H[st]! - h0) * k));
    const R = Math.hypot(w, h) / 2;
    // Light drawn in: short streaks racing toward the card from a wide ring, harder each stage.
    const n = [6, 10, 16][st]!;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (hash01(i) - 0.5);
      const ph = (T * (1.4 + st * 0.7) + hash01(i + 40)) % 1;
      const r0 = R + 26 + st * 8;
      const rr = r0 - (r0 - R - 2) * ph;
      const len = 3 + st * 2;
      g.fillStyle(i % 3 ? 0xffd98a : 0xfff4c8, 0.35 + 0.5 * ph);
      for (let j = 0; j < len; j++) g.fillRect(Math.round(cx + Math.cos(a) * (rr + j)), Math.round(cy + Math.sin(a) * (rr + j)), 1, 1);
    }
    // The ring toward the next stage: 24 dots lit clockwise; full (stage 3), it turns, every other dot bright.
    const next = TRUMP.stages[st + 1];
    const fill = next ? (ch.tick - at) / (next.at - at) : 1;
    const rr = Math.round(R + 5);
    for (let i = 0; i < 24; i++) {
      const a = -Math.PI / 2 + (i / 24) * Math.PI * 2 + (next ? 0 : T * 1.5);
      const lit = next ? i / 24 < fill : i % 2 === 0;
      g.fillStyle(lit ? 0xfff4c8 : 0x8a6a2a, lit ? 1 : 0.6).fillRect(Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr * 1.15), 1, 1);
    }
    // Gilt motes circling it, more and faster each stage.
    const m = [3, 5, 8][st]!;
    for (let i = 0; i < m; i++) {
      const a = T * (2 + st) + (i / m) * Math.PI * 2;
      g.fillStyle(0xf0d38a, 1).fillRect(Math.round(cx + Math.cos(a) * (R + 9)), Math.round(cy + Math.sin(a) * (R + 9) * 0.5), 1, 1);
    }
    const shine = ((T * 1.2) % 1.6) * (w + h) - (w + h) * 0.6;
    trumpCard(g, cx, cy, w, h, 0, st, shine);
    disc(glow, cx, cy, Math.round(R * 1.5), 0xffd98a, 0.07 + 0.05 * st + (next ? 0 : 0.04 * Math.sin(T * 6)));
    if (!hold) fx.light(cx, cy, 30 + st * 22, 0xffe0a8, 0.06 + 0.03 * st);
  }
  const c = tr.card;
  if (c) {
    const x = Math.round(lerp(c.prevX, c.x, alpha) * TS);
    const y = Math.round(lerp(c.prevY, c.y, alpha) * TS);
    const st = c.stage;
    const w = Math.round(TRUMP_W[st]! * c.scale);
    const h = Math.round(TRUMP_H[st]! * c.scale);
    // The trail: a gilt streak from the oldest point to the card, thickening and brightening toward it.
    const n = c.trail.length / 2;
    for (let i = 1; i < n; i++) {
      const k = i / Math.max(1, n - 1);
      const ax = c.trail[(i - 1) * 2]! * TS;
      const ay = c.trail[(i - 1) * 2 + 1]! * TS;
      const bx = c.trail[i * 2]! * TS;
      const by = c.trail[i * 2 + 1]! * TS;
      const r = Math.round(k * (1 + st * 1.5));
      g.fillStyle(GILT_TRAIL[Math.min(3, Math.floor(k * 4))]!, 0.35 + 0.6 * k);
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
      for (let j = 0; j <= steps; j++) {
        const px = Math.round(ax + ((bx - ax) * j) / steps);
        const py = Math.round(ay + ((by - ay) * j) / steps);
        g.fillRect(px - r, py - r, 2 * r + 1, 2 * r + 1);
      }
    }
    const spin = (c.tick + alpha) * TRUMP_SPIN[st]! * c.dir;
    trumpCard(g, x, y, w, h, spin, st, -1);
    disc(glow, x, y, Math.round(Math.hypot(w, h) * 0.8), 0xffd98a, 0.1 + 0.04 * st);
    if (!hold) fx.light(x, y, 26 + st * 18, 0xffe0a8, 0.07);
  }
  const b = tr.burst;
  if (b) {
    const u = Math.min(1, b.tick / TRUMP.burstLife);
    const R = b.radius * TS * (1 - (1 - u) ** 3);
    const fade = Math.ceil((1 - u) * 4) / 4;
    const N = Math.max(24, Math.round(R * 2 * Math.PI));
    const thick = u < 0.4 ? 2 : 1;
    g.fillStyle(u < 0.25 ? 0xfff4c8 : 0xf0d38a, fade);
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      g.fillRect(Math.round(b.x * TS + Math.cos(a) * R), Math.round(b.y * TS + Math.sin(a) * R), thick, thick);
    }
    disc(glow, Math.round(b.x * TS), Math.round(b.y * TS), Math.round(R), 0xffd98a, 0.08 * fade);
  }
}

/** A stable 0–1 per index (the streaks' angles and phases hold still from frame to frame). */
function hash01(i: number): number {
  return ((Math.imul(i + 1, 2654435761) >>> 0) % 1000) / 1000;
}

/** The Shotgun's spent shells, flipped out of the receiver on the pump: they tumble, bounce and settle. */
function ejectShells(skin: Skin, sim: LevelSim): void {
  if (!skin.shells.length || skin.t < skin.shells[0]!) return;
  skin.shells.shift();
  const nil = skin.scene.nil?.sprite;
  if (!nil || !nil.visible) return;
  const f = sim.state.player.facing;
  skin.fx.burst(nil.x + f * 3, nil.y - 16, { n: 1, ramp: SHELL, speed: [70, 110], angle: -Math.PI / 2 - f * 0.9, spread: 0.3, life: [1.2, 1.6], g: 560, drag: 0.5, bounce: 0.45, shape: 'shard', spin: 3, sizes: [[3, 2]] });
  puff(skin.fx, nil.x + f * 3, nil.y - 16, -f * 6, -10, 1, 3, 0.4, SMOKE);
}

/** The Red Laser: the charge at the raised head and the fading beam (all whole pixels; nothing flickers). */
function drawLaser(skin: Skin, sim: LevelSim): void {
  const { gfx: g, glow, fx } = skin;
  const l = sim.state.laser;
  const p = sim.state.player;
  const SUB = 32;
  if (l.charge) {
    const u = Math.min(1, l.charge.tick / LASER.charge);
    const hx = Math.round(((p.x + p.w / 2) / SUB + p.facing * LASER.ahead) * TS);
    const hy = Math.round(((p.y + p.h) / SUB - LASER.height) * TS);
    // A glow that swells on the head, a ring drawing in, and a dotted line of where it will go.
    disc(glow, hx, hy, Math.round(4 + 6 * u), 0xa3303f, 0.14 + 0.16 * u);
    disc(glow, hx, hy, Math.round(2 + 3 * u), 0xf2a0a8, 0.2 + 0.2 * u);
    const rr = Math.round(16 * (1 - u) + 4);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + u * 2;
      g.fillStyle(i % 2 ? 0xf2a0a8 : 0xc8504f, 0.8);
      g.fillRect(Math.round(hx + Math.cos(a) * rr), Math.round(hy + Math.sin(a) * rr), 1, 1);
    }
    let dx: number = p.facing * 6;
    let dy = (p.y + p.h) / SUB - 1 - hy / TS;
    if (l.charge.tx !== null && l.charge.ty !== null) {
      dx = l.charge.tx - hx / TS;
      dy = l.charge.ty - hy / TS;
    }
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    for (let i = 6; i < LASER.range * TS; i += 5) {
      const x = hx + ux * i;
      const y = hy + uy * i;
      if (sim.level.map.solid(Math.floor(x / TS), Math.floor(y / TS))) break;
      g.fillStyle(0xc8504f, 0.18 + 0.4 * u);
      g.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    fx.light(hx, hy, 30 + 20 * u, 0xff6a6a, 0.06);
  }
  const b = l.beam;
  if (!b) return;
  const t = b.tick / LASER.life;
  const fade = Math.min(1, b.tick / 4) * Math.pow(1 - t, 0.7);
  const x0 = b.x0 * TS;
  const y0 = b.y0 * TS;
  const len = Math.hypot((b.x1 - b.x0) * TS, (b.y1 - b.y0) * TS);
  const ux = len > 0 ? ((b.x1 - b.x0) * TS) / len : 1;
  const uy = len > 0 ? ((b.y1 - b.y0) * TS) / len : 0;
  const k = b.halfWidth / LASER.halfWidth;
  const layers: readonly [number, number, number, number, boolean][] = [
    [Math.round(6 * k * fade), 0x7a1f30, 0.26, 0, true],
    [Math.round(3.4 * k * fade), 0xa3303f, 1, 0, false],
    [Math.round(2.2 * k * fade), 0xc8504f, 1, 0, false],
    [Math.round(1.1 * k * fade), 0xf2a0a8, 0.9, 0, false],
    [Math.round(0.4 * k * fade), 0xffffff, 0.9, 0, false],
  ];
  for (const [r, color, alpha, , soft] of layers) {
    if (r < 0 || (r === 0 && color !== 0xffffff && color !== 0xf2a0a8 && color !== 0xc8504f)) continue;
    const gr = soft ? glow : g;
    gr.fillStyle(color, alpha);
    for (let i = 0; i <= len; i++) gr.fillRect(Math.round(x0 + ux * i) - r, Math.round(y0 + uy * i) - r, 2 * r + 1, 2 * r + 1);
  }
  // The muzzle's and the end's discs, and a soft light along the middle.
  disc(glow, Math.round(x0), Math.round(y0), Math.round(8 * fade), 0xa3303f, 0.2);
  disc(glow, Math.round(b.x1 * TS), Math.round(b.y1 * TS), Math.round(5 * fade), 0xa3303f, 0.2);
  if (sim.state.hitstop <= 0) fx.light((x0 + b.x1 * TS) / 2, (y0 + b.y1 * TS) / 2, Math.min(110, len * 0.6), 0xc8504f, 0.08);
}

/**
 * The fireball in flight: a tail of flame streaming back along its arc (the sim's trail, deep red at the end through
 * orange to gold), tongues of flame licking back off the head, a white-hot heart in an orange body with an ember rim,
 * a warm halo and light, and embers rising off it. Whole pixels; the tongues sway slowly, nothing flickers.
 */
function drawFireball(skin: Skin, gr: GrenadeState, x: number, y: number, hold: boolean): void {
  const { gfx: g, glow, fx } = skin;
  const n = gr.trail.length / 2;
  for (let i = 0; i < n - 1; i++) {
    const f = i / Math.max(1, n - 1);
    const col = f > 0.75 ? FIRE[2] : f > 0.5 ? FIRE[3] : f > 0.25 ? FIRE[4] : FIRE[5];
    disc(g, Math.round(gr.trail[i * 2]! * TS), Math.round(gr.trail[i * 2 + 1]! * TS), Math.round(0.4 + 2.6 * f), col, 0.25 + 0.6 * f);
  }
  // The tongues: back along the way it came, tapering, swaying a little either side.
  const sp = Math.hypot(gr.vx, gr.vy) || 1;
  const bx = -gr.vx / sp;
  const by = -gr.vy / sp;
  for (let k = 2; k <= 9; k++) {
    const f = 1 - k / 10;
    const sway = Math.sin(skin.t * 9 + k * 0.9) * (k / 9) * 1.6;
    const cx = Math.round(x + bx * k - by * sway);
    const cy = Math.round(y + by * k + bx * sway);
    disc(g, cx, cy, Math.max(0, Math.round(3.4 * f)), k < 4 ? FIRE[2] : k < 7 ? FIRE[3] : FIRE[4], 0.5 + 0.5 * f);
  }
  disc(g, x, y, 4, FIRE[5], 1);
  disc(g, x, y, 3, FIRE[3], 1);
  disc(g, x, y, 2, FIRE[2], 1);
  disc(g, x, y, 1, FIRE[1], 1);
  g.fillStyle(FIRE[0], 1);
  g.fillRect(x, y, 1, 1);
  const pulse = 1 + 0.1 * Math.sin(skin.t * 6);
  disc(glow, x, y, Math.round(10 * pulse), 0xc8401e, 0.12);
  disc(glow, x, y, Math.round(5 * pulse), 0xffd98a, 0.16);
  if (hold) return;
  fx.light(x, y, 44, 0xff9a3a, 0.12);
  if (Math.random() < (store.settings.value.reducedMotion ? 0.25 : 0.6)) {
    fx.burst(x + bx * 3, y + by * 3, { n: 1, ramp: FIRE, cool: 0.3, speed: [10, 40], angle: -Math.PI / 2, spread: 1.4, life: [0.25, 0.55], g: -60, drag: 1.6, glow: 1, shape: 'mote', jitter: 2 });
  }
}

/** The ring of embers and the stun halos (the burst's lingering part). */
function drawStun(skin: Skin, sim: LevelSim, alpha: number): void {
  const { gfx: g, glow, fx } = skin;
  const gr = sim.state.grenade;
  const b = gr.burst;
  const reduced = store.settings.value.reducedMotion;
  if (b) {
    const R = b.radius * TS;
    const grow = Math.min(1, b.tick / 18);
    const r = Math.round(R * (1 - (1 - grow) * (1 - grow)));
    const fade = b.tick < GRENADE.stun - 36 ? 1 : Math.max(0, (GRENADE.stun - b.tick) / 36);
    const cx = Math.round(b.x * TS);
    const cy = Math.round(b.y * TS);
    // A faint warm haze over the whole radius, and a dashed ring of embers that turns slowly at its edge.
    disc(glow, cx, cy, r, 0x5e1a10, 0.06 * fade);
    disc(glow, cx, cy, Math.round(r * 0.66), 0xc8401e, 0.05 * fade);
    disc(glow, cx, cy, Math.round(r * 0.34), 0xff8a3a, 0.05 * fade);
    const dashes = 28;
    for (let i = 0; i < dashes; i++) {
      if (i % 2) continue;
      const a = (i / dashes) * Math.PI * 2 + b.tick * 0.006;
      g.fillStyle(i % 4 ? 0xff8a3a : 0xffd98a, 0.55 * fade);
      g.fillRect(Math.round(cx + Math.cos(a) * (r - 1)), Math.round(cy + Math.sin(a) * (r - 1)), 2, 2);
    }
    // A second ring, turning the other way, with gilt ticks: the stun's seal.
    const rr = Math.round(r * 0.62);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2 - b.tick * 0.009;
      g.fillStyle(i % 5 === 0 ? 0xfff4c8 : 0xc8401e, (i % 5 === 0 ? 0.8 : 0.4) * fade);
      g.fillRect(Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), 1, 1);
    }
    // Smoke drifting up through it, and an ember now and then.
    if (b.tick % (reduced ? 14 : 7) === 0 && fade > 0.3) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * r * 0.9;
      const px = cx + Math.cos(a) * d;
      const py = cy + Math.sin(a) * d * 0.7;
      puff(fx, px, py, 0, -10, 2, 6, 0.8, SOOT);
      fx.burst(px, py, { n: 1, ramp: FIRE, cool: 0.4, speed: [6, 20], angle: -Math.PI / 2, spread: 0.8, life: [0.4, 0.8], g: -30, drag: 1.4, glow: 1, shape: 'mote', jitter: 2 });
    }
  }
  // A halo of three dazed amber sparks circling over each stunned enemy's head.
  for (const e of gr.stunned) {
    const a = sim.state.actors.find((c) => c.uid === e.uid);
    if (!a) continue;
    const px = a.prevX + (a.x - a.prevX) * alpha;
    const py = a.prevY + (a.y - a.prevY) * alpha;
    const hx = Math.round(px * TS);
    const hy = Math.round(py * TS - a.hitbox.h - 5);
    const rx = Math.max(7, a.hitbox.w / 2 + 3);
    const fadeOut = Math.min(1, e.left / 24);
    for (let j = 0; j < 3; j++) {
      const ang = skin.t * 3.2 + (j * Math.PI * 2) / 3;
      const sx = Math.round(hx + Math.cos(ang) * rx);
      const sy = Math.round(hy + Math.sin(ang) * 2.4);
      const front = Math.sin(ang) > 0;
      g.fillStyle(0x3f1a14, 0.9 * fadeOut);
      g.fillRect(sx - 2, sy - 1, 5, 3);
      g.fillRect(sx - 1, sy - 2, 3, 5);
      g.fillStyle(front ? (j === 0 ? 0xfff4c8 : 0xffd98a) : 0xff8a3a, fadeOut);
      g.fillRect(sx - 1, sy, 3, 1);
      g.fillRect(sx, sy - 1, 1, 3);
    }
    disc(glow, hx, hy, 9, 0xff8a3a, 0.06 * fadeOut);
  }
}

function draw(skin: Skin, dt: number): void {
  const { scene } = skin;
  skin.t += dt;
  const sim = scene.d?.sim;
  const nil = scene.nil?.sprite;
  skin.gfx.clear();
  skin.glow.clear();
  if (!sim || !nil) return;
  const alpha = sim.state.hitstop > 0 ? 1 : scene.alpha ?? 1;
  const hold = sim.state.hitstop > 0;
  drawLaser(skin, sim);
  drawCannon(skin, sim, alpha, hold);
  drawTrump(skin, sim, alpha, hold);
  ejectShells(skin, sim);
  const grenadeLive = !!sim.state.grenade.grenade || !!sim.state.grenade.burst || sim.state.grenade.stunned.length > 0;
  const w = sim.state.weapon.id as Wid;
  const shots = sim.state.weapon.shots;
  // The shots, the grenade and the stun outlive a weapon swap within a level only for a frame or two; draw whatever is live.
  for (const s of shots) {
    const x = Math.round(lerp(s.prevX, s.x, alpha) * TS);
    const y = Math.round(lerp(s.prevY, s.y, alpha) * TS);
    if (s.def.kind === 'card') drawCard(skin, s, x, y);
    else if (s.def.kind === 'pellet') drawPellet(skin, s, x, y);
    else drawBolt(skin, s, x, y, hold);
  }
  if (grenadeLive) {
    const gr = sim.state.grenade.grenade;
    if (gr) drawFireball(skin, gr, Math.round(lerp(gr.prevX, gr.x, alpha) * TS), Math.round(lerp(gr.prevY, gr.y, alpha) * TS), hold);
    drawStun(skin, sim, alpha);
  }
  if (!WEAPONS.includes(w)) {
    skin.slash.setVisible(false);
    return;
  }
  scene.slash?.sprite.setVisible(false);
  const sw = sim.state.weapon.swing;
  const n = sim.state.nil;
  const sheet = weaponSheetKey(w);
  // Nil's frame: the weapon's own in every clip the sheet holds, the swing's four (the Hammer's eight) by its timing.
  const tex = scene.textures.exists(sheet) ? scene.textures.get(sheet) : null;
  let name: string | null = null;
  // (The Razor Deck's stream is too quick for the swing's four frames: the throwing arm holds its pose.)
  if (sw && ATTACK.has(n.clip)) name = `${clipOf(sw)}/${w === 'cards' && sw.kind === 'side' ? 1 : swingFrame(sw, SWING_FRAMES[w])}`;
  else if (nil.frame) name = nil.frame.name;
  if (tex && name && tex.has(name) && nil.visible) {
    nil.setTexture(sheet, name);
    skin.swapped = true;
  }
  const x = nil.x;
  const feet = nil.flipY ? nil.y + 16 : nil.y;
  const flip = sim.state.player.facing < 0;
  // The Staff's orb: a soft halo that swells as it casts, and a few motes.
  if (w === 'staff' && tex && name && tex.has(name) && nil.visible) {
    const o = orbOf(skin, sheet, name);
    if (o) {
      const ox = Math.round(nil.x + (nil.flipX ? -o.x : o.x));
      const oy = Math.round(nil.y + o.y);
      const cast = sw && sw.kind !== 'down' ? Math.max(0, 1 - Math.abs(sw.tick - sw.def.startup) / 10) : 0;
      const pulse = 1 + 0.08 * Math.sin(skin.t * 6.5);
      disc(skin.glow, ox, oy, Math.round((4 + 2 * cast) * pulse), 0x2f7a52, 0.05 + 0.04 * cast);
      // Three gilt points circle the orb, slowly (a crown of light, not a flash).
      for (let j = 0; j < 3; j++) {
        const a = skin.t * 1.6 + (j * Math.PI * 2) / 3;
        skin.gfx.fillStyle(0xf0d38a, 0.9);
        skin.gfx.fillRect(Math.round(ox + Math.cos(a) * (6 + 2 * cast)), Math.round(oy + Math.sin(a) * (3.4 + cast)), 1, 1);
      }
      if (!hold) {
        if (Math.random() < (store.settings.value.reducedMotion ? 0.01 : 0.03)) skin.fx.burst(ox, oy, { n: 1, ramp: GREEN, speed: [4, 14], angle: -Math.PI / 2, spread: 1.2, life: [0.5, 0.9], g: -10, drag: 1.2, shape: 'mote', jitter: 3 });
      }
    }
  }
  // The slash.
  const key = `bazaar-slash-${w}`;
  let sf = -1;
  let sclip = '';
  if (sw) {
    sclip = clipOf(sw);
    sf = slashFrame(sw, REVEALS[w].length);
    if (sf === 0 && sim.state.hitstop > 0) sf = 1;
  }
  if (sf >= 0 && scene.textures.get(key).has(`${sclip}/${sf}`)) skin.slash.setTexture(key, `${sclip}/${sf}`).setPosition(x, feet).setFlipX(flip && (!sw || sw.kind === 'side')).setAlpha(0.8).setVisible(true);
  else skin.slash.setVisible(false);
  // Landed melee hits: the weapon's own impact at the front of the live box (shots and blasts bring their own).
  const landed = sim.state.weapon.hitsLanded;
  if (landed > skin.hits && sw && sw.def.box.w > 0) {
    const b = sim.attackBox();
    const dir = flip ? -1 : 1;
    const hx = b ? (dir > 0 ? b.x1 - 0.4 : b.x0 + 0.4) * TS : x + dir * 24;
    const hy = b ? ((b.y0 + b.y1) / 2) * TS : feet - 14;
    impact(skin.fx, w, hx, hy, dir);
  }
  skin.hits = landed;
}

// The hook: core's `nil.carddust` replayed exactly (src/phaser/vfx.ts), then the skin installed on this scene.
registerVfx('nil.carddust', (fx, x, y) => {
  fx.burst(x, y - 14, { n: 26, colors: [0xc9a352, 0xf0d38a, 0xece6dc], speed: [4, 16], life: [0.2, 0.5], g: 20, jitter: 12 });
  install(fx);
});

const angleOf = (dir: number): number => (dir > 0 ? 0 : Math.PI);
const nilAt = (fx: Fx): { x: number; y: number } | null => {
  const s = (fx.gfx.scene as Phaser.Scene & SceneBits).nil?.sprite;
  return s ? { x: s.x, y: s.y } : null;
};
const reduced = (): boolean => store.settings.value.reducedMotion;
const some = (n: number): number => (reduced() ? Math.max(1, Math.round(n / 2)) : n);

// ---- ♣ Hammer: the blast where the head lands (`dir` carries its radius in tiles), and its small knocks.
registerVfx('hammer.blast', (fx, x, y, dir) => {
  const R = Math.max(16, dir * TS);
  fx.ring(x, y, 3, R, 0xffd98a, 0.24, 2);
  fx.ring(x, y, 2, R * 0.66, 0xff8a3a, 0.3);
  fx.burst(x, y, { n: some(18), ramp: EMBER, speed: [50, 190], angle: -Math.PI / 2, spread: 2.5, life: [0.25, 0.65], g: 320, drag: 1.2, glow: 1, streak: 0.018, bounce: 0.3 });
  fx.burst(x, y - 2, { n: some(8), ramp: EMBER, cool: 0.2, speed: [10, 40], life: [0.5, 0.9], g: -20, drag: 1.4, glow: 1, shape: 'mote', jitter: R * 0.4 });
  chips(fx, x, y, some(8), fx.ground, 0.9, -Math.PI / 2, 1.7);
  for (const s of [-1, 1]) {
    puff(fx, x + s * 5, y - 1, s * 44, -6, 2, 7, 0.45);
    fx.burst(x + s * 6, y - 1, { n: 2, ramp: fx.ground, speed: [120, 200], angle: s > 0 ? 0 : Math.PI, spread: 0.05, life: [0.1, 0.16], drag: 6, streak: 0.05, lit: true });
  }
  fx.lines(x, y, 8, 4, R * 0.8, 0xffd98a, 0.14, -Math.PI / 2, Math.PI);
  fx.light(x, y, R * 2.1, 0xffb84a, 0.3);
  // The weight is in the hands: a deep thud, a short ring of the head, a camera drop. No screen flash.
  fx.juice.kick(0, 3);
  fx.juice.rumble(0.95, 0.2, 150);
  fx.juice.rumble(0.3, 0.12, 240, 130);
});
registerVfx('hammer.blasthit', (fx, x, y, dir) => {
  fx.star(x, y, 4, 0xffd98a, 0.08);
  fx.burst(x, y, { n: some(5), ramp: EMBER, speed: [30, 100], angle: angleOf(dir), spread: 1.4, life: [0.15, 0.3], g: 160, drag: 2, glow: 1 });
  fx.juice.rumble(0.22, 0.45, 40);
});

// ---- ♥ Staff: the missile's cast, hit and ends; Heartwood's heal burst.
registerVfx('staff.shot', (fx, x, y, dir) => {
  // A small rune circle opens at the orb as the missile leaves: a ring, six gilt points and a puff of green.
  fx.ring(x + dir * 2, y, 1, 11, 0xf0d38a, 0.14);
  fx.ring(x + dir * 2, y, 1, 7, 0x8dffb4, 0.1);
  fx.burst(x, y, { n: some(6), ramp: GREEN, speed: [30, 110], angle: angleOf(dir), spread: 1.1, life: [0.12, 0.3], drag: 4, glow: 1 });
  fx.burst(x, y, { n: some(4), ramp: RAMP.gilt, speed: [10, 40], life: [0.3, 0.6], drag: 2.5, glow: 1, shape: 'mote', jitter: 5 });
  fx.juice.kick(-dir * 0.6, 0);
  fx.juice.rumble(0.12, 0.4, 45);
});
registerVfx('staff.hit', (fx, x, y, dir) => {
  // The missile blooms: a star of rays, two rings, a rise of petals and gilt motes.
  fx.star(x, y, 8, 0xd8ffe6, 0.12);
  fx.lines(x, y, 8, 3, 18, 0xd8ffe6, 0.14);
  fx.ring(x, y, 2, 16, 0x8dffb4, 0.2);
  fx.ring(x, y, 2, 24, 0xf0d38a, 0.26);
  fx.burst(x, y, { n: some(12), ramp: GREEN, speed: [40, 160], life: [0.15, 0.4], drag: 3, glow: 1, streak: 0.016 });
  fx.burst(x, y, { n: some(8), ramp: RAMP.gilt, speed: [10, 50], angle: -Math.PI / 2, spread: 1.6, life: [0.5, 0.95], g: -22, drag: 1.5, glow: 1, shape: 'mote', jitter: 4 });
  fx.burst(x, y, { n: some(5), ramp: GREEN, speed: [10, 40], angle: -Math.PI / 2, spread: 1.8, life: [0.5, 1], g: 30, drag: 1.5, shape: 'mote', jitter: 5 });
  fx.juice.kick(dir * 1, 0);
  fx.juice.rumble(0.38, 0.7, 60);
});
registerVfx('staff.stick', (fx, x, y, dir) => {
  fx.burst(x, y, { n: some(6), ramp: GREEN, speed: [20, 70], angle: angleOf(-dir), spread: 1.6, life: [0.15, 0.35], drag: 3, glow: 1 });
  fx.juice.rumble(0.1, 0.3, 35);
});
registerVfx('staff.fizzle', (fx, x, y) => {
  fx.burst(x, y, { n: some(4), ramp: GREEN, speed: [6, 30], life: [0.2, 0.45], drag: 2, glow: 1, shape: 'mote', jitter: 2 });
});
// The lance bursts where it ends (`dir` carries its radius in tiles): a pale flash, two rings, a spray of green sparks.
registerVfx('staff.blast', (fx, x, y, dir) => {
  const R = Math.max(12, dir * TS);
  fx.shock(x, y, R, 0x8dffb4, 0.3, 70);
  fx.ring(x, y, 2, R, 0x8dffb4, 0.22);
  fx.ring(x, y, 2, R * 0.6, 0xd8ffe6, 0.18);
  fx.star(x, y, 7, 0xffffff, 0.1);
  fx.burst(x, y, { n: some(14), ramp: GREEN, speed: [50, 170], life: [0.15, 0.4], drag: 3, glow: 1, streak: 0.016 });
  fx.burst(x, y, { n: some(6), ramp: GREEN, speed: [8, 30], life: [0.4, 0.8], g: -16, drag: 1.6, glow: 1, shape: 'mote', jitter: R * 0.3 });
  fx.light(x, y, R * 2.4, 0xa8ffcf, 0.28);
  fx.juice.rumble(0.3, 0.4, 70);
});
registerVfx('staff.blasthit', (fx, x, y) => fx.star(x, y, 4, 0xd8ffe6, 0.08));
registerVfx('bazaar.staff.ardor', (fx, x, y) => {
  const at = x < 0 ? nilAt(fx) : { x, y };
  if (!at) return;
  fx.ring(at.x, at.y - 12, 3, 22, 0x8dffb4, 0.35);
  fx.burst(at.x, at.y - 12, { n: some(22), ramp: GREEN, speed: [10, 40], angle: -Math.PI / 2, spread: 1.4, life: [0.5, 1], g: -40, drag: 1.5, glow: 1, shape: 'mote', jitter: 6 });
  fx.burst(at.x, at.y - 12, { n: some(8), ramp: RAMP.gilt, speed: [10, 36], angle: -Math.PI / 2, spread: 1.4, life: [0.4, 0.9], g: -30, drag: 1.5, glow: 1, shape: 'mote', jitter: 6 });
  fx.juice.rumble(0.2, 0.5, 220);
});

// ---- ♦ Razor Deck: a card leaves the fingers, strikes, sticks or runs out.
registerVfx('cards.shot', (fx, x, y, dir) => {
  fx.burst(x, y, { n: some(3), ramp: RAMP.steel, speed: [40, 120], angle: angleOf(dir), spread: 0.5, life: [0.05, 0.12], drag: 6, streak: 0.02, glow: 1 });
  fx.juice.rumble(0, 0.28, 25);
});
registerVfx('cards.hit', (fx, x, y, dir) => {
  fx.star(x, y, 4, 0xffffff, 0.07);
  fx.burst(x, y, { n: some(6), ramp: RAMP.steel, speed: [50, 150], life: [0.1, 0.24], drag: 4, streak: 0.018, glow: 1 });
  fx.burst(x, y, { n: some(3), ramps: CARD_RAMPS, speed: [40, 120], angle: -Math.PI / 2, spread: 2.2, life: [0.5, 0.9], g: 260, drag: 2, wobble: 2, spin: 2.5, shape: 'card', jitter: 2 });
  fx.juice.kick(dir * 0.6, 0);
  fx.juice.rumble(0.22, 0.55, 40);
});
registerVfx('cards.stick', (fx, x, y, dir) => {
  fx.burst(x, y, { n: some(4), ramp: RAMP.steel, speed: [20, 70], angle: angleOf(-dir), spread: 1.4, life: [0.1, 0.22], g: 120, drag: 3, glow: 1 });
  fx.burst(x, y, { n: 1, ramps: CARD_RAMPS, speed: [10, 30], angle: -Math.PI / 2, spread: 1.4, life: [0.5, 0.8], g: 200, drag: 2, wobble: 2, spin: 2.2, shape: 'card' });
  fx.juice.rumble(0.12, 0.3, 30);
});
registerVfx('cards.fizzle', (fx, x, y) => {
  fx.burst(x, y, { n: 1, ramps: CARD_RAMPS, speed: [10, 30], angle: -Math.PI / 2, spread: 1.4, life: [0.5, 0.9], g: 220, drag: 2, wobble: 2.5, spin: 2.2, shape: 'card' });
});

// ---- ♦ The Trump Card: lifted, each stage's pop (`dir` the stage, 1–2), the throw (`dir` the stage, 0–2), what it
// cuts and what its burst catches, the burst (`dir` its radius in tiles), dropped on a knock, denied and ready.
const TGILT = [0xffffff, 0xfff4c8, 0xf0d38a, 0xc9a352, 0x8a6a2a] as const;
registerVfx('trump.charge', (fx, x, y) => {
  fx.ring(x, y, 18, 3, 0xf0d38a, 0.25, 1);
  fx.burst(x, y, { n: some(6), ramp: TGILT, speed: [10, 40], life: [0.2, 0.4], drag: 3, glow: 1, shape: 'mote', jitter: 8 });
  fx.juice.rumble(0.05, 0.2, 80);
});
registerVfx('trump.stage', (fx, x, y, dir) => {
  const st = Math.max(1, Math.min(2, Math.round(dir)));
  fx.ring(x, y, 4, 22 + 14 * st, 0xfff4c8, 0.3 + 0.05 * st, 2);
  fx.star(x, y, 8 + 4 * st, 0xffffff, 0.14);
  fx.lines(x, y, 10 + 6 * st, 10 + 4 * st, 40 + 20 * st, 0xfff4c8, 0.24);
  fx.burst(x, y, { n: some(10 + 10 * st), ramp: TGILT, speed: [60, 150 + 60 * st], life: [0.2, 0.45], drag: 4, streak: 0.018, glow: 1 });
  fx.burst(x, y, { n: some(2 + 2 * st), ramps: CARD_RAMPS, speed: [30, 90], angle: -Math.PI / 2, spread: 2.4, life: [0.5, 0.9], g: 200, drag: 2, wobble: 2, spin: 2.5, shape: 'card' });
  if (st === 2) fx.shock(x, y, 70, 0xf0d38a, 0.35, 220);
  fx.light(x, y, 40 + 24 * st, 0xffe0a8, 0.3 + 0.1 * st);
  fx.juice.kick(0, -1 - st);
  fx.juice.rumble(0.2 + 0.25 * st, 0.4, 120 + 60 * st);
});
/** The heading of the card just thrown (radians), or ahead by Nil's facing. */
function trumpAngle(fx: Fx): number {
  const sim = skinOf(fx)?.scene.d?.sim;
  const c = sim?.state.trump.card;
  if (c) return Math.atan2(c.vy, c.vx);
  return angleOf(sim?.state.player.facing ?? 1);
}
registerVfx('trump.throw', (fx, x, y, dir) => {
  const st = Math.max(0, Math.min(2, Math.round(dir)));
  const a = trumpAngle(fx);
  fx.ring(x, y, 3, 14 + 10 * st, 0xfff4c8, 0.22);
  fx.star(x, y, 6 + 3 * st, 0xffffff, 0.1);
  fx.burst(x, y, { n: some(8 + 8 * st), ramp: TGILT, speed: [100, 260 + 60 * st], angle: a, spread: 0.6, life: [0.1, 0.3], drag: 5, streak: 0.022, glow: 1 });
  fx.lines(x, y, 6 + 4 * st, 8, 40 + 20 * st, 0xfff4c8, 0.2, a, 0.7);
  fx.juice.kick(-Math.cos(a) * (1 + st), -Math.sin(a) * (1 + st));
  fx.juice.rumble(0.25 + 0.25 * st, 0.5, 90 + 50 * st);
});
registerVfx('trump.hit', (fx, x, y, dir) => {
  fx.star(x, y, 7, 0xffffff, 0.1);
  fx.burst(x, y, { n: some(12), ramp: TGILT, speed: [60, 200], angle: dir > 0 ? 0 : Math.PI, spread: 1.6, life: [0.12, 0.3], drag: 4, streak: 0.018, glow: 1 });
  fx.burst(x, y, { n: some(3), ramps: CARD_RAMPS, speed: [40, 120], angle: -Math.PI / 2, spread: 2.2, life: [0.5, 0.9], g: 260, drag: 2, wobble: 2, spin: 2.5, shape: 'card', jitter: 2 });
  fx.light(x, y, 36, 0xffe0a8, 0.3);
  fx.juice.kick(dir * 1.2, 0);
  fx.juice.rumble(0.35, 0.6, 60);
});
registerVfx('trump.blasthit', (fx, x, y, dir) => {
  fx.star(x, y, 5, 0xfff4c8, 0.08);
  fx.burst(x, y, { n: some(6), ramp: TGILT, speed: [40, 140], angle: dir > 0 ? 0 : Math.PI, spread: 1.8, life: [0.1, 0.25], drag: 4, glow: 1 });
});
registerVfx('trump.burst', (fx, x, y, dir) => {
  const R = Math.max(18, dir * TS);
  const big = Math.min(1, dir / 4.2);
  fx.shock(x, y, R * 1.3, 0xf0d38a, 0.4 + 0.2 * big, 240 + 120 * big);
  fx.ring(x, y, 3, R * 0.7, 0xffffff, 0.25);
  fx.star(x, y, 9 + 9 * big, 0xffffff, 0.16);
  fx.lines(x, y, some(12 + 12 * Math.round(big * 2)), R * 0.3, R * 1.2, 0xfff4c8, 0.26);
  fx.burst(x, y, { n: some(Math.round(24 + 40 * big)), ramp: RAMP.heat, speed: [80, 220 + 200 * big], life: [0.2, 0.6], drag: 2.5, streak: 0.022, glow: 1 });
  fx.burst(x, y, { n: some(Math.round(6 + 18 * big)), ramps: CARD_RAMPS, speed: [60, 160 + 120 * big], angle: -Math.PI / 2, spread: 2.6, life: [0.6, 1.2], g: 260, drag: 1.6, wobble: 2.5, spin: 3, shape: 'card', jitter: 4 });
  puff(fx, x, y + 4, 0, -8, 2, 6 + 8 * big, 0.5, SMOKE);
  fx.light(x, y, R * 2.4, 0xffe0a8, 0.5 + 0.4 * big);
  if (big > 0.9) fx.juice.split(2, 0.3);
  fx.juice.kick(0, 1 + 3 * big);
  fx.juice.rumble(0.4 + 0.6 * big, 0.6, 140 + 360 * big);
});
registerVfx('trump.drop', (fx, x, y) => {
  fx.burst(x, y, { n: 2, ramps: CARD_RAMPS, speed: [20, 60], angle: -Math.PI / 2, spread: 2, life: [0.6, 1], g: 260, drag: 2, wobble: 2.5, spin: 2.5, shape: 'card' });
  fx.burst(x, y, { n: some(6), ramp: TGILT, cool: 0.4, speed: [10, 40], life: [0.2, 0.4], g: 80, glow: 1 });
  fx.juice.rumble(0.15, 0.1, 60);
});
registerVfx('trump.denied', (fx, x, y) => {
  puff(fx, x, y + 6, 0, -4, 1, 3, 0.2, SMOKE);
  fx.juice.rumble(0.18, 0.05, 40);
});
registerVfx('trump.ready', (fx, x, y) => {
  fx.star(x, y - 4, 5, 0xfff4c8, 0.1);
  fx.burst(x, y - 2, { n: some(5), ramp: TGILT, speed: [8, 26], life: [0.3, 0.5], g: -30, glow: 1, jitter: 6, shape: 'mote' });
  fx.juice.rumble(0, 0.3, 45);
});

// ---- ♦ The Diamondback Shotgun: the blast (aimed along the pellets just loosed), a pellet's hit, a ricochet.
const skinOf = (fx: Fx): Skin | undefined => skins.get(fx.gfx.scene);
/** The heading of the shotgun's freshest pellets (radians), or ahead by `dir` when there are none. */
function blastAngle(fx: Fx, dir: number): number {
  const sim = skinOf(fx)?.scene.d?.sim;
  const fresh = sim?.state.weapon.shots.filter((s) => s.weapon === 'shotgun' && s.t <= 1) ?? [];
  if (!fresh.length) return angleOf(dir);
  let sx = 0;
  let sy = 0;
  for (const s of fresh) {
    sx += Math.cos(s.a);
    sy += Math.sin(s.a);
  }
  return Math.atan2(sy, sx);
}
registerVfx('shotgun.shot', (fx, x, y, dir) => {
  const a = blastAngle(fx, dir);
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  // The powder flash: a hot cone along the shot, two short side jets (the muzzle's breath), a star and speed lines.
  fx.burst(x, y, { n: some(16), ramp: BLAST, speed: [90, 300], angle: a, spread: 0.55, life: [0.05, 0.14], drag: 8, glow: 1, streak: 0.022 });
  for (const side of [-1, 1]) fx.burst(x, y, { n: some(4), ramp: BLAST, speed: [50, 130], angle: a + side * 1.25, spread: 0.35, life: [0.04, 0.1], drag: 8, glow: 1, streak: 0.014 });
  fx.star(x + ux * 3, y + uy * 3, 6, 0xfff4c8, 0.06);
  fx.lines(x, y, 5, 5, 28, 0xfff4c8, 0.08, a, 0.45);
  fx.ring(x, y, 2, 9, 0xffd98a, 0.1);
  // Gunsmoke rolls out along the shot and rises; a few slow sparks hang in it.
  for (let i = 0; i < some(4); i++) puff(fx, x + ux * (4 + i * 5), y + uy * (4 + i * 5), ux * (40 - i * 8), uy * (40 - i * 8) - 10, 2, 5 + i, 0.55 + i * 0.12, SMOKE);
  fx.burst(x, y, { n: some(5), ramp: BLAST, cool: 0.35, speed: [20, 70], angle: a, spread: 1, life: [0.3, 0.6], g: -20, drag: 2, glow: 1, shape: 'mote', jitter: 3 });
  fx.light(x, y, 64, 0xffb84a, 0.12);
  // The kick: the camera jolts back along the shot; a short hard rumble. A shell comes out on the pump.
  fx.juice.kick(-ux * 2.2, -uy * 2.2);
  fx.juice.rumble(0.6, 0.35, 90);
  const skin = skinOf(fx);
  if (skin) skin.shells.push(skin.t + 0.22);
});
registerVfx('shotgun.hit', (fx, x, y, dir) => {
  fx.star(x, y, 3, 0xfff4c8, 0.06);
  fx.burst(x, y, { n: some(5), ramp: BLAST, speed: [40, 150], angle: angleOf(dir), spread: 1.6, life: [0.08, 0.22], drag: 4, glow: 1, streak: 0.014 });
  fx.ring(x, y, 1, 6, 0xffd98a, 0.08);
  fx.juice.rumble(0.18, 0.4, 30);
});
registerVfx('shotgun.stick', (fx, x, y, dir) => {
  // A ricochet: sparks skip back off the stone, a chip and a little dust.
  fx.burst(x, y, { n: some(4), ramp: BLAST, cool: 0.2, speed: [60, 160], angle: angleOf(-dir), spread: 1.6, life: [0.12, 0.3], g: 300, drag: 2, glow: 1, bounce: 0.4, streak: 0.012 });
  chips(fx, x, y, some(2), fx.ground, 0.5, angleOf(-dir), 1.2);
  puff(fx, x, y, -dir * 6, -4, 1, 3, 0.3);
});
registerVfx('shotgun.fizzle', (fx, x, y) => {
  fx.burst(x, y, { n: 1, ramp: SMOKE, speed: [2, 8], life: [0.2, 0.35], g: -14, drag: 2, shape: 'mote' });
});

// ---- ♦ The Cannonball: the fuse, the shot (`dir` carries its angle in degrees), each blow, the burst (`dir`: radius).
registerVfx('cannon.charge', (fx, x, y, dir) => {
  fx.burst(x, y, { n: some(8), ramp: BLAST, speed: [10, 40], life: [0.12, 0.25], drag: 3, glow: 1, shape: 'mote', jitter: 10 });
  fx.burst(x, y, { n: some(3), ramp: BLAST, speed: [40, 90], angle: -Math.PI / 2 + dir * 0.4, spread: 0.6, life: [0.1, 0.2], g: 200, glow: 1 });
  fx.light(x, y, 34, 0xff8a3a, 0.16);
  fx.juice.rumble(0.08, 0.3, 120);
});
registerVfx('cannon.fire', (fx, x, y, dir) => {
  const a = dir * DEG;
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  // A shockwave and two rings off the muzzle, a long cone of flame, side jets, speed lines and a star.
  fx.shock(x, y, 30, 0xffd98a, 0.24, 260);
  fx.ring(x, y, 2, 18, 0xfff4c8, 0.14, 2);
  fx.burst(x, y, { n: some(28), ramp: BLAST, speed: [120, 400], angle: a, spread: 0.6, life: [0.07, 0.22], drag: 7, glow: 1, streak: 0.026 });
  for (const side of [-1, 1]) fx.burst(x, y, { n: some(7), ramp: BLAST, speed: [70, 180], angle: a + side * 1.3, spread: 0.4, life: [0.06, 0.16], drag: 7, glow: 1, streak: 0.018 });
  fx.lines(x, y, 8, 6, 44, 0xfff4c8, 0.12, a, 0.7);
  fx.star(x + ux * 4, y + uy * 4, 10, 0xfff4c8, 0.08);
  // A ring of smoke blown out round the muzzle, then a plume along the shot; embers hang in it.
  for (let i = 0; i < some(8); i++) {
    const r = (i / 8) * Math.PI * 2;
    puff(fx, x + Math.cos(r) * 4, y + Math.sin(r) * 4, Math.cos(r) * 34 + ux * 30, Math.sin(r) * 22 + uy * 30 - 8, 3, 8, 0.8, SMOKE);
  }
  for (let i = 0; i < some(5); i++) puff(fx, x + ux * (6 + i * 7), y + uy * (6 + i * 7), ux * (50 - i * 8), uy * (50 - i * 8) - 12, 3, 7 + i, 0.8 + i * 0.12, SMOKE);
  fx.burst(x, y, { n: some(14), ramp: BLAST, cool: 0.3, speed: [30, 120], angle: a, spread: 1.4, life: [0.4, 0.9], g: -30, drag: 1.8, glow: 1, shape: 'mote', jitter: 4 });
  fx.light(x, y, 120, 0xffb84a, 0.35);
  // The weight: the camera thrown back along the shot, a deep, long rumble. No screen flash.
  fx.juice.kick(-ux * 4, -uy * 4);
  fx.juice.rumble(1, 0.6, 180);
  fx.juice.rumble(0.4, 0.35, 320, 150);
});
registerVfx('cannon.hit', (fx, x, y, dir) => {
  const skin = skinOf(fx);
  if (skin) skin.cannonAt = skin.t;
  fx.star(x, y, 9, 0xfff4c8, 0.1);
  fx.ring(x, y, 3, 22, 0xffd98a, 0.18, 2);
  fx.lines(x, y, 7, 6, 34, 0xfff4c8, 0.12, angleOf(dir), 0.8);
  sparks(fx, x, y, angleOf(dir), some(10), 1.1, BLAST);
  chips(fx, x, y, some(5), RAMP.ink, 1.1, angleOf(dir) - dir * 0.6, 1.4);
  fx.light(x, y, 60, 0xffb84a, 0.2);
  fx.juice.kick(dir * 2.4, -0.6);
  fx.juice.rumble(0.8, 0.6, 110);
});
registerVfx('cannon.blasthit', (fx, x, y, dir) => {
  const skin = skinOf(fx);
  if (skin) skin.cannonAt = skin.t;
  fx.star(x, y, 5, 0xffd98a, 0.08);
  fx.burst(x, y, { n: some(6), ramp: BLAST, speed: [40, 130], angle: angleOf(dir), spread: 1.4, life: [0.12, 0.3], g: 160, drag: 2, glow: 1 });
  fx.juice.rumble(0.25, 0.45, 50);
});
registerVfx('cannon.burst', (fx, x, y, dir) => {
  const skin = skinOf(fx);
  if (skin) skin.cannonAt = skin.t;
  const R = Math.max(24, dir * TS);
  // A ball of fire and a shockwave: rings, rays, a white-hot heart, flame flung out, debris off the stone and a
  // column of smoke. No screen flash.
  fx.shock(x, y, R, 0xff8a3a, 0.4, 320);
  fx.ring(x, y, 3, R, 0xffd98a, 0.4, 2);
  fx.ring(x, y, 2, R * 0.6, 0xfff4c8, 0.3);
  fx.lines(x, y, 14, R * 0.2, R * 1.05, 0xffd98a, 0.2);
  fx.star(x, y, 12, 0xfff4c8, 0.12);
  fx.burst(x, y, { n: some(30), ramp: BLAST, speed: [80, 260], life: [0.12, 0.4], drag: 3.4, glow: 1, streak: 0.022 });
  fx.burst(x, y, { n: some(16), ramp: BLAST, cool: 0.25, speed: [20, 110], life: [0.5, 1.1], g: -40, drag: 1.8, glow: 1, shape: 'mote', jitter: R * 0.3 });
  chips(fx, x, y, some(12), fx.ground, 1.5, -Math.PI / 2, Math.PI * 1.6);
  fx.burst(x, y, { n: some(8), ramp: EMBER, speed: [80, 200], angle: -Math.PI / 2, spread: 2.4, life: [0.5, 0.9], g: 420, drag: 1, glow: 1, bounce: 0.35 });
  for (let i = 0; i < some(8); i++) {
    const a = Math.random() * Math.PI * 2;
    const d = Math.random() * R * 0.5;
    puff(fx, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, Math.cos(a) * 22, Math.sin(a) * 8 - 16, 3, 10, 1 + Math.random() * 0.4, SOOT);
  }
  fx.light(x, y, R * 2.2, 0xff9a3a, 0.45);
  fx.juice.kick(0, -3);
  fx.juice.rumble(1, 0.3, 200);
  fx.juice.rumble(0.35, 0.4, 420, 140);
});
registerVfx('cannon.ready', (fx, x, y) => {
  fx.star(x, y - 4, 5, 0xfff4c8, 0.1);
  fx.burst(x, y - 2, { n: some(5), ramp: BLAST, speed: [8, 26], life: [0.3, 0.5], g: -30, glow: 1, jitter: 6, shape: 'mote' });
  fx.juice.rumble(0, 0.3, 45);
});
registerVfx('cannon.denied', (fx, x, y) => {
  puff(fx, x, y + 6, 0, -4, 1, 3, 0.2, SMOKE);
  fx.juice.rumble(0.18, 0.05, 40);
});

// ---- ♣ The Red Laser: the charge, the shot (`dir` carries the beam's angle in degrees), what it hits and where it stops.
registerVfx('laser.charge', (fx, x, y) => {
  fx.burst(x, y, { n: some(6), ramp: RED, speed: [10, 40], life: [0.15, 0.3], drag: 3, glow: 1, shape: 'mote', jitter: 12 });
  fx.light(x, y, 40, 0xff6a6a, 0.2);
  fx.juice.rumble(0.05, 0.22, 150);
});
registerVfx('laser.fire', (fx, x, y, dir) => {
  const a = dir * (Math.PI / 180);
  fx.ring(x, y, 2, 16, 0xf2a0a8, 0.2);
  fx.star(x, y, 7, 0xf2a0a8, 0.1);
  fx.burst(x, y, { n: some(12), ramp: RED, speed: [80, 260], angle: a, spread: 0.4, life: [0.1, 0.3], drag: 4, glow: 1, streak: 0.02 });
  fx.burst(x, y, { n: some(6), ramp: RED, speed: [10, 50], life: [0.3, 0.6], drag: 2, glow: 1, shape: 'mote', jitter: 4 });
  fx.light(x, y, 80, 0xc8504f, 0.45);
  fx.juice.kick(-Math.cos(a) * 2, -Math.sin(a) * 2);
  // A hard push as it leaves, then the beam's thrum for as long as it shows.
  fx.juice.rumble(0.8, 0.45, 110);
  fx.juice.rumble(0.25, 0.5, 300, 110);
});
registerVfx('laser.hit', (fx, x, y, dir) => {
  fx.star(x, y, 5, 0xf2a0a8, 0.09);
  fx.ring(x, y, 2, 12, 0xc8504f, 0.14);
  fx.burst(x, y, { n: some(9), ramp: RED, speed: [40, 170], angle: dir > 0 ? 0 : Math.PI, spread: 1.8, life: [0.15, 0.4], drag: 3, glow: 1, streak: 0.016 });
  fx.juice.rumble(0.3, 0.6, 55);
});
registerVfx('laser.stone', (fx, x, y, dir) => {
  fx.burst(x, y, { n: some(10), ramp: RED, speed: [40, 150], angle: dir > 0 ? Math.PI : 0, spread: 1.5, life: [0.15, 0.4], g: 160, drag: 2, glow: 1, bounce: 0.3 });
  chips(fx, x, y, some(4), fx.ground, 0.7, dir > 0 ? Math.PI : 0, 1.4);
  puff(fx, x, y, -dir * 10, -6, 2, 6, 0.4);
  fx.light(x, y, 40, 0xc8504f, 0.3);
});
registerVfx('laser.ready', (fx, x, y) => {
  fx.star(x, y - 4, 5, 0xf2a0a8, 0.1);
  fx.burst(x, y - 2, { n: some(5), ramp: RED, speed: [8, 26], life: [0.3, 0.5], g: -30, glow: 1, jitter: 6, shape: 'mote' });
  fx.juice.rumble(0, 0.3, 45);
});
registerVfx('laser.denied', (fx, x, y) => {
  puff(fx, x, y + 6, 0, -4, 1, 3, 0.2);
  fx.juice.rumble(0.18, 0.05, 40);
});

// ---- ♥ The Stun Grenade, a fireball: flung, bursting (`dir` carries the radius in tiles), the stun's halos.
registerVfx('grenade.throw', (fx, x, y, dir) => {
  fx.burst(x, y, { n: some(8), ramp: FIRE, speed: [30, 110], angle: angleOf(dir), spread: 0.9, life: [0.12, 0.3], drag: 4, glow: 1 });
  puff(fx, x, y, -dir * 10, -6, 1, 4, 0.3, SOOT);
  fx.light(x, y, 30, 0xff9a3a, 0.2);
  fx.juice.kick(-dir * 1.2, 0);
  fx.juice.rumble(0.45, 0.2, 55);
});
registerVfx('grenade.burst', (fx, x, y, dir) => {
  const R = Math.max(24, dir * TS);
  // A ball of fire: a shock, rings of gold and orange, rays, a white-hot heart, flame and embers flung out and rising,
  // and a roll of smoke. No screen flash.
  fx.shock(x, y, R, 0xff8a3a, 0.4, 90);
  fx.ring(x, y, 3, R, 0xff8a3a, 0.45);
  fx.ring(x, y, 3, R * 0.75, 0xffd98a, 0.4);
  fx.ring(x, y, 2, R * 0.5, 0xfff4c8, 0.35);
  fx.lines(x, y, 12, R * 0.15, R * 0.9, 0xffd98a, 0.2);
  fx.star(x, y, 12, 0xfff4c8, 0.14);
  fx.burst(x, y, { n: some(26), ramp: FIRE, speed: [60, 220], life: [0.15, 0.45], drag: 3.4, glow: 1, streak: 0.02 });
  fx.burst(x, y, { n: some(18), ramp: FIRE, cool: 0.25, speed: [20, 120], life: [0.5, 1.1], g: -40, drag: 1.8, glow: 1, shape: 'mote', jitter: R * 0.3 });
  fx.burst(x, y, { n: some(8), ramp: EMBER, speed: [60, 160], angle: -Math.PI / 2, spread: 2.2, life: [0.4, 0.8], g: 320, drag: 1.2, glow: 1, bounce: 0.35 });
  for (let i = 0; i < some(6); i++) {
    const a = Math.random() * Math.PI * 2;
    const d = Math.random() * R * 0.55;
    puff(fx, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, Math.cos(a) * 14, Math.sin(a) * 6 - 10, 3, 9, 0.9, SOOT);
  }
  fx.light(x, y, R * 1.7, 0xff9a3a, 0.45);
  fx.juice.kick(0, -2);
  fx.juice.rumble(0.7, 0.1, 160);
  fx.juice.rumble(0.3, 0.3, 380, 110);
});
registerVfx('grenade.stun', (fx, x, y) => {
  fx.ring(x, y, 2, 12, 0xffd98a, 0.18);
  fx.burst(x, y, { n: some(6), ramp: FIRE, speed: [10, 50], angle: -Math.PI / 2, spread: 1.6, life: [0.3, 0.6], g: -20, drag: 1.5, glow: 1, shape: 'mote', jitter: 4 });
  fx.juice.rumble(0.1, 0.3, 40);
});
registerVfx('grenade.ready', (fx, x, y) => {
  fx.star(x, y - 4, 5, 0xfff4c8, 0.1);
  fx.burst(x, y - 2, { n: some(5), ramp: FIRE, speed: [8, 26], life: [0.3, 0.5], g: -30, glow: 1, jitter: 6, shape: 'mote' });
  fx.juice.rumble(0, 0.3, 45);
});
registerVfx('grenade.denied', (fx, x, y) => {
  puff(fx, x, y + 6, 0, -4, 1, 3, 0.2);
  fx.juice.rumble(0.18, 0.05, 40);
});
