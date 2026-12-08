/**
 * The King rooms' post shader (ARENAS stream; the user: "shaders ... as long as they don't look weird", "be ready to
 * get rid of them"). One fragment pass over the level camera at the native 640×360: shockwave ripples and heat shimmer
 * that move whole pixels only (the pixel grid stays exact: no mixels), a soft bloom of the brightest light, a chromatic
 * kick, a smooth vignette and a per-room colour grade. Everything is a uniform the room drives; with every knob at
 * rest the pass is an identity. Switch: `COURT_FX.shaders` (`arena/fx.view.ts`), or `?nofx` in the URL.
 */
import Phaser from 'phaser';

const FRAG = `
#define SHADER_NAME SPADE_COURT_FS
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
uniform float uBloom;
uniform float uChroma;
uniform float uHeat;
uniform float uHeatY;
uniform vec4 uR0;
uniform vec4 uR1;
uniform vec4 uR2;
varying vec2 outTexCoord;

// A ring of displacement (px) around r.xy (uv), radius r.z (uv-height units), strength r.w (px).
vec2 ripple(vec4 r, vec2 uv) {
  if (r.w <= 0.0) return vec2(0.0);
  vec2 d = (uv - r.xy) * vec2(1.7778, 1.0);
  float dist = length(d);
  float ring = exp(-pow((dist - r.z) / 0.045, 2.0));
  return normalize(d + vec2(0.00001)) * ring * r.w;
}

void main() {
  vec2 uv = outTexCoord;
  vec2 off = vec2(0.0);
  if (uHeat > 0.0) {
    float k = smoothstep(uHeatY - 0.5, uHeatY, uv.y);
    off.x += sin(uv.y * 110.0 + uTime * 2.2 + sin(uv.x * 11.0 + uTime * 0.7) * 2.0) * uHeat * k;
  }
  off += ripple(uR0, uv) + ripple(uR1, uv) + ripple(uR2, uv);
  vec2 suv = uv + floor(off + 0.5) * uTexel;
  vec4 base = texture2D(uMainSampler, suv);
  vec3 c = base.rgb;
  if (uChroma > 0.0) {
    c.r = texture2D(uMainSampler, suv + vec2(uChroma * uTexel.x, 0.0)).r;
    c.b = texture2D(uMainSampler, suv - vec2(uChroma * uTexel.x, 0.0)).b;
  }
  if (uBloom > 0.0) {
    vec3 b = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7853982;
      vec2 o = vec2(cos(a), sin(a));
      b += max(texture2D(uMainSampler, suv + o * uTexel * 3.0).rgb - 0.55, 0.0);
      b += max(texture2D(uMainSampler, suv + o * uTexel * 7.0).rgb - 0.55, 0.0) * 0.6;
    }
    c += b * uBloom * 0.16;
  }
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, uSat);
  c = (c - 0.5) * uContrast + 0.5;
  c *= uTint;
  vec2 q = (uv - 0.5) * vec2(1.0, 0.92);
  c *= 1.0 - uVig * smoothstep(0.32, 0.92, length(q) * 1.45);
  gl_FragColor = vec4(c, base.a);
}
`;

export const COURT_PIPELINE = 'SpadeCourtFx';

export type Ripple = [x: number, y: number, radius: number, amp: number];

export class CourtPipeline extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  time = 0;
  tint: [number, number, number] = [1, 1, 1];
  sat = 1;
  contrast = 1;
  vig = 0;
  bloom = 0;
  chroma = 0;
  /** Heat shimmer amplitude (px) and the uv.y it grows toward. */
  heat = 0;
  heatY = 0.95;
  readonly ripples: [Ripple, Ripple, Ripple] = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];

  constructor(game: Phaser.Game) {
    super({ game, name: COURT_PIPELINE, fragShader: FRAG });
  }

  override onPreRender(): void {
    this.set2f('uTexel', 1 / this.renderer.width, 1 / this.renderer.height);
    this.set1f('uTime', this.time);
    this.set3f('uTint', ...this.tint);
    this.set1f('uSat', this.sat);
    this.set1f('uContrast', this.contrast);
    this.set1f('uVig', this.vig);
    this.set1f('uBloom', this.bloom);
    this.set1f('uChroma', this.chroma);
    this.set1f('uHeat', this.heat);
    this.set1f('uHeatY', this.heatY);
    this.set4f('uR0', ...this.ripples[0]);
    this.set4f('uR1', ...this.ripples[1]);
    this.set4f('uR2', ...this.ripples[2]);
  }
}

/** Attaches the pass to `cam` (registering it once); null on a canvas renderer or a failure. */
export function attachCourtPass(scene: Phaser.Scene, cam: Phaser.Cameras.Scene2D.Camera): CourtPipeline | null {
  const r = scene.game.renderer;
  if (!(r instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return null;
  if (!r.pipelines.postPipelineClasses.has(COURT_PIPELINE)) r.pipelines.addPostPipeline(COURT_PIPELINE, CourtPipeline);
  cam.setPostPipeline(COURT_PIPELINE);
  const p = cam.getPostPipeline(COURT_PIPELINE);
  return ((Array.isArray(p) ? p[0] : p) as CourtPipeline | undefined) ?? null;
}

/** Removes the pass (a room's end). */
export function detachCourtPass(cam: Phaser.Cameras.Scene2D.Camera): void {
  try {
    cam.removePostPipeline(COURT_PIPELINE);
  } catch {
    /* the camera is already gone with its scene */
  }
}
