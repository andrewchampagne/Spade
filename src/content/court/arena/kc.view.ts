/**
 * K♣ The Buried Throne (ARENAS stream): a black cave vault; at its back a colossal throne carved into the rock under a
 * heart of crystal that pulses cyan and violet; soft shafts fall from cracks in the roof; foreground stalactites frame
 * the view. The terrain is the suit's (`clubs-tiles`); everything here is backdrop and light. Phase 2 douses the
 * crystals and every lamp: only the King's crown is lit (the `dark` mood). The heart blazes when he falls.
 */
import Phaser from 'phaser';
import { CLUBS } from '../../palettes.ts';
import { fbm, hex, Pix, rng, shaftTexture } from './paint.view.ts';
import { COURT_FX } from './fx.view.ts';
import { ease, type RoomBuilder } from './room.view.ts';

const r = CLUBS.ramps;
const C = {
  v: r['void']!.map(hex) as number[],
  stone: r['stone']!.map(hex) as number[],
  bio: r['biolume']!.map(hex) as number[],
  amber: r['amber']!.map(hex) as number[],
  cry: r['crystal']!.map(hex) as number[],
};
const W = 832;
const H = 448;
const FLOOR = 368;
/** Crystal outcrops locked to the terrain: [x, glow y]. Clear of Nil's drop-in (x ~ 100) and the gate (x ~ 690). */
const CLUSTERS = [[330, 336], [596, 342], [196, 84], [470, 80]] as const;

/** A crystal prism: a tapered quad from (x, y) toward angle `a` (radians), `len` long, `w` wide at the base. */
function crystal(p: Pix, x: number, y: number, a: number, len: number, w: number, c: number[]): void {
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const nx = -dy;
  const ny = dx;
  const tip: [number, number] = [x + dx * len, y + dy * len];
  const sh: [number, number] = [x + dx * len * 0.78 + nx * w * 0.5, y + dy * len * 0.78 + ny * w * 0.5];
  const sh2: [number, number] = [x + dx * len * 0.78 - nx * w * 0.5, y + dy * len * 0.78 - ny * w * 0.5];
  const b1: [number, number] = [x + nx * w * 0.5, y + ny * w * 0.5];
  const b2: [number, number] = [x - nx * w * 0.5, y - ny * w * 0.5];
  p.poly([b1, sh, tip, sh2, b2], c[0]!);
  // The lit half (toward the upper left) and a bright spine.
  p.poly([b1, sh, tip, [x + dx * len * 0.5, y + dy * len * 0.5]], c[1]!);
  p.line(x + dx * len * 0.1, y + dy * len * 0.1, tip[0], tip[1], c[2] ?? c[1]!);
}

/** A fan of crystals rooted at (x, y) opening toward `dir` (−π/2 = up). */
function cluster(p: Pix, x: number, y: number, dir: number, scale: number, c: number[], seed: number): void {
  const rnd = rng(seed);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) - 0.5;
    const len = (46 + rnd() * 34 - Math.abs(t) * 40) * scale;
    crystal(p, x + t * 18 * scale, y, dir + t * 1.35 + (rnd() - 0.5) * 0.12, len, (11 + rnd() * 5) * scale, c);
  }
}

function paintFar(): Pix {
  const p = new Pix(W, H);
  p.gradV(0, H, [C.v[0]!, C.v[1]!, C.v[1]!, C.v[2]!]);
  p.glow(416, 190, 300, [C.cry[0]!, C.v[3]!, C.v[2]!, C.v[1]!], 1.1);
  const n = fbm(4, 4);
  p.hang(0, 24, (x) => Math.pow(n(x * 0.018), 2) * 190, C.v[0]!);
  p.hang(0, 10, (x) => Math.pow(n(x * 0.03 + 50), 3) * 120, C.v[0]!);
  const rnd = rng(11);
  p.specks(90, [C.cry[1]!, C.bio[0]!, C.stone[3]!], rnd, (_x, y) => y < 330);
  return p;
}

