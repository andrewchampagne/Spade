/**
 * Motley's big top, bright and frameless (BAZAAR; the user, 2026-12-12: "redo the card shop so it looks a little more
 * brightly colored and whimsical, and also get rid of the card border, and give it a more interesting background").
 * Installed by the tent's dressing (`dress.view.ts`, on Motley's `bazaar.dress`); view only, it reads the sim.
 *
 * - **No card border.** The card layout stays under the hood (its size, its nooks, the walls the sim reads), but the
 *   gilt frame is hidden. Frame cells beside the terrain, the whole floor band and the roof band are drawn as more
 *   tent with the variant's tileset, and continue past the card's edge, so nothing ends in a cut, even in the dive's
 *   whole-card view. Where the frame is an invisible wall in open air (the drop-in chute, the right side), a
 *   candy-striped tent pole stands on the wall line.
 * - **The canopy.** The stepped roof is painted over as one big-top canopy: candy stripes radiating from a peak above
 *   the card, darker toward it, gilt-roped at the steps, a scalloped valance in the accent with cream pom-poms.
 * - **The carnival behind** (`bigtop/sky.view.ts`): the sky, the far hills, the Ferris wheel (turning, bulbs
 *   chasing), the midway (string lights blinking), balloons drifting up, twinkling stars, fireworks now and then,
 *   and confetti drifting down through the tent. Fireworks and confetti rest under Reduced motion.
 *
 * Sim events reach the view only once the sim steps, so the dive's captured first frame and the dissolve still show
 * the undressed tent in its gilt frame over a plain twilight backwall (`assets/bazaar/build.ts`); this hides both.
 * A create-time hook for pack views would close that gap (BAZAAR Request #15).
 */
import Phaser from 'phaser';
import { blobIndex, neighbourMask } from '../../sim/level/blob.ts';
import { FRAME, NOOK_W } from '../../sim/level/build.ts';
import type { LevelSim } from '../../sim/level/sim.ts';
import { T } from '../../sim/platformer/tilemap.ts';
import { store } from '../../ui/store.ts';
import { mix, Pix, rng } from './bigtop/paint.view.ts';
import {
  FAR_Y0, MID_Y0, paintBalloon, paintFar, paintMid, paintSky, paintStar, paintWheel, SKY_Y0, STARS, theme, WHEEL, WHEEL_SIZE, X0, HY,
  type Theme, type Variant,
} from './bigtop/sky.view.ts';

const TS = 16;
/** Tiles of tent drawn past the card's edge (sideways, up and down): enough for the dive's whole-card view. */
const MX = 9;
const MY = 4;
/** The last row of the roof (full grid): everything vis at or above it is canopy. */
const ROOF_ROW = 8;
/** The reference camera scroll (the card's centre): planes are painted in screen pixels as seen from here. */
const REF = { x: 112, y: 124 };
/** Scroll factors (parallax), far to near. */
const F = { sky: 0.03, fire: 0.05, far: 0.08, mid: 0.18 } as const;
/** Depths: all behind the (transparent) backwall at 30; confetti just behind the terrain; the poles and canopy over it. */
const D = { sky: 1, stars: 1.5, fire: 2, far: 3, wheel: 4, balloonFar: 5, mid: 6, balloonNear: 7, confetti: 36, pole: 40.4, canopy: 40.5 } as const;

/** Places a screen-ref object with scroll factor f so it lands at (sx, sy) at the reference camera. */
const place = <O extends Phaser.GameObjects.Components.Transform & Phaser.GameObjects.Components.ScrollFactor>(o: O, sx: number, sy: number, f: number): O => {
  o.setScrollFactor(f);
  o.setPosition(Math.round(sx + f * REF.x), Math.round(sy + f * REF.y));
  return o;
};

// ---- the card, unframed --------------------------------------------------------------------------------------------

