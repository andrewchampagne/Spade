/**
 * The parlor (DESIGN_BIBLE §4.2; ARCHITECTURE §13: the demo's props.ts as v1 pixelated it, **without the Altar and
 * the Wardrobe**): a walnut table, midnight-blue velvet felt inside a gold trim, three brass-holder candles with
 * flickering lights, a starry window, the Dealer's faint silhouette (no dialogue) and dust motes.
 *
 * Pixel rendering (ARCHITECTURE §7.4): flames are pixel flipbooks drawn as screen-snapped 1:1 sprites at their
 * projected anchors, in HDR colour so the bloom catches them, each over an additive dithered halo; dust motes are
 * single pixels; the Dealer's eyes are 1:1 sprites that brighten for 1 s at a run's first draw.
 */
import * as THREE from 'three';
import { createNoise2D } from 'simplex-noise';
import { Rng } from '../core/rng.ts';
import { GRID_H, GRID_W } from '../core/scaler.ts';
import type { PixelImage } from './art/image.ts';
import { TABLE_COLORS } from './art/palette.ts';
import { dealerEyeImage, FLAME_FRAMES, FLAME_LOOP_S, flameFlipbook, haloImage } from './art/tableSprites.ts';

/** Table space in centimetres (SHUFFLE_SCENE §3; the Altar and Wardrobe spots are gone). */
export const LAYOUT = {
  deck: new THREE.Vector3(-9, 0, -1),
  discard: new THREE.Vector3(13, 0, -2),
  reveal: new THREE.Vector3(1.5, 0, 9.5),
};

/** The flame halos' additive strength. */
const HALO_GLOW = 0.12;
/** The flames' HDR level: the core just crosses the bloom threshold, so the pixel flame keeps its shape and colours. */
const FLAME_GLOW = 1.4;

/** DESIGN_BIBLE §4.2: how long the Dealer's eyes stay bright. */
export const DEALER_EYES_S = 1;

function dataTex(w: number, h: number, fill: (x: number, y: number, out: number[]) => void, srgb: boolean): THREE.DataTexture {
  const data = new Uint8Array(w * h * 4);
  const px = [0, 0, 0, 255];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      fill(x, y, px);
      data.set(px, (y * w + x) * 4);
    }
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** Walnut grain: simplex rings (the demo's). */
function woodTexture(rng: Rng): THREE.DataTexture {
  const noise = createNoise2D(() => rng.next());
  return dataTex(512, 512, (x, y, o) => {
    const n = noise(x / 180, y / 22) * 0.5 + noise(x / 40, y / 6) * 0.18;
    const ring = Math.sin((y / 512) * 60 + n * 6) * 0.5 + 0.5;
    const v = 0.55 + ring * 0.3 + noise(x / 7, y / 2) * 0.05;
    o[0] = 70 * v + 18;
    o[1] = 40 * v + 10;
    o[2] = 24 * v + 6;
  }, true);
}

function feltNormal(rng: Rng): THREE.DataTexture {
  return dataTex(256, 256, (_x, _y, o) => {
    o[0] = 128 + (rng.next() - 0.5) * 40;
    o[1] = 128 + (rng.next() - 0.5) * 40;
    o[2] = 255;
  }, false);
}

/** A nearest-filtered atlas of a PixelImage, rows bottom-up, raw sRGB bytes (the sprite shader decodes them). */
function atlasTexture(img: PixelImage): THREE.DataTexture {
  const data = new Uint8Array(img.w * img.h * 4);
  const row = img.w * 4;
  for (let y = 0; y < img.h; y++) data.set(img.data.subarray((img.h - 1 - y) * row, (img.h - y) * row), y * row);
  const t = new THREE.DataTexture(data, img.w, img.h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = THREE.NoColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

/** The table's render target in pixels (ARCHITECTURE §7.1: one 640×360 grid). */
const RES = { value: new THREE.Vector2(GRID_W, GRID_H) };

const SPRITE_VERT = /* glsl */ `
  uniform vec2 uRes; uniform vec2 uSize; uniform vec2 uPivot;
  varying vec2 vLocal;
  void main() {
    vec4 clip = projectionMatrix * modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    // The anchor's pixel on the grid, then whole-pixel corners: the sprite stays 1:1 and never shimmers.
    vec2 pix = floor((clip.xy / clip.w * 0.5 + 0.5) * uRes);
    vec2 corner = pix - uPivot + position.xy * uSize;
    vLocal = position.xy * uSize;
    gl_Position = vec4((corner / uRes * 2.0 - 1.0) * clip.w, clip.z, clip.w);
  }`;

const SPRITE_FRAG = /* glsl */ `
  uniform sampler2D uAtlas; uniform vec2 uSize; uniform float uFrame; uniform float uIntensity;
  varying vec2 vLocal;
  vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
  void main() {
    vec4 c = texelFetch(uAtlas, ivec2(floor(vLocal)) + ivec2(int(uFrame) * int(uSize.x), 0), 0);
    if (c.a < 0.5) discard;
    gl_FragColor = vec4(toLinear(c.rgb) * uIntensity, 1.0);
  }`;

const UNIT_QUAD = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0], 3));
  return g;
})();

