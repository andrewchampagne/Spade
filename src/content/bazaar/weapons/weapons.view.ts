/**
 * The bazaar weapons in the level view (the Hammer, the Razor Deck and the Heartwood Staff; the user, 2026-12-08: "make
 * them all look cool, and go easy on the flashing lights"), view only. The framework's `NilView` always draws the core
 * `nil` sheet and `SlashView` the Edge's arcs, so this skin rides on the scene: the `nil.carddust` VFX (every level's
 * drop-in; re-played here exactly as core plays it) hooks the scene once, and then each frame, after `LevelScene.update`:
 * - Nil's sprite takes `bazaar-nil-<weapon>` in every clip that sheet holds: the weapon is in his hand when he idles,
 *   runs and jumps, and the swing's own four frames (startup, active, recovery) while he swings; before the next
 *   update it is handed back to `nil`;
 * - the Edge's slash is hidden for ours: the Hammer's amber crescents, a green or steel streak for the down pokes;
 * - the shots in flight (`state.weapon.shots`): the Razor Deck's spinning, steel-edged cards, the Staff's green missiles
 *   (a bright head, a twin of sparks winding round it, a fading ribbon, drifting motes and a soft light);
 * - the Staff's glowing orb (found by its brightest green in the sheet's frame): a soft halo and a few motes;
 * - the Hammer's Red Laser (`state.laser`): a charge at the raised head (a ring drawing in, a dotted aim line) and the
 *   beam of Crimson Weald red that fades over 0.4 s;
 * - the Stun Grenade (`state.grenade`): the tumbling canister, a soft pulse once it lands, the burst's cloud and ring,
 *   and a halo of green sparks over every stunned enemy.
 * Photosensitivity: no screen flashes, no flicker; glows swell and fall smoothly (under 2 Hz), and the rumble carries
 * the weight. Also the effects (`hammer.*`, `staff.*`, `cards.*`, `grenade.*`) and Heartwood's heal burst. Reads the sim
 * only. Math.random is fine.
 */
import type Phaser from 'phaser';
import { puff, registerVfx, CARD_RAMPS, RAMP, chips, type Fx } from '../../../phaser/vfx.ts';
import { store } from '../../../ui/store.ts';
import { nilSheetKey, weaponSheetKey } from '../../../phaser/nilLook.ts';
import type { SwingState } from '../../../sim/level/combat.ts';
import type { LevelSim } from '../../../sim/level/sim.ts';
import type { Shot } from '../../../sim/level/shots.ts';
import { GRENADE, LASER } from '../../../sim/tuning.ts';

const TS = 16;
const WEAPONS = ['hammer', 'cards', 'staff'] as const;
type Wid = (typeof WEAPONS)[number];
const ATTACK = new Set(['side1', 'up', 'down']);

/** The Staff's greens, bright → deep (the sheet's own two, plus a pale heart and a shadow). */
const GREEN = [0xffffff, 0xd8ffe6, 0x8dffb4, 0x2f7a52, 0x12382a] as const;
const GAS = [0x4fbf86, 0x2f7a52, 0x1d5a3c, 0x12382a] as const;
/** The Crimson Weald's red (DIAMONDS foliage and rose gold), hot → deep: the Hammer's laser. */
const RED = [0xffffff, 0xf2a0a8, 0xc8504f, 0xa3303f, 0x7a1f30, 0x571424] as const;
/** The Hammer's ember: white-hot, amber, orange, the dark of its lantern. */
const EMBER = [0xfff4c8, 0xffd98a, 0xff8a3a, 0xc26a1e, 0x5e4232] as const;

/** The bits of `LevelScene` this skin reads (private there: Request #9). */
interface SceneBits {
  d?: { sim: LevelSim };
  nil?: { sprite: Phaser.GameObjects.Sprite };
  slash?: { sprite: Phaser.GameObjects.Sprite };
  alpha?: number;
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
  hammer: { rim: '#fff4c8', body: '#ffa84a', edge: '#8a3d12' },
  cards: { rim: '#f4f6ff', body: '#b8c4e8', edge: '#6a4a8a' },
  staff: { rim: '#d8ffe6', body: '#7dffa8', edge: '#2f7a52' },
};
const SHAPES: Record<Wid, Record<string, Shape>> = {
  // The Hammer: thick, slow, heavy crescents that follow the head: from over the shoulder down into the floor ahead.
  hammer: {
    side1: { cx: 2, cy: -18, r: 31, a0: -112, a1: 38, t: 9 },
    up: { cx: 0, cy: -32, r: 28, a0: 150, a1: 355, t: 9 },
    down: { cx: 0, cy: -4, r: 28, a0: -5, a1: 190, t: 9 },
  },
  // The Razor Deck and the Staff throw from the hand: only the down pokes have a streak of their own.
  cards: { down: { dir: 'down', y: 0, len: 26, t: 3 } },
  staff: { down: { dir: 'down', y: 0, len: 34, t: 5 } },
};
const REVEAL: readonly (readonly [number, number])[] = [[0, 0.5], [0, 1], [0.3, 1], [0.7, 1]];

