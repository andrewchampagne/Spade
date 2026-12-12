/**
 * The God's sky (VOID stream; the user, 2026-12-09: "the background would be better if it was a fiery endless void of
 * infinity … you can still have the glowing eyes and have interactions goin on in the background").
 *
 * - **The inferno**: one fragment pass over a full-view quad behind everything: an endless tunnel seen down its
 *   throat, violet flames and rings rushing out of a burning heart at infinity, their hottest crests licking crimson
 *   and orange, the far corners dissolving into violet-black void (the user, 2026-12-09: "make the background more
 *   purpley, but still keep elements of fiery red/orange"). It stays dim and low in contrast (the walls top out at
 *   the mid violet; only the heart burns bright), so the fight in front reads. Every pixel is a `VOID` palette
 *   colour, chosen by a 4×4 ordered dither (the sky stays pixel art at 640×360; nothing is smooth). Without WebGL (or
 *   with `?nofx`) the far plane paints a still version of it (`sky.view.ts`).
 * - **The watchers**: pairs of ember eyes open in the dark round the fire, blink, drift after Nil, narrow when the
 *   God is struck, blaze while he casts, all open at once when he roars; they close one by one when he falls.
 * - **The swallowed deck**: cards spiral into the vortex, shrinking through painted sizes (no runtime scaling).
 * - **Comets**: sparks of orange streak out of the core; more while he casts (dim, so they never read as shots).
 * - **The cosmos round it** (the user, 2026-12-12: keep the fire, add the cosmos): where the tunnel's walls fall away,
 *   three twinkling starfields and violet nebula wisps, drifting a little with the camera; the post pass gathers gold
 *   god-rays from the burning heart (`heart()`).
 */
import Phaser from 'phaser';
import { UNIVERSAL, VOID } from '../../palettes.ts';
import { glowTexture, hex, Pix } from './paint.view.ts';

const R = VOID.ramps;
const V = R['void']!.map(hex);
const GD = R['goldEdge']!.map(hex);
const BLOOD = R['blood']!.map(hex);
const BONE = R['bone']!.map(hex);
const EMBER = hex(R['dealer']![2]!);
const ORANGE = hex(UNIVERSAL.ramps['gold']![0]!);
const WHITE = 0xffffff;

/** The inferno's walls, dark → bright: the void ramp up to its light violet (which only a surge reaches). */
export const INFERNO_VIOLET: readonly number[] = [V[0]!, V[1]!, V[2]!, V[3]!, V[4]!, V[5]!];
/** Its fire, index 1 up (0 = no fire): crimson, red, orange, then the heart's ember and white-gold. */
export const INFERNO_FIRE: readonly number[] = [V[0]!, BLOOD[0]!, BLOOD[1]!, ORANGE, EMBER, GD[2]!];

/** The cosmos's stars, dim → bright (index 1 up). */
export const INFERNO_STARS: readonly number[] = [V[0]!, V[4]!, BONE[1]!, BONE[2]!, WHITE];

/** The tunnel at a pixel (shared by the shader's GLSL and the still): its violet walls and its fire, both 0…≈1. */
export const INFERNO = {
  /** The violet walls: a dim floor plus the flame tongues on the rings × wallGain (× 1 + surge × wallSurge). */
  wallFloor: 0.16,
  wallGain: 1.35,
  wallSurge: 0.2,
  /** The fire's licks: the flames' hottest crests (a smoothstep window on the flame noise), × lickGain (+ surge × lickSurge). */
  lick: [0.46, 0.7] as const,
  lickGain: 0.9,
  lickSurge: 0.3,
  /** The burning heart: exp(−r / (coreR + surge × 8)) × coreGain. */
  coreR: 22,
  coreGain: 1.3,
  /** Heat under `heatCut` is no fire (crisp licks, no crimson speckle); above, `heatScale` steps per unit. */
  heatCut: 0.12,
  heatScale: 4.6,
  /** The cosmos: it takes over between these radii (px from the heart); the walls dim by `outerDim` there. */
  outer: [140, 300] as const,
  outerDim: 0.45,
  /** Nebula wisps: a smoothstep window on screen-space noise, × wispGain on the violet walls. */
  wisp: [0.42, 0.74] as const,
  wispGain: 0.9,
} as const;

const glsl = (c: number): string => `vec3(${(((c >> 16) & 255) / 255).toFixed(4)}, ${(((c >> 8) & 255) / 255).toFixed(4)}, ${((c & 255) / 255).toFixed(4)})`;