interface PixelSprite {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
}

/** A screen-snapped 1:1 sprite of `frameW × frameH` frames from `atlas`, pivoted at `pivot` (px from bottom-left). */
function pixelSprite(atlas: PixelImage, frameW: number, frameH: number, pivot: [number, number], additive: boolean, intensity: number): PixelSprite {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uRes: RES,
      uSize: { value: new THREE.Vector2(frameW, frameH) },
      uPivot: { value: new THREE.Vector2(...pivot) },
      uAtlas: { value: atlasTexture(atlas) },
      uFrame: { value: 0 },
      uIntensity: { value: intensity },
    },
    vertexShader: SPRITE_VERT,
    fragmentShader: SPRITE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const mesh = new THREE.Mesh(UNIT_QUAD, material);
  mesh.frustumCulled = false;
  // Halos first, then the flames over them, so a flame keeps its pixel shape inside its glow.
  mesh.renderOrder = additive ? 9 : 11;
  return { mesh, material };
}

interface Candle {
  group: THREE.Group;
  light: THREE.PointLight;
  flame: PixelSprite;
  halo: PixelSprite;
  base: number;
  seed: number;
}

function makeCandle(rng: Rng, height: number, radius: number, lightIntensity: number, flamePx: [number, number]): Candle {
  const g = new THREE.Group();
  const C = TABLE_COLORS.candle;
  const side = new THREE.MeshStandardMaterial({ color: C.wax, roughness: 0.55, emissive: 0x5a2a0a, emissiveIntensity: 0.45 });
  // The top is a dim melted pool: lit from 2 cm away by its own flame, a wax-white cap blew out into a bloom ball.
  const pool = new THREE.MeshStandardMaterial({ color: new THREE.Color(C.wax).multiplyScalar(0.12), roughness: 1, emissive: 0x5a2a0a, emissiveIntensity: 0.3 });
  const wax = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.96, radius, height, 24, 1), [side, pool, side]);
  wax.position.y = height / 2;
  wax.castShadow = true;
  g.add(wax);
  const dripMat = new THREE.MeshStandardMaterial({ color: C.wax, roughness: 0.5 });
  for (let i = 0; i < 4; i++) {
    const a = rng.next() * Math.PI * 2;
    const len = height * (0.15 + rng.next() * 0.3);
    const d = new THREE.Mesh(new THREE.CapsuleGeometry(radius * 0.12, len, 4, 8), dripMat);
    d.position.set(Math.cos(a) * radius * 0.95, height - len / 2, Math.sin(a) * radius * 0.95);
    g.add(d);
  }
  const holder = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.9, radius * 2.3, 0.8, 32),
    new THREE.MeshStandardMaterial({ color: TABLE_COLORS.brass[1], metalness: 1, roughness: 0.32 }),
  );
  holder.position.y = 0.4;
  holder.castShadow = true;
  holder.receiveShadow = true;
  g.add(holder);
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 6), new THREE.MeshBasicMaterial({ color: 0x110805 }));
  wick.position.y = height + 0.3;
  g.add(wick);
  const [fw, fh] = flamePx;
  const flame = pixelSprite(flameFlipbook(fw, fh), fw, fh, [Math.floor(fw / 2), 0], false, FLAME_GLOW);
  const wickY = height + 0.45;
  flame.mesh.position.y = wickY;
  g.add(flame.mesh);
  const r = Math.round(fh * 0.9);
  const halo = pixelSprite(haloImage(r), r * 2 + 1, r * 2 + 1, [r, r - Math.round(fh * 0.5)], true, HALO_GLOW);
  halo.mesh.position.y = wickY;
  g.add(halo.mesh);
  const light = new THREE.PointLight(C.flame[1], lightIntensity, 0, 2);
  light.position.y = height + radius * 1.6;
  g.add(light);
  return { group: g, light, flame, halo, base: lightIntensity, seed: rng.next() * 100 };
}

