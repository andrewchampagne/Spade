/**
 * K♦ The Iron Oak Hall (ARENAS stream): a vast torchlit hall. Three tall arched windows burn with an ember sunset
 * (their glass is emissive: lit above the darkness); oak columns with root flares and heraldic banners stand between
 * them; iron braziers on the floor roar with animated flame, flicker and heat shimmer (the shader), and slanted
 * shafts of window-light cross the floor. Phase 2: the windows go blood-red, the braziers flare, the heat rises.
 */
import Phaser from 'phaser';
import { DIAMONDS } from '../../palettes.ts';
import { COURT_FX } from './fx.view.ts';
import { fbm, hex, Pix, rng, shaftTexture } from './paint.view.ts';
import { ease, type RoomBuilder } from './room.view.ts';

const r = DIAMONDS.ramps;
const D = {
  sh: r['shadow']!.map(hex) as number[],
  fol: r['foliage']!.map(hex) as number[],
  bark: r['bark']!.map(hex) as number[],
  rose: r['roseGold']!.map(hex) as number[],
  steel: r['steel']!.map(hex) as number[],
  gold: r['heraldGold']!.map(hex) as number[],
};
const W = 832;
const H = 448;
const FLOOR = 368;
const WINDOWS = [216, 416, 616];
const BRAZIERS = [150, 330, 500, 690];
const FLAME = [0xc8402a, 0xff7a2a, 0xffb070, 0xffe0a8, 0xfff4c8];

const arch = (cx: number, hw: number, top: number, bottom: number): [number, number][] => [[cx - hw, bottom], [cx - hw, top + 70], [cx - hw * 0.8, top + 26], [cx, top], [cx + hw * 0.8, top + 26], [cx + hw, top + 70], [cx + hw, bottom]];