function slashSheet(scene: Phaser.Scene, w: Wid): string {
  const key = `bazaar-slash-${w}`;
  if (scene.textures.exists(key)) return key;
  const clips = Object.keys(SHAPES[w]);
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

// ---- the grenade's canister: eight turns of a steel-capped green cylinder, drawn once (VFX, never rotated at runtime).
const CAN = 16;
const CAN_TURNS = 8;
function canisterSheet(scene: Phaser.Scene): string {
  const key = 'fx-grenade';
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, CAN * CAN_TURNS, CAN);
  if (!tex) return key;
  const g = tex.getContext();
  for (let f = 0; f < CAN_TURNS; f++) {
    const a = (f * Math.PI) / CAN_TURNS; // a cylinder repeats every half turn
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    for (let y = 0; y < CAN; y++)
      for (let x = 0; x < CAN; x++) {
        const rx = x + 0.5 - CAN / 2;
        const ry = y + 0.5 - CAN / 2;
        const along = rx * ux + ry * uy;
        const across = -rx * uy + ry * ux;
        const inBody = Math.abs(along) <= 4.6 && Math.abs(across) <= 2.8;
        const near = Math.abs(along) <= 5.6 && Math.abs(across) <= 3.8;
        if (!near) continue;
        let c = '#0d0a10';
        if (inBody) {
          if (along > 2.8) c = across > 0.6 ? '#f0d38a' : '#c9a352'; // the gilt cap
          else if (along > 2) c = '#8a6a2a'; // its dark ring
          else if (along < -3.6) c = across > 0.6 ? '#c9a352' : '#8a6a2a'; // the gilt foot
          else if (Math.abs(along + 0.4) <= 1.0) c = '#d8ffe6'; // the gem, a pale light between the bands
          else c = across < -0.9 ? '#8dffb4' : across > 1.3 ? '#12382a' : '#2f7a52';
        }
        g.fillStyle = c;
        g.fillRect(f * CAN + x, y, 1, 1);
      }
    tex.add(`t${f}`, 0, f * CAN, 0, CAN, CAN);
  }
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
/** The slash frame: by ticks into the active window, −1 when hidden. */
function slashFrame(sw: SwingState): number {
  const t = sw.tick - sw.def.startup;
  const n = Math.max(sw.def.active, 8);
  return t < 0 ? -1 : t < n * 0.25 ? 0 : t < n * 0.5 ? 1 : t < n * 0.8 ? 2 : t < n * 1.2 ? 3 : -1;
}

interface Skin {
  readonly scene: Phaser.Scene & SceneBits;
  readonly fx: Fx;
  readonly slash: Phaser.GameObjects.Sprite;
  /** Whole-pixel art over the world (shots, the stun halos, the gas ring). */
  readonly gfx: Phaser.GameObjects.Graphics;
  /** Soft additive glows (a missile's halo, the orb, the cloud). */
  readonly glow: Phaser.GameObjects.Graphics;
  readonly can: Phaser.GameObjects.Sprite;
  /** Where each frame of the Staff's sheet keeps its orb (frame name → px from the sprite's origin). */
  readonly orbs: Map<string, { x: number; y: number } | null>;
  swapped: boolean;
  hits: number;
  t: number;
  lastBurst: number;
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
    can: scene.add.sprite(0, 0, canisterSheet(scene), 't0').setDepth(110).setVisible(false),
    orbs: new Map(),
    swapped: false,
    hits: 0,
    t: 0,
    lastBurst: 0,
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
 * One missile in flight, majestic (the user: "make the projectiles ... look more majestic"): a four-pointed star of pale
 * green light on a jewel of a head, a comet's tail that runs from emerald through gilt to deep green (the sim's trail,
 * in whole pixels), a green and a gold spark winding round the line of flight, a slow ring of six gilt points about the
 * head, and a drift of petals behind. Nothing flickers: every swing is a slow curve.
 */
function drawBolt(skin: Skin, s: Shot, x: number, y: number, hold: boolean): void {
  const { gfx: g, glow, fx } = skin;
  const reduced = store.settings.value.reducedMotion;
  const n = s.trail.length / 2;
  // The comet's tail: thick and bright at the head, thinning through gilt to deep green.
  for (let i = 0; i < n - 1; i++) {
    const f = i / Math.max(1, n - 1);
    const tx = Math.round(s.trail[i * 2]! * TS);
    const ty = Math.round(s.trail[i * 2 + 1]! * TS);
    const col = f > 0.78 ? 0xd8ffe6 : f > 0.55 ? 0x8dffb4 : f > 0.38 ? 0xf0d38a : f > 0.2 ? 0x2f7a52 : 0x12382a;
    disc(g, tx, ty, Math.max(0, Math.round(0.2 + 2.1 * f)), col, 0.3 + 0.6 * f);
  }
  const ux = Math.cos(s.a);
  const uy = Math.sin(s.a);
  // The head: a dark rim, a green jewel, a pale heart.
  disc(g, x, y, 3, 0x12382a, 1);
  disc(g, x, y, 2, 0x2f7a52, 1);
  disc(g, x, y, 1, 0x8dffb4, 1);
  g.fillStyle(0xffffff, 1);
  g.fillRect(x, y, 1, 1);
  // The star: four rays of pale light, the along-flight ones longer (a spike ahead, a spike astern).
  const ray = (dx: number, dy: number, len: number): void => {
    for (let k = 4; k <= len; k++) {
      g.fillStyle(k > len - 2 ? 0x8dffb4 : 0xd8ffe6, k > len - 1 ? 0.55 : 0.9);
      g.fillRect(Math.round(x + dx * k), Math.round(y + dy * k), 1, 1);
    }
  };
  ray(ux, uy, 8);
  ray(-ux, -uy, 6);
  ray(-uy, ux, 6);
  ray(uy, -ux, 6);
  // A ring of six gilt points turning slowly about the head.
  for (let j = 0; j < 6; j++) {
    const a = skin.t * 2.2 + (j * Math.PI) / 3 + s.id;
    g.fillStyle(0xf0d38a, 0.85);
    g.fillRect(Math.round(x + Math.cos(a) * 6), Math.round(y + Math.sin(a) * 6), 1, 1);
  }
  // Two sparks, one green and one gold, winding round the line of flight.
  const ph = s.t * 0.3;
  for (let j = 0; j < 2; j++) {
    const o = Math.sin(ph + j * Math.PI) * 4;
    const back = 3 + ((ph + j * Math.PI) % (Math.PI * 2)) * 0.5;
    g.fillStyle(j ? 0xf0d38a : 0x8dffb4, 0.95);
    g.fillRect(Math.round(x - ux * back - uy * o), Math.round(y - uy * back + ux * o), 2, 1);
  }
  // A halo, kept small: the staff does not light the room.
  disc(glow, x, y, Math.round(4 * (1 + 0.08 * Math.sin(skin.t * 7.5 + s.id))), 0x2f7a52, 0.07);
  if (hold) return;
  // Petals and gilt motes drift off the tail.
  if (Math.random() < (reduced ? 0.1 : 0.3)) fx.burst(x - ux * 4, y - uy * 4, { n: 1, ramp: Math.random() < 0.4 ? RAMP.gilt : GREEN, speed: [4, 22], life: [0.35, 0.7], g: 14, drag: 2, shape: 'mote', jitter: 3 });
  if (s.t % 10 === 0) fx.juice.rumble(0, 0.1, 40);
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

/** The gas ring and the stun halos (the burst's lingering part). */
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
    // A faint green fog over the whole radius, and a dashed ring that turns slowly at its edge.
    disc(glow, cx, cy, r, 0x2f7a52, 0.05 * fade);
    disc(glow, cx, cy, Math.round(r * 0.66), 0x4fbf86, 0.05 * fade);
    disc(glow, cx, cy, Math.round(r * 0.34), 0x8dffb4, 0.06 * fade);
    const dashes = 28;
    for (let i = 0; i < dashes; i++) {
      if (i % 2) continue;
      const a = (i / dashes) * Math.PI * 2 + b.tick * 0.006;
      g.fillStyle(i % 4 ? 0x8dffb4 : 0xd8ffe6, 0.55 * fade);
      g.fillRect(Math.round(cx + Math.cos(a) * (r - 1)), Math.round(cy + Math.sin(a) * (r - 1)), 2, 2);
    }
    // A second ring, turning the other way, with gilt ticks: the stun's seal.
    const rr = Math.round(r * 0.62);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2 - b.tick * 0.009;
      g.fillStyle(i % 5 === 0 ? 0xf0d38a : 0x4fbf86, (i % 5 === 0 ? 0.8 : 0.4) * fade);
      g.fillRect(Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), 1, 1);
    }
    // Wisps drifting up through it.
    if (b.tick % (reduced ? 14 : 7) === 0 && fade > 0.3) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * r * 0.9;
      puff(fx, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, 0, -10, 2, 6, 0.8, GAS);
    }
  }
  // A halo of three green sparks circling over each stunned enemy's head.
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
      g.fillStyle(0x12382a, 0.9 * fadeOut);
      g.fillRect(sx - 2, sy - 1, 5, 3);
      g.fillRect(sx - 1, sy - 2, 3, 5);
      g.fillStyle(front ? (j === 0 ? 0xf0d38a : 0xd8ffe6) : 0x4fbf86, fadeOut);
      g.fillRect(sx - 1, sy, 3, 1);
      g.fillRect(sx, sy - 1, 1, 3);
    }
    disc(glow, hx, hy, 9, 0x4fbf86, 0.06 * fadeOut);
  }
}