/** Which cells read as tent: the terrain, plus the frame band that now carries it (clamped past the card's edge). */
function tentCells(sim: LevelSim): (x: number, y: number) => boolean {
  const { w: W, h: H, map } = sim.level;
  const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H;
  const terrain = (x: number, y: number): boolean => inside(x, y) && (map.get(x, y) === T.Solid || map.get(x, y) === T.Breakable);
  const band = new Uint8Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (map.get(x, y) !== T.Frame) continue;
      // The floor band everywhere (the exit pit gets a floor); the roof band right of the drop-in chute; a side band
      // across its whole thickness where the terrain meets it.
      const on =
        y >= H - FRAME ? true : y < FRAME ? x >= FRAME + NOOK_W : x < FRAME ? terrain(FRAME, y) : x >= W - FRAME ? terrain(W - FRAME - 1, y) : false;
      if (on) band[y * W + x] = 1;
    }
  const vis0 = (x: number, y: number): boolean => terrain(x, y) || (inside(x, y) && band[y * W + x] === 1);
  return (x, y) => vis0(Math.max(0, Math.min(W - 1, x)), Math.max(0, Math.min(H - 1, y)));
}

/** Hides the gilt frame and draws the band and the tent past the card's edge with the variant's tileset. */
function unframe(scene: Phaser.Scene, sim: LevelSim, tileset: string, vis: (x: number, y: number) => boolean, bg: number): void {
  const { w: W, h: H, map } = sim.level;
  const frameKey = `ph-frame-${W}x${H}`;
  // The gilt frame goes, and the plain twilight backwall the tent showed until now (the carnival sky replaces it).
  for (const o of scene.children.list) {
    if (o instanceof Phaser.GameObjects.Image && o.texture.key === frameKey) o.setVisible(false);
    if (o instanceof Phaser.Tilemaps.TilemapLayer && o.layer.name === 'back') o.setVisible(false);
  }
  scene.cameras.main.setBackgroundColor(bg);
  if (!scene.textures.exists(tileset)) return;
  const tm = scene.make.tilemap({ width: W + 2 * MX, height: H + 2 * MY, tileWidth: TS, tileHeight: TS });
  const tiles = tm.addTilesetImage('bazaar-band', tileset, TS, TS, 0, 0, 1);
  const layer = tiles ? tm.createBlankLayer('bazaar-band', tiles, -MX * TS, -MY * TS) : null;
  if (!layer) return;
  layer.setDepth(40);
  for (let gy = 0; gy < H + 2 * MY; gy++)
    for (let gx = 0; gx < W + 2 * MX; gx++) {
      const x = gx - MX;
      const y = gy - MY;
      const inCard = x >= 0 && y >= 0 && x < W && y < H;
      if (inCard && map.get(x, y) !== T.Frame) continue; // the framework drew the card's own terrain
      if (vis(x, y)) layer.putTileAt(1 + blobIndex(neighbourMask(x, y, vis)), gx, gy);
    }
  scene.events.once('shutdown', () => tm.destroy());
}

// ---- the canopy and the poles --------------------------------------------------------------------------------------

/** The canopy over the roof (cached per variant): a texture from (-MX, -MY) tiles to just under the roof's last row. */
function canopy(scene: Phaser.Scene, sim: LevelSim, t: Theme, v: Variant, vis: (x: number, y: number) => boolean): string {
  const key = `bazaar-canopy-${v}`;
  if (scene.textures.exists(key)) return key;
  const W = sim.level.w;
  const pw = (W + 2 * MX) * TS;
  const ph = (MY + ROOF_ROW + 1) * TS + 8;
  const p = new Pix(pw, ph);
  const roof = (cx: number, cy: number): boolean => cy <= ROOF_ROW && vis(cx, cy);
  // The peak: centred over the card, well above it; stripes ~18 px wide at the roof's foot.
  const ax = (W * TS) / 2;
  const ay = -300;
  const dt = 0.042;
  const A = t.a;
  const B = t.b;
  for (let v0 = 0; v0 < ph; v0++)
    for (let u = 0; u < pw; u++) {
      const px = u - MX * TS;
      const py = v0 - MY * TS;
      const cx = Math.floor(px / TS);
      const cy = Math.floor(py / TS);
      const lx = px - cx * TS;
      const ly = py - cy * TS;
      let col = -1;
      if (roof(cx, cy)) {
        const k = Math.atan2(px + 0.5 - ax, py + 0.5 - ay) / dt + 1000;
        const i = Math.floor(k);
        const f = k - i;
        const deep = Math.hypot(px - ax, py - ay) < 330 + (((u * 7 + v0 * 13) % 16) - 8);
        const ramp = i % 2 ? A : B;
        const step = f < 0.14 ? 0 : f > 0.8 ? 2 : 1;
        col = ramp[Math.min(2, step + (deep ? 1 : 0))]!;
        if (deep && step === 2) col = mix(ramp[2]!, t.line, 0.4);
        // Gilt rope down the steps' sides.
        if (!roof(cx - 1, cy) && !vis(cx - 1, cy)) col = lx === 0 ? t.line : lx === 1 ? t.trim[1]! : col;
        if (!roof(cx + 1, cy) && !vis(cx + 1, cy)) col = lx === TS - 1 ? t.line : lx === TS - 2 ? t.trim[0]! : col;
        // The valance's braid along an open underside.
        if (!vis(cx, cy + 1)) {
          if (ly === 11) col = t.trim[2]!;
          else if (ly === 12) col = t.trim[1]!;
          else if (ly === 13) col = t.acc[2]!;
          else if (ly > 13) col = t.acc[1]!;
        }
      } else if (roof(cx, cy - 1) && !vis(cx, cy) && ly < 8) {
        // The scallops hanging below the roof, a pom-pom under each.
        const s = 2 + Math.round(3 * Math.sin(((lx + 0.5) / TS) * Math.PI));
        const pom = lx === 7 || lx === 8;
        if (ly < s - 1) col = t.acc[1]!;
        else if (ly === s - 1) col = t.trim[1]!;
        else if (ly === s) col = pom ? t.cream[2]! : t.line;
        else if (ly === s + 1 && pom) col = t.cream[1]!;
        else if (ly === s + 2 && pom) col = t.line;
      }
      if (col >= 0) p.set(u, v0, col);
    }
  return p.texture(scene, key);
}