/** The throne wall and the heart of crystal over it (painted in lit colours; the darkness and the glows decide how much shows). */
function paintMid(): Pix {
  const b = new Pix(W, H);
  const cx = 416;
  // The arch: a pointed frame, a dark cavity, a rim light on the left edges.
  const arch = (hw: number, top: number): [number, number][] => [[cx - hw, H], [cx - hw, 210], [cx - hw * 0.7, 120], [cx, top], [cx + hw * 0.7, 120], [cx + hw, 210], [cx + hw, H]];
  b.poly(arch(170, 40), C.stone[0]!);
  b.poly(arch(138, 70), C.v[1]!);
  b.poly(arch(122, 84), C.v[0]!);
  b.rim(C.stone[2]!, 1, 0);
  // Flanking pillars: fluted, a capital, a rim light.
  for (const px of [cx - 232, cx + 232]) {
    b.rect(px - 22, 56, 44, H, C.stone[0]!);
    for (let x = px - 16; x < px + 20; x += 11) b.rect(x, 74, 2, H, C.stone[1]!);
    b.rect(px - 30, 44, 60, 22, C.stone[1]!);
    b.rect(px - 30, 44, 60, 3, C.stone[2]!);
    b.rect(px - 22, 56, 2, H, C.stone[2]!);
  }
  // The dais: three steps.
  b.rect(cx - 150, 416, 300, H, C.stone[0]!);
  b.rect(cx - 120, 394, 240, 24, C.stone[1]!);
  b.rect(cx - 90, 372, 180, 24, C.stone[1]!);
  b.rect(cx - 150, 416, 300, 2, C.stone[2]!);
  b.rect(cx - 120, 394, 240, 2, C.stone[3]!);
  b.rect(cx - 90, 372, 180, 2, C.stone[3]!);
  // The throne: a tall pointed back, arms, a seat.
  b.poly([[cx - 36, 374], [cx - 36, 252], [cx - 24, 232], [cx, 214], [cx + 24, 232], [cx + 36, 252], [cx + 36, 374]], C.stone[1]!);
  b.poly([[cx - 26, 374], [cx - 26, 258], [cx, 228], [cx + 26, 258], [cx + 26, 374]], C.stone[0]!);
  b.rect(cx - 56, 348, 112, 26, C.stone[1]!);
  b.rect(cx - 62, 326, 14, 48, C.stone[1]!);
  b.rect(cx + 48, 326, 14, 48, C.stone[1]!);
  b.rect(cx - 56, 348, 112, 2, C.stone[3]!);
  b.rim(C.stone[3]!, 1, 0);
  // The heart: a cluster of crystals over the throne (dark in the base, lit in the emit layer).
  cluster(b, cx, 214, -Math.PI / 2, 2.1, [C.cry[1]!, C.cry[2]!, C.bio[1]!], 5);
  b.outline(C.v[0]!);
  return b;
}

function paintNear(): Pix {
  const p = new Pix(W, H);
  for (const [x, len, w] of [[128, 168, 24], [212, 96, 16], [636, 118, 18], [716, 180, 26]] as const) {
    p.poly([[x - w, 0], [x + w, 0], [x + w * 0.2, len * 0.7], [x, len], [x - w * 0.2, len * 0.7]], C.v[0]!);
  }
  p.rim(C.stone[1]!, -1, 0);
  p.rect(0, 0, W, 30, C.v[0]!);
  return p;
}

/** Crystal outcrops locked to the terrain: on the floor and hanging from the roof (base and emit). */
function paintDress(): Pix {
  const b = new Pix(W, H);
  const put = (x: number, y: number, dir: number, s: number, seed: number): void => cluster(b, x, y, dir, s, [C.cry[1]!, C.cry[2]!, C.bio[1]!], seed);
  put(CLUSTERS[0]![0], FLOOR, -Math.PI / 2, 1.0, 21);
  put(CLUSTERS[1]![0], FLOOR, -Math.PI / 2, 0.8, 22);
  put(CLUSTERS[2]![0], 48, Math.PI / 2, 0.8, 23);
  put(CLUSTERS[3]![0], 48, Math.PI / 2, 1.0, 24);
  b.outline(C.v[0]!);
  return b;
}

