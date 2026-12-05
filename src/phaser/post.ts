/**
 * The juice post pass (P3-PX-T03): one fragment shader over the level camera for the big beats. A chromatic split of
 * whole pixels (red one way, blue the other), a colour drain, a two-tone impact frame (bright things paper, the rest
 * ink, the manga beat on a killing blow) and a full-screen flash. Per-pixel colour work on the 640×360 target with
 * nearest sampling, so the pixel grid stays exact (no mixels, no zoom). Attached to the camera once per level and
 * active only while an effect runs (`juice.ts` drives it); an inactive post pipeline costs nothing.
 */
import Phaser from 'phaser';

const FRAG = `
#define SHADER_NAME SPADE_JUICE_FS
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform vec2 uTexel;
uniform float uSplit;
uniform float uDesat;
uniform float uImpact;
uniform vec3 uInk;
uniform vec3 uPaper;
uniform vec4 uFlash;
varying vec2 outTexCoord;
void main() {
  vec4 c = texture2D(uMainSampler, outTexCoord);
  if (uSplit > 0.0) {
    c.r = texture2D(uMainSampler, outTexCoord + vec2(uSplit * uTexel.x, 0.0)).r;
    c.b = texture2D(uMainSampler, outTexCoord - vec2(uSplit * uTexel.x, 0.0)).b;
  }
  float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
  c.rgb = mix(c.rgb, vec3(l), uDesat);
  if (uImpact > 0.0) c.rgb = l > uImpact ? uPaper : uInk;
  c.rgb = mix(c.rgb, uFlash.rgb, uFlash.a);
  gl_FragColor = c;
}
`;

export const JUICE_PIPELINE = 'SpadeJuice';

const rgb = (c: number): [number, number, number] => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];

export class JuicePipeline extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  /** Whole pixels of red/blue offset. */
  split = 0;
  /** 0–1 colour drain. */
  desat = 0;
  /** The impact frame's luminance threshold (0 = off): brighter pixels turn paper, the rest ink. */
  impact = 0;
  ink = 0x0d0a10;
  paper = 0xfff4c8;
  /** Flash colour (0xRRGGBB) and its mix 0–1. */
  flashColor = 0xffffff;
  flash = 0;

  constructor(game: Phaser.Game) {
    super({ game, name: JUICE_PIPELINE, fragShader: FRAG });
  }

  override onPreRender(): void {
    this.set2f('uTexel', 1 / this.renderer.width, 1 / this.renderer.height);
    this.set1f('uSplit', Math.round(this.split));
    this.set1f('uDesat', this.desat);
    this.set1f('uImpact', this.impact);
    this.set3f('uInk', ...rgb(this.ink));
    this.set3f('uPaper', ...rgb(this.paper));
    this.set4f('uFlash', ...rgb(this.flashColor), this.flash);
  }
}

/** Registers the pass with the game's renderer (once) and attaches an inactive instance to `cam`; null on canvas. */
export function attachJuicePass(scene: Phaser.Scene, cam: Phaser.Cameras.Scene2D.Camera): JuicePipeline | null {
  const r = scene.game.renderer;
  if (!(r instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return null;
  if (!r.pipelines.postPipelineClasses.has(JUICE_PIPELINE)) r.pipelines.addPostPipeline(JUICE_PIPELINE, JuicePipeline);
  cam.setPostPipeline(JUICE_PIPELINE);
  const p = cam.getPostPipeline(JUICE_PIPELINE);
  const pass = (Array.isArray(p) ? p[0] : p) as JuicePipeline | undefined;
  if (!pass) return null;
  pass.active = false;
  return pass;
}
