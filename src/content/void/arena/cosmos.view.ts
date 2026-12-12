/**
 * The chambers' cosmos (VOID stream; the user, 2026-12-12: "make them spectuacular, and use heavy shaders, and make
 * them look more universal and void like"). One fragment pass over a full-view quad behind everything (the inferno's
 * pattern, `inferno.view.ts`), replacing the far plane. Every pixel is a `VOID` palette colour chosen by a 4×4 ordered
 * dither at the native 640×360, so the sky stays pixel art; nothing is smooth.
 *
 * - **V-BISHOP, the galaxy**: a vast two-armed spiral seen at a tilt, turning slowly, its core burning gold and white,
 *   dust lanes breaking its violet arms; faint shafts of light fall from the core.
 * - **V-CULTIST, the eclipse**: a black sun in a blood-red corona of streamers, the diamond-ring flare at its edge, in a
 *   crimson nebula.
 * - **V-HORROR, the black hole**: the event horizon's shadow ringed by a white photon ring; the accretion disk, flat and
 *   streaming, brighter on its approaching side, crosses in front; its far side is lensed into a halo over the shadow,
 *   and the starfield bends round it.
 * - Everywhere: three parallax starfields that twinkle, nebula wisps, and the **veils**: the arena's walls are
 *   invisible since the card border went (`frame.view.ts`), so a curtain of violet starlight shimmers where each wall
 *   stands, motes rising through it.
 *
 * The sky stays dim (the bright cores are small) so the fight in front reads. Off with `?nofx` (the painted far plane
 * stands in) and calmed under reduced motion.
 */
import Phaser from 'phaser';
import { UNIVERSAL, VOID } from '../../palettes.ts';
import { hex, Pix } from './paint.view.ts';
import type { SkyKind } from './sky.view.ts';

const R = VOID.ramps;
const V = R['void']!.map(hex);
const GD = R['goldEdge']!.map(hex);
const F = R['voidFire']!.map(hex);
const BONE = R['bone']!.map(hex);
const BLOOD = R['blood']!.map(hex);
const EMBER = hex(R['dealer']![2]!);
const WHITE = hex(UNIVERSAL.ramps['flash']![0]!);

const glsl = (c: number): string => `vec3(${(((c >> 16) & 255) / 255).toFixed(4)}, ${(((c >> 8) & 255) / 255).toFixed(4)}, ${((c & 255) / 255).toFixed(4)})`;
/** A GLSL ramp lookup `name(i)` over palette colours (an if-chain: GLSL ES 1.00 has no constant arrays). */
const ramp = (name: string, cols: readonly number[]): string =>
  `vec3 ${name}(float i) {\n${cols.map((c, k) => (k < cols.length - 1 ? `  if (i < ${k}.5) return ${glsl(c)};` : `  return ${glsl(c)};`)).join('\n')}\n}`;

/** Where each sky's heart sits on the view (px) while the camera is at the arena's middle (the shader's `c`). */
const HEART: Readonly<Record<Exclude<SkyKind, 'god'>, readonly [number, number]>> = { bishop: [360, 106], cultist: [332, 104], horror: [318, 118] };

/** The chamber modes the shader knows. */
const MODE: Readonly<Record<Exclude<SkyKind, 'god'>, number>> = { bishop: 0, cultist: 1, horror: 2 };

