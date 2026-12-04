/**
 * The table's pixel post (ARCHITECTURE §7.4: v1's `tablePost.ts`, palette from src/content/palettes.ts `TABLE`).
 * The 3D table renders at the fixed 640×360 grid into a HalfFloat composer, then one EffectPass runs the demo's
 * bloom (threshold 1.0, mipmap blur) and AgX tone mapping, and the pixel post: the demo's table grade and
 * vignette (on sRGB-encoded colour, ARCHITECTURE §14.2), then a 4×4 Bayer ordered dither between the two nearest
 * palette colours and a soft quantize that moves each pixel part of the way toward its dithered colour, in OKLab.
 *
 * The result stays in the composer's output buffer (linear storage; the pixel post writes sRGB bytes itself) and
 * `PixelRenderer.present` copies it to the canvas texel for texel. Pixels whose alpha is 0 are the portal window
 * (the dive, P2-T12): they skip the post, so the level shows exactly as it will after the switch.
 */
import * as THREE from 'three';
import { BloomEffect, BlendFunction, Effect, EffectComposer, EffectPass, Pass, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import { rgba, toOklab } from '../art/color.ts';

/** Presentation constants (the demo's bloom, grade and vignette; v1's quantize). */
export const TABLE_POST = {
  bloom: { threshold: 1.0, smoothing: 0.2, intensity: 1.25, levels: 6 },
  vignette: { offset: 0.32, darkness: 0.62 },
  /** How far each pixel moves toward its dithered palette colour. */
  quantize: 0.5,
  maxPalette: 64,
} as const;

/** The demo's "table" LUT as lift / gamma / gain with split-toning, evaluated on sRGB colour. */
export const TABLE_GRADE = {
  lift: [0.0, 0.004, 0.02], gamma: [1.0, 1.0, 0.98], gain: [1.03, 0.99, 0.94],
  shadowTint: [0.2, 0.25, 0.6], highlightTint: [1.0, 0.8, 0.55], split: 0.08, saturation: 1.05,
} as const;

const PIXEL_POST_FRAG = /* glsl */ `
  uniform vec3 uPalette[${TABLE_POST.maxPalette}];
  uniform int uCount;
  uniform float uStrength;
  uniform float uOffset;
  uniform float uDarkness;
  uniform vec3 uLift; uniform vec3 uGamma; uniform vec3 uGain; uniform vec3 uShadowTint; uniform vec3 uHighlightTint;
  uniform float uSplit; uniform float uSaturation;

  vec3 grade(vec3 c) {
    float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    vec3 v = c * (uGain - uLift) + uLift;
    v = pow(max(v, 0.0), 1.0 / uGamma);
    float sh = (1.0 - lum) * (1.0 - lum);
    float hi = lum * lum;
    v = v + (uShadowTint - 0.5) * sh * uSplit + (uHighlightTint - 0.5) * hi * uSplit;
    float l2 = dot(v, vec3(0.2126, 0.7152, 0.0722));
    return clamp(l2 + (v - l2) * uSaturation, 0.0, 1.0);
  }
  vec3 toSrgb(vec3 c) {
    c = clamp(c, 0.0, 1.0);
    return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  }
  vec3 srgbToLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
  vec3 linearToOklab(vec3 c) {
    float l = 0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b;
    float m = 0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b;
    float s = 0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b;
    vec3 q = pow(max(vec3(l, m, s), 0.0), vec3(1.0 / 3.0));
    return vec3(
      0.2104542553 * q.x + 0.7936177850 * q.y - 0.0040720468 * q.z,
      1.9779984951 * q.x - 2.4285922050 * q.y + 0.4505937099 * q.z,
      0.0259040371 * q.x + 0.7827717662 * q.y - 0.8086757660 * q.z);
  }
  vec3 oklabToLinear(vec3 lab) {
    float l = lab.x + 0.3963377774 * lab.y + 0.2158037573 * lab.z;
    float m = lab.x - 0.1055613458 * lab.y - 0.0638541728 * lab.z;
    float s = lab.x - 0.0894841775 * lab.y - 1.2914855480 * lab.z;
    l = l * l * l; m = m * m * m; s = s * s * s;
    return vec3(
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s);
  }
  float bayer4(vec2 p) {
    ivec2 i = ivec2(mod(p, 4.0));
    int idx = i.y * 4 + i.x;
    int b[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
    return (float(b[idx]) + 0.5) / 16.0;
  }

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec4 raw = texture2D(inputBuffer, uv);
    if (raw.a < 0.5) { outputColor = vec4(raw.rgb, 1.0); return; }   // the portal window: untouched
    vec3 c = grade(toSrgb(inputColor.rgb));
    c *= smoothstep(0.8, uOffset * 0.799, distance(uv, vec2(0.5)) * (uDarkness + uOffset));
    vec3 lab = linearToOklab(srgbToLinear(c));
    // The two nearest palette colours; the Bayer threshold picks between them by how far the pixel lies toward the second.
    float d1 = 1e9; float d2 = 1e9; vec3 p1 = lab; vec3 p2 = lab;
    for (int i = 0; i < ${TABLE_POST.maxPalette}; i++) {
      if (i >= uCount) break;
      vec3 q = uPalette[i];
      float d = distance(lab, q);
      if (d < d1) { d2 = d1; p2 = p1; d1 = d; p1 = q; }
      else if (d < d2) { d2 = d; p2 = q; }
    }
    float f = d1 / max(d1 + d2, 1e-6);
    vec3 target = f > bayer4(gl_FragCoord.xy) ? p2 : p1;
    vec3 outLab = mix(lab, target, uStrength);
    outputColor = vec4(toSrgb(oklabToLinear(outLab)), 1.0);
  }
`;

class PixelPostEffect extends Effect {
  constructor() {
    super('PixelPostEffect', PIXEL_POST_FRAG, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, THREE.Uniform>([
        ['uPalette', new THREE.Uniform(Array.from({ length: TABLE_POST.maxPalette }, () => new THREE.Vector3()))],
        ['uCount', new THREE.Uniform(0)],
        ['uStrength', new THREE.Uniform(TABLE_POST.quantize)],
        ['uOffset', new THREE.Uniform(TABLE_POST.vignette.offset)],
        ['uDarkness', new THREE.Uniform(TABLE_POST.vignette.darkness)],
        ['uLift', new THREE.Uniform(new THREE.Vector3(...TABLE_GRADE.lift))],
        ['uGamma', new THREE.Uniform(new THREE.Vector3(...TABLE_GRADE.gamma))],
        ['uGain', new THREE.Uniform(new THREE.Vector3(...TABLE_GRADE.gain))],
        ['uShadowTint', new THREE.Uniform(new THREE.Vector3(...TABLE_GRADE.shadowTint))],
        ['uHighlightTint', new THREE.Uniform(new THREE.Vector3(...TABLE_GRADE.highlightTint))],
        ['uSplit', new THREE.Uniform(TABLE_GRADE.split)],
        ['uSaturation', new THREE.Uniform(TABLE_GRADE.saturation)],
      ]),
    });
  }
}