function starWindow(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      void main(){
        vec2 uv = vUv;
        vec3 sky = mix(vec3(0.004,0.008,0.027), vec3(0.012,0.016,0.06), uv.y);
        // One star per grid pixel at most: stars live on the 640×360 grid, not the window's uv.
        vec2 g = floor(gl_FragCoord.xy);
        float s = h(g);
        float star = step(0.992, s) * (0.6 + 0.4 * sin(uTime * (1.0 + s * 3.0) + s * 40.0));
        vec2 mp = (uv - vec2(0.7, 0.78)) * vec2(1.0, 1.33);
        float moon = step(length(mp), 0.075) - step(length(mp - vec2(0.03, 0.02)), 0.075);
        vec3 col = sky + vec3(0.65,0.69,1.0) * star * 1.4 + vec3(1.0,0.96,0.85) * max(moon, 0.0) * 1.2;
        float mx = step(abs(uv.x - 0.5), 0.012);
        float my = step(abs(uv.y - 0.55), 0.01);
        float frame = max(max(mx, my), max(step(uv.x, 0.03) + step(0.97, uv.x), step(uv.y, 0.03) + step(0.97, uv.y)));
        col = mix(col, vec3(0.002,0.001,0.001), clamp(frame, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
}

interface Dealer {
  group: THREE.Group;
  eyes: PixelSprite[];
}

/** The Dealer (DESIGN_BIBLE §4.2): a faint silhouette at the far end with two dim eyes; no dialogue. */
function dealerSilhouette(): Dealer {
  const g = new THREE.Group();
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 320;
  const c = cv.getContext('2d')!;
  c.fillStyle = TABLE_COLORS.dealer.silhouette;
  c.beginPath();
  // A tall brimmed hat, a narrow head, wide shoulders (the demo's outline at half size).
  c.moveTo(88, 60);
  c.lineTo(95, 10);
  c.quadraticCurveTo(128, 2, 161, 10);
  c.lineTo(168, 60);
  c.quadraticCurveTo(210, 64, 215, 73);
  c.quadraticCurveTo(165, 75, 158, 76);
  c.quadraticCurveTo(163, 115, 150, 134);
  c.quadraticCurveTo(143, 145, 150, 150);
  c.bezierCurveTo(200, 160, 235, 190, 250, 320);
  c.lineTo(6, 320);
  c.bezierCurveTo(21, 190, 56, 160, 106, 150);
  c.quadraticCurveTo(113, 145, 106, 134);
  c.quadraticCurveTo(93, 115, 98, 76);
  c.quadraticCurveTo(91, 75, 41, 73);
  c.quadraticCurveTo(46, 64, 88, 60);
  c.closePath();
  c.fill();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const body = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1.25),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }),
  );
  body.scale.setScalar(96);
  g.add(body);
  const eyes: PixelSprite[] = [];
  for (const sx of [-1, 1]) {
    const e = pixelSprite(dealerEyeImage(), 5, 2, [2, 1], false, 0.55);
    e.mesh.position.set(sx * 4.6, 96 * 0.25 + 2, 0.5);
    g.add(e.mesh);
    eyes.push(e);
  }
  return { group: g, eyes };
}