const FRAG = `
#define SHADER_NAME SPADE_COSMOS_FS
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uScroll;
uniform float uMode;
uniform vec2 uWalls;
uniform float uFlare;
uniform float uCalm;
varying vec2 outTexCoord;

float perm(float x) { return mod((x * 34.0 + 1.0) * x, 289.0); }
float hash(vec2 p) { p = mod(p, 289.0); return perm(perm(p.x) + p.y) / 289.0; }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * noise(p);
    p = p * 2.03 + vec2(17.0, 31.0);
    a *= 0.5;
  }
  return s;
}
float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a) + 0.03125; }

${ramp('coolB', [V[0]!, V[1]!, V[2]!, V[3]!, V[4]!])}
${ramp('coolC', [V[0]!, V[1]!, V[2]!, BLOOD[0]!, BLOOD[1]!])}
${ramp('coolH', [V[0]!, V[1]!, V[2]!, V[3]!, V[4]!])}
${ramp('hotB', [GD[0]!, GD[1]!, GD[2]!, WHITE])}
${ramp('hotC', [BLOOD[0]!, BLOOD[1]!, EMBER, WHITE])}
${ramp('hotH', [F[0]!, F[1]!, F[2]!, WHITE])}
${ramp('veilR', [V[3]!, V[4]!, V[5]!, F[2]!])}

vec3 cool(float i) {
  if (uMode < 0.5) return coolB(i);
  if (uMode < 1.5) return coolC(i);
  return coolH(i);
}
vec3 hot(float i) {
  if (uMode < 0.5) return hotB(i);
  if (uMode < 1.5) return hotC(i);
  return hotH(i);
}

// One starfield: a star in some cells of size cell (whole pixels), twinkling; the brightest wear a cross.
// Returns its brightness 0…1 at pixel s.
float stars(vec2 s, float cell, float keep, float seed) {
  vec2 c = floor(s / cell);
  float h = hash(c + seed);
  if (h < keep) return 0.0;
  vec2 at = c * cell + floor(vec2(hash(c + seed + 7.0), hash(c + seed + 13.0)) * (cell - 2.0)) + 1.0;
  vec2 d = abs(floor(s) - at);
  float k = (h - keep) / (1.0 - keep);
  float tw = 0.55 + 0.45 * sin(uTime * (1.3 + k * 4.0) + h * 61.0) * (1.0 - uCalm);
  if (d.x < 0.5 && d.y < 0.5) return (0.45 + 0.55 * k) * tw;
  if (k > 0.82 && d.x + d.y < 1.5) return 0.35 * tw;
  return 0.0;
}

void main() {
  vec2 px = floor(vec2(outTexCoord.x, 1.0 - outTexCoord.y) * uRes);
  float t = uTime;
  // The sky's furniture sits a little off the view's middle and drifts against the camera (parallax 0.06).
  vec2 sky = px + uScroll * 0.06;
  float w = 0.05 + 0.12 * (px.y / uRes.y);
  float heat = 0.0;
  float veil = 0.0;
  vec2 lens = vec2(0.0);
  float shadow = 0.0;

  if (uMode < 0.5) {
    // ---- the galaxy
    vec2 c = vec2(360.0, 106.0);
    vec2 d = sky - c;
    vec2 q = vec2(d.x * 0.94 + d.y * 0.34, (d.y * 0.94 - d.x * 0.34) / 0.5);
    float r = length(q) + 0.5;
    float a = atan(q.y, q.x) - t * 0.025;
    float arm = 0.5 + 0.5 * cos(2.0 * a - log(r) * 3.0);
    arm = arm * arm;
    float dust = fbm(q * 0.03 + vec2(t * 0.01, 0.0));
    float disk = exp(-r / 190.0);
    float bulge = exp(-r / 34.0);
    float lane = 1.0 - 0.5 * smoothstep(0.55, 0.75, dust) * step(24.0, r);
    w += (arm * (0.4 + 0.8 * dust) * disk * 1.7 + bulge * 0.7) * lane;
    heat = exp(-r / 10.0) * 1.6 + bulge * 0.4 + arm * disk * smoothstep(0.6, 0.78, dust) * 0.55 * lane + uFlare * bulge * 0.3;
    // Faint shafts of light falling from the core.
    vec2 dr = px - (c - uScroll * 0.06);
    float ang = atan(dr.x, max(dr.y, 1.0));
    float shaft = smoothstep(0.55, 0.85, noise(vec2(ang * 26.0, t * 0.08))) * step(0.0, dr.y) * exp(-length(dr) / 260.0);
    w += shaft * 0.32;
  } else if (uMode < 1.5) {
    // ---- the eclipse
    vec2 c = vec2(332.0, 104.0);
    vec2 d = sky - c;
    float r = length(d);
    float R = 30.0;
    float a = atan(d.y, d.x);
    if (r < R) {
      shadow = 1.0;
    } else {
      float streak = fbm(vec2(a * 5.0 + 11.0, r * 0.025 - t * 0.04));
      float corona = exp(-(r - R) / (16.0 + 26.0 * streak)) * (0.55 + 0.75 * streak);
      heat = corona * 1.05 + exp(-(r - R) / 2.2) * 0.65 + uFlare * corona * 0.3;
      // The diamond ring: one hot bead of light at the rim.
      float bead = exp(-pow((a + 0.75) / 0.16, 2.0)) * exp(-(r - R) / 4.0);
      heat = max(heat, bead * 1.9);
      w += corona * 0.6;
    }
    float neb = fbm(sky * 0.007 + vec2(3.0, t * 0.006));
    w += smoothstep(0.42, 0.82, neb) * 0.75 * (0.5 + 0.5 * smoothstep(0.0, 320.0, abs(sky.x - c.x)));
  } else {
    // ---- the black hole
    vec2 c = vec2(318.0, 118.0);
    vec2 d = sky - c;
    float r = length(d) + 0.001;
    float Rh = 22.0;
    // The light bends round it: the background is seen pushed outward near the shadow.
    lens = normalize(d) * (Rh * Rh * 2.4) / max(r, Rh);
    if (r < Rh) shadow = 1.0;
    float ring = exp(-pow((r - Rh * 1.1) / 1.3, 2.0));
    vec2 q = vec2(d.x, d.y / 0.2);
    float rq = length(q);
    float band = smoothstep(Rh * 1.25, Rh * 1.7, rq) * (1.0 - smoothstep(Rh * 3.0, Rh * 5.2, rq));
    float aq = atan(q.y, q.x);
    float flow = fbm(vec2(aq * 4.0 - t * 0.5, rq * 0.08));
    float doppler = 0.55 + 0.45 * clamp(-d.x / rq, -1.0, 1.0);
    float disk = band * (0.45 + 0.75 * flow) * doppler;
    // The far side of the disk, lensed into a halo over the shadow.
    float halo = exp(-pow((r - Rh * 1.5) / 3.2, 2.0)) * (1.0 - smoothstep(-0.9, 0.1, d.y / r)) * (0.55 + 0.6 * flow);
    float front = d.y > 0.0 ? 1.0 : 0.0;
    if (shadow > 0.5 && front > 0.5 && disk > 0.2) shadow = 0.0;
    if (shadow < 0.5) heat = max(max(disk * 1.25, ring * 1.6), halo * 1.1) + uFlare * ring * 0.4;
    w += exp(-r / 70.0) * 0.45 + band * 0.25;
  }

  // Nebula wisps over the whole sky, and the starfields (bent by the black hole's lens).
  vec2 sp = px + lens;
  float wisp = fbm((sp + uScroll * 0.03) * vec2(0.011, 0.016) + vec2(uMode * 7.0, 0.0));
  w += smoothstep(0.5, 0.86, wisp) * 0.4;
  float st = max(max(stars(sp + uScroll * 0.02, 5.0, 0.93, 1.0), stars(sp + uScroll * 0.05, 9.0, 0.9, 41.0)), stars(sp + uScroll * 0.1, 16.0, 0.86, 83.0));

  // The veils: a curtain of starlight at each invisible wall, a little inside and more outside, with rising motes.
  for (int k = 0; k < 2; k++) {
    float wx = k == 0 ? uWalls.x : uWalls.y;
    float side = k == 0 ? -1.0 : 1.0;
    float dx = (px.x - wx) * side;
    float g = dx > 0.0 ? exp(-dx / 10.0) : exp(dx / 3.0);
    float sheet = 0.35 + 0.65 * smoothstep(0.3, 0.8, noise(vec2(px.y * 0.05 + float(k) * 9.0, t * 0.4)));
    veil = max(veil, g * sheet * 0.62);
    if (dx > -2.0 && dx < 18.0) {
      float col = floor(px.x);
      float h = hash(vec2(col, 5.0 + float(k)));
      float y = mod(px.y + t * (14.0 + h * 26.0) + h * 400.0, 90.0 + h * 120.0);
      if (h > 0.55 && y < 2.0) veil = max(veil, 1.15 - dx / 24.0);
    }
  }

  float dz = bayer4(px);
  if (shadow > 0.5) {
    gl_FragColor = vec4(${glsl(V[0]!)}, 1.0);
    return;
  }
  float hf = max(0.0, heat - 0.1) * 3.4 * (1.0 - uCalm * 0.25);
  float hi = floor(hf);
  if (fract(hf) > dz) hi += 1.0;
  if (hi >= 1.0) {
    gl_FragColor = vec4(hot(min(hi - 1.0, 3.0)), 1.0);
    return;
  }
  if (st > 0.0) {
    gl_FragColor = vec4(st > 0.8 ? ${glsl(WHITE)} : st > 0.55 ? ${glsl(BONE[2]!)} : st > 0.35 ? ${glsl(V[5]!)} : ${glsl(V[3]!)}, 1.0);
    return;
  }
  float vf = veil * 3.2;
  float vi = floor(vf);
  if (fract(vf) > dz) vi += 1.0;
  if (vi >= 1.0) {
    gl_FragColor = vec4(veilR(min(vi - 1.0, 3.0)), 1.0);
    return;
  }
  float cf = clamp(w, 0.0, 0.999) * 4.0;
  float ci = floor(cf);
  if (fract(cf) > dz) ci += 1.0;
  gl_FragColor = vec4(cool(min(ci, 4.0)), 1.0);
}
`;