/** Draws the table scene into the composer's input buffer. */
class WorldPass extends Pass {
  world: THREE.Scene | null = null;
  view: THREE.Camera | null = null;
  constructor() {
    super('TableWorldPass');
    this.needsSwap = false;
  }
  override render(renderer: THREE.WebGLRenderer, inputBuffer: THREE.WebGLRenderTarget | null): void {
    if (!this.world || !this.view) return;
    renderer.setRenderTarget(inputBuffer);
    renderer.setClearColor(0x000000, 1);
    renderer.clear(true, true, false);
    renderer.render(this.world, this.view);
  }
}

export class TablePost {
  private readonly composer: EffectComposer;
  private readonly world = new WorldPass();
  private readonly pixel = new PixelPostEffect();

  constructor(private readonly renderer: THREE.WebGLRenderer, w: number, h: number) {
    this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
    this.composer.autoRenderToScreen = false;
    const bloom = new BloomEffect({
      mipmapBlur: true,
      luminanceThreshold: TABLE_POST.bloom.threshold,
      luminanceSmoothing: TABLE_POST.bloom.smoothing,
      intensity: TABLE_POST.bloom.intensity,
      levels: TABLE_POST.bloom.levels,
      resolutionScale: 1,
    });
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.AGX });
    const pass = new EffectPass(undefined, bloom, tone, this.pixel);
    pass.renderToScreen = false;
    this.composer.addPass(this.world);
    this.composer.addPass(pass);
    // ARCHITECTURE §14.3: the composer's own setSize would resize the canvas, so size the buffers by hand.
    this.composer.inputBuffer.setSize(w, h);
    this.composer.outputBuffer.setSize(w, h);
    for (const p of this.composer.passes) p.setSize(w, h);
  }

  /** The palette the soft quantize pulls toward (hex colours; duplicates dropped). */
  setPalette(hexes: readonly string[]): void {
    const unique = [...new Set(hexes.map((h) => h.toLowerCase()))].slice(0, TABLE_POST.maxPalette);
    const arr = this.pixel.uniforms.get('uPalette')!.value as THREE.Vector3[];
    unique.forEach((h, i) => {
      const c = rgba(h);
      const [L, a, b] = toOklab((c >>> 24) & 255, (c >>> 16) & 255, (c >>> 8) & 255);
      arr[i]!.set(L, a, b);
    });
    this.pixel.uniforms.get('uCount')!.value = unique.length;
  }

  /** Renders `scene` through the post; returns the 640×360 result for `PixelRenderer.present`. */
  render(scene: THREE.Scene, camera: THREE.Camera, dt: number): THREE.Texture {
    this.world.world = scene;
    this.world.view = camera;
    for (const p of this.composer.passes) p.mainCamera = camera;
    this.composer.render(dt);
    this.renderer.setRenderTarget(null);
    return this.composer.outputBuffer.texture;
  }

  dispose(): void {
    this.composer.dispose();
  }
}