const FRAG = `
#define SHADER_NAME SPADE_INFERNO_FS
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uCenter;
uniform float uSurge;
uniform float uSpin;
uniform float uCalm;
uniform vec2 uScroll;
varying vec2 outTexCoord;

// Integer lattice hash (the mod-289 permutation polynomial: exact in float32 however deep the tunnel runs).
float perm(float x) { return mod((x * 34.0 + 1.0) * x, 289.0); }
float hash(vec2 p) { p = mod(p, 289.0); return perm(perm(p.x) + p.y) / 289.0; }
// Value noise wrapping every per cells in x: x runs round the tunnel, so the flames have no seam.
float pnoise(vec2 p, float per) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float x0 = mod(i.x, per);
  float x1 = mod(i.x + 1.0, per);
  return mix(mix(hash(vec2(x0, i.y)), hash(vec2(x1, i.y)), u.x), mix(hash(vec2(x0, i.y + 1.0)), hash(vec2(x1, i.y + 1.0)), u.x), u.y);
}
float pfbm(vec2 p, float per) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * pnoise(p, per);
    p = p * 2.0 + vec2(0.0, 13.0);
    per *= 2.0;
    a *= 0.5;
  }
  return s;
}
float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a) + 0.03125; }

vec3 violet(float i) {
  if (i < 0.5) return ${glsl(INFERNO_VIOLET[0]!)};
  if (i < 1.5) return ${glsl(INFERNO_VIOLET[1]!)};
  if (i < 2.5) return ${glsl(INFERNO_VIOLET[2]!)};
  if (i < 3.5) return ${glsl(INFERNO_VIOLET[3]!)};
  if (i < 4.5) return ${glsl(INFERNO_VIOLET[4]!)};
  return ${glsl(INFERNO_VIOLET[5]!)};
}
vec3 star(float i) {
  if (i < 1.5) return ${glsl(INFERNO_STARS[1]!)};
  if (i < 2.5) return ${glsl(INFERNO_STARS[2]!)};
  if (i < 3.5) return ${glsl(INFERNO_STARS[3]!)};
  return ${glsl(INFERNO_STARS[4]!)};
}
// One starfield: at most one star per cell, at a hashed spot; the brightest get a 1-px cross. 0 = none.
float stars(vec2 p, float cell, float keep, float seed) {
  vec2 c = floor(p / cell);
  float h = hash(c + vec2(seed, seed * 3.0));
  if (h < keep) return 0.0;
  vec2 o = floor(vec2(hash(c + vec2(seed + 7.0, 1.0)), hash(c + vec2(2.0, seed + 19.0))) * (cell - 2.0)) + 1.0;
  vec2 q = floor(p) - c * cell - o;
  float k = (h - keep) / (1.0 - keep);
  float tw = 0.6 + 0.4 * sin(uTime * (1.3 + k * 3.0) + h * 60.0);
  float b = (0.75 + k * 0.9) * tw;
  float m = abs(q.x) + abs(q.y);
  if (m < 0.5) return b;
  if (k > 0.7 && m < 1.5) return b * 0.45;
  return 0.0;
}
vec3 fire(float i) {
  if (i < 1.5) return ${glsl(INFERNO_FIRE[1]!)};
  if (i < 2.5) return ${glsl(INFERNO_FIRE[2]!)};
  if (i < 3.5) return ${glsl(INFERNO_FIRE[3]!)};
  if (i < 4.5) return ${glsl(INFERNO_FIRE[4]!)};
  return ${glsl(INFERNO_FIRE[5]!)};
}

void main() {
  // Whole pixels, top-left origin (the pass's texture is upside down).
  vec2 px = floor(vec2(outTexCoord.x, 1.0 - outTexCoord.y) * uRes);
  vec2 d = px + 0.5 - uCenter;
  float r = length(d * vec2(0.82, 1.0)) + 0.5;
  float a = atan(d.y, d.x) + uSpin;
  // Depth down the tunnel: endless toward the centre; time carries everything outward (falling into infinity).
  float z = 96.0 / r + uTime * 0.42;
  float ang = a / 6.2831853;
  // Two-fold round the tunnel (twist jumps by 2 at the seam), so x = twist * k wraps every 2k cells.
  float twist = ang * 2.0 + z * 0.09;
  float f1 = pfbm(vec2(twist * 8.0, z * 1.25), 16.0);
  float f2 = pfbm(vec2(twist * 16.0 + 3.0, z * 3.0 - uTime * 0.7), 32.0);
  float flame = f1 * 0.65 + f2 * 0.35;
  // Tongues of violet flame streaming out of the deep, dark gaps between them, on rings receding into the deep.
  float tongues = smoothstep(0.3, 0.68, flame);
  float ring = 0.5 + 0.5 * sin(z * 3.14159 + flame * 5.0);
  // The void's dark rim: the corners fall away to nothing.
  float fade = 1.0 - 0.6 * smoothstep(170.0, 380.0, r);
  float walls = tongues * (0.5 + 0.5 * ring) * (0.4 + 0.6 * exp(-r / 240.0));
  float w = (${INFERNO.wallFloor.toFixed(3)} + walls * ${INFERNO.wallGain.toFixed(3)} * (1.0 + uSurge * ${INFERNO.wallSurge.toFixed(3)})) * fade * (1.0 - uCalm * 0.55);
  // The cosmos round the tunnel's mouth: the walls dim, nebula wisps drift, stars shine (all with a little parallax).
  float outer = smoothstep(${INFERNO.outer[0].toFixed(1)}, ${INFERNO.outer[1].toFixed(1)}, r);
  vec2 np = (px + uScroll * 0.06) / vec2(70.0, 55.0) + vec2(0.0, uTime * 0.004);
  float wisp = smoothstep(${INFERNO.wisp[0].toFixed(3)}, ${INFERNO.wisp[1].toFixed(3)}, pfbm(np, 289.0)) * outer;
  w = w * (1.0 - ${INFERNO.outerDim.toFixed(3)} * outer) + wisp * ${INFERNO.wispGain.toFixed(3)};
  float st = max(stars(px + uScroll * 0.04, 7.0, 0.94, 3.0), max(stars(px + uScroll * 0.08, 13.0, 0.9, 11.0), stars(px + uScroll * 0.12, 23.0, 0.84, 29.0)));
  st *= outer;
  // Fire: the hottest crests of the flames lick crimson and orange through the violet; the heart at infinity burns.
  float lick = smoothstep(${INFERNO.lick[0].toFixed(3)}, ${INFERNO.lick[1].toFixed(3)}, flame) * (0.3 + 0.7 * ring) * (0.4 + 0.6 * exp(-r / 200.0));
  float core = exp(-r / (${INFERNO.coreR.toFixed(1)} + uSurge * 8.0)) * ${INFERNO.coreGain.toFixed(3)};
  float heat = max(lick * (${INFERNO.lickGain.toFixed(3)} + uSurge * ${INFERNO.lickSurge.toFixed(3)}), core) * fade * (1.0 - uCalm * 0.7);
  // Embers rushing out of the fire: only in the inner tunnel, where a cell is spark-sized (out at the rim a cell grows
  // to a 12-px blob that reads as a shot).
  vec2 cell = vec2(mod(floor(twist * 80.0), 160.0), floor(z * 8.0));
  float h = hash(cell);
  if (h > 0.982 && r < 190.0) {
    vec2 fc = vec2(fract(twist * 80.0), fract(z * 8.0)) - 0.5;
    if (length(fc * vec2(1.0, 2.0)) < 0.3) heat = max(heat, 0.5 + (h - 0.982) * 14.0);
  }
  float dz = bayer4(px);
  float hf = max(0.0, heat - ${INFERNO.heatCut.toFixed(3)}) * ${INFERNO.heatScale.toFixed(3)};
  float hi = floor(hf);
  if (fract(hf) > dz) hi += 1.0;
  if (hi >= 1.0) {
    gl_FragColor = vec4(fire(hi), 1.0);
    return;
  }
  if (st > 0.0) {
    float si = floor(st * 4.0 + dz);
    if (si >= 1.0) {
      gl_FragColor = vec4(star(si), 1.0);
      return;
    }
  }
  float t = w * 4.0;
  float i = floor(t);
  if (fract(t) > dz) i += 1.0;
  gl_FragColor = vec4(violet(i), 1.0);
}
`;