/** About 380 drifting dust motes, single pixels in the candles' key light (SHUFFLE_SCENE §2). */
function dustMotes(rng: Rng, count = 380): THREE.Points {
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = rng.range(-70, 70);
    pos[i * 3 + 1] = rng.range(2, 60);
    pos[i * 3 + 2] = rng.range(-50, 40);
    seed[i] = rng.next();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uRes: RES, uColor: { value: new THREE.Color(TABLE_COLORS.candle.keyLight) } },
    vertexShader: /* glsl */ `
      attribute float aSeed; uniform float uTime; uniform vec2 uRes; varying float vA;
      void main(){
        vec3 p = position;
        float t = uTime * (0.08 + aSeed * 0.1);
        p.x += sin(t * 2.0 + aSeed * 30.0) * 6.0;
        p.y = mod(p.y + t * 4.0 + aSeed * 60.0, 58.0) + 2.0;
        p.z += cos(t * 1.7 + aSeed * 21.0) * 5.0;
        vec4 clip = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        // One grid pixel, at that pixel's centre.
        vec2 pix = floor((clip.xy / clip.w * 0.5 + 0.5) * uRes) + 0.5;
        gl_Position = vec4((pix / uRes * 2.0 - 1.0) * clip.w, clip.zw);
        gl_PointSize = 1.0;
        vA = 0.3 + 0.7 * fract(aSeed * 13.7 + uTime * 0.1);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; varying float vA;
      void main(){ gl_FragColor = vec4(uColor * vA * 0.9, 1.0); }`,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  return pts;
}

export interface Parlor {
  root: THREE.Group;
  dealer: THREE.Group;
  update(time: number, realDt: number): void;
  /** DESIGN_BIBLE §4.2: the eyes brighten for a second (a run's first draw and its end). */
  brightenEyes(): void;
  /** Eye glow for sequences: dim, lit (held), or hidden. */
  setEyes(state: 'dim' | 'lit' | 'gone'): void;
}

