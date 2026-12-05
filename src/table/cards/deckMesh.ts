/**
 * The deck as ONE InstancedMesh with 3 material groups (back / face / edge) → 3 draw calls (ARCHITECTURE §13: v1's
 * deckMesh, which adds `createFaceMaterial`, `ActiveCardMesh` and `FacePatch` for the portal). Per instance: the bend
 * curvature and a face layer in a 126×176 texture array, painted from src/table/faces.ts and replaced by the level
 * snapshot on discard (P2-T12). The drawn card uses `ActiveCardMesh`, whose face plays the holo sweep and becomes
 * the portal.
 *
 * Faces and backs are the only table textures with linear filtering and mipmaps (minified on the table); they
 * magnify with nearest, so a close card shows its pixels (the card-table-physics skill).
 */
import * as THREE from 'three';
import { rgba } from '../art/color.ts';
import type { PixelImage } from '../art/image.ts';
import { TABLE_COLORS } from '../art/palette.ts';
import { FACE_H, FACE_W } from '../faces.ts';
import type { CardBackArt } from './backArt.ts';
import { BEND_GLSL, createCardGeometry } from './geometry.ts';

/** RGBA rows, top first (a PixelImage or a canvas ImageData). */
export interface FaceImage {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}

function patchBend(mat: THREE.Material, instanced: boolean, bendUniform?: { value: number }): void {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, r) => {
    prev?.call(mat, shader, r);
    if (!instanced && bendUniform) shader.uniforms['uBend'] = bendUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${instanced ? 'attribute float aBend;' : 'uniform float uBend;'}\n${BEND_GLSL}`)
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>\n objectNormal = spadeBendNormal(objectNormal, position, ${instanced ? 'aBend' : 'uBend'});`,
      )
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed = spadeBend(transformed, ${instanced ? 'aBend' : 'uBend'});`);
  };
  mat.customProgramCacheKey = () => (instanced ? 'card-bend-inst' : 'card-bend-uni') + mat.type;
}

/** Face-and-back texture settings: linear mipmaps when minified, nearest when magnified. */
function cardTextureFilters(t: THREE.Texture): void {
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.flipY = false;
}

/** An image's rows bottom-up (UV v = 0 at the bottom), into `dst` at `offset`. */
function copyRowsUp(img: FaceImage, dst: Uint8Array, offset = 0): void {
  const row = img.width * 4;
  for (let y = 0; y < img.height; y++) dst.set(img.data.subarray((img.height - 1 - y) * row, (img.height - y) * row), offset + y * row);
}

const asFace = (img: PixelImage): FaceImage => ({ width: img.w, height: img.h, data: img.data });

function dataTexture(img: FaceImage, srgb: boolean): THREE.DataTexture {
  const data = new Uint8Array(img.width * img.height * 4);
  copyRowsUp(img, data);
  const t = new THREE.DataTexture(data, img.width, img.height, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  cardTextureFilters(t);
  t.needsUpdate = true;
  return t;
}

/** The back's material maps from its pixel art: occlusion-roughness-metalness, an emboss normal and a thickness noise. */
function backMaps(art: CardBackArt): { color: THREE.DataTexture; orm: THREE.DataTexture; normal: THREE.DataTexture; thickness: THREE.DataTexture } {
  const { color, foil } = art;
  const W = color.w;
  const H = color.h;
  const mask = (x: number, y: number): number => {
    const c = foil.get(Math.min(W - 1, Math.max(0, x)), Math.min(H - 1, Math.max(0, y)));
    return (c & 255) === 255 ? ((c >>> 24) & 255) / 255 : 0;
  };
  const orm = new Uint8Array(W * H * 4);
  const nrm = new Uint8Array(W * H * 4);
  const thk = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = ((H - 1 - y) * W + x) * 4;
      const m = mask(x, y);
      orm[i] = 255;
      orm[i + 1] = Math.round((0.78 - 0.5 * m) * 255); // roughness: foil 0.28, paper 0.78
      orm[i + 2] = Math.round((0.08 + 0.92 * m) * 255); // metalness, which also marks the foil for the glitter
      orm[i + 3] = 255;
      // Sobel emboss: the foil stands up from the paper.
      const gx = mask(x + 1, y - 1) + 2 * mask(x + 1, y) + mask(x + 1, y + 1) - mask(x - 1, y - 1) - 2 * mask(x - 1, y) - mask(x - 1, y + 1);
      const gy = mask(x - 1, y + 1) + 2 * mask(x, y + 1) + mask(x + 1, y + 1) - mask(x - 1, y - 1) - 2 * mask(x, y - 1) - mask(x + 1, y - 1);
      const nx = -gx * 0.35;
      const ny = gy * 0.35;
      const len = Math.hypot(nx, ny, 1);
      nrm[i] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      nrm[i + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      nrm[i + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      nrm[i + 3] = 255;
      const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const v = Math.round((0.35 + 0.3 * (h - Math.floor(h))) * 255);
      thk[i] = thk[i + 1] = thk[i + 2] = v;
      thk[i + 3] = 255;
    }
  }
  const tex = (d: Uint8Array): THREE.DataTexture => {
    const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.colorSpace = THREE.NoColorSpace;
    cardTextureFilters(t);
    t.needsUpdate = true;
    return t;
  };
  return { color: dataTexture(asFace(color), true), orm: tex(orm), normal: tex(nrm), thickness: tex(thk) };
}

/** The foil back: physical material + iridescence + emboss + view-dependent glitter on foil texels (the demo's). */
export function createBackMaterial(art: CardBackArt, instanced = true, uni?: { value: number }): THREE.MeshPhysicalMaterial {
  const maps = backMaps(art);
  const mat = new THREE.MeshPhysicalMaterial({
    map: maps.color,
    roughness: 1,
    metalness: 1,
    roughnessMap: maps.orm,
    metalnessMap: maps.orm,
    normalMap: maps.normal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    iridescence: 1,
    iridescenceIOR: 1.3,
    iridescenceThicknessMinimum: 100,
    iridescenceThicknessMaximum: 400,
    iridescenceThicknessMap: maps.thickness,
    envMapIntensity: 0.9,
    clearcoat: 0.25,
    clearcoatRoughness: 0.35,
  });
  patchBend(mat, instanced, uni);
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, r) => {
    prev.call(mat, shader, r);
    // Glitter: sparse hashed sparkles on single foil texels that twinkle with the view angle.
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        float spadeHash(vec3 p){ p = fract(p*0.3183099+vec3(0.1,0.2,0.3)); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        #ifdef USE_METALNESSMAP
          float foilMask = texture2D(metalnessMap, vMetalnessMapUv).b;
          vec3 vdir = normalize(vViewPosition);
          float sparkle = spadeHash(vec3(floor(vMetalnessMapUv * vec2(${FACE_W}.0, ${FACE_H}.0)), floor(dot(vdir, vec3(7.0,11.0,13.0))*3.0)));
          totalEmissiveRadiance += vec3(1.0,0.85,0.55) * step(0.992, sparkle) * step(0.5, foilMask) * 2.5;
        #endif`,
      );
  };
  return mat;
}