export const INFERNO_PIPELINE = 'SpadeVoidInferno';

export class InfernoPipeline extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  time = 0;
  spin = 0;
  surge = 0;
  calm = 0;
  center: [number, number] = [320, 150];
  scroll: [number, number] = [0, 0];

  constructor(game: Phaser.Game) {
    super({ game, name: INFERNO_PIPELINE, fragShader: FRAG });
  }

  override onPreRender(): void {
    this.set2f('uRes', this.renderer.width, this.renderer.height);
    this.set1f('uTime', this.time % 2000);
    this.set1f('uSpin', this.spin % (Math.PI * 2));
    this.set1f('uSurge', this.surge);
    this.set1f('uCalm', this.calm);
    this.set2f('uCenter', ...this.center);
    this.set2f('uScroll', ...this.scroll);
  }
}

// ---- the watchers ----------------------------------------------------------------------------------------------------

type EyeFrame = 'shut' | 'half' | 'open' | 'blaze';
const EYE_FRAMES: readonly EyeFrame[] = ['shut', 'half', 'open', 'blaze'];

/** A pair of slanted ember slits (angled down to the nose), painted at two sizes and four openings. */
function eyeTextures(scene: Phaser.Scene): void {
  for (const [size, gap, w] of [[1, 6, 5], [2, 10, 8]] as const) {
    for (const f of EYE_FRAMES) {
      const W = w * 2 + gap;
      const Hh = 3 * size + 2;
      const p = new Pix(W, Hh);
      for (const side of [0, 1]) {
        const x0 = side === 0 ? 0 : w + gap;
        for (let i = 0; i < w; i++) {
          // Inner end lower: the brows pressed down.
          const u = side === 0 ? i / (w - 1) : 1 - i / (w - 1);
          const y = Math.round(u * size);
          const h = f === 'shut' ? 1 : f === 'half' ? Math.max(1, size) : f === 'open' ? size + 1 : size + 2;
          const hot = f === 'blaze' ? WHITE : EMBER;
          for (let k = 0; k < h; k++) p.set(x0 + i, y + k, k === Math.floor(h / 2) && i > 0 && i < w - 1 && f !== 'shut' ? hot : f === 'shut' ? V[4]! : EMBER);
        }
      }
      p.texture(scene, `void-eyes-${size}-${f}`);
    }
  }
}