export const COSMOS_PIPELINE = 'SpadeVoidCosmos';

export class CosmosPipeline extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  time = 0;
  mode = 0;
  scroll: [number, number] = [0, 0];
  walls: [number, number] = [-999, 9999];
  flare = 0;
  calm = 0;

  constructor(game: Phaser.Game) {
    super({ game, name: COSMOS_PIPELINE, fragShader: FRAG });
  }

  override onPreRender(): void {
    this.set2f('uRes', this.renderer.width, this.renderer.height);
    this.set1f('uTime', this.time % 3000);
    this.set1f('uMode', this.mode);
    this.set2f('uScroll', ...this.scroll);
    this.set2f('uWalls', ...this.walls);
    this.set1f('uFlare', this.flare);
    this.set1f('uCalm', this.calm);
  }
}

/** The chamber's sky: the cosmos pass on a full-view quad (depth 1, under the sky planes). Null pipe without WebGL. */
export class Cosmos {
  readonly pipe: CosmosPipeline | null;
  private readonly quad: Phaser.GameObjects.Image | null;
  private t = 0;
  private readonly kind: Exclude<SkyKind, 'god'>;
  /** The camera scroll at the arena's middle (the sky's furniture sits where it was painted from there). */
  private readonly mid: { x: number; y: number };