/** Card edges are wax-white paper stock. */
export function createEdgeMaterial(instanced = true, uni?: { value: number }): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(TABLE_COLORS.candle.wax), roughness: 0.75, metalness: 0 });
  patchBend(mat, instanced, uni);
  return mat;
}

/** Face material sampling a texture-array layer per instance. */
function createArrayFaceMaterial(faceArray: THREE.DataArrayTexture): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0 });
  patchBend(mat, true);
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, r) => {
    prev.call(mat, shader, r);
    shader.uniforms['faceArray'] = { value: faceArray };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aLayer;\nvarying float vLayer;\nvarying vec2 vCardUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLayer = aLayer;\nvCardUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nprecision highp sampler2DArray;\nuniform sampler2DArray faceArray;\nvarying float vLayer;\nvarying vec2 vCardUv;',
      )
      .replace('#include <map_fragment>', 'diffuseColor *= texture(faceArray, vec3(vCardUv, floor(vLayer + 0.5)));');
  };
  mat.customProgramCacheKey = () => 'card-face-array';
  return mat;
}

export class DeckMesh {
  readonly mesh: THREE.InstancedMesh;
  readonly faceArray: THREE.DataArrayTexture;
  private readonly bendAttr: THREE.InstancedBufferAttribute;
  private readonly layerAttr: THREE.InstancedBufferAttribute;
  private readonly _m = new THREE.Matrix4();
  private readonly _s = new THREE.Vector3(1, 1, 1);
  readonly backMaterial: THREE.MeshPhysicalMaterial;