interface Watcher {
  readonly img: Phaser.GameObjects.Image;
  readonly glow: Phaser.GameObjects.Image;
  readonly size: 1 | 2;
  x: number;
  y: number;
  /** Parallax: how much the pair drifts with the camera. */
  readonly f: number;
  /** -1 closed and waiting, then 0 → 1 opening, 1 open, 1 → 2 closing. */
  phase: number;
  timer: number;
  blink: number;
  /** Looks toward Nil (px of drift). */
  lookX: number;
  lookY: number;
  gone: boolean;
}

// ---- the swallowed deck ----------------------------------------------------------------------------------------------

/** A black card edged in gilt at five painted sizes, largest first (they shrink as they fall in). */
const CARD_SIZES: readonly (readonly [number, number])[] = [[22, 31], [16, 22], [11, 15], [7, 10], [4, 5]];

function cardTextures(scene: Phaser.Scene): void {
  CARD_SIZES.forEach(([w, h], i) => {
    for (const face of [0, 1]) {
      const p = new Pix(w, h);
      p.rect(0, 0, w, h, face ? GD[0]! : GD[1]!);
      if (w > 4) p.rect(1, 1, w - 2, h - 2, face ? BLOOD[0]! : V[1]!);
      if (w > 10) p.rect(Math.floor(w / 2) - 1, Math.floor(h / 2) - 1, 2, 2, face ? GD[1]! : GD[0]!);
      p.texture(scene, `void-fall-${i}-${face}`);
    }
  });
}

interface Falling {
  readonly img: Phaser.GameObjects.Image;
  r: number;
  a: number;
  readonly spin: number;
  readonly face: number;
}

interface Comet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  readonly col: number;
}

/** The God of the fight, as the sky reads him. */
export interface SkyCue {
  /** He is winding up (eyes blaze, the fire surges). */
  readonly casting: boolean;
  /** Hellfire is erupting / the Last Hand's card is open (the fire roars). */
  readonly roaring: boolean;
  /** He was just struck (eyes wince). */
  readonly struck: boolean;
  /** Phase (1–3): the fire burns hotter each phase. */
  readonly phase: number;
  /** 0 → 1 after his fall: the fire calms, the eyes close. */
  readonly fallen: number;
  /** Nil on screen (px), for the eyes to follow. */
  readonly nilX: number;
  readonly nilY: number;
}