  /** `world`: the arena's size (px); `walls`: the arena's inner walls (world px). */
  constructor(scene: Phaser.Scene, kind: Exclude<SkyKind, 'god'>, useShader: boolean, private readonly reduced: () => boolean, world: { w: number; h: number }, private readonly walls: { x0: number; x1: number }) {
    this.mid = { x: (world.w - 640) / 2, y: (world.h - 360) / 2 };
    this.kind = kind;
    let pipe: CosmosPipeline | null = null;
    let quad: Phaser.GameObjects.Image | null = null;
    const r = scene.game.renderer;
    if (useShader && r instanceof Phaser.Renderer.WebGL.WebGLRenderer) {
      try {
        if (!r.pipelines.postPipelineClasses.has(COSMOS_PIPELINE)) r.pipelines.addPostPipeline(COSMOS_PIPELINE, CosmosPipeline);
        const key = 'void-cosmos-quad';
        if (!scene.textures.exists(key)) {
          const p = new Pix(8, 8);
          p.rect(0, 0, 8, 8, V[0]!);
          p.texture(scene, key);
        }
        quad = scene.add.image(320, 180, key).setDisplaySize(640, 360).setScrollFactor(0).setDepth(1);
        quad.setPostPipeline(COSMOS_PIPELINE);
        const got = quad.getPostPipeline(COSMOS_PIPELINE);
        pipe = ((Array.isArray(got) ? got[0] : got) as CosmosPipeline | undefined) ?? null;
        if (pipe) pipe.mode = MODE[kind];
      } catch (e) {
        console.warn('[void] cosmos shader unavailable:', e);
        quad?.destroy();
        quad = null;
        pipe = null;
      }
    }
    this.pipe = pipe;
    this.quad = quad;
  }

  /** `flare` 0…1: the boss's cast brightens the sky's heart. */
  update(dt: number, cam: Phaser.Cameras.Scene2D.Camera, flare: number): void {
    const p = this.pipe;
    if (!p) return;
    const calm = this.reduced();
    this.t += dt * (calm ? 0.25 : 1);
    p.time = this.t;
    p.calm = calm ? 1 : 0;
    p.flare = flare;
    p.scroll = [Math.round(cam.scrollX - this.mid.x), Math.round(cam.scrollY - this.mid.y)];
    p.walls = [Math.round(this.walls.x0 - cam.scrollX), Math.round(this.walls.x1 - cam.scrollX)];
  }

  /** The sky's heart on the view now (px): it drifts against the camera at the shader's parallax (0.06). */
  heart(cam: Phaser.Cameras.Scene2D.Camera): [number, number] {
    const [x, y] = HEART[this.kind];
    return [x - (cam.scrollX - this.mid.x) * 0.06, y - (cam.scrollY - this.mid.y) * 0.06];
  }

  destroy(): void {
    this.quad?.destroy();
  }
}