  constructor(readonly count: number, back: CardBackArt) {
    const geo = createCardGeometry();
    this.bendAttr = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
    this.bendAttr.setUsage(THREE.DynamicDrawUsage);
    this.layerAttr = new THREE.InstancedBufferAttribute(new Float32Array(count).map((_, i) => i), 1);
    geo.setAttribute('aBend', this.bendAttr);
    geo.setAttribute('aLayer', this.layerAttr);
    const data = new Uint8Array(FACE_W * FACE_H * 4 * count);
    this.faceArray = new THREE.DataArrayTexture(data, FACE_W, FACE_H, count);
    this.faceArray.colorSpace = THREE.SRGBColorSpace;
    cardTextureFilters(this.faceArray);
    this.faceArray.needsUpdate = true;
    this.backMaterial = createBackMaterial(back, true);
    this.mesh = new THREE.InstancedMesh(geo, [this.backMaterial, createArrayFaceMaterial(this.faceArray), createEdgeMaterial(true)], count);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
  }

  setInstance(i: number, p: THREE.Vector3, q: THREE.Quaternion, bend: number, visible = true): void {
    this._s.setScalar(visible ? 1 : 0);
    this._m.compose(p, q, this._s);
    this.mesh.setMatrixAt(i, this._m);
    this.bendAttr.array[i] = bend;
  }

  commit(): void {
    this.mesh.instanceMatrix.needsUpdate = true;
    this.bendAttr.needsUpdate = true;
  }

  /** Paints a 126×176 face into layer i. */
  paintLayer(i: number, face: FaceImage): void {
    if (face.width !== FACE_W || face.height !== FACE_H) throw new Error(`a face is ${FACE_W}×${FACE_H}, got ${face.width}×${face.height}`);
    copyRowsUp(face, this.faceArray.image.data as unknown as Uint8Array, i * FACE_W * FACE_H * 4);
    this.faceArray.addLayerUpdate(i);
    this.faceArray.needsUpdate = true;
  }
}

/** How much of the drawn card's face is self-lit (presentation: the face reads in its own colours). */
const ACTIVE_FACE_GLOW = 0.32;

/** The holo sweep's band (DESIGN_BIBLE §4.5): up to this many colours. */
const HOLO_MAX_COLORS = 6;

/** The holo reveal sweep (BIBLE §4.5): colours, band width in face px, angle. BAZAAR may restyle it later. */
export interface HoloFx {
  readonly bandColors: readonly string[];
  readonly bandWidthPx: number;
  readonly angleDeg: number;
}

/** Extra fragment code for the drawn card's face (the portal, ARCHITECTURE §6). */
export interface FacePatch {
  uniforms: Record<string, THREE.IUniform>;
  /** Declarations, added after `#include <common>`. */
  decl: string;
  /** Code appended at the very end of `main()`; it may rewrite `gl_FragColor`. `vMapUv` is the face UV. */
  tail: string;
  /** Distinguishes the program in three's cache. */
  key: string;
}

/** The drawn card: the same geometry with its own face texture, which plays the holo sweep and becomes the portal. */
export class ActiveCardMesh {
  readonly mesh: THREE.Mesh;
  readonly bend = { value: 0 };
  readonly faceTexture: THREE.DataTexture;
  readonly faceMaterial: THREE.MeshStandardMaterial;
  readonly materials: THREE.Material[];
  /** The holo sweep's progress, 0 → 1; negative when not playing. `shimmer` keeps a faint glint on a holo face. */
  readonly holo = {
    t: { value: -1 },
    shimmer: { value: 0 },
    time: { value: 0 },
    colors: { value: Array.from({ length: HOLO_MAX_COLORS }, () => new THREE.Color()) },
    count: { value: 1 },
    width: { value: 18 },
    dir: { value: new THREE.Vector2(1, 1).normalize() },
  };

