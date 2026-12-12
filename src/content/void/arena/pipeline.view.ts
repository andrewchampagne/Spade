/**
 * The Void's post shader (VOID stream; the user: "mysterious and visually stunning with shaders"). One fragment pass
 * over the level camera at the native 640×360: shockwave ripples and a slow void shimmer that move whole pixels only
 * (the grid stays exact: no mixels), a soft bloom of the brightest light (the gilt, the void-fire), a chromatic kick, a
 * colour flash (the Flip, the Dealer's fall), a vignette that breathes and a per-card grade. With every knob at rest
 * the pass is an identity. Off with `?nofx`.
 *
 * Heavier (the user, 2026-12-12: "heavy shaders"): god-rays streaming out of the sky's heart (the light gathered
 * along each pixel's line to it: the galaxy's core, the eclipse, the black hole, the inferno's heart), a sparkle cross
 * on the brightest points, a chromatic fringe growing toward the view's edges, and a lens that pulls whole pixels
 * round the black hole's ring.
 */
import Phaser from 'phaser';

const FRAG = `
#define SHADER_NAME SPADE_VOID_FS
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform vec2 uTexel;
uniform float uTime;
uniform vec3 uTint;
uniform float uSat;
uniform float uContrast;
uniform float uVig;
uniform vec3 uVigColor;
uniform float uBloom;
uniform float uChroma;
uniform float uShimmer;
uniform vec4 uFlash;
uniform vec4 uR0;
uniform vec4 uR1;
uniform vec4 uR2;
uniform vec2 uLight;
uniform float uRays;
uniform vec3 uRayTint;
uniform float uSparkle;
uniform float uEdge;
uniform vec3 uLens;
varying vec2 outTexCoord;

float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

vec2 ripple(vec4 r, vec2 uv) {
  if (r.w <= 0.0) return vec2(0.0);
  vec2 d = (uv - r.xy) * vec2(1.7778, 1.0);
  float dist = length(d);
  float ring = exp(-pow((dist - r.z) / 0.05, 2.0));
  return normalize(d + vec2(0.00001)) * ring * r.w;
}

void main() {
  vec2 uv = outTexCoord;
  vec2 off = vec2(0.0);
  if (uShimmer > 0.0) {
    // The void breathes at the edges of the view: a slow whole-pixel waver, strongest in the corners.
    vec2 q = (uv - 0.5) * vec2(1.0, 0.9);
    float edge = smoothstep(0.28, 0.75, length(q) * 1.4);
    off.x += sin(uv.y * 64.0 + uTime * 1.3 + sin(uv.x * 9.0 + uTime * 0.4) * 2.0) * uShimmer * edge;
    off.y += sin(uv.x * 48.0 - uTime * 0.9) * uShimmer * 0.5 * edge;
  }
  off += ripple(uR0, uv) + ripple(uR1, uv) + ripple(uR2, uv);
  if (uLens.z > 0.0) {
    // The black hole's lens: pixels near its ring are pulled toward it (whole pixels).
    vec2 d = (uv - uLens.xy) * vec2(1.7778, 1.0);
    float r = length(d);
    off -= normalize(d + vec2(0.00001)) * uLens.z * exp(-pow((r - 0.085) / 0.045, 2.0));
  }
  vec2 suv = uv + floor(off + 0.5) * uTexel;
  vec4 base = texture2D(uMainSampler, suv);
  vec3 c = base.rgb;
  // The chromatic kick, plus a fringe that grows toward the view's edges (whole pixels).
  vec2 e = uv - 0.5;
  float fringe = floor(uEdge * dot(e, e) * 4.0 + 0.5);
  float ch = uChroma + fringe;
  if (ch > 0.0) {
    float sx = e.x < 0.0 && uChroma <= 0.0 ? -1.0 : 1.0;
    c.r = texture2D(uMainSampler, suv + vec2(ch * sx * uTexel.x, 0.0)).r;
    c.b = texture2D(uMainSampler, suv - vec2(ch * sx * uTexel.x, 0.0)).b;
  }
  if (uRays > 0.0) {
    // God-rays: the bright light met on the way to the sky's heart, gathered and spilled outward from it.
    vec2 toL = uLight - suv;
    vec3 acc = vec3(0.0);
    float wgt = 1.0;
    for (int i = 0; i < 14; i++) {
      vec2 s = suv + toL * (float(i) / 14.0);
      acc += max(texture2D(uMainSampler, s).rgb - 0.42, 0.0) * wgt;
      wgt *= 0.88;
    }
    float fall = 1.0 - smoothstep(0.0, 0.9, length(toL * vec2(1.7778, 1.0)));
    c += acc * uRayTint * uRays * fall * 0.22;
  }
  if (uSparkle > 0.0) {
    // A four-point sparkle on the brightest points: their light runs out 3 px along each axis.
    float g = 0.0;
    for (int k = 1; k < 4; k++) {
      float f = 1.0 - float(k) * 0.27;
      vec2 ox = vec2(float(k) * uTexel.x, 0.0);
      vec2 oy = vec2(0.0, float(k) * uTexel.y);
      g += (max(lum(texture2D(uMainSampler, suv + ox).rgb) - 0.78, 0.0) + max(lum(texture2D(uMainSampler, suv - ox).rgb) - 0.78, 0.0)
          + max(lum(texture2D(uMainSampler, suv + oy).rgb) - 0.78, 0.0) + max(lum(texture2D(uMainSampler, suv - oy).rgb) - 0.78, 0.0)) * f;
    }
    c += vec3(0.95, 0.9, 1.0) * g * uSparkle * 1.6;
  }
  if (uBloom > 0.0) {
    vec3 b = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7853982;
      vec2 o = vec2(cos(a), sin(a));
      b += max(texture2D(uMainSampler, suv + o * uTexel * 3.0).rgb - 0.5, 0.0);
      b += max(texture2D(uMainSampler, suv + o * uTexel * 8.0).rgb - 0.5, 0.0) * 0.6;
    }
    c += b * uBloom * 0.17;
  }
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, uSat);
  c = (c - 0.5) * uContrast + 0.5;
  c *= uTint;
  vec2 q = (uv - 0.5) * vec2(1.0, 0.92);
  float v = uVig * smoothstep(0.3, 0.95, length(q) * 1.45);
  c = mix(c, uVigColor, v);
  c = mix(c, uFlash.rgb, uFlash.a);
  gl_FragColor = vec4(c, base.a);
}
`;