export function buildParlor(seed = 7, shadowSize = 2048): Parlor {
  const rng = new Rng(seed);
  const root = new THREE.Group();
  const noise = createNoise2D(() => rng.next());
  const T = TABLE_COLORS;

  const felt = new THREE.MeshPhysicalMaterial({
    color: T.felt.felt,
    roughness: 0.92,
    sheen: 1,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(T.felt.sheen),
    normalMap: feltNormal(rng),
    normalScale: new THREE.Vector2(0.25, 0.25),
  });
  felt.normalMap!.repeat.set(18, 12);
  const feltMesh = new THREE.Mesh(new THREE.PlaneGeometry(152, 102), felt);
  feltMesh.rotation.x = -Math.PI / 2;
  feltMesh.receiveShadow = true;
  root.add(feltMesh);
  const gold = new THREE.MeshStandardMaterial({ color: T.brass[1], metalness: 1, roughness: 0.28 });
  for (const [x, z, w, d] of [[0, -51.5, 154, 1], [0, 51.5, 154, 1], [-76.5, 0, 1, 104], [76.5, 0, 1, 104]] as [number, number, number, number][]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, d), gold);
    t.position.set(x, 0.25, z);
    root.add(t);
  }
  const wood = new THREE.MeshStandardMaterial({ map: woodTexture(rng), roughness: 0.42, metalness: 0.02 });
  for (const [x, z, w, d] of [[0, -58, 172, 12], [0, 58, 172, 12], [-83, 0, 12, 104], [83, 0, 12, 104]] as [number, number, number, number][]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(w, 3.2, d), wood);
    r.position.set(x, 0.6, z);
    r.castShadow = r.receiveShadow = true;
    root.add(r);
  }
  const apron = new THREE.Mesh(new THREE.BoxGeometry(178, 9, 128), wood);
  apron.position.y = -5.5;
  root.add(apron);

  const back = new THREE.Mesh(new THREE.PlaneGeometry(600, 300), new THREE.MeshStandardMaterial({ color: 0x1a0f0c, roughness: 0.95 }));
  back.position.set(0, 60, -190);
  root.add(back);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: 0x0c0706, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -80;
  root.add(floor);

  const win = starWindow();
  win.scale.set(90, 120, 1);
  win.position.set(0, 70, -188);
  root.add(win);
  const dealer = dealerSilhouette();
  dealer.group.position.set(0, 20, -125);
  root.add(dealer.group);

  // Flame sprite sizes (w × h px on the 640×360 grid) suit each candle's distance at the default camera.
  // The demo's third candle stood off-frame at (-44, 0, 6); with the Altar gone it moves in, shorter, to light the
  // left of the deck where the Altar stood (P2-T11 decision).
  const candles = [
    makeCandle(rng, 12, 1.5, 1300, [9, 19]),
    makeCandle(rng, 8, 1.3, 900, [7, 17]),
    makeCandle(rng, 10, 1.4, 850, [9, 19]),
  ];
  candles[0]!.group.position.set(-20, 0, -24);
  candles[1]!.group.position.set(19, 0, -27);
  candles[2]!.group.position.set(-27, 0, -9);
  for (const c of candles) root.add(c.group);

  const spot = new THREE.SpotLight(T.candle.keyLight, 7000, 0, 0.5, 0.75, 2);
  spot.position.set(-34, 70, 16);
  spot.target.position.set(0, 0, 0);
  spot.castShadow = true;
  spot.shadow.mapSize.set(shadowSize, shadowSize);
  spot.shadow.bias = -0.0004;
  spot.shadow.normalBias = 0.02;
  spot.shadow.camera.near = 20;
  spot.shadow.camera.far = 200;
  root.add(spot, spot.target);
  root.add(new THREE.HemisphereLight(T.fill.sky, T.fill.ground, 0.3));

  const motes = dustMotes(rng);
  root.add(motes);

  let eyesT = -1;
  let eyesHeld: 'dim' | 'lit' | 'gone' = 'dim';
  return {
    root,
    dealer: dealer.group,
    update(time: number, realDt: number) {
      for (const c of candles) {
        const n = noise(time * 3.1, c.seed) * 0.6 + noise(time * 11.0, c.seed + 9) * 0.25;
        c.light.intensity = c.base * (1 + n * 0.22);
        const frame = Math.floor(((time + c.seed) / FLAME_LOOP_S) * FLAME_FRAMES) % FLAME_FRAMES;
        c.flame.material.uniforms['uFrame']!.value = frame;
        c.flame.material.uniforms['uIntensity']!.value = FLAME_GLOW * (1 + n * 0.2);
        c.halo.material.uniforms['uIntensity']!.value = HALO_GLOW * (1 + n * 0.4);
      }
      spot.intensity = 7000 * (1 + noise(time * 2.3, 3) * 0.08);
      (win.material as THREE.ShaderMaterial).uniforms['uTime']!.value = time;
      (motes.material as THREE.ShaderMaterial).uniforms['uTime']!.value = time;
      // The eyes: dim, or a second of ember brightness bright enough to bloom, easing back.
      let glow = eyesHeld === 'lit' ? 3.15 : 0.55;
      if (eyesT >= 0) {
        eyesT += realDt;
        const k = eyesT < 0.15 ? eyesT / 0.15 : eyesT < DEALER_EYES_S ? 1 : Math.max(0, 1 - (eyesT - DEALER_EYES_S) / 0.4);
        glow = Math.max(glow, 0.55 + k * 2.6);
        if (eyesT > DEALER_EYES_S + 0.4) eyesT = -1;
      }
      for (const e of dealer.eyes) {
        e.mesh.visible = eyesHeld !== 'gone';
        e.material.uniforms['uIntensity']!.value = glow;
      }
    },
    brightenEyes() {
      eyesT = 0;
    },
    setEyes(state) {
      eyesHeld = state;
      dealer.group.visible = state !== 'gone';
    },
  };
}

/** PMREM environment of a code-built candle room, for the foil reflections (the demo's). */
export function buildCandleRoomEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05040a);
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(100, 60, 100), new THREE.MeshBasicMaterial({ color: 0x140c0a, side: THREE.BackSide })));
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 5, 2) });
  for (const [x, y, z, s] of [[-20, 10, -30, 2.5], [24, 8, -28, 2], [-36, 6, 14, 2.2], [10, 30, 20, 1.2]] as [number, number, number, number][]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(s, 16, 8), glow);
    m.position.set(x, y, z);
    scene.add(m);
  }
  const win = new THREE.Mesh(new THREE.PlaneGeometry(30, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.3, 0.8) }));
  win.position.set(0, 10, -49);
  scene.add(win);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(scene, 0.04);
  pm.dispose();
  return rt.texture;
}
