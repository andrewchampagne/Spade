/**
 * The God's shots (VOID stream; the user, 2026-12-09: "larger attacks that are glowing with shaders"). Each is painted
 * once per scene into a few frames, `void-shot-<sprite>-<i>` (pulses, spins and flaps are painted, never rotated or
 * scaled at runtime), outlined in void ink so it reads on the fire, and drawn by `ShotView` from the sim's projectiles
 * each frame: interpolated, pixel-snapped, faced along its flight, the floor-runners standing on Nil's floor line (upside
 * down on the ceiling while the Flip holds), with two fading afterimages behind the fast ones. The fight view puts them
 * in its glow layer (`glow.view.ts`). The framework's own shot images (`proj-god-*`) are blanked.
 */
import type Phaser from 'phaser';
import type { LevelSim } from '../../../sim/level/sim.ts';
import { UNIVERSAL, VOID } from '../../palettes.ts';
import { CEILING, SLAB_TOP } from '../spec.ts';
import { hex, Pix } from './paint.view.ts';

const TS = 16;
const R = VOID.ramps;
const V = R['void']!.map(hex);
const GD = R['goldEdge']!.map(hex);
const F = R['voidFire']!.map(hex);
const BONE = R['bone']!.map(hex);
const BLOOD = R['blood']!.map(hex);
const WHITE = 0xffffff;
const INK = V[0]!;
const POP = hex(UNIVERSAL.ramps['pop']![0]!);

/*
 * Readable against the void (the user, 2026-12-09: "make sure that the final boss sprite and attacks are
 * distinguishable from the background"): no shot's body is the sky's mid violets (V[2]–V[4]); bodies are light
 * (F[1]…white, gilt, bone), or (the spade blade) black with a white edge, cut out by an ink outline here and the glow
 * layer's ink ring; the harpies are hot pink, not the crimson of the fire's licks.
 */

interface ShotLook {
  readonly frames: number;
  readonly fps: number;
  /** 'free' flies anywhere (centred); 'floor' runs along Nil's floor line (standing on it; upside down on the ceiling). */
  readonly kind: 'free' | 'floor';
  /** Faces its flight: 'x' flips by vx; 'y' flips by vy (the arrows fall head first). */
  readonly face?: 'x' | 'y';
  /** Two fading afterimages behind it. */
  readonly trail: boolean;
}

export const SHOT_LOOKS: Readonly<Record<string, ShotLook>> = {
  'god-orb': { frames: 4, fps: 10, kind: 'free', trail: false },
  'god-scythe': { frames: 8, fps: 24, kind: 'free', trail: true },
  'god-arrow': { frames: 2, fps: 12, kind: 'free', face: 'y', trail: true },
  'god-harpy': { frames: 3, fps: 12, kind: 'free', face: 'x', trail: false },
  'god-bullet': { frames: 4, fps: 14, kind: 'free', trail: false },
  'god-knight': { frames: 4, fps: 12, kind: 'floor', face: 'x', trail: true },
  'god-knave': { frames: 4, fps: 12, kind: 'floor', face: 'x', trail: true },
  'god-wave': { frames: 4, fps: 14, kind: 'floor', face: 'x', trail: true },
  'god-blade': { frames: 2, fps: 10, kind: 'free', trail: true },
  // The Void Cultist's Dagger Fan (`../cultist.ts`): spins end over end (painted eighth-turns; nothing rotates).
  'void-dagger': { frames: 8, fps: 24, kind: 'free', trail: true },
};

const shotKey = (sprite: string, i: number): string => `void-shot-${sprite}-${i}`;
const flick = (x: number, i: number, salt: number): number => (Math.imul(x + 1 + salt * 31, 2654435761) ^ Math.imul(i + 7, 40503)) >>> 0;

/** A 1-px outline in `c` round everything painted (4-neighbours). */
function outline(p: Pix, c: number): void {
  const hits: number[] = [];
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) if (!p.solid(x, y) && (p.solid(x - 1, y) || p.solid(x + 1, y) || p.solid(x, y - 1) || p.solid(x, y + 1))) hits.push(x, y);
  for (let i = 0; i < hits.length; i += 2) p.set(hits[i]!, hits[i + 1]!, c);
}

/** Paints `rows` (one char a pixel) through `legend` at (ox, oy). */
function chars(p: Pix, rows: readonly string[], legend: Readonly<Record<string, number>>, ox = 0, oy = 0): void {
  rows.forEach((r, y) => [...r].forEach((ch, x) => legend[ch] !== undefined && p.set(ox + x, oy + y, legend[ch]!)));
}