const ease = (v: number, to: number, rate: number, dt: number): number => v + (to - v) * (1 - Math.exp(-rate * dt));

export class Inferno {
  readonly pipe: InfernoPipeline | null;
  private readonly quad: Phaser.GameObjects.Image | null;
  private readonly watchers: Watcher[] = [];
  private readonly falling: Falling[] = [];
  private readonly comets: Comet[] = [];
  private readonly sparks: Phaser.GameObjects.Graphics;
  private t = 0;
  private surge = 0;
  private cometDebt = 0;
  private fallDebt = 0;
  private roarKick = 0;
  /** The vanishing point on screen (px) while the camera sits at the arena's middle: a little above the view's centre. */
  private readonly center = { x: 320, y: 150 };
  /** The vanishing point on the view now (px), after its drift with the camera. */
  private readonly vp = { x: 320, y: 150 };
  /** The camera scroll at the arena's middle. */
  private readonly mid: { x: number; y: number };

  /** `world`: the arena's size (px). */
  constructor(private readonly scene: Phaser.Scene, useShader: boolean, private readonly reduced: () => boolean, world: { w: number; h: number }) {
    this.mid = { x: (world.w - 640) / 2, y: (world.h - 360) / 2 };
    let pipe: InfernoPipeline | null = null;
    let quad: Phaser.GameObjects.Image | null = null;
    const r = scene.game.renderer;
    if (useShader && r instanceof Phaser.Renderer.WebGL.WebGLRenderer) {
      try {
        if (!r.pipelines.postPipelineClasses.has(INFERNO_PIPELINE)) r.pipelines.addPostPipeline(INFERNO_PIPELINE, InfernoPipeline);
        const key = 'void-inferno-quad';
        if (!scene.textures.exists(key)) {
          const p = new Pix(8, 8);
          p.rect(0, 0, 8, 8, V[0]!);
          p.texture(scene, key);
        }
        quad = scene.add.image(320, 180, key).setDisplaySize(640, 360).setScrollFactor(0).setDepth(1);
        quad.setPostPipeline(INFERNO_PIPELINE);
        const got = quad.getPostPipeline(INFERNO_PIPELINE);
        pipe = ((Array.isArray(got) ? got[0] : got) as InfernoPipeline | undefined) ?? null;
      } catch (e) {
        console.warn('[void] inferno shader unavailable:', e);
        quad?.destroy();
        quad = null;
        pipe = null;
      }
    }
    this.pipe = pipe;
    this.quad = quad;
    eyeTextures(scene);
    cardTextures(scene);
    const glowKey = glowTexture(scene);
    // Six watchers round the fire, in the dark (two near and large, four far and small).
    for (let i = 0; i < 6; i++) {
      const size: 1 | 2 = i < 2 ? 2 : 1;
      const img = scene.add.image(0, 0, `void-eyes-${size}-shut`).setScrollFactor(0).setDepth(3).setAlpha(0);
      const glow = scene.add.image(0, 0, glowKey).setScrollFactor(0).setDepth(3).setBlendMode(Phaser.BlendModes.ADD).setTint(EMBER).setAlpha(0);
      const w: Watcher = { img, glow, size, x: 0, y: 0, f: size === 2 ? 0.1 : 0.05, phase: -1, timer: 0.5 + i * 0.9, blink: 3 + Math.random() * 4, lookX: 0, lookY: 0, gone: false };
      this.place(w);
      this.watchers.push(w);
    }
    this.sparks = scene.add.graphics().setScrollFactor(0).setDepth(4).setBlendMode(Phaser.BlendModes.ADD);
  }

  /** A new dark spot for a watcher: round the fire, away from the core and the other eyes. */
  private place(w: Watcher): void {
    for (let k = 0; k < 12; k++) {
      const a = Math.random() * Math.PI * 2;
      const rr = 150 + Math.random() * 150;
      const x = this.center.x + Math.cos(a) * rr * 1.25;
      const y = this.center.y + Math.sin(a) * rr * 0.75;
      if (x < 30 || x > 610 || y < 50 || y > 300) continue;
      if (this.watchers.some((o) => o !== w && o.phase >= 0 && Math.hypot(o.x - x, o.y - y) < 90)) continue;
      w.x = x;
      w.y = y;
      return;
    }
    w.x = 60 + Math.random() * 520;
    w.y = 60 + Math.random() * 120;
  }

