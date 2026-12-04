/**
 * The table's canvas (ARCHITECTURE §7.1, §13: v1's `pixelRenderer.ts` reduced to its v2 job). One WebGL renderer
 * whose drawing buffer is the 640×360 grid itself; the page stretches the canvas by whole numbers with
 * `image-rendering: pixelated` (src/core/scaler.ts), so the upscale is nearest-neighbour and nothing renders above
 * the grid. `present` copies the post's result texel for texel (texelFetch: no filtering, no colour conversion).
 */
import * as THREE from 'three';
import { GRID_H, GRID_W } from '../../core/scaler.ts';

const VERT = /* glsl */ `
in vec3 position;
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
out vec4 outColor;
void main() { outColor = vec4(texelFetch(tSrc, ivec2(gl_FragCoord.xy), 0).rgb, 1.0); }
`;

export class PixelRenderer {
  readonly gl: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly material: THREE.RawShaderMaterial;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.gl.setPixelRatio(1);
    this.gl.setSize(GRID_W, GRID_H, false);
    this.gl.autoClear = false;
    // ARCHITECTURE §14.1: three r187 has no PCFSoftShadowMap.
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.material = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { tSrc: { value: null } },
      depthTest: false,
      depthWrite: false,
    });
    const quad = new THREE.Mesh(geo, this.material);
    quad.frustumCulled = false;
    this.scene.add(quad);
  }

  /** Draws a 640×360 texture to the canvas, texel for texel. */
  present(src: THREE.Texture): void {
    const r = this.gl;
    r.setRenderTarget(null);
    r.setViewport(0, 0, GRID_W, GRID_H);
    this.material.uniforms['tSrc']!.value = src;
    r.render(this.scene, this.cam);
  }
}