export const buildKC: RoomBuilder = (env) => {
  const at = (f: number, lx: number, ly: number): { x: number; y: number } => ({ x: 320 + env.mid.x * f + (lx - 416), y: 180 + env.mid.y * f + (ly - 224) });
  env.layer('court-kc-far', paintFar(), 0.06, 8);
  env.layer('court-kc-mid', paintMid(), 0.22, 10);
  env.layer('court-kc-near', paintNear(), 0.5, 14);
  env.layer('court-kc-dress', paintDress(), 1, 35);
  const live: Phaser.GameObjects.Image[] = [];
  const pass = env.pass;
  if (pass) {
    pass.tint = [0.96, 1, 1.07];
    pass.sat = 1.08;
    pass.contrast = 1.07;
    pass.vig = 0.55;
    pass.bloom = 0.5;
  }
  if (!COURT_FX.lights) return { update() {}, destroy() {} };

  const hp = at(0.22, 416, 150);
  const heart = env.light(0x5fe3d2, 380, hp.x, hp.y, 0.3).setScrollFactor(0.22);
  const halo = env.light(0x7c4fc0, 700, hp.x, hp.y + 20, 0.22).setScrollFactor(0.22);
  const sparks = CLUSTERS.map(([x, y], i) => env.light(i % 2 ? 0x5fe3d2 : 0x9d7bff, 210, x, y, 0.4));
  const floorGlow = env.light(0x5fe3d2, 420, 416, FLOOR - 4, 0.12, 98);
  const crown = env.light(0xf0a33a, 240, 0, 0, 0, 100);
  const shafts = [at(0.35, 300, 20), at(0.35, 540, 20)].map((s, i) =>
    env.scene.add.image(s.x, s.y, shaftTexture(env.scene, 'court-shaft')).setOrigin(0.5, 0).setDisplaySize(150, 420).setRotation(i ? -0.14 : 0.12).setTint(i ? 0x7c4fc0 : 0x5fe3d2).setAlpha(0.14).setBlendMode(Phaser.BlendModes.ADD).setScrollFactor(0.35).setDepth(99),
  );
  live.push(heart, halo, floorGlow, crown, ...shafts, ...sparks);
  let blaze = 0;

  return {
    update(t, dt) {
      const m = env.mood;
      const lit = 1 - m.dark * 0.96;
      blaze = ease(blaze, m.fallen > 0 ? 1 : 0, 3, dt);
      const pulse = 0.5 + 0.18 * Math.sin(t * 1.7) + 0.06 * Math.sin(t * 5.1);
      heart.setAlpha(Math.min(1, (pulse * 0.6 + m.energy * 0.25 + blaze * 0.7) * lit + blaze * 0.3));
      halo.setAlpha(Math.min(1, (0.2 + m.energy * 0.15 + blaze * 0.4) * lit));
      sparks.forEach((sp, i) => sp.setAlpha(Math.min(1, (0.34 + 0.1 * Math.sin(t * 2.1 + i * 1.9) + m.energy * 0.2) * lit + blaze * 0.3)));
      floorGlow.setAlpha(0.1 * lit + blaze * 0.2);
      shafts.forEach((s, i) => s.setAlpha((0.12 + 0.05 * Math.sin(t * 0.8 + i * 2)) * lit * (1 - blaze * 0.5)));
      // The crown: lit a little always, fully once the room is dark (the king is the only light).
      const b = env.boss();
      if (b) crown.setPosition(b.x, b.y - b.h * 0.86).setAlpha(Math.min(1, 0.22 + m.dark * 0.7 + m.energy * 0.3));
      else crown.setAlpha(0);
    },
    beat(kind) {
      if (kind === 'slam') blaze = Math.max(blaze, 0.0);
    },
    destroy() {
      live.forEach((o) => o.destroy());
    },
  };
};