  update(dt: number, cam: Phaser.Cameras.Scene2D.Camera, cue: SkyCue): void {
    const calm = this.reduced();
    this.t += dt;
    this.roarKick = Math.max(0, this.roarKick - dt * 1.5);
    const target = cue.fallen > 0 ? 0 : (cue.casting ? 0.35 : 0) + (cue.roaring ? 0.35 : 0) + (cue.phase - 1) * 0.12;
    this.surge = ease(this.surge, Math.min(1, target + this.roarKick), 3, dt);
    // The vanishing point drifts a little with the camera (it is very far away).
    const vx = this.center.x - (cam.scrollX - this.mid.x) * 0.03;
    const vy = this.center.y - (cam.scrollY - this.mid.y) * 0.03;
    if (this.pipe) {
      this.pipe.time += dt * (calm ? 0.35 : 1) * (1 + this.surge * 0.8) * (1 - cue.fallen * 0.7);
      this.pipe.spin += dt * (0.05 + this.surge * 0.12) * (calm ? 0.3 : 1);
      this.pipe.surge = this.surge;
      this.pipe.calm = cue.fallen;
      this.pipe.center = [Math.round(vx), Math.round(vy)];
      this.pipe.scroll = [Math.round(cam.scrollX - this.mid.x), Math.round(cam.scrollY - this.mid.y)];
    }
    this.vp.x = vx;
    this.vp.y = vy;
    this.watch(dt, cam, cue, calm);
    this.swallow(dt, vx, vy, cue, calm);
    this.streak(dt, vx, vy, cue, calm);
  }

  private watch(dt: number, cam: Phaser.Cameras.Scene2D.Camera, cue: SkyCue, calm: boolean): void {
    let closing = 0;
    for (const w of this.watchers) {
      if (w.gone) continue;
      if (cue.fallen > 0) {
        // He has fallen: the eyes close one by one and do not open again.
        if (w.phase >= 0 && w.phase <= 1 && Math.random() < dt * (0.6 + closing)) w.phase = Math.max(w.phase, 1.0001);
        closing += 0.4;
      }
      w.timer -= dt;
      if (w.phase < 0) {
        if (w.timer <= 0 && cue.fallen === 0) {
          this.place(w);
          w.phase = 0;
        }
      } else if (w.phase < 1) w.phase = Math.min(1, w.phase + dt * 2.2);
      else if (w.phase === 1) {
        if (w.timer <= 0 && cue.fallen === 0 && !cue.casting) w.phase = 1.0001;
      } else {
        w.phase += dt * 2.5;
        if (w.phase >= 2) {
          w.phase = -1;
          w.timer = 1 + Math.random() * 3;
          if (cue.fallen > 0) w.gone = true;
        }
      }
      if (w.phase === 0) w.timer = 3 + Math.random() * 5;
      w.blink -= dt;
      if (w.blink < -0.12) w.blink = 2.5 + Math.random() * 5;
      // They follow Nil: a few px of drift toward him.
      const sx = w.x - (cam.scrollX - this.mid.x) * w.f;
      const sy = w.y - (cam.scrollY - this.mid.y) * w.f;
      const dx = cue.nilX - sx;
      const dy = cue.nilY - sy;
      const l = Math.hypot(dx, dy) || 1;
      w.lookX = ease(w.lookX, (dx / l) * 4, 2, dt);
      w.lookY = ease(w.lookY, (dy / l) * 2, 2, dt);
      const open = w.phase < 0 ? 0 : w.phase <= 1 ? w.phase : 2 - w.phase;
      let frame: EyeFrame = open < 0.25 ? 'shut' : open < 0.7 ? 'half' : 'open';
      if (frame === 'open' && (w.blink < 0 && !calm)) frame = 'shut';
      if (frame === 'open' && cue.struck) frame = 'half';
      if (frame === 'open' && (cue.casting || this.roarKick > 0.3)) frame = 'blaze';
      const x = Math.round(sx + w.lookX);
      const y = Math.round(sy + w.lookY);
      w.img.setTexture(`void-eyes-${w.size}-${frame}`).setPosition(x, y).setAlpha(open > 0.05 ? 0.9 : 0);
      const g = (frame === 'blaze' ? 0.55 : frame === 'open' ? 0.32 : frame === 'half' ? 0.18 : 0.06) * open;
      w.glow.setPosition(x, y).setDisplaySize(w.size === 2 ? 64 : 40, w.size === 2 ? 34 : 22).setAlpha(g);
    }
  }

