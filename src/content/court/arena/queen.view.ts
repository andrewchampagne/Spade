/**
 * The Queens' rooms (the user, 2026-12-10: "use similar bold particles and lighting/shaders as the others"). One builder,
 * four themes, over each biome's suit backdrop planes (`../biomes.queens.ts`): a great light in the sky (a pale moon, a
 * huge Heartwood moon, the last rose-gold sun; Q♣'s crypt has a crystal glow instead), its halo and slanting shafts,
 * hangings that sway from a ceiling or canopy (Q♣'s lanterns on chains, Q♥'s strands of frosted moss), motes drifting in front
 * and behind, a grade on the post pass and a light that follows the Queen. Her beats: a strike flares the light, her
 * signature's decree brightens the shafts, the roar (phase 2) shifts the grade (colder, violet, blood-red, ember), her
 * fall blooms everything. Q♣ Lights Out: the decree snuffs every lantern for as long as the dark lasts. Off with `?nofx`
 * (`COURT_FX`); fewer motes and no sway under reduced motion. Registers the Queens' VFX (`../bosses/fx.queens.view.ts`).
 */
import Phaser from 'phaser';
import { store } from '../../../ui/store.ts';
import '../bosses/fx.queens.view.ts';
import { LANTERNS } from '../bosses/lanterns.ts';
import { QUEEN } from '../bosses/queenKit.ts';
import { COURT_FX } from './fx.view.ts';
import { glowTexture, Pix, shaftTexture } from './paint.view.ts';
import { ease, type RoomBuilder } from './room.view.ts';

type Suit = 'C' | 'S' | 'D' | 'H';
type Tint = [number, number, number];

interface Theme {
  /** The great light: screen position at mid-scroll, radius px, core and halo colours; `disc` paints a body (else a glow only). */
  sun: { x: number; y: number; r: number; core: number; halo: number; disc: 'moon' | null } | null;
  shaft: { color: number; alpha: number; tilt: number };
  hang: 'lantern' | 'veil' | 'vine' | 'moss';
  /** Hanging x positions (world px) and lengths (px). */
  hangs: readonly (readonly [number, number])[];
  /** Painted colours for the hangings: dark → light, then an accent. */
  paint: readonly number[];
  motes: { ramp: readonly number[]; n: number; vx: number; vy: number; size: 1 | 2 };
  grade: { tint: Tint; sat: number; contrast: number; vig: number; bloom: number };
  /** The phase-2 tint the grade eases to. */
  rage: Tint;
  bossLight: number;
}

const THEMES: Readonly<Record<Suit, Theme>> = {
  C: {
    sun: { x: 470, y: 120, r: 48, core: 0x5fe3d2, halo: 0x39b8a0, disc: null },
    shaft: { color: 0x5fe3d2, alpha: 0.09, tilt: 0.12 },
    hang: 'lantern',
    hangs: [[90, 40], [200, 66], [320, 34], [440, 58], [560, 30], [680, 62], [770, 42]],
    paint: [0x07060f, 0x232a4a, 0x3f4f7a, 0xf0a33a, 0xffd98a],
    motes: { ramp: [0xa8fff0, 0x5fe3d2, 0x1f8a7f], n: 46, vx: 2, vy: -6, size: 1 },
    grade: { tint: [0.94, 1.0, 1.08], sat: 1.08, contrast: 1.1, vig: 0.42, bloom: 0.26 },
    rage: [0.86, 1.0, 1.22],
    bossLight: 0x5fe3d2,
  },
  S: {
    sun: { x: 470, y: 78, r: 30, core: 0xf2f1f7, halo: 0xc5c4dc, disc: 'moon' },
    shaft: { color: 0xdcdbe9, alpha: 0.1, tilt: 0.38 },
    hang: 'veil',
    hangs: [],
    paint: [0x1c1a2a, 0x312c45, 0x4a4166, 0x6b3fa0, 0xdcdbe9],
    motes: { ramp: [0xf2f1f7, 0xdcdbe9, 0x9796b5, 0x312c45, 0x1c1a2a], n: 64, vx: -14, vy: 10, size: 1 },
    grade: { tint: [0.95, 0.97, 1.1], sat: 0.86, contrast: 1.08, vig: 0.36, bloom: 0.22 },
    rage: [1.08, 0.86, 1.1],
    bossLight: 0xdcdbe9,
  },
  D: {
    sun: null,
    shaft: { color: 0xffd2a8, alpha: 0.11, tilt: -0.55 },
    hang: 'vine',
    hangs: [],
    paint: [0x22090f, 0x3a1d14, 0x571424, 0xc8504f, 0xf2a0a8],
    motes: { ramp: [0xf2a0a8, 0xc8504f, 0xa3303f], n: 50, vx: 16, vy: 14, size: 2 },
    grade: { tint: [1.1, 0.98, 0.95], sat: 1.1, contrast: 1.06, vig: 0.3, bloom: 0.22 },
    rage: [1.22, 0.88, 0.9],
    bossLight: 0xffd2a8,
  },
  H: {
    sun: null,
    shaft: { color: 0xd8f4f6, alpha: 0.09, tilt: 0.28 },
    hang: 'moss',
    hangs: [[90, 58], [200, 84], [350, 50], [470, 76], [610, 92], [730, 56]],
    paint: [0x123b4a, 0x1f6377, 0x3a98a8, 0xffe9d6, 0xfff6ee],
    motes: { ramp: [0xffffff, 0xfff6ee, 0xd8f4f6], n: 70, vx: -6, vy: 16, size: 1 },
    grade: { tint: [0.86, 0.96, 1.16], sat: 0.92, contrast: 1.08, vig: 0.36, bloom: 0.24 },
    rage: [1.16, 0.92, 0.95],
    bossLight: 0xffc04a,
  },
};