/**
 * A ghost's flame tail: rows y0…y1 (bottom), centred at cx drifting back by `lean` px a row, half width from w0 to w1;
 * ragged tongues along the bottom that change each frame; void-fire from the rim in (V4, F1, F2, a white seam).
 */
function flames(p: Pix, cx: number, y0: number, y1: number, w0: number, w1: number, lean: number, i: number, salt: number): void {
  for (let y = y0; y <= y1; y++) {
    const t = (y - y0) / Math.max(1, y1 - y0);
    const c = cx - (y - y0) * lean;
    const hw = w0 + (w1 - w0) * t;
    for (let x = Math.round(c - hw); x <= Math.round(c + hw); x++) {
      // Tongues: each column ends a little above the bottom, a different length each frame.
      const cut = flick(x, i, salt) % 4;
      if (y > y1 - cut) continue;
      const e = 1 - Math.abs(x - c) / (hw + 0.5);
      p.set(x, y, e > 0.6 ? (t < 0.5 ? WHITE : F[2]!) : e > 0.25 ? F[2]! : F[1]!);
    }
  }
}

// ---- the painters (index = frame) ---------------------------------------------------------------------------------

/** ♣ A light orb: a pulsing ball of void light, four sparks turning round it. 20×20. */
function orb(i: number): Pix {
  const p = new Pix(20, 20);
  const r = [6, 7, 6, 5][i]!;
  p.oval(10, 10, r, r, F[1]!);
  p.oval(10, 10, r - 1, r - 1, F[2]!);
  p.oval(10, 10, Math.max(1, r - 3), Math.max(1, r - 3), WHITE);
  p.rect(8, 8, 2, 2, WHITE);
  outline(p, INK);
  for (let k = 0; k < 4; k++) {
    const a = i * (Math.PI / 8) + (k * Math.PI) / 2;
    p.set(Math.round(10 + Math.cos(a) * (r + 2)), Math.round(10 + Math.sin(a) * (r + 2)), k % 2 ? F[2]! : WHITE);
  }
  return p;
}

/** ♠ A wraith scythe: a crescent blade spinning (eight painted turns), white-hot toward its point. 32×32. */
function scythe(i: number): Pix {
  const p = new Pix(32, 32);
  const rot = (i / 8) * Math.PI * 2;
  // Inner bands first, the edge last, so the edge stays unbroken.
  for (let d = 5; d >= 0; d--)
    for (let s = 0; s <= 120; s++) {
      const t = s / 120;
      const th = Math.max(1, Math.round(6 * (1 - t) ** 0.8));
      if (d >= th) continue;
      const a = rot + t * 3.6;
      const ro = 13.5 - t * 4 - d;
      const c = d === 0 ? (t > 0.45 ? WHITE : F[2]!) : d === th - 1 && th > 2 ? F[1]! : F[2]!;
      p.set(16 + Math.round(Math.cos(a) * ro), 16 + Math.round(Math.sin(a) * ro), c);
    }
  outline(p, INK);
  return p;
}

/** ♦ A gilt arrow falling head first: violet fletching, a diamond head white-hot (it twinkles). 11×25. */
function arrow(i: number): Pix {
  const p = new Pix(11, 25);
  const hot = i === 0 ? WHITE : GD[2]!;
  const warm = i === 0 ? GD[2]! : WHITE;
  chars(
    p,
    [
      '..F...F..',
      '.fF...Ff.',
      '.f.F.F.f.',
      '..f.G.f..',
      '...fGf...',
      '....G....',
      '....G....',
      '....G....',
      '....G....',
      '....G....',
      '....G....',
      '....G....',
      '....G....',
      '...gHg...',
      '....H....',
      '...gHg...',
      '..gHwHg..',
      '.gHwwwHg.',
      'gHwwWwwHg',
      '.gHwwwHg.',
      '..gHwHg..',
      '...gHg...',
      '....g....',
    ],
    { F: F[2]!, f: F[1]!, G: GD[1]!, g: GD[0]!, H: warm, w: hot, W: WHITE },
    1,
    1,
  );
  outline(p, INK);
  return p;
}