  private swallow(dt: number, vx: number, vy: number, cue: SkyCue, calm: boolean): void {
    this.fallDebt += dt * (0.5 + this.surge * 0.8) * (cue.fallen > 0 ? 0.3 : 1);
    if (this.fallDebt >= 1 && this.falling.length < 7) {
      this.fallDebt = 0;
      const face = Math.random() < 0.3 ? 1 : 0;
      const img = this.scene.add.image(0, 0, `void-fall-0-${face}`).setScrollFactor(0).setDepth(2);
      this.falling.push({ img, r: 300 + Math.random() * 80, a: Math.random() * Math.PI * 2, spin: (0.25 + Math.random() * 0.35) * (Math.random() < 0.5 ? 1 : -1), face });
    }
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const c = this.falling[i]!;
      // Spiralling in: faster as they near the core.
      c.r -= dt * (14 + (300 - Math.min(300, c.r)) * 0.25) * (calm ? 0.5 : 1) * (1 + this.surge);
      c.a += dt * c.spin * (1 + (300 - Math.min(300, c.r)) / 120);
      if (c.r <= 6) {
        c.img.destroy();
        this.falling.splice(i, 1);
        continue;
      }
      const k = c.r > 210 ? 0 : c.r > 130 ? 1 : c.r > 70 ? 2 : c.r > 30 ? 3 : 4;
      c.img.setTexture(`void-fall-${k}-${c.face}`).setPosition(Math.round(vx + Math.cos(c.a) * c.r * 1.22), Math.round(vy + Math.sin(c.a) * c.r * 0.82)).setAlpha(c.r < 40 ? 0.6 : 0.85);
    }
  }

  private streak(dt: number, vx: number, vy: number, cue: SkyCue, calm: boolean): void {
    const g = this.sparks;
    g.clear();
    this.cometDebt += dt * (calm ? 0.6 : 1.4) * (1 + this.surge * 3) * (cue.fallen > 0 ? 0.2 : 1);
    while (this.cometDebt >= 1) {
      this.cometDebt -= 1;
      const a = Math.random() * Math.PI * 2;
      const s = 60 + Math.random() * 110;
      this.comets.push({ x: vx, y: vy, vx: Math.cos(a) * s * 1.2, vy: Math.sin(a) * s * 0.8, life: 1.4 + Math.random(), col: Math.random() < 0.6 ? ORANGE : BLOOD[1]! });
    }
    for (let i = this.comets.length - 1; i >= 0; i--) {
      const c = this.comets[i]!;
      // Accelerating outward (perspective).
      c.vx *= 1 + dt * 1.6;
      c.vy *= 1 + dt * 1.6;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.life -= dt;
      if (c.life <= 0 || c.x < -20 || c.x > 660 || c.y < -20 || c.y > 380) {
        this.comets.splice(i, 1);
        continue;
      }
      const sp = Math.hypot(c.vx, c.vy) || 1;
      const n = Math.min(10, 2 + Math.floor(sp / 40));
      for (let k = 0; k < n; k++) {
        const px = Math.round(c.x - (c.vx / sp) * k * 1.6);
        const py = Math.round(c.y - (c.vy / sp) * k * 1.6);
        g.fillStyle(k === 0 ? c.col : k < 3 ? BLOOD[1]! : BLOOD[0]!, (1 - k / n) * Math.min(1, c.life) * 0.6);
        g.fillRect(px, py, 1, 1);
      }
    }
  }

  /** A beat from the God: his roar (the phase change) opens every eye and kicks the fire; his fall calms it. */
  beat(kind: string): void {
    if (kind === 'roar' || kind === 'deal' || kind === 'flip') {
      this.roarKick = kind === 'flip' ? 0.5 : 1;
      for (const w of this.watchers) if (!w.gone && w.phase < 0) {
        this.place(w);
        w.phase = 0.6;
      }
    }
  }

  /** The fire's heart on the view now (px), for the post pass's god-rays. */
  heart(): [number, number] {
    return [this.vp.x, this.vp.y];
  }

  destroy(): void {
    this.quad?.destroy();
    this.sparks.destroy();
    for (const w of this.watchers) {
      w.img.destroy();
      w.glow.destroy();
    }
    for (const c of this.falling) c.img.destroy();
  }
}