/** The ceiling line (world px): full-grid row 3. */
const CEIL = 48;

/** A moon, painted: a pale disc, faint soft maria a shade darker, a darker limb. */
function moon(r: number, core: number, halo: number): Pix {
  const p = new Pix(r * 2 + 4, r * 2 + 4);
  const c = r + 2;
  const maria = [[-0.3, -0.25, 0.32], [0.25, 0.1, 0.24], [-0.05, 0.38, 0.2]] as const;
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++) {
      const d = Math.hypot(x, y) / r;
      if (d > 1) continue;
      const sea = maria.some(([mx, my, mr]) => Math.hypot(x / r - mx, y / r - my) < mr && (x + y) % 2 === 0);
      p.set(c + x, c + y, d > 0.9 || sea ? halo : core);
    }
  return p;
}

/** One hanging (a lantern on its chain, a veil, a rose vine, a strand of frosted moss), painted for the theme. */
function hanging(t: Theme, len: number, seed: number): Pix {
  const [dark, mid, light, accent, hot] = t.paint as [number, number, number, number, number];
  const w = t.hang === 'lantern' ? 13 : 12;
  const p = new Pix(w, len + 16);
  const cx = Math.floor(w / 2);
  if (t.hang === 'lantern') {
    // A chain of links, a cap and ring, a caged lantern with an amber flame.
    for (let y = 0; y < len; y++) p.set(cx + (y % 4 < 2 ? 0 : 1), y, y % 4 === 1 ? light : mid);
    p.rect(cx - 2, len, 5, 2, mid);
    p.rect(cx - 4, len + 2, 9, 1, light);
    p.rect(cx - 4, len + 3, 9, 10, dark);
    p.rect(cx - 3, len + 4, 7, 8, accent);
    p.rect(cx - 1, len + 5, 3, 6, hot);
    for (const bx of [cx - 2, cx + 2]) for (let y = len + 4; y < len + 12; y++) p.set(bx, y, dark);
    p.rect(cx - 4, len + 13, 9, 1, light);
    p.rect(cx - 1, len + 14, 3, 1, mid);
  } else if (t.hang === 'veil') {
    // A mourning veil: a pin and a band at the top, tapering cloth with folds, lit on its left edge, three ragged tails.
    const H = len + 14;
    for (let y = 2; y < H; y++) {
      const hw = Math.round(5 - (y / H) * 2);
      for (let x = cx - hw; x <= cx + hw; x++) {
        const u = x - (cx - hw);
        const tail = y > len + ((u * 5 + seed * 3) % 7) || (y > len - 4 && u % 4 === 3);
        if (tail) continue;
        const fold = (u + Math.floor(y / 14)) % 4 === 0;
        p.set(x, y, u === 0 ? light : fold ? mid : dark);
      }
    }
    p.rect(cx - 5, 2, 11, 2, accent);
    p.set(cx, 1, hot);
    p.set(cx, 0, light);
  } else {
    // A vine or moss: a wavy strand, leaves off it, and blooms (roses) or frost.
    for (let y = 0; y < len + 10; y++) {
      const x = cx + Math.round(Math.sin(y / 6 + seed) * 2);
      p.set(x, y, mid);
      if (y % 7 === seed % 7) {
        p.set(x - 1, y, dark);
        p.set(x + 1, y + 1, light);
      }
      if (t.hang === 'vine' && y % 17 === 5) {
        p.rect(x - 1, y, 3, 3, accent);
        p.set(x, y + 1, hot);
      }
      if (t.hang === 'moss' && y % 5 === 0) p.set(x + (y % 2 ? 1 : -1), y, hot);
    }
  }
  return p;
}

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ph: number;
  c: number;
  front: boolean;
}

