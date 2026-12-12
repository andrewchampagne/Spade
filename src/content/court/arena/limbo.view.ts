/**
 * Limbo, the 7s' boss room (the user, 2026-12-12: "make the background black and white like some weird simplified
 * undertale arena where its just white and black platforms, kind of like a state of limbo"). It paints the whole look
 * over the stand-in terrain: phase 1 a white void (a faint ring on the horizon, grey dust drifting) with black slabs,
 * each slab boxed by a thin white line inside its edge; at the Shade's roar the limbo inverts, black void and white
 * slabs (the Shade's phase-2 clips carry a white outline); when he falls it turns white again. Nil keeps his colours,
 * the only colour in limbo. It also draws the Shade's hazards from his state, so they sit exactly on their hitboxes:
 * the slabs of Limbo Lines and the lanes flashing before them, the fissures and the hands of Hands Below, the eyes in
 * the dark, the rend's line on the floor, the Black Edge's crescents. Reads the sim; never writes it. Registers the Shade's VFX.
 */
import Phaser from 'phaser';
import type { LevelSim } from '../../../sim/level/sim.ts';
import { SUB } from '../../../sim/platformer/collide.ts';
import { store } from '../../../ui/store.ts';
import { ARENA } from '../arenaSpec.ts';
import { SHADE, SHADE_ID, type ShadeState } from '../bosses/shade.ts';
import { LIMBO } from '../bosses/fx.shade.view.ts';
import { Pix } from './paint.view.ts';
import { ease, type RoomBuilder } from './room.view.ts';

const TS = 16;
const WHITE = 0xf4f4f4;
const BLACK = 0x050505;

/** The slab texture: every solid or one-way cell filled `fill`, with a 1-px `line` two pixels inside each exposed edge. */
function slabs(sim: LevelSim, fill: number, line: number): Pix {
  const lv = sim.level;
  const W = lv.w * TS;
  const H = lv.h * TS;
  const p = new Pix(W, H);
  const cell = (tx: number, ty: number): boolean => {
    if (tx < 0 || ty < 0 || tx >= lv.w || ty >= lv.h) return true;
    // The ceiling cap's pocket (the stage manager's) reads as solid.
    if (ty === ARENA.ceilY - 1) return true;
    return lv.map.solid(tx, ty) || lv.map.oneWay(tx, ty);
  };
  const slab = (x: number, y: number): boolean => cell(Math.floor(x / TS), Math.floor(y / TS));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!slab(x, y)) continue;
      // Distance to the nearest open pixel (Chebyshev, up to 3).
      let d = 4;
      for (let r = 1; r <= 3 && d === 4; r++)
        for (let k = -r; k <= r && d === 4; k++)
          if (!slab(x + k, y - r) || !slab(x + k, y + r) || !slab(x - r, y + k) || !slab(x + r, y + k)) d = r;
      p.set(x, y, d === 3 ? line : fill);
    }
  return p;
}

/** The void: a flat field, a faint ring low on the horizon and a fainter one above it. */
function voidField(paper: number, ink: number): Pix {
  const p = new Pix(640, 360);
  p.rect(0, 0, 640, 360, paper);
  const mix = (a: number, b: number, t: number): number => {
    const ch = (s: number): number => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
    return (ch(16) << 16) | (ch(8) << 8) | ch(0);
  };
  const ring = (cx: number, cy: number, r: number, t: number, dash: number): void => {
    const c = mix(paper, ink, t);
    const n = Math.round(r * 6.4);
    for (let i = 0; i < n; i++) {
      if (dash && Math.floor(i / dash) % 2) continue;
      const a = (i / n) * Math.PI * 2;
      p.set(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * 0.32), c);
    }
  };
  ring(320, 230, 250, 0.1, 0);
  ring(320, 230, 190, 0.07, 6);
  ring(320, 230, 130, 0.05, 3);
  for (let x = 0; x < 640; x += 2) p.set(x, 230, mix(paper, ink, 0.06));
  return p;
}