function draw(skin: Skin, dt: number): void {
  const { scene } = skin;
  skin.t += dt;
  const sim = scene.d?.sim;
  const nil = scene.nil?.sprite;
  skin.gfx.clear();
  skin.glow.clear();
  skin.can.setVisible(false);
  if (!sim || !nil) return;
  const alpha = sim.state.hitstop > 0 ? 1 : scene.alpha ?? 1;
  const hold = sim.state.hitstop > 0;
  drawLaser(skin, sim);
  const grenadeLive = !!sim.state.grenade.grenade || !!sim.state.grenade.burst || sim.state.grenade.stunned.length > 0;
  const w = sim.state.weapon.id as Wid;
  const shots = sim.state.weapon.shots;
  // The shots, the grenade and the stun outlive a weapon swap within a level only for a frame or two; draw whatever is live.
  for (const s of shots) {
    const x = Math.round(lerp(s.prevX, s.x, alpha) * TS);
    const y = Math.round(lerp(s.prevY, s.y, alpha) * TS);
    if (s.def.kind === 'card') drawCard(skin, s, x, y);
    else drawBolt(skin, s, x, y, hold);
  }
  if (grenadeLive) {
    const gr = sim.state.grenade.grenade;
    if (gr) {
      const x = Math.round(lerp(gr.prevX, gr.x, alpha) * TS);
      const y = Math.round(lerp(gr.prevY, gr.y, alpha) * TS);
      const turn = ((Math.floor(gr.spin * CAN_TURNS * 2) % CAN_TURNS) + CAN_TURNS) % CAN_TURNS;
      skin.can.setVisible(true).setFrame(`t${turn}`).setPosition(x, y);
      // Its trail: a dotted arc of fading green motes; after it lands, a slow pulse of light.
      const n = gr.trail.length / 2;
      for (let i = 0; i < n - 1; i += 2) {
        const f = i / Math.max(1, n - 1);
        skin.gfx.fillStyle(i % 4 === 0 ? 0xf0d38a : f > 0.6 ? 0x8dffb4 : 0x2f7a52, 0.25 + 0.6 * f);
        skin.gfx.fillRect(Math.round(gr.trail[i * 2]! * TS), Math.round(gr.trail[i * 2 + 1]! * TS), 2, 1);
      }
      const arm = gr.landed >= 0 ? Math.min(1, gr.landed / GRENADE.settle) : 0;
      const pulse = 1 + 0.12 * Math.sin(skin.t * 8);
      disc(skin.glow, x, y, Math.round((6 + 4 * arm) * pulse), 0x2f7a52, 0.12 + 0.1 * arm);
      disc(skin.glow, x, y, Math.round((3 + 2 * arm) * pulse), 0x8dffb4, 0.18 + 0.12 * arm);
      if (!hold) skin.fx.light(x, y, 30 + 20 * arm, 0x7dffa8, 0.08);
      if (!hold && Math.random() < 0.3) skin.fx.burst(x, y, { n: 1, ramp: GREEN, speed: [6, 24], life: [0.2, 0.45], drag: 2, glow: 1, shape: 'mote', jitter: 2 });
    }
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
  // Nil's frame: the weapon's own in every clip the sheet holds, the swing's four by its timing.
  const tex = scene.textures.exists(sheet) ? scene.textures.get(sheet) : null;
  let name: string | null = null;
  // (The Razor Deck's stream is too quick for the swing's four frames: the throwing arm holds its pose.)
  if (sw && ATTACK.has(n.clip)) name = `${clipOf(sw)}/${w === 'cards' && sw.kind === 'side' ? 1 : swingFrame(sw)}`;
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
    sf = slashFrame(sw);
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

// ---- ♥ The Stun Grenade: thrown, bouncing, bursting (`dir` carries the radius in tiles), the stun's halos.
registerVfx('grenade.throw', (fx, x, y, dir) => {
  puff(fx, x, y, dir * 14, -6, 1, 4, 0.25, GAS);
  fx.burst(x, y, { n: some(6), ramp: GREEN, speed: [30, 90], angle: angleOf(dir), spread: 1, life: [0.12, 0.3], drag: 4, glow: 1 });
  fx.juice.kick(-dir * 1.2, 0);
  fx.juice.rumble(0.45, 0.2, 55);
});
registerVfx('grenade.bounce', (fx, x, y, dir) => {
  puff(fx, x, y - 1, dir * 20, -4, 1, 3, 0.25);
  fx.burst(x, y - 1, { n: some(3), ramp: GREEN, speed: [20, 60], angle: -Math.PI / 2, spread: 1.4, life: [0.1, 0.22], g: 200, drag: 2, glow: 1 });
  fx.juice.rumble(0.14, 0.26, 30);
});
registerVfx('grenade.burst', (fx, x, y, dir) => {
  const R = Math.max(24, dir * TS);
  // A mandala of light: three rings (green, gilt, pale), twelve rays, a star at the heart, a rise of petals and gilt motes.
  fx.shock(x, y, R, 0x7dffa8, 0.4, 90);
  fx.ring(x, y, 3, R, 0x8dffb4, 0.5);
  fx.ring(x, y, 3, R * 0.8, 0xf0d38a, 0.45);
  fx.ring(x, y, 2, R * 0.55, 0xd8ffe6, 0.4);
  fx.lines(x, y, 12, R * 0.15, R * 0.95, 0xf0d38a, 0.22);
  fx.star(x, y, 12, 0xd8ffe6, 0.14);
  fx.burst(x, y, { n: some(22), ramp: GREEN, speed: [30, 150], life: [0.4, 1], drag: 2.2, glow: 1, shape: 'mote', jitter: 4 });
  fx.burst(x, y, { n: some(14), ramp: RAMP.gilt, speed: [20, 110], life: [0.6, 1.3], g: -18, drag: 1.8, glow: 1, shape: 'mote', jitter: R * 0.4 });
  fx.burst(x, y, { n: some(10), ramp: GREEN, speed: [60, 190], life: [0.15, 0.35], drag: 4, glow: 1, streak: 0.02 });
  for (let i = 0; i < some(5); i++) {
    const a = Math.random() * Math.PI * 2;
    const d = Math.random() * R * 0.6;
    puff(fx, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, Math.cos(a) * 12, Math.sin(a) * 6 - 8, 3, 9, 0.8, GAS);
  }
  fx.light(x, y, R * 1.5, 0x7dffa8, 0.4);
  // A soft swell, not a bang: the low motor leans in, then the high one hums. No screen flash.
  fx.juice.kick(0, -1.5);
  fx.juice.rumble(0.55, 0.05, 140);
  fx.juice.rumble(0.28, 0.32, 380, 90);
});
registerVfx('grenade.stun', (fx, x, y) => {
  fx.ring(x, y, 2, 12, 0x8dffb4, 0.18);
  fx.burst(x, y, { n: some(6), ramp: GREEN, speed: [10, 50], angle: -Math.PI / 2, spread: 1.6, life: [0.3, 0.6], g: -20, drag: 1.5, glow: 1, shape: 'mote', jitter: 4 });
  fx.juice.rumble(0.1, 0.3, 40);
});
registerVfx('grenade.ready', (fx, x, y) => {
  fx.star(x, y - 4, 5, 0xd8ffe6, 0.1);
  fx.burst(x, y - 2, { n: some(5), ramp: GREEN, speed: [8, 26], life: [0.3, 0.5], g: -30, glow: 1, jitter: 6, shape: 'mote' });
  fx.juice.rumble(0, 0.3, 45);
});
registerVfx('grenade.denied', (fx, x, y) => {
  puff(fx, x, y + 6, 0, -4, 1, 3, 0.2);
  fx.juice.rumble(0.18, 0.05, 40);
});