/** ♥ A harpy dive-bomber, facing right: crimson, a gilt beak and a glinting eye; wings up, level, down. 26×20. */
function harpy(i: number): Pix {
  const p = new Pix(26, 20);
  const wing = [
    [[9, 9], [15, 9], [13, 4], [8, 1], [4, 2], [6, 6]],
    [[9, 10], [15, 10], [10, 6], [3, 5], [1, 7], [5, 9]],
    [[9, 11], [15, 11], [12, 15], [7, 18], [4, 16], [6, 13]],
  ][i]! as [number, number][];
  // The far wing, dark, a beat behind the near one.
  const far = wing.map(([x, y]) => [x + 3, y + (i === 0 ? 1 : i === 2 ? -1 : 0)] as [number, number]);
  p.poly(far, BLOOD[1]!);
  p.poly([[8, 10], [2, 7], [3, 10], [1, 13], [8, 12]], BLOOD[1]!);
  p.oval(12, 11, 6, 3, BLOOD[1]!);
  p.oval(12, 10, 5, 2, POP);
  p.oval(18, 8, 3, 3, BLOOD[1]!);
  p.oval(18, 7, 2, 2, POP);
  p.poly(wing, POP);
  // Feather tips catch the light along the wing's leading edge.
  for (const [x, y] of wing.slice(2, 5)) p.set(x, y, GD[2]!);
  p.set(21, 8, GD[1]!);
  p.set(22, 8, GD[2]!);
  p.set(21, 9, GD[0]!);
  p.set(19, 7, WHITE);
  outline(p, INK);
  return p;
}

/** Q♠ A gilt bullet: a diamond spinning edge-on and back. 13×13. */
function bullet(i: number): Pix {
  const p = new Pix(13, 13);
  const hw = [4, 3, 1, 3][i]!;
  p.poly([[6.5, 1], [6.5 + hw + 0.5, 6.5], [6.5, 12], [6.5 - hw - 0.5, 6.5]], GD[1]!);
  if (hw > 1) p.poly([[6.5, 2.5], [6.5 + hw - 0.5, 6.5], [6.5, 10.5], [6.5 - hw + 0.5, 6.5]], GD[2]!);
  p.rect(6, 5, 1, 3, WHITE);
  outline(p, INK);
  return p;
}

/** ♦ 8–10 A spectral knight charging right: plumed helm, kite shield, couched lance, a tail of void-fire. 32×32. */
function knight(i: number): Pix {
  const p = new Pix(32, 32);
  const b = [0, -1, -1, 0][i]!;
  flames(p, 14, 19, 30, 5, 9, 0.35, i, 1);
  // The plume streaming back, a different ripple each frame.
  for (let x = 5; x <= 14; x++) {
    const y = 3 + b + Math.round(Math.sin(x * 0.9 + i * 1.6) * 0.8) + Math.round((14 - x) * 0.12);
    p.set(x, y, x > 11 ? WHITE : F[2]!);
    p.set(x, y + 1, F[1]!);
  }
  p.poly([[10, 11 + b], [19, 11 + b], [20, 21], [9, 21]], F[1]!);
  p.poly([[15, 12 + b], [19, 12 + b], [20, 20], [16, 20]], F[2]!);
  p.rect(9, 19, 11, 1, GD[1]!);
  p.oval(15, 7 + b, 4, 4, F[1]!);
  p.oval(16, 7 + b, 3, 3, F[2]!);
  p.rect(15, 6 + b, 5, 2, INK);
  p.set(17, 6 + b, WHITE);
  p.set(19, 6 + b, WHITE);
  p.poly([[19, 11 + b], [26, 11 + b], [26, 17 + b], [22.5, 22 + b], [19, 17 + b]], GD[1]!);
  p.poly([[20, 12 + b], [25, 12 + b], [25, 16.5 + b], [22.5, 20.5 + b], [20, 16.5 + b]], V[1]!);
  p.poly([[22.5, 13 + b], [24, 15.5 + b], [22.5, 18 + b], [21, 15.5 + b]], GD[1]!);
  p.rect(17, 15 + b, 13, 1, GD[1]!);
  p.rect(18, 14 + b, 2, 3, GD[0]!);
  p.set(29, 15 + b, WHITE);
  p.set(30, 15 + b, WHITE);
  outline(p, INK);
  return p;
}