/** A candy-striped tent pole, `len` px tall (8 wide), gilt rings at both ends; `flag` adds a pennant at the top. */
function pole(scene: Phaser.Scene, t: Theme, v: Variant, len: number, flag: boolean): string {
  const key = `bazaar-pole-${v}-${len}-${flag ? 1 : 0}`;
  if (scene.textures.exists(key)) return key;
  const p = new Pix(flag ? 20 : 8, len);
  for (let y = 0; y < len; y++)
    for (let x = 0; x < 8; x++) {
      const band = Math.floor((y + x * 1.5) / 6) % 2 ? t.a : t.b;
      let c = x === 0 || x === 7 ? t.line : band[x === 1 ? 0 : x === 6 ? 2 : 1]!;
      const ring = y < 4 || y >= len - 4;
      if (ring && x > 0 && x < 7) c = y === 1 || y === len - 3 ? t.trim[2]! : y === 0 || y === len - 1 ? t.trim[0]! : t.trim[1]!;
      p.set(x, y, c);
    }
  if (flag)
    for (let j = 0; j < 9; j++) {
      const w = Math.round(12 * (1 - j / 9));
      p.rect(8, 6 + j, w, 1, t.party[0]!);
      if (j > 0 && j < 8) p.set(8 + w - 1, 6 + j, mix(t.party[0]!, t.line, 0.4));
    }
  return p.texture(scene, key);
}

// ---- the carnival --------------------------------------------------------------------------------------------------

interface Balloon {
  readonly img: Phaser.GameObjects.Image;
  readonly f: number;
  x: number;
  y: number;
  readonly speed: number;
  readonly sway: number;
  readonly phase: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  readonly max: number;
  readonly col: number;
}

interface Rocket {
  x: number;
  y: number;
  readonly vy: number;
  readonly top: number;
  readonly col: number;
}

interface Bit {
  x: number;
  y: number;
  readonly vy: number;
  readonly col: number;
  readonly phase: number;
}

class BigTop {
  private t = 0;
  private wheelKey = '';
  private wheelPix: Pix;
  private wheelStep = -1;
  private readonly mid: Phaser.GameObjects.Image;
  private readonly midKeys: [string, string];
  private readonly stars: { img: Phaser.GameObjects.Image; rate: number; phase: number }[] = [];
  private readonly balloons: Balloon[] = [];
  private readonly sparks: Spark[] = [];
  private readonly rockets: Rocket[] = [];
  private readonly bits: Bit[] = [];
  private readonly fire: Phaser.GameObjects.Graphics;
  private readonly confetti: Phaser.GameObjects.Graphics;
  private nextRocket = 2.5;
  private readonly r = rng(5150);