export const VOID_PIPELINE = 'SpadeVoidFx';

export type Ripple = [x: number, y: number, radius: number, amp: number];

export class VoidPipeline extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  time = 0;
  tint: [number, number, number] = [1, 1, 1];
  sat = 1;
  contrast = 1;
  vig = 0;
  vigColor: [number, number, number] = [0.02, 0.01, 0.03];
  bloom = 0;
  chroma = 0;
  shimmer = 0;
  flash: [number, number, number, number] = [1, 1, 1, 0];
  /** The sky's heart in view uv (0…1, top-left origin, like the ripples), its rays' strength and tint. */
  light: [number, number] = [0.5, 0.3];
  rays = 0;
  rayTint: [number, number, number] = [1, 1, 1];
  sparkle = 0;
  /** The fringe's width at the view's corners (px). */
  edge = 0;
  /** The lens: its centre (view uv) and its pull (px). */
  lens: [number, number, number] = [0, 0, 0];
  readonly ripples: [Ripple, Ripple, Ripple] = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];

  constructor(game: Phaser.Game) {
    super({ game, name: VOID_PIPELINE, fragShader: FRAG });
  }

  override onPreRender(): void {
    this.set2f('uTexel', 1 / this.renderer.width, 1 / this.renderer.height);
    this.set1f('uTime', this.time);
    this.set3f('uTint', ...this.tint);
    this.set1f('uSat', this.sat);
    this.set1f('uContrast', this.contrast);
    this.set1f('uVig', this.vig);
    this.set3f('uVigColor', ...this.vigColor);
    this.set1f('uBloom', this.bloom);
    this.set1f('uChroma', this.chroma);
    this.set1f('uShimmer', this.shimmer);
    this.set4f('uFlash', ...this.flash);
    this.set4f('uR0', ...this.ripples[0]);
    this.set4f('uR1', ...this.ripples[1]);
    this.set4f('uR2', ...this.ripples[2]);
    this.set2f('uLight', ...this.light);
    this.set1f('uRays', this.rays);
    this.set3f('uRayTint', ...this.rayTint);
    this.set1f('uSparkle', this.sparkle);
    this.set1f('uEdge', this.edge);
    this.set3f('uLens', ...this.lens);
  }
}

/** Attaches the pass to `cam` (registering it once); null on a canvas renderer or a failure. */
export function attachVoidPass(scene: Phaser.Scene, cam: Phaser.Cameras.Scene2D.Camera): VoidPipeline | null {
  const r = scene.game.renderer;
  if (!(r instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return null;
  try {
    if (!r.pipelines.postPipelineClasses.has(VOID_PIPELINE)) r.pipelines.addPostPipeline(VOID_PIPELINE, VoidPipeline);
    cam.setPostPipeline(VOID_PIPELINE);
    const p = cam.getPostPipeline(VOID_PIPELINE);
    return ((Array.isArray(p) ? p[0] : p) as VoidPipeline | undefined) ?? null;
  } catch (e) {
    console.warn('[void] post shader unavailable:', e);
    return null;
  }
}

/** Removes the pass (the scene's end). */
export function detachVoidPass(cam: Phaser.Cameras.Scene2D.Camera): void {
  try {
    cam.removePostPipeline(VOID_PIPELINE);
  } catch {
    /* the camera is already gone with its scene */
  }
}