interface Mote {
  x: number;
  y: number;
  v: number;
  s: number;
  ph: number;
}

export const buildLimbo = (): RoomBuilder => (env) => {
  const scene = env.scene;
  const sim = env.sim;
  const reduced = (): boolean => !!store.settings.value.reducedMotion;
  const made: Phaser.GameObjects.GameObject[] = [];
  const keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
    made.push(o);
    return o;
  };

  // The two limbos, white and black, crossfaded by `inv` (0 white, 1 black).
  keep(scene.add.image(320, 180, voidField(WHITE, BLACK).texture(scene, 'limbo-void-w')).setScrollFactor(0).setDepth(1));
  const fieldB = keep(scene.add.image(320, 180, voidField(BLACK, WHITE).texture(scene, 'limbo-void-b')).setScrollFactor(0).setDepth(2).setAlpha(0));
  const slabW = keep(scene.add.image(0, 0, slabs(sim, BLACK, WHITE).texture(scene, 'limbo-slabs-w')).setOrigin(0).setDepth(43));
  const slabB = keep(scene.add.image(0, 0, slabs(sim, WHITE, BLACK).texture(scene, 'limbo-slabs-b')).setOrigin(0).setDepth(43.1).setAlpha(0));

  // Dust drifting in the void (behind the slabs).
  const dust = keep(scene.add.graphics().setDepth(3).setScrollFactor(0));
  const motes: Mote[] = Array.from({ length: 60 }, (_, i) => ({ x: (i * 97) % 640, y: (i * 53) % 360, v: 3 + (i % 5) * 2, s: 1 + (i % 7 === 0 ? 1 : 0), ph: i * 1.7 }));

  // The Shade's hazards (between the terrain and the actors) and a halo that keeps Nil readable in the black limbo.
  const haz = keep(scene.add.graphics().setDepth(58));
  const halo = keep(env.light(0xffffff, 70, 0, 0, 0, 59));

  /** A jagged seam cut into the slab top at (x, y), `w` px each side, two roots running `roots` px down. */
  const fissure = (x: number, y: number, w: number, roots: number, paper: number): void => {
    haz.fillStyle(paper, 1);
    for (let i = -w; i <= w; i++) haz.fillRect(x + i, y + 1 + JAG[(i + 64) & 7]!, 1, Math.abs(i) * 2 < w ? 2 : 1);
    for (let j = 0; j < roots; j++) {
      haz.fillRect(x - 2 - (j >> 1), y + 2 + j, 1, 1);
      haz.fillRect(x + 2 + (j >> 1), y + 2 + j, 1, 1);
    }
  };
  /** A clawed hand, one solid silhouette `tall` px high standing on (x, y), sunk `off` px into its fissure (rows below y cut off). */
  const hand = (x: number, y: number, tall: number, off: number, ink: number): void => {
    const r = (x0: number, y0: number, w: number, h: number): void => {
      const top = y0 + off;
      const bot = Math.min(top + h, y);
      if (bot > top) haz.fillRect(x0, top, w, bot - top);
    };
    const palm = y - tall + 17;
    haz.fillStyle(ink, 1);
    // The arm, flaring where it leaves the slab; the wrist; the palm.
    r(x - 3, palm + 11, 7, y - palm - 11);
    r(x - 5, y - 4, 11, 4);
    r(x - 4, palm + 8, 9, 3);
    r(x - 7, palm + 1, 15, 7);
    r(x - 6, palm, 13, 1);
    // Thumb and fingers, thick at the root, splaying out, hooked claws at the tips.
    for (const f of FINGERS) {
      let px = x + f.bx;
      for (let j = 0; j < f.len; j++) {
        px = x + f.bx + Math.round(f.lean * (j / f.len) ** 1.5);
        r(px, palm + f.by - j, j < 5 ? 3 : j < f.len - 2 ? 2 : 1, 1);
      }
      const d = f.lean > 0 ? -1 : 1;
      r(px + d, palm + f.by - f.len, 1, 1);
      r(px + 2 * d, palm + f.by - f.len + 1, 1, 1);
    }
  };

  const pass = env.pass;
  if (pass) {
    pass.tint = [1, 1, 1];
    pass.sat = 1;
    pass.contrast = 1.06;
    pass.vig = 0.2;
    pass.bloom = 0;
  }

  let inv = 0;
  const shade = (): { a: (typeof sim.state.actors)[number]; s: ShadeState } | null => {
    const a = sim.state.actors.find((x) => x.defId === SHADE_ID && !x.dead);
    return a ? { a, s: a.state as ShadeState } : null;
  };

  return {
    update(time, dt, cam) {
      const m = env.mood;
      const want = m.phase >= 2 && m.fallen === 0 ? 1 : 0;
      inv = reduced() ? want : ease(inv, want, want ? 7 : 2.2, dt);
      if (Math.abs(inv - want) < 0.01) inv = want;
      fieldB.setAlpha(inv);
      slabB.setAlpha(inv);
      slabW.setAlpha(1 - inv * 0.999);
      cam.setBackgroundColor(inv > 0.5 ? BLACK : WHITE);
      // Limbo has no colour but Nil's: the runtime's chromatic kick (set just before this update) is cancelled here.
      if (pass) pass.chroma = 0;
      const black = inv > 0.5;
      LIMBO.inverted = black;
      const ink = black ? 0xffffff : 0x000000;
      const paper = black ? BLACK : WHITE;

      // Dust.
      dust.clear();
      const dc = black ? 0x8a8a8a : 0x9a9a9a;
      for (const p of motes) {
        p.y -= p.v * dt;
        p.x += Math.sin(time * 0.6 + p.ph) * 4 * dt;
        if (p.y < -4) p.y = 364;
        dust.fillStyle(dc, 0.35 + 0.25 * Math.sin(time * 1.4 + p.ph));
        dust.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
      }

      // Nil's halo in the black limbo.
      const pl = sim.state.player;
      const nx = ((pl.x + pl.w / 2) / SUB) * TS;
      const ny = ((pl.y + pl.h / 2) / SUB) * TS;
      halo.setPosition(nx, ny).setAlpha(0.3 * inv);

      // The Shade's hazards.
      haz.clear();
      const sh = shade();
      if (!sh) return;
      const s = sh.s;
      const floor = ARENA.floorY * TS;
      const two = s.phase >= 2;
      // The rend's line: a dotted run along the floor to his stop, an arrowhead at its end.
      if (s.line) {
        const x0 = s.line.x0 * TS;
        const x1 = s.line.x1 * TS;
        const y = s.line.y * TS - 2;
        const dir = x1 >= x0 ? 1 : -1;
        const on = Math.floor(time * 20) % 2 === 0;
        haz.fillStyle(ink, on ? 0.9 : 0.55);
        for (let x = x0; dir * (x1 - x) > 0; x += dir * 6) haz.fillRect(Math.round(x), y, 3, 2);
        for (let j = 0; j < 4; j++) {
          haz.fillRect(Math.round(x1 - dir * j), y - j - 1, 1, 1);
          haz.fillRect(Math.round(x1 - dir * j), y + j, 1, 1);
        }
      }
      // Limbo Lines: the lane about to fire flickers wall to wall (the room is wider than the screen), its open edge a
      // marching dashed line; chevrons flash at the wall it comes from, or at the screen's edge while that wall is off it.
      // The slabs in flight are boxed like the terrain, trailing echoes.
      const lane = (high: boolean): [number, number] => (high ? [ARENA.ceilY * TS, floor - SHADE.sig.gap * TS] : [floor - SHADE.sig.low * TS, floor]);
      if (s.warn) {
        const [y0, y1] = lane(s.warn.high);
        const side = s.warn.side;
        const blink = Math.floor(s.warn.t / 5) % 2 === 0;
        const xa = ARENA.minX * TS;
        const xb = ARENA.maxX * TS;
        haz.fillStyle(ink, blink ? 0.14 : 0.06);
        haz.fillRect(xa, y0, xb - xa, y1 - y0);
        haz.fillStyle(ink, 0.7);
        const edge = s.warn.high ? y1 - 1 : y0;
        const march = (((-side * s.warn.t) % 8) + 8) % 8;
        for (let x = xa + march; x < xb; x += 8) haz.fillRect(Math.round(x), edge, 4, 1);
        const wx = side > 0 ? Math.min(xb, cam.scrollX + 640) : Math.max(xa, cam.scrollX);
        const span = 40;
        haz.fillStyle(ink, blink ? 0.32 : 0.12);
        haz.fillRect(side > 0 ? wx - span : wx, y0, span, y1 - y0);
        haz.fillStyle(ink, 0.85);
        // Chevrons pointing into the room.
        const cy = (y0 + y1) / 2;
        for (let c = 0; c < 3; c++) {
          const cx = wx - side * (8 + c * 10);
          for (let j = 0; j < 5; j++) {
            haz.fillRect(Math.round(cx + side * j), Math.round(cy - j), 2, 1);
            haz.fillRect(Math.round(cx + side * j), Math.round(cy + j), 2, 1);
          }
        }
      }
      const bw = SHADE.sig.w * TS;
      for (const b of s.bars) {
        const [y0, y1] = lane(b.high);
        const x = Math.round(b.x * TS - bw / 2);
        for (let e = 1; e <= 3; e++) {
          haz.fillStyle(ink, 0.18 / e);
          haz.fillRect(Math.round(x - b.dir * e * 7), y0, bw, y1 - y0);
        }
        haz.fillStyle(ink, 1);
        haz.fillRect(x, y0, bw, y1 - y0);
        haz.fillStyle(paper, 1);
        haz.fillRect(x + 2, y0 + (b.high ? 0 : 2), 1, y1 - y0 - (b.high ? 2 : 4));
        haz.fillRect(x + bw - 3, y0 + (b.high ? 0 : 2), 1, y1 - y0 - (b.high ? 2 : 4));
        haz.fillRect(x + 2, b.high ? y1 - 3 : y0 + 2, bw - 4, 1);
      }
      // Hands Below: a fissure splitting the slab under Nil (cut in paper, so it reads on the solid ink floor), dust and
      // then fingertips scratching up through it; then a clawed hand bursting out, splayed wider than Nil so it reads
      // behind them, and sinking back into its fissure.
      const G = SHADE.grasp;
      const warn = G.warn[two ? 1 : 0];
      for (const h of s.hands) {
        const x = Math.round(h.x * TS);
        const y = Math.round(h.y * TS);
        const k = Math.min(1, h.at / warn);
        fissure(x, y, Math.round(3 + k * 13), Math.round(1 + k * 4), paper);
        if (h.at < warn) {
          haz.fillStyle(ink, 1);
          const jit = Math.floor(h.at / 2) % 2;
          if (k > 0.35) for (let i = 0; i < 3; i++) haz.fillRect(x - 6 + i * 6 + jit, y - 2 - ((h.at + i * 3) % 4), 1, 1);
          if (k > 0.65) {
            const up = Math.round(1 + (k - 0.65) * 10);
            for (const fx of [-6, -2, 2, 6]) haz.fillRect(x + fx + (fx < 0 ? -jit : jit), y - up, 1, up);
          }
          if (k > 0.6 && Math.floor(h.at / 3) % 2 === 0) {
            haz.fillStyle(0xfff4c8, 1);
            haz.fillRect(x - 1, y - 9, 3, 1);
            haz.fillRect(x, y - 10, 1, 3);
          }
          continue;
        }
        const u = h.at - warn;
        const rise = u < 4 ? u / 4 : u < G.up ? 1 : Math.max(0, 1 - (u - G.up) / 10);
        hand(x, y, Math.round(G.tall * TS), Math.round((1 - rise) * G.tall * TS), ink);
      }
      // The Black Edge's crescents: a black blade of the void skimming the floor, its leading edge tall and curved, a thin
      // line of paper along its inside, trailing echoes.
      const D = SHADE.edge;
      const cw = Math.round(D.w * TS * 1.4);
      const ch = D.tall * TS;
      for (const w of s.waves) {
        const lead = Math.round(w.x * TS + w.dir * (D.w * TS) / 2);
        const yb = Math.round(w.y * TS);
        for (let e = 0; e <= 3; e++) {
          haz.fillStyle(ink, e === 0 ? 1 : 0.2 / e);
          for (let i = 0; i < cw; i++) {
            const u = i / cw;
            const hgt = Math.round(ch * Math.pow(1 - u, 0.55) * (0.55 + 0.45 * Math.sqrt(Math.min(1, (u + 0.12) * 3))));
            if (hgt <= 0) continue;
            haz.fillRect(lead - w.dir * (i + e * 6) - (w.dir > 0 ? 1 : 0), yb - hgt, 1, hgt);
          }
        }
        haz.fillStyle(paper, 1);
        for (let i = 3; i < cw - 4; i++) {
          const u = i / cw;
          const hgt = Math.round(ch * Math.pow(1 - u, 0.55) * (0.55 + 0.45 * Math.sqrt(Math.min(1, (u + 0.12) * 3))));
          if (hgt > 5) haz.fillRect(lead - w.dir * i - (w.dir > 0 ? 1 : 0), yb - hgt + 2, 1, 1);
        }
      }
      // The eyes in the dark: a hole torn in the air (an inked blot in the white limbo, a ring in the black), two eyes.
      if (s.eyes) {
        const ex = s.eyes.x * TS;
        const ey = s.eyes.y * TS;
        const lock = s.eyes.lock;
        const breathe = Math.sin(time * 9) * 1.5;
        const rx = 15 + breathe;
        const ry = 8 + breathe * 0.5;
        haz.fillStyle(black ? BLACK : 0x000000, 1);
        haz.fillEllipse(ex, ey, rx * 2, ry * 2);
        haz.lineStyle(1, ink, black ? 0.9 : 0.4);
        haz.strokeEllipse(ex, ey, rx * 2 + 4, ry * 2 + 3);
        const eye = lock && Math.floor(time * 16) % 2 === 0 ? 0xfff4c8 : 0xffffff;
        haz.fillStyle(eye, 1);
        haz.fillRect(Math.round(ex - 6), Math.round(ey - 2), 3, 3);
        haz.fillRect(Math.round(ex + 3), Math.round(ey - 2), 3, 3);
        if (lock) {
          // A dotted plumb line down to where he will land.
          haz.fillStyle(ink, 0.7);
          const g = sim.level.map;
          let gy = Math.floor(s.eyes.y + A_FEET);
          while (gy < sim.level.h && !g.solid(Math.floor(s.eyes.x), gy) && !g.oneWay(Math.floor(s.eyes.x), gy)) gy++;
          for (let y = ey + ry + 4; y < gy * TS; y += 5) haz.fillRect(Math.round(ex), Math.round(y), 1, 2);
        }
      }
    },
    destroy() {
      LIMBO.inverted = false;
      for (const o of made) o.destroy();
    },
  };
};

/** The eyes sit this far over his feet (tiles), for the plumb line. */
const A_FEET = SHADE.ambush.eyeToFeet;
/** A fissure's jag (px below the slab top), repeating every 8 px. */
const JAG = [0, 1, 1, 0, 2, 1, 0, 1];
/** A hand's thumb (low on the palm) and four fingers: base offset from the palm's top centre, length, outward lean (px). */
const FINGERS = [
  { bx: -8, by: 6, len: 10, lean: -6 },
  { bx: -7, by: 0, len: 15, lean: -4 },
  { bx: -3, by: 0, len: 17, lean: -1 },
  { bx: 1, by: 0, len: 16, lean: 2 },
  { bx: 5, by: 1, len: 13, lean: 5 },
] as const;