  constructor(
    private readonly scene: Phaser.Scene,
    sim: LevelSim,
    private readonly th: Theme,
    v: Variant,
  ) {
    const tex = (key: string, paint: () => Pix): string => (scene.textures.exists(key) ? key : paint().texture(scene, key));
    // The planes.
    place(scene.add.image(0, 0, tex(`bazaar-sky-${v}`, () => paintSky(th))).setOrigin(0).setDepth(D.sky), X0, SKY_Y0, F.sky);
    place(scene.add.image(0, 0, tex(`bazaar-far-${v}`, () => paintFar(th))).setOrigin(0).setDepth(D.far), X0, FAR_Y0, F.far);
    this.midKeys = [tex(`bazaar-mid-${v}-0`, () => paintMid(th, 0)), tex(`bazaar-mid-${v}-1`, () => paintMid(th, 1))];
    this.mid = place(scene.add.image(0, 0, this.midKeys[0]).setOrigin(0).setDepth(D.mid), X0, MID_Y0, F.mid);
    // The wheel, repainted as it turns.
    this.wheelPix = new Pix(WHEEL_SIZE, WHEEL_SIZE);
    this.wheelKey = `bazaar-wheel-${v}`;
    this.paintWheel(0, 0);
    place(scene.add.image(0, 0, this.wheelKey).setOrigin(0.5).setDepth(D.wheel), WHEEL.x, WHEEL.y, F.far);
    // Twinkling stars.
    const starKey = tex(`bazaar-star-${v}`, () => paintStar(th));
    STARS.forEach(([x, y], i) => {
      const img = place(scene.add.image(0, 0, starKey).setDepth(D.stars), x, y, F.sky);
      this.stars.push({ img, rate: 1.3 + (i % 5) * 0.37, phase: i * 1.7 });
    });
    // Balloons: some behind the midway, some in front of it.
    const keys = th.party.map((c, i) => tex(`bazaar-balloon-${v}-${i}`, () => paintBalloon(th, c)));
    for (let i = 0; i < 9; i++) {
      const f = 0.1 + (i % 3) * 0.09;
      const img = scene.add.image(0, 0, keys[i % keys.length]!).setOrigin(0.5, 0).setDepth(f > 0.2 ? D.balloonNear : D.balloonFar).setScrollFactor(f);
      this.balloons.push({ img, f, x: -120 + this.r() * 880, y: -40 + this.r() * 330, speed: 6 + this.r() * 7, sway: 1 + this.r() * 2, phase: this.r() * 6 });
    }
    // Fireworks (behind the hills) and confetti (in the tent, behind the terrain).
    this.fire = place(scene.add.graphics().setDepth(D.fire), 0, 0, F.fire);
    this.confetti = scene.add.graphics().setDepth(D.confetti);
    const W = sim.level.w * TS;
    for (let i = 0; i < 28; i++) this.bits.push({ x: 40 + this.r() * (W - 80), y: 120 + this.r() * 320, vy: 9 + this.r() * 8, col: th.party[i % th.party.length]!, phase: this.r() * 6 });
  }

  private paintWheel(step: number, chase: number): void {
    paintWheel(this.wheelPix, this.th, (step * Math.PI) / 180, chase);
    this.wheelPix.texture(this.scene, this.wheelKey);
  }

  tick(dt: number): void {
    this.t += dt;
    const t = this.t;
    const calm = !!store.settings.value.reducedMotion;
    // The wheel: a turn every 80 s, one degree per repaint; the bulbs chase three times a second.
    const step = Math.floor(t * 4.5) % 360;
    const chase = Math.floor(t * 3) % 3;
    const key = step * 3 + chase;
    if (key !== this.wheelStep) {
      this.wheelStep = key;
      this.paintWheel(step, chase);
    }
    this.mid.setTexture(this.midKeys[Math.floor(t * 1.6) % 2]!);
    for (const s of this.stars) s.img.setAlpha(0.35 + 0.65 * Math.max(0, Math.sin(t * s.rate + s.phase)));
    for (const b of this.balloons) {
      b.y -= b.speed * dt;
      if (b.y < -60) {
        b.y = HY + 20 + this.r() * 60;
        b.x = -120 + this.r() * 880;
      }
      place(b.img, b.x + Math.round(Math.sin(t * 0.8 + b.phase) * b.sway), b.y, b.f);
    }
    this.fireworks(dt, calm);
    this.drawConfetti(dt, calm);
  }

