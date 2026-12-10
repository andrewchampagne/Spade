/**
 * The God fight's glow (VOID stream; the user, 2026-12-09: "larger attacks that are glowing with shaders"). One post
 * pass, run per Phaser `Layer`: whatever the layer draws gets a halo of its own light, out to `radius` px, stepped
 * through four levels with a 4×4 ordered dither so it stays pixel art (no smooth gradients). Two modes:
 * - **body + halo**: the layer's pixels as drawn, the halo added round them as light;
 * - **halo only**: the halo alone, knocked out where the layer is solid (a silhouette drawn in the layer lights the
 *   air round the real sprite without covering it: the God's rim glow).
 * The halo is mostly light (alpha 0 adds under the renderer's premultiplied blend) with a little cover (`cover`), so it
 * still tints what is behind it where that is bright (the fire).
 * - **ink ring** (`ink` > 0): a 1-px ring of void ink hugs everything the layer draws, under the halo, so a shot or a
 *   tell is cut out of the sky whatever is behind it (the user, 2026-12-09: "make sure that the final boss sprite and
 *   attacks are distinguishable from the background").
 */
import Phaser from 'phaser';

const FRAG = `
#define SHADER_NAME SPADE_VOID_GLOW_FS
precision mediump float;
uniform sampler2D uMainSampler;
uniform vec2 uRes;
uniform float uRadius;
uniform float uStrength;
uniform float uHaloOnly;
uniform float uCover;
uniform float uInk;
varying vec2 outTexCoord;

float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a) + 0.03125; }

void main() {
  vec2 uv = outTexCoord;
  vec4 src = texture2D(uMainSampler, uv);
  vec2 texel = 1.0 / uRes;
  vec3 acc = vec3(0.0);
  float wsum = 0.0;
  // Three rings of twelve taps, the near rings weighing most: a soft halo out to uRadius px.
  for (int ring = 1; ring <= 3; ring++) {
    float fr = float(ring);
    float rr = uRadius * fr / 3.0;
    float w = 1.0 / (fr * fr);
    for (int k = 0; k < 12; k++) {
      float a = (float(k) + fr * 0.5) * 0.5235988;
      acc += texture2D(uMainSampler, uv + vec2(cos(a), sin(a)) * rr * texel).rgb * w;
    }
    wsum += 12.0 * w;
  }
  vec3 glow = acc / wsum * uStrength;
  // Four dithered steps, not a gradient.
  float l = max(glow.r, max(glow.g, glow.b));
  float q = l > 0.002 ? floor(l * 4.0 + bayer4(floor(uv * uRes))) / 4.0 : 0.0;
  if (l > 0.002) glow *= q / l;
  float k = 1.0 - src.a;
  glow *= k;
  float cover = min(1.0, q * uCover) * k;
  // The ink ring: in the air right next to anything drawn (even faintly), void ink under the halo.
  float ink = 0.0;
  if (uInk > 0.0 && src.a < 0.5) {
    float near = 0.0;
    for (int j = 0; j < 8; j++) {
      float a = float(j) * 0.7853982;
      near = max(near, texture2D(uMainSampler, uv + vec2(cos(a), sin(a)) * 1.2 * texel).a);
    }
    ink = near > 0.3 ? uInk * (1.0 - src.a) : 0.0;
  }
  glow *= 1.0 - ink;
  cover *= 1.0 - ink;
  vec3 inkRgb = vec3(0.0196, 0.0118, 0.0314) * ink;
  if (uHaloOnly > 0.5) gl_FragColor = vec4(glow + inkRgb, cover + ink);
  else gl_FragColor = vec4(src.rgb + glow + inkRgb, src.a + cover + ink);
}
`;

export const GLOW_PIPELINE = 'SpadeVoidGlow';

export class GlowPipeline extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  radius = 8;
  strength = 1.4;
  haloOnly = false;
  cover = 0.45;
  ink = 0;

  constructor(game: Phaser.Game) {
    super({ game, name: GLOW_PIPELINE, fragShader: FRAG });
  }

  override onPreRender(): void {
    this.set2f('uRes', this.renderer.width, this.renderer.height);
    this.set1f('uRadius', this.radius);
    this.set1f('uStrength', this.strength);
    this.set1f('uHaloOnly', this.haloOnly ? 1 : 0);
    this.set1f('uCover', this.cover);
    this.set1f('uInk', this.ink);
  }

  override onDraw(target: Phaser.Renderer.WebGL.RenderTarget): void {
    // Composite with the premultiplied blend whatever the layer's last child left set (the halo's alpha-0 light adds).
    this.renderer.setBlendMode(Phaser.BlendModes.NORMAL);
    this.bindAndDraw(target);
  }
}

export interface GlowLayer {
  readonly layer: Phaser.GameObjects.Layer;
  readonly pipe: GlowPipeline | null;
}

/** A layer at `depth` whose contents glow (`null` pipe: WebGL post passes unavailable; the layer just draws). */
export function glowLayer(scene: Phaser.Scene, depth: number, useShader: boolean, o: { radius: number; strength: number; haloOnly?: boolean; ink?: number }): GlowLayer {
  const layer = scene.add.layer().setDepth(depth);
  let pipe: GlowPipeline | null = null;
  const r = scene.game.renderer;
  if (useShader && r instanceof Phaser.Renderer.WebGL.WebGLRenderer) {
    try {
      if (!r.pipelines.postPipelineClasses.has(GLOW_PIPELINE)) r.pipelines.addPostPipeline(GLOW_PIPELINE, GlowPipeline);
      layer.setPostPipeline(GLOW_PIPELINE);
      const got = layer.getPostPipeline(GLOW_PIPELINE);
      pipe = ((Array.isArray(got) ? got[0] : got) as GlowPipeline | undefined) ?? null;
      if (pipe) {
        pipe.radius = o.radius;
        pipe.strength = o.strength;
        pipe.haloOnly = !!o.haloOnly;
        pipe.ink = o.ink ?? 0;
      }
    } catch (e) {
      console.warn('[void] glow pass unavailable:', e);
      layer.resetPostPipeline();
      pipe = null;
    }
  }
  return { layer, pipe };
}
