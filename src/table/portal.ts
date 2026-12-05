/**
 * The card → level portal (ARCHITECTURE §6, §13: v1's `portal.ts` with `diveEndPose`), re-targeted to the
 * screen-space window of the 640×360 grid: the drawn card's face samples the level target at `gl_FragCoord`, 1:1,
 * and writes alpha 0, so the table post passes those pixels through raw. Wherever the card covers the screen it
 * shows exactly the pixels the level will show after the switch. Ported and ready; P2-T12 wires the dive.
 *
 * The face art dissolves into the window over the first part of the dive as an ordered dither: each pixel turns
 * from art to window once `uMix` passes its 4×4 Bayer threshold. An art pixel is shaded exactly as the card's own
 * face material shades it (the portal is that material plus a tail), so nothing pops when the material is swapped
 * in. The early foil sheen is a band of warm light, stepped in whole face texels, during the dive's first half.
 */
import * as THREE from 'three';
import type { ActiveCardMesh, FacePatch } from './cards/deckMesh.ts';
import { CARD_L, CARD_T, CARD_W } from './cards/geometry.ts';
import { FACE_H, FACE_W } from './faces.ts';

/** The face dissolves into the window over this fraction of the dive's progress (the demo's). */
export const FACE_TO_WINDOW = 0.22;

/** How much of the card the end of the dive frames, per axis (the rest stays off-screen, so no felt shows). */
export const DIVE_END_FILL = 0.9;

/** The uniforms the director drives (`uMix`, `uSheen`). */
export interface PortalUniforms {
  /** The level target: display-ready sRGB bytes (NoColorSpace), W × H, or (W + 2) × (H + 2) with a margin. */
  uPortal: { value: THREE.Texture | null };
  uPortalMargin: { value: number };
  /** 0 = all face art, 1 = all window. */
  uMix: { value: number };
  /** The sheen's strength, 1 → 0 by the dive's midpoint. */
  uSheen: { value: number };
  /** The sheen band's position across the face, 0 → 1. */
  uSheenPos: { value: number };
}

const PORTAL_DECL = /* glsl */ `
  uniform sampler2D uPortal;
  uniform float uPortalMargin;
  uniform float uMix;
  uniform float uSheen;
  uniform float uSheenPos;
  float spadeBayer4(vec2 p) {
    ivec2 i = ivec2(mod(floor(p), 4.0));
    int b[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
    return (float(b[i.y * 4 + i.x]) + 0.5) / 16.0;
  }
`;

const PORTAL_TAIL = /* glsl */ `
  {
    float sheenK = 0.0;
    if (uSheen > 0.0) {
      vec2 tx = floor(vMapUv * vec2(${FACE_W}.0, ${FACE_H}.0));
      float along = (tx.x + tx.y) / ${FACE_W + FACE_H}.0;
      float head = mix(-0.12, 1.12, uSheenPos);
      sheenK = (abs(along - head) < 0.05 ? 1.0 : 0.0) * uSheen;
    }
    if (uMix >= 1.0 || uMix > spadeBayer4(gl_FragCoord.xy)) {
      ivec2 size = textureSize(uPortal, 0);
      ivec2 p = clamp(ivec2(floor(gl_FragCoord.xy)) + ivec2(int(uPortalMargin)), ivec2(0), size - 1);
      vec3 level = texelFetch(uPortal, p, 0).rgb;
      gl_FragColor = vec4(mix(level, vec3(1.0, 0.94, 0.82), 0.3 * sheenK), 0.0);
    } else {
      gl_FragColor = vec4(gl_FragColor.rgb + vec3(1.0, 0.92, 0.8) * 0.25 * sheenK, 1.0);
    }
  }
`;

/** The portal-ready face material for a drawn card, with its uniforms. Install it with `card.setFaceMaterial`. */
export interface PortalFace {
  material: THREE.MeshStandardMaterial;
  uniforms: PortalUniforms;
  /** Sets the dissolve and the sheen for dive progress `e` (eased, 0–1). */
  setProgress(e: number): void;
  setTarget(tex: THREE.Texture | null, margin?: 0 | 1): void;
  dispose(): void;
}

export function createPortalFace(card: ActiveCardMesh): PortalFace {
  const uniforms: PortalUniforms = {
    uPortal: { value: null },
    uPortalMargin: { value: 0 },
    uMix: { value: 0 },
    uSheen: { value: 0 },
    uSheenPos: { value: 0 },
  };
  const patch: FacePatch = { uniforms: uniforms as unknown as Record<string, THREE.IUniform>, decl: PORTAL_DECL, tail: PORTAL_TAIL, key: 'portal' };
  const material = card.createFaceMaterial(patch);
  return {
    material,
    uniforms,
    setProgress(e: number): void {
      // uMix = min(1, e / f); uSheen = max(0, 1 − 2e) (DEMO_FACTS §14).
      uniforms.uMix.value = Math.min(1, e / FACE_TO_WINDOW);
      uniforms.uSheen.value = Math.max(0, 1 - 2 * e);
      uniforms.uSheenPos.value = Math.min(1, 2 * e);
    },
    setTarget(tex: THREE.Texture | null, margin: 0 | 1 = 0): void {
      uniforms.uPortal.value = tex;
      uniforms.uPortalMargin.value = margin;
    },
    dispose(): void {
      material.dispose();
    },
  };
}

/** A camera pose for the director. */
export interface CamPose {
  p: THREE.Vector3;
  q: THREE.Quaternion;
  fov: number;
}

const _c = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _m = new THREE.Matrix4();
const LOOK_DOWN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

/**
 * Where the dive ends (DESIGN_BIBLE §4.2: FOV 40° → 20°): straight above the resting card, looking down with the level's up
 * (world −z) at the top of the screen, just close enough that the face fills the whole view with `DIVE_END_FILL` to
 * spare on its tighter axis. Then every screen pixel is a window pixel, so the switch to the level changes none.
 * `cardWorld` is the card's resting world matrix (face up, yawed 0° or 90°).
 */
export function diveEndPose(cardWorld: THREE.Matrix4, fovDeg: number, aspect: number, out: CamPose): CamPose {
  cardWorld.decompose(_c, _q, _s);
  // The card's half extents along world x and z (its yaw is a multiple of 90°).
  _m.makeRotationFromQuaternion(_q);
  const e = _m.elements;
  const hx = Math.abs(e[0]!) * (CARD_W / 2) + Math.abs(e[8]!) * (CARD_L / 2);
  const hz = Math.abs(e[2]!) * (CARD_W / 2) + Math.abs(e[10]!) * (CARD_L / 2);
  const tan = Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2);
  const h = Math.min((hx * DIVE_END_FILL) / (tan * aspect), (hz * DIVE_END_FILL) / tan);
  // The face is the card's upper surface (rendered at the card's full thickness).
  out.p.set(_c.x, _c.y + CARD_T / 2 + h, _c.z);
  out.q.copy(LOOK_DOWN);
  out.fov = fovDeg;
  return out;
}

/** The point the dive orbits and dollies around: the middle of the resting card's face. */
export function diveFocus(cardWorld: THREE.Matrix4, out: THREE.Vector3): THREE.Vector3 {
  cardWorld.decompose(_c, _q, _s);
  return out.set(_c.x, _c.y + CARD_T / 2, _c.z);
}