  private fireworks(dt: number, calm: boolean): void {
    const g = this.fire.clear();
    this.nextRocket -= dt;
    if (this.nextRocket <= 0 && !calm) {
      this.nextRocket = 2.6 + this.r() * 3.2;
      const top = 30 + this.r() * 80;
      this.rockets.push({ x: 40 + this.r() * 560, y: HY - 6, vy: -(HY - top) / 1.0, top, col: this.th.party[Math.floor(this.r() * this.th.party.length)]! });
    }
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const k = this.rockets[i]!;
      k.y += k.vy * dt;
      g.fillStyle(this.th.trim[2]!, 1).fillRect(Math.round(k.x), Math.round(k.y), 1, 1);
      g.fillStyle(mix(this.th.trim[1]!, this.th.sky[3]!, 0.5), 1).fillRect(Math.round(k.x), Math.round(k.y) + 1, 1, 3);
      if (k.y > k.top) continue;
      this.rockets.splice(i, 1);
      const n = 22 + Math.floor(this.r() * 8);
      const sp = 34 + this.r() * 18;
      for (let j = 0; j < n; j++) {
        const a = (j / n) * Math.PI * 2 + this.r() * 0.2;
        const v = sp * (0.8 + this.r() * 0.3);
        this.sparks.push({ x: k.x, y: k.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 1.2 + this.r() * 0.5, col: k.col });
      }
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i]!;
      s.life += dt;
      if (s.life >= s.max) {
        this.sparks.splice(i, 1);
        continue;
      }
      const drag = Math.exp(-1.8 * dt);
      s.vx *= drag;
      s.vy = s.vy * drag + 16 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const u = s.life / s.max;
      const col = u < 0.18 ? this.th.trim[2]! : u < 0.7 ? s.col : mix(s.col, this.th.sky[3]!, 0.55);
      const sz = u < 0.12 ? 2 : 1;
      g.fillStyle(col, 1).fillRect(Math.round(s.x), Math.round(s.y), sz, sz);
    }
  }

  private drawConfetti(dt: number, calm: boolean): void {
    const g = this.confetti.clear();
    if (calm) return;
    for (const b of this.bits) {
      b.y += b.vy * dt;
      if (b.y > 470) {
        b.y = 110 + this.r() * 20;
      }
      const x = Math.round(b.x + Math.sin(this.t * 1.6 + b.phase) * 4);
      const flip = Math.floor(this.t * 5 + b.phase) % 3;
      g.fillStyle(flip === 1 ? mix(b.col, 0xffffff, 0.35) : b.col, 1).fillRect(x, Math.round(b.y), flip === 0 ? 2 : 1, flip === 2 ? 2 : 1);
    }
  }
}

/** Dresses the tent: unframed, the canopy and poles, the carnival behind. */
export function installBigTop(scene: Phaser.Scene, v: Variant): void {
  const data = scene.sys.settings.data as { sim?: LevelSim } | undefined;
  const sim = data?.sim;
  if (!sim) return;
  const th = theme(v);
  const vis = tentCells(sim);
  unframe(scene, sim, `bazaar-${v}-tiles`, vis, th.sky[3]!);
  scene.add.image(-MX * TS, -MY * TS, canopy(scene, sim, th, v, vis)).setOrigin(0).setDepth(D.canopy);
  // The poles on the open wall lines: right of the midway (under the canopy to the floor), left of the drop-in chute
  // (from above the card down to the balcony).
  const W = sim.level.w;
  const H = sim.level.h;
  const right = (W - FRAME) * TS;
  const roofFoot = (ROOF_ROW + 1) * TS;
  const floor = (H - FRAME) * TS;
  scene.add.image(right, roofFoot, pole(scene, th, v, floor - roofFoot, false)).setOrigin(0).setDepth(D.pole);
  let balcony = FRAME;
  while (balcony < H && !vis(FRAME, balcony)) balcony++;
  scene.add.image(FRAME * TS - 8, -MY * TS, pole(scene, th, v, balcony * TS + MY * TS, true)).setOrigin(0).setDepth(D.pole);
  const top = new BigTop(scene, sim, th, v);
  const tick = (_time: number, delta: number): void => top.tick(Math.min(0.1, delta / 1000));
  scene.events.on('update', tick);
  scene.events.once('shutdown', () => scene.events.off('update', tick));
}