export const buildQueen = (suit: Suit): RoomBuilder => (env) => {
  const scene = env.scene;
  const t = THEMES[suit];
  const reduced = (): boolean => !!store.settings.value.reducedMotion;
  const lights = COURT_FX.lights;
  const made: Phaser.GameObjects.GameObject[] = [];
  const keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
    made.push(o);
    return o;
  };

  // The great light in the sky, behind the middle plane (depth 5; the far plane is 0).
  const f = 0.08;
  const sx = (t.sun?.x ?? 0) + env.mid.x * f;
  const sy = (t.sun?.y ?? 0) + env.mid.y * f;
  let halo: Phaser.GameObjects.Image | null = null;
  if (t.sun?.disc) {
    const key = `queen-${suit}-sun`;
    moon(t.sun.r, t.sun.core, t.sun.halo).texture(scene, key);
    keep(scene.add.image(sx, sy, key).setScrollFactor(f).setDepth(5));
  }
  if (lights && t.sun) {
    halo = keep(scene.add.image(sx, sy, glowTexture(scene, 'court-glow')).setScrollFactor(f).setDepth(6).setBlendMode(Phaser.BlendModes.ADD));
    halo.setDisplaySize(t.sun.r * 8, t.sun.r * 8).setTint(t.sun.halo).setAlpha(0.32);
  }

  // Shafts slanting from the light across the room (behind the terrain).
  const shafts: Phaser.GameObjects.Image[] = [];
  if (lights) {
    const key = shaftTexture(scene, 'court-shaft');
    for (let i = 0; i < 4; i++) {
      const s = keep(scene.add.image(140 + i * 190, CEIL - 10, key).setOrigin(0.5, 0).setDepth(36).setBlendMode(Phaser.BlendModes.ADD));
      s.setDisplaySize(70 + (i % 2) * 30, 420).setRotation(t.shaft.tilt).setTint(t.shaft.color).setAlpha(t.shaft.alpha);
      shafts.push(s);
    }
  }

  // The hangings, and the lanterns' own lights (Q♣).
  const hangs = t.hangs.map(([x, len], i) => {
    const key = `queen-${suit}-hang-${i}`;
    hanging(t, len, i * 3 + 1).texture(scene, key);
    const img = keep(scene.add.image(x, CEIL - 2, key).setOrigin(0.5, 0).setDepth(36));
    const glow = lights && t.hang === 'lantern' ? keep(env.light(t.paint[3]!, 150, x, CEIL + len + 6, 0.8)) : null;
    return { img, glow, x, len, ph: i * 1.7 };
  });

  // Motes: some behind the terrain, some in front (additive).
  const back = keep(scene.add.graphics().setDepth(37));
  const frontG = keep(scene.add.graphics().setDepth(104).setBlendMode(Phaser.BlendModes.ADD));
  const motes: Mote[] = [];
  const count = (): number => (reduced() ? Math.round(t.motes.n * 0.4) : t.motes.n);
  const spawn = (anywhere: boolean): Mote => ({
    x: Math.random() * env.worldW,
    y: anywhere ? CEIL + Math.random() * 330 : t.motes.vy > 0 ? CEIL : 370,
    vx: t.motes.vx * (0.6 + Math.random() * 0.8),
    vy: t.motes.vy * (0.6 + Math.random() * 0.8),
    ph: Math.random() * 6.28,
    c: t.motes.ramp[Math.floor(Math.random() * t.motes.ramp.length)]!,
    front: Math.random() < 0.4,
  });
  for (let i = 0; i < count(); i++) motes.push(spawn(true));

  // The Queen's own light, following her.
  const bossGlow = lights ? keep(env.light(t.bossLight, 90, 0, 0, 0)) : null;

  const pass = env.pass;
  const g = t.grade;
  if (pass) {
    pass.tint = [...g.tint];
    pass.sat = g.sat;
    pass.contrast = g.contrast;
    pass.vig = g.vig;
    pass.bloom = g.bloom;
  }

  // Lights Out (Q♣): seconds left of the dark, and how far the lanterns are snuffed (0 lit, 1 out).
  let dark = 0;
  let snuff = 0;
  let flare = 0;
  const darkSecs = (): number => {
    const i = env.mood.phase >= 2 ? 1 : 0;
    return (LANTERNS.every[i] * LANTERNS.count[i] + 12 + (QUEEN.sig.windup - LANTERNS.dark) + LANTERNS.tail) / 120;
  };

  return {
    update(time, dt) {
      const m = env.mood;
      dark = Math.max(0, dark - dt);
      snuff = ease(snuff, dark > 0 ? 1 : 0, dark > 0 ? 18 : 3, dt);
      flare = Math.max(0, flare - dt * 1.4);
      const lit = (1 - snuff) * (1 - 0.35 * m.dark) + 0.6 * m.fallen;
      if (halo) halo.setAlpha((0.32 + 0.12 * m.energy + 0.1 * flare) * lit);
      shafts.forEach((s, i) => s.setAlpha(Math.max(0, (t.shaft.alpha + 0.06 * flare + 0.03 * Math.sin(time * 0.7 + i * 1.9)) * lit)));
      for (const h of hangs) {
        const sway = reduced() ? 0 : Math.round(Math.sin(time * 1.1 + h.ph) * (h.len / 40));
        h.img.x = h.x + sway;
        if (h.glow) {
          const flick = 0.9 + 0.1 * Math.sin(time * 13 + h.ph * 5);
          h.glow.setPosition(h.x + sway * 1.6, CEIL + h.len + 6).setAlpha((0.8 * flick + 0.2 * m.energy) * (1 - snuff));
        }
      }
      // Motes drift and wrap.
      while (motes.length < count()) motes.push(spawn(false));
      if (motes.length > count()) motes.length = count();
      back.clear();
      frontG.clear();
      for (const p of motes) {
        p.x += (p.vx + Math.sin(time * 1.3 + p.ph) * 6) * dt;
        p.y += p.vy * dt;
        if (p.y > 372 || p.y < CEIL - 4 || p.x < -8 || p.x > env.worldW + 8) Object.assign(p, spawn(false));
        const a = (0.55 + 0.45 * Math.sin(time * 2 + p.ph)) * (1 - 0.7 * snuff);
        const gfx = p.front ? frontG : back;
        gfx.fillStyle(p.c, p.front ? a * 0.8 : a * 0.6);
        gfx.fillRect(Math.round(p.x), Math.round(p.y), t.motes.size, t.motes.size);
      }
      const b = env.boss();
      if (bossGlow) {
        if (b) bossGlow.setPosition(b.x, b.y - b.h * 0.55).setAlpha((0.22 + 0.25 * m.energy) * (1 - 0.6 * snuff));
        else bossGlow.setAlpha(0);
      }
      if (pass) {
        const k = m.dark * (1 - m.fallen);
        pass.tint = [0, 1, 2].map((i) => g.tint[i]! + (t.rage[i]! - g.tint[i]!) * k) as Tint;
        pass.contrast = g.contrast + 0.1 * snuff + 0.04 * k;
        pass.vig = g.vig + 0.25 * snuff + 0.08 * k;
        pass.bloom = g.bloom + 0.1 * m.energy + 0.25 * m.fallen;
      }
    },
    beat(kind, _x, _y, s) {
      if (kind === 'decree') {
        flare = 1;
        if (suit === 'C' && s >= 2) dark = darkSecs();
      }
      if (kind === 'strike') flare = Math.max(flare, 0.5);
      if (kind === 'defeat') dark = 0;
    },
    destroy() {
      for (const o of made) o.destroy();
    },
  };
};