/** J♠ A spectral knave dashing right: a hood, a porcelain mask, a bone blade forward and one back. 28×30. */
function knave(i: number): Pix {
  const p = new Pix(28, 30);
  const b = [0, -1, 0, 1][i]!;
  flames(p, 12, 17, 28, 5, 8, 0.4, i, 2);
  p.poly([[8, 7 + b], [18, 7 + b], [21, 19], [6, 19]], F[1]!);
  p.oval(13, 8 + b, 5, 5, F[1]!);
  p.oval(14, 7 + b, 4, 3, F[2]!);
  p.oval(15, 9 + b, 3, 3, BONE[2]!);
  p.rect(14, 9 + b, 1, 2, INK);
  p.rect(17, 9 + b, 1, 2, INK);
  p.set(14, 9 + b, F[2]!);
  p.set(17, 9 + b, F[2]!);
  // Blades: forward (raised to strike) and trailing.
  for (let k = 0; k < 8; k++) {
    p.set(19 + k, 15 + b - Math.round(k * 0.6), k > 5 ? WHITE : BONE[2]!);
    p.set(19 + k, 16 + b - Math.round(k * 0.6), BONE[1]!);
  }
  for (let k = 0; k < 6; k++) {
    p.set(7 - k, 14 + b + Math.round(k * 0.5), BONE[1]!);
    p.set(7 - k, 15 + b + Math.round(k * 0.5), BONE[0]!);
  }
  outline(p, INK);
  return p;
}

/** K♠ A shockwave rolling right: a wall of void-fire, steep at its front, spray off the crest. 32×22. */
function wave(i: number): Pix {
  const p = new Pix(32, 22);
  for (let x = 1; x <= 30; x++) {
    const front = x > 23;
    const base = front ? 19 - (x - 23) * 2.6 : 3 + (x / 23) * 16;
    const h = Math.max(1, Math.round(base + (x > 6 ? (flick(x, i, 3) % 4) - 1.5 : 0)));
    for (let k = 0; k < h; k++) {
      const y = 20 - k;
      const fromTop = h - 1 - k;
      p.set(x, y, fromTop === 0 ? (x > 18 ? WHITE : F[2]!) : fromTop < 4 ? F[2]! : F[1]!);
    }
  }
  outline(p, INK);
  for (let k = 0; k < 4; k++) {
    const x = 14 + ((flick(k, i, 4) >>> 3) % 14);
    const y = 1 + ((flick(k, i, 5) >>> 5) % 3);
    p.set(x, y, k % 2 ? F[2]! : WHITE);
  }
  return p;
}

/** Phase 2's spade blade: a great black pip, white-hot edged (the edges trade light each frame). 35×31. */
function blade(i: number): Pix {
  const p = new Pix(35, 31);
  p.oval(10, 16, 9, 7, INK);
  p.oval(24, 16, 9, 7, INK);
  p.poly([[17.5, 1], [33, 15], [17.5, 24], [2, 15]], INK);
  p.rect(15, 21, 5, 7, INK);
  p.rect(12, 27, 11, 2, INK);
  p.poly([[17.5, 5], [26, 13], [17.5, 18], [9, 13]], V[1]!);
  p.poly([[17.5, 8], [22, 12], [17.5, 15], [13, 12]], V[2]!);
  p.rim(i === 0 ? WHITE : F[2]!);
  p.rim(i === 0 ? F[2]! : WHITE, 1, 1);
  return p;
}

/**
 * V-CULTIST A thrown dagger, eighth-turn `i` of its spin: a broad curved bone blade (a pale spine, violet along its
 * edge, a white point), a short gilt guard and grip, cut out in ink. 15×15.
 */
function dagger(i: number): Pix {
  const p = new Pix(15, 15);
  const a = (i * Math.PI) / 4;
  const c = Math.cos(a);
  const s = Math.sin(a);
  // u runs along the blade (the point at +6), v across it (the edge at +1); the blade bows back toward its point.
  const put = (u: number, v: number, col: number): void => p.set(Math.round(7 + c * u - s * v), Math.round(7 + s * u + c * v), col);
  put(-3, 0, GD[0]!);
  put(-2, 0, GD[1]!);
  put(-1, 0, GD[1]!);
  put(0, -1, GD[0]!);
  put(0, 0, GD[2]!);
  put(0, 1, GD[0]!);
  for (let u = 1; u <= 6; u++) {
    const bow = u >= 4 ? -(u - 3) * 0.5 : 0;
    if (u <= 3) put(u, bow - 1, BONE[1]!);
    put(u, bow, u === 6 ? WHITE : BONE[2]!);
    if (u < 6) put(u, bow + 1, u === 1 ? BONE[1]! : F[2]!);
  }
  outline(p, INK);
  return p;
}

