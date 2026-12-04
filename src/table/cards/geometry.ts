// Ported unchanged from the demo via v1 (ARCHITECTURE §13): the card mesh and its cylindrical bend shader.
import * as THREE from 'three';

/** Card dimensions in centimetres (SHUFFLE_SCENE §2). Rendered at the same doubled thickness as the physics cuboid. */
export const CARD_W = 6.3;
export const CARD_L = 8.8;
export const CARD_T = 0.06;
export const CARD_RADIUS = 0.45;

/** Geometry groups. Local frame: x = width, z = length, +y = BACK side, −y = FACE side. */
export const GROUP_BACK = 0;
export const GROUP_FACE = 1;
export const GROUP_EDGE = 2;

/**
 * A rounded-corner card with rows along its length so the vertex shader can bend it
 * cylindrically (2 columns × ≥12 rows, extra rows inside the corner radius).
 */
export function createCardGeometry(): THREE.BufferGeometry {
  const hw = CARD_W / 2;
  const hl = CARD_L / 2;
  const r = CARD_RADIUS;
  const ht = CARD_T / 2;

  // Row z-positions: 12 uniform segments + 5 extra rows inside each corner arc.
  const zs = new Set<number>();
  for (let i = 0; i <= 12; i++) zs.add(-hl + (CARD_L * i) / 12);
  for (let i = 0; i <= 5; i++) {
    const a = (Math.PI / 2) * (i / 5);
    zs.add(-hl + r - Math.cos(a) * r);
    zs.add(hl - r + Math.cos(a) * r);
  }
  const rows = [...zs].sort((a, b) => a - b);
  const halfWidthAt = (z: number): number => {
    const dz = Math.max(0, Math.abs(z) - (hl - r));
    if (dz <= 0) return hw;
    return hw - r + Math.sqrt(Math.max(0, r * r - dz * dz));
  };

  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const groups: Array<{ start: number; count: number; mat: number }> = [];

  const addFace = (side: 1 | -1, mat: number) => {
    const start = idx.length;
    const base = pos.length / 3;
    const cols = 2;
    for (const z of rows) {
      const w = halfWidthAt(z);
      for (let c = 0; c <= cols; c++) {
        const x = -w + (2 * w * c) / cols;
        pos.push(x, side * ht, z);
        nrm.push(0, side, 0);
        // BACK: u along +x. FACE seen from below is mirrored: u along −x so the art reads correctly.
        const u = side === 1 ? (x + hw) / CARD_W : 1 - (x + hw) / CARD_W;
        const v = 1 - (z + hl) / CARD_L;
        uv.push(u, v);
      }
    }
    const stride = cols + 1;
    for (let rI = 0; rI < rows.length - 1; rI++) {
      for (let c = 0; c < cols; c++) {
        const a = base + rI * stride + c;
        const b = a + 1;
        const d = a + stride;
        const e = d + 1;
        if (side === 1) idx.push(a, d, b, b, d, e);
        else idx.push(a, b, d, b, e, d);
      }
    }
    groups.push({ start, count: idx.length - start, mat });
  };

  addFace(1, GROUP_BACK);
  addFace(-1, GROUP_FACE);

  // Edge walls: walk the outline (right side top→bottom, bottom cap, left side, top cap).
  const start = idx.length;
  const outline: Array<[number, number]> = [];
  for (const z of rows) outline.push([halfWidthAt(z), z]);
  for (let i = rows.length - 1; i >= 0; i--) outline.push([-halfWidthAt(rows[i]!), rows[i]!]);
  for (let i = 0; i < outline.length; i++) {
    const [x0, z0] = outline[i]!;
    const [x1, z1] = outline[(i + 1) % outline.length]!;
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) continue;
    const nx = dz / len;
    const nz = -dx / len;
    const b = pos.length / 3;
    pos.push(x0, ht, z0, x1, ht, z1, x0, -ht, z0, x1, -ht, z1);
    for (let k = 0; k < 4; k++) nrm.push(nx, 0, nz);
    uv.push(0, 0, 1, 0, 0, 1, 1, 1);
    // outward-facing winding (verified: (b+1−b)×(b+2−b) points along +n)
    idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }
  groups.push({ start, count: idx.length - start, mat: GROUP_EDGE });

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  for (const gr of groups) g.addGroup(gr.start, gr.count, gr.mat);
  g.computeBoundingSphere();
  g.boundingSphere!.radius += 2; // bending can lift the ends
  return g;
}

/**
 * GLSL chunk: cylindrical bend along local z. `bend` is curvature (1/cm); positive lifts the ends
 * toward +y (back side). Applied to `transformed` and `objectNormal` before projection.
 */
export const BEND_GLSL = /* glsl */ `
  vec3 spadeBend(vec3 p, float k) {
    if (abs(k) < 1e-5) return p;
    float R = 1.0 / k;
    float phi = p.z * k;
    float d = R - p.y;
    return vec3(p.x, R - d * cos(phi), d * sin(phi));
  }
  vec3 spadeBendNormal(vec3 n, vec3 p, float k) {
    float phi = p.z * k;
    float c = cos(phi), s = sin(phi);
    // Rotation by -phi about x (matches d/dz of spadeBend).
    return vec3(n.x, n.y * c + n.z * s, -n.y * s + n.z * c);
  }
`;