function paintFar(): { wall: Pix; glass: Pix; mask: Pix } {
  const p = new Pix(W, H);
  p.gradV(0, H, [D.sh[0]!, D.sh[1]!, D.sh[2]!, D.fol[0]!]);
  // Masonry courses: faint seams every 26 px, staggered.
  for (let y = 20; y < H; y += 26) {
    for (let x = 0; x < W; x++) if ((x + y) % 2 === 0) p.set(x, y, D.sh[0]!);
    for (let x = (y / 26) % 2 ? 0 : 36; x < W; x += 72) p.rect(x, y, 1, 26, D.sh[0]!);
  }
  const mask = new Pix(W, H);
  for (const cx of WINDOWS) mask.poly(arch(cx, 58, 56, 364), 1);
  // The glass: the sunset's bands, dithered, copied into each window.
  const sunset = new Pix(W, H);
  sunset.gradV(56, 364, [0x571424, 0x7a1f30, 0xa3303f, 0xc8504f, D.rose[0]!, D.rose[1]!, 0xfff4c8]);
  const glass = new Pix(W, H);
  glass.copyMasked(sunset, mask);
  // A black ridge of distant towers against the glass.
  const n = fbm(8, 3);
  for (let x = 0; x < W; x++) {
    const top = 330 - Math.round(Math.pow(n(x * 0.04), 2) * 70);
    for (let y = top; y < 364; y++) if (mask.solid(x, y)) glass.set(x, y, 0x22090f);
  }
  for (const cx of WINDOWS) {
    glass.rect(cx - 2, 56, 4, 308, D.sh[0]!);
    for (let y = 130; y < 364; y += 62) glass.rect(cx - 58, y, 116, 3, D.sh[0]!);
  }
  const frame = new Pix(W, H);
  for (const cx of WINDOWS) {
    frame.poly(arch(cx, 66, 46, 372), D.bark[1]!);
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (mask.solid(x, y)) frame.px[(y * W + x) * 4 + 3] = 0;
  frame.rim(D.bark[3]!, -1, 0);
  for (let i = 0; i < frame.px.length; i += 4) if (frame.px[i + 3]) p.set((i / 4) % W, Math.floor(i / 4 / W), (frame.px[i]! << 16) | (frame.px[i + 1]! << 8) | frame.px[i + 2]!);
  return { wall: p, glass, mask };
}

function paintMid(): Pix {
  const p = new Pix(W, H);
  const n = fbm(14, 3);
  // Oak columns: wobbling trunks with a lit left face, a dark right face, root flares at the foot.
  for (const cx of [96, 316, 516, 736]) {
    for (let y = 30; y < H; y++) {
      const flare = y > 330 ? (y - 330) * 0.45 : 0;
      const hw = 34 + (n(y * 0.03 + cx) - 0.5) * 12 + flare;
      p.rect(cx - hw, y, hw * 2, 1, D.bark[1]!);
      p.rect(cx - hw, y, hw * 0.55, 1, D.bark[2]!);
      p.rect(cx + hw * 0.5, y, hw * 0.5, 1, D.bark[0]!);
      if ((y + cx) % 13 === 0) p.rect(cx - hw * 0.6, y, hw * 1.2, 1, D.bark[0]!);
    }
    p.rim(D.bark[3]!, -1, 0);
  }
  // Roof arches of oak joining the columns, and iron bands round each column.
  for (const [a, b] of [[96, 316], [316, 516], [516, 736]] as const) {
    p.poly([[a, 34], [b, 34], [b, 86], [(a + b) / 2, 62], [a, 86]], D.bark[0]!);
    p.line(a, 34, b, 34, D.bark[2]!);
  }
  for (const cx of [96, 316, 516, 736]) for (const y of [120, 250]) {
    p.rect(cx - 36, y, 72, 6, D.steel[0]!);
    p.rect(cx - 36, y, 72, 1, D.steel[2]!);
  }
  // Banners: crimson, gold trim, a diamond, a swallowtail.
  for (const cx of [316, 516]) {
    const bx = cx;
    p.poly([[bx - 20, 130], [bx + 20, 130], [bx + 20, 296], [bx, 276], [bx - 20, 296]], D.fol[2]!);
    p.poly([[bx - 20, 130], [bx + 20, 130], [bx + 20, 138], [bx - 20, 138]], D.gold[1]!);
    p.rect(bx - 20, 130, 3, 166, D.fol[3]!);
    p.poly([[bx, 168], [bx + 11, 190], [bx, 212], [bx - 11, 190]], D.gold[1]!);
    p.poly([[bx, 175], [bx + 6, 190], [bx, 205], [bx - 6, 190]], D.fol[1]!);
  }
  return p;
}

function paintNear(): Pix {
  const p = new Pix(W, H);
  p.rect(0, 0, W, 34, D.sh[0]!);
  p.rect(0, 34, W, 2, D.bark[1]!);
  for (const side of [0, 1]) {
    const x0 = side ? W - 84 : 0;
    p.rect(x0, 0, 84, H, D.sh[0]!);
    p.rect(side ? x0 : x0 + 82, 0, 2, H, D.bark[1]!);
  }
  return p;
}

/** A brazier on the floor: iron tripod, a bowl and coals. */
function paintBraziers(): Pix {
  const p = new Pix(W, H);
  for (const bx of BRAZIERS) {
    p.line(bx - 12, FLOOR, bx - 4, FLOOR - 36, D.steel[0]!);
    p.line(bx + 12, FLOOR, bx + 4, FLOOR - 36, D.steel[0]!);
    p.line(bx, FLOOR, bx, FLOOR - 36, D.steel[1]!);
    p.rect(bx - 15, FLOOR - 42, 30, 7, D.steel[1]!);
    p.rect(bx - 13, FLOOR - 36, 26, 3, D.steel[0]!);
    p.rect(bx - 15, FLOOR - 42, 30, 1, D.steel[3]!);
    p.rect(bx - 12, FLOOR - 45, 24, 3, 0xc8402a);
    p.specks(14, [0xff7a2a, 0xffb070], rng(bx), (x, y) => y >= FLOOR - 46 && y < FLOOR - 43 && x > bx - 12 && x < bx + 12);
  }
  return p;
}

/** A flame frame: a wobbling teardrop in five hot bands (24 × 44). */
function paintFlame(seed: number): Pix {
  const p = new Pix(24, 44);
  const rnd = rng(seed);
  FLAME.forEach((c, i) => {
    const k = 1 - i * 0.2;
    const sway = (rnd() - 0.5) * 5;
    p.poly([[12 - 9 * k, 43], [12 - 8 * k + sway * 0.3, 28], [12 - 3 * k + sway * 0.7, 14 + i * 3], [12 + sway, 2 + i * 5], [12 + 3 * k + sway * 0.7, 14 + i * 3], [12 + 8 * k + sway * 0.3, 28], [12 + 9 * k, 43]], c);
  });
  return p;
}

export const buildKD: RoomBuilder = (env) => {
  const lights = COURT_FX.lights;
  const far = paintFar();
  env.layer('court-kd-far', far.wall, 0.06, 8);
  const glass = env.layer('court-kd-glass', far.glass, 0.06, 9);
  env.layer('court-kd-mid', paintMid(), 0.22, 10);
  env.layer('court-kd-near', paintNear(), 0.5, 14);
  env.layer('court-kd-brazier', paintBraziers(), 1, 35);
  const pass = env.pass;
  if (pass) {
    pass.tint = [1.04, 1, 0.95];
    pass.sat = 1.1;
    pass.contrast = 1.06;
    pass.vig = 0.5;
    pass.bloom = 0.7;
    pass.heat = 0.7;
    pass.heatY = 0.97;
  }
  const flames = [0, 1, 2].map((i) => paintFlame(40 + i).texture(env.scene, `court-kd-flame${i}`));
  const fl = BRAZIERS.map((bx) => env.scene.add.image(bx, FLOOR - 45, flames[0]!).setOrigin(0.5, 1).setDepth(99));
  const live: Phaser.GameObjects.GameObject[] = [glass, ...fl];
  if (!lights) return { update() {}, destroy: () => live.forEach((o) => o.destroy()) };

  const glows = BRAZIERS.map((bx) => env.light(0xff9a4a, 280, bx, FLOOR - 56, 0.45));
  const lamps = BRAZIERS.map((bx) => env.light(0xff7a2a, 120, bx, FLOOR - 50, 0.5));
  const shafts = WINDOWS.map((wx, i) => {
    const s = env.scene.add.image(320 + env.mid.x * 0.3 + (wx - 416), 180 + env.mid.y * 0.3 - 150, shaftTexture(env.scene, 'court-shaft')).setOrigin(0.5, 0).setDisplaySize(150, 560).setRotation(0.32 - i * 0.04).setTint(0xffb070).setAlpha(0.09).setBlendMode(Phaser.BlendModes.ADD).setScrollFactor(0.3).setDepth(99);
    return s;
  });
  const crown = env.light(0xe3b440, 220, 0, 0, 0, 100);
  live.push(...glows, ...lamps, ...shafts, crown);
  let heat = 0.7;

  return {
    update(t, dt) {
      const m = env.mood;
      // The glass goes blood-red in phase 2 (a tint over the sunset): the eased `dark` mood.
      const red = m.dark;
      glass.setTint(Phaser.Display.Color.GetColor(255, Math.round(255 - 130 * red), Math.round(255 - 150 * red)));
      const frame = Math.floor(t * 9);
      fl.forEach((f, i) => {
        f.setTexture(flames[(frame + i) % 3]!);
        const flick = 0.5 + 0.5 * Math.sin(t * 11 + i * 2.1) * Math.sin(t * 7.3 + i);
        f.setScale(1 + 0.25 * red + 0.08 * flick + m.energy * 0.15);
        glows[i]!.setAlpha(0.42 + 0.16 * flick + 0.2 * red + m.energy * 0.2 + m.fallen * 0.3);
        lamps[i]!.setAlpha(0.45 + 0.2 * flick);
      });
      shafts.forEach((s, i) => s.setAlpha((0.075 + 0.025 * Math.sin(t * 0.9 + i * 2)) * (1 - red * 0.3)));
      heat = ease(heat, 0.7 + 0.8 * red, 1.5, dt);
      if (pass) pass.heat = heat;
      const b = env.boss();
      if (b) crown.setPosition(b.x, b.y - b.h * 0.86).setAlpha(Math.min(1, 0.16 + m.energy * 0.3 + red * 0.1));
      else crown.setAlpha(0);
    },
    destroy: () => live.forEach((o) => o.destroy()),
  };
};