const PAINT: Readonly<Record<string, (i: number) => Pix>> = {
  'god-orb': orb,
  'god-scythe': scythe,
  'god-arrow': arrow,
  'god-harpy': harpy,
  'god-bullet': bullet,
  'god-knight': knight,
  'god-knave': knave,
  'god-wave': wave,
  'god-blade': blade,
  'void-dagger': dagger,
};

/** Every frame of a shot (the review sheet's way in; no Phaser needed). */
export function shotFrames(sprite: string): Pix[] {
  const look = SHOT_LOOKS[sprite];
  const paint = PAINT[sprite];
  return look && paint ? Array.from({ length: look.frames }, (_, i) => paint(i)) : [];
}

/** Paints every shot's frames, and blanks the framework's `proj-god-*` images (the fight view draws the shots). */
export function paintShots(scene: Phaser.Scene): void {
  for (const sprite of Object.keys(SHOT_LOOKS)) {
    shotFrames(sprite).forEach((p, i) => p.texture(scene, shotKey(sprite, i)));
    new Pix(1, 1).texture(scene, `proj-${sprite}`);
  }
}

interface Drawn {
  readonly img: Phaser.GameObjects.Image;
  readonly ghosts: Phaser.GameObjects.Image[];
  readonly hist: { x: number; y: number }[];
}

/** Draws the God's shots from the sim each frame into `parent` (the glow layer), or the scene at depth 70. */
export class ShotView {
  private readonly drawn = new Map<number, Drawn>();

  constructor(private readonly scene: Phaser.Scene, private readonly sim: LevelSim, private readonly parent: Phaser.GameObjects.Layer | null) {
    paintShots(scene);
  }

  private image(key: string, depth: number, alpha: number): Phaser.GameObjects.Image {
    const img = this.scene.add.image(0, 0, key).setAlpha(alpha);
    if (this.parent) this.parent.add(img.setDepth(depth));
    else img.setDepth(70 + depth * 0.1);
    return img;
  }

  /** `alpha`: the frame's interpolation (1 through hit-stop). */
  update(alpha: number): void {
    const live = new Set<number>();
    for (const p of this.sim.state.projectiles) {
      const look = SHOT_LOOKS[p.spec.sprite];
      if (!look || p.friendly) continue;
      live.add(p.uid);
      let d = this.drawn.get(p.uid);
      const frame = Math.floor((p.age / 120) * look.fps + (p.uid % 5)) % look.frames;
      const key = shotKey(p.spec.sprite, frame);
      if (!d) {
        d = { img: this.image(key, 2, 1), ghosts: look.trail ? [this.image(key, 1, 0.34), this.image(key, 0, 0.16)] : [], hist: [] };
        this.drawn.set(p.uid, d);
      }
      const x = Math.round((p.prevX + (p.x - p.prevX) * alpha) * TS);
      let y = Math.round((p.prevY + (p.y - p.prevY) * alpha) * TS);
      let flipX = look.face === 'x' && p.vx < 0;
      let flipY = look.face === 'y' && p.vy < 0;
      let oy = 0.5;
      if (look.kind === 'floor') {
        // Standing on the floor line (or hanging from the ceiling while the Flip holds).
        const ceiling = p.y < (CEILING + SLAB_TOP) / 2;
        y = Math.round((ceiling ? CEILING : SLAB_TOP) * TS);
        flipY = ceiling;
        oy = 1;
      }
      if (look.face === 'x' && p.vx === 0) flipX = d.img.flipX;
      d.img.setTexture(key).setOrigin(0.5, oy).setPosition(x, y).setFlip(flipX, flipY);
      d.hist.unshift({ x, y });
      if (d.hist.length > 6) d.hist.length = 6;
      d.ghosts.forEach((g, k) => {
        const h = d.hist[Math.min(d.hist.length - 1, 2 + k * 2)]!;
        g.setTexture(key).setOrigin(0.5, oy).setPosition(h.x, h.y).setFlip(flipX, flipY).setVisible(h.x !== x || h.y !== y);
      });
    }
    for (const [uid, d] of this.drawn) {
      if (live.has(uid)) continue;
      d.img.destroy();
      for (const g of d.ghosts) g.destroy();
      this.drawn.delete(uid);
    }
  }

  destroy(): void {
    for (const d of this.drawn.values()) {
      d.img.destroy();
      for (const g of d.ghosts) g.destroy();
    }
    this.drawn.clear();
  }
}