  constructor(back: CardBackArt) {
    const geo = createCardGeometry();
    this.faceTexture = new THREE.DataTexture(new Uint8Array(FACE_W * FACE_H * 4), FACE_W, FACE_H, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.faceTexture.colorSpace = THREE.SRGBColorSpace;
    cardTextureFilters(this.faceTexture);
    // The drawn card is read at about half its size: sample the nearest mip texel, so pips and indices stay crisp
    // instead of a bilinear smear.
    this.faceTexture.minFilter = THREE.NearestMipmapNearestFilter;
    this.faceMaterial = this.createFaceMaterial();
    this.materials = [createBackMaterial(back, false, this.bend), this.faceMaterial, createEdgeMaterial(false, this.bend)];
    this.mesh = new THREE.Mesh(geo, this.materials);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
  }

  /**
   * A face material for this card: its face texture, lit like the rest of the table, with the bend, the holo sweep
   * and the holo shimmer. `patch` appends code after lighting and fog: the portal uses it, so its art pixels match
   * this material exactly.
   */
  createFaceMaterial(patch?: FacePatch): THREE.MeshStandardMaterial {
    // A little of the face is self-lit, so the drawn card reads in its own colours under the candle light.
    const face = new THREE.MeshStandardMaterial({
      map: this.faceTexture, roughness: 0.6, metalness: 0,
      emissive: 0xffffff, emissiveMap: this.faceTexture, emissiveIntensity: ACTIVE_FACE_GLOW,
    });
    patchBend(face, false, this.bend);
    const prev = face.onBeforeCompile;
    face.onBeforeCompile = (shader, r) => {
      prev.call(face, shader, r);
      shader.uniforms['uHoloT'] = this.holo.t;
      shader.uniforms['uHoloShimmer'] = this.holo.shimmer;
      shader.uniforms['uHoloTime'] = this.holo.time;
      shader.uniforms['uHoloColors'] = this.holo.colors;
      shader.uniforms['uHoloCount'] = this.holo.count;
      shader.uniforms['uHoloWidth'] = this.holo.width;
      shader.uniforms['uHoloDir'] = this.holo.dir;
      if (patch) for (const [k, u] of Object.entries(patch.uniforms)) shader.uniforms[k] = u;
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uHoloT; uniform float uHoloShimmer; uniform float uHoloTime;
          uniform vec3 uHoloColors[${HOLO_MAX_COLORS}]; uniform float uHoloCount;
          uniform float uHoloWidth; uniform vec2 uHoloDir;
          vec3 holoBand(float k) {
            int idx = int(floor(clamp(k, 0.0, 0.999) * uHoloCount));
            vec3 band = uHoloColors[0];
            for (int i = 1; i < ${HOLO_MAX_COLORS}; i++) if (i == idx) band = uHoloColors[i];
            return band;
          }
          ${patch?.decl ?? ''}`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          {
            // Face pixels, so every step of the sweep and the shimmer is a whole texel.
            vec2 px = floor(vMapUv * vec2(${FACE_W}.0, ${FACE_H}.0)) + 0.5;
            float span = abs(uHoloDir.x) * ${FACE_W}.0 + abs(uHoloDir.y) * ${FACE_H}.0;
            float along = dot(px, uHoloDir) - (uHoloDir.x < 0.0 ? -${FACE_W}.0 * uHoloDir.x : 0.0) - (uHoloDir.y < 0.0 ? -${FACE_H}.0 * uHoloDir.y : 0.0);
            if (uHoloT >= 0.0) {
              // The reveal sweep: a band of the suit accents and gilt crosses the face corner to corner.
              float head = mix(-uHoloWidth, span + uHoloWidth, uHoloT);
              float k = (along - head) / uHoloWidth + 0.5;
              if (k >= 0.0 && k < 1.0) totalEmissiveRadiance += holoBand(k) * 1.6;
            }
            if (uHoloShimmer > 0.0) {
              // The shimmer: thin prismatic stripes drifting across a holo face, 1 texel wide, every 9 texels.
              float s = mod(along + uHoloTime * 14.0, 9.0);
              if (s < 1.0) totalEmissiveRadiance += holoBand(fract(along / span + uHoloTime * 0.05)) * 0.35 * uHoloShimmer;
            }
          }`,
        );
      if (patch) shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${patch.tail}`);
    };
    face.customProgramCacheKey = () => `card-face-active${patch ? `-${patch.key}` : ''}`;
    return face;
  }

  /** Shows a 126×176 face. */
  setFace(face: FaceImage): void {
    copyRowsUp(face, this.faceTexture.image.data as unknown as Uint8Array);
    this.faceTexture.needsUpdate = true;
  }

  /** Sets the sweep's look. */
  setHoloFx(fx: HoloFx): void {
    const n = Math.max(1, Math.min(HOLO_MAX_COLORS, fx.bandColors.length));
    for (let i = 0; i < HOLO_MAX_COLORS; i++) {
      const c = rgba(fx.bandColors[Math.min(i, n - 1)]!);
      this.holo.colors.value[i]!.setRGB(((c >>> 24) & 255) / 255, ((c >>> 16) & 255) / 255, ((c >>> 8) & 255) / 255, THREE.SRGBColorSpace);
    }
    this.holo.count.value = n;
    this.holo.width.value = fx.bandWidthPx;
    const a = (fx.angleDeg * Math.PI) / 180;
    this.holo.dir.value.set(Math.cos(a), Math.sin(a));
  }

  setFaceMaterial(mat: THREE.Material): void {
    this.materials[1] = mat;
    this.mesh.material = this.materials;
  }

  restoreFaceMaterial(): void {
    this.setFaceMaterial(this.faceMaterial);
  }
}
