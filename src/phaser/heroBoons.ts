/**
 * The hero boons in the level view (the user, 2026-12-11): Iris's wispy wind aura on the double jump ("like a
 * whistful, windy circular aura"), Atlas's huge crumbling void sphere, Athena's empowered strike (a gilt crown of
 * feathers while it waits; "a cool impact frame" when it lands) and Artemis's moonlit seeking arrows with the spectral
 * bow that looses them. Reads `sim.boons.state` and the weapon's `empower` only; one-shot effects are `vfx` events
 * registered here. Whole pixels throughout (nothing scaled or rotated); glows breathe slowly and nothing flickers.
 * Colours are the game's own: the wind the steel and cyan whites, Iris's prism four glints from the existing ramps,
 * Atlas the Void palette's `void` and `voidFire` ramps (`src/content/palettes.ts` VOID), Athena gilt, Artemis
 * moonlight (white, steel, the cyan's pale). View-only: Math.random is fine.
 *
 * Layers (`GodLayers`, shared with the god boons): the sphere, the arrows, the bow and the wisps on the front layer
 * (above the light layer), their halos on the additive one, the sphere's shadow and the crater's pool on the back
 * layer (on the floor, under Nil and the enemies).
 */
import type Phaser from 'phaser';
import { BOON } from '../sim/boons.ts';
import type { ArrowState, AtlasState, BoonsState, GustState } from '../sim/level/abilities.ts';
import type { WeaponState } from '../sim/level/combat.ts';
import { chips, motes, puff, RAMP, registerVfx } from './vfx.ts';
import { GOD_PAL, line, type GodLayers } from './godBoons.ts';

const TS = 16;
const P = GOD_PAL;
type G = Phaser.GameObjects.Graphics;

/** Iris: the wind's whites and pale cyan, hot → cool; her prism's glints (the game's pink, gold, cyan and lavender). */
const WIND = [0xffffff, 0xe8fffb, 0xdfe6f8, 0xa8fff0, 0x8f8aa8] as const;
const PRISM = [0xf2a0a8, 0xffd98a, 0xa8fff0, 0xe6b3ff] as const;
/** Atlas: the Void's ramp, deep → pale (VOID `void`), and its fire, hot → deep. */
const VOID = [0x050308, 0x120a1f, 0x241338, 0x3d1d5e, 0x6a2fa0, 0xa35cf0] as const;
const VOIDFIRE = [P.white, P.f2, P.f1, P.v4, P.v3] as const;
const STONE = [VOID[3], VOID[2], VOID[1]] as const;
/** Athena: gilt, pale → deep. */
const GILT = RAMP.gilt;
/** Artemis: moonlight, white → steel → the cloak's dark. */
const MOON = [0xffffff, 0xe8fffb, 0xdfe6f8, 0xa8fff0, 0x8f8aa8, 0x3e3a48] as const;

/** A cheap deterministic hash (shapes that hold still from frame to frame). */
const hash = (i: number, salt: number): number => (Math.imul(i + 1, 2654435761) ^ Math.imul(salt + 7, 40503)) >>> 0;
/** Quarter steps (fades in whole steps, never a smooth ramp on the pixel grid). */
const quarter = (v: number): number => Math.max(0, Math.min(1, Math.ceil(v * 4) / 4));

/** A whole-pixel disc at `alpha`. */
function soft(g: G, cx: number, cy: number, r: number, color: number, alpha: number): void {
  if (r < 0 || alpha <= 0) return;
  g.fillStyle(color, alpha);
  for (let dy = -r; dy <= r; dy++) {
    const h = Math.floor(Math.sqrt(r * r - dy * dy));
    g.fillRect(cx - h, cy + dy, 2 * h + 1, 1);
  }
}

/** A flat whole-pixel ellipse at `alpha` (pools and shadows on the floor). */
function flat(g: G, cx: number, cy: number, rx: number, ry: number, color: number, alpha: number): void {
  if (rx < 1 || alpha <= 0) return;
  g.fillStyle(color, alpha);
  for (let dy = -ry; dy <= ry; dy++) {
    const h = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy / (ry + 0.5)) ** 2)));
    g.fillRect(cx - h, cy + dy, 2 * h + 1, 1);
  }
}

// ---- Iris: three wisps spiral out from where he jumped, thick at the head and thinning to a hairline, each with a
// prism glint riding its head; two short ones turn the other way inside; a dotted ring marks the reach.
function wisp(g: G, cx: number, cy: number, R: number, head: number, span: number, fade: number, flatten: number): void {
  const n = Math.max(8, Math.round((R * span) / 1.4));
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const a = head - span * (1 - k);
    const rr = R * (0.7 + 0.3 * k);
    const x = cx + Math.round(Math.cos(a) * rr);
    const y = cy + Math.round(Math.sin(a) * rr * flatten);
    g.fillStyle(k > 0.85 ? WIND[0] : k > 0.6 ? WIND[1] : k > 0.35 ? WIND[2] : WIND[3], fade * (0.3 + 0.7 * k));
    const sz = k > 0.72 ? 2 : 1;
    g.fillRect(x, y, sz, sz);
  }
}

function drawGust(L: GodLayers, gu: GustState, reduced: boolean): void {
  const u = Math.min(1, gu.tick / BOON.iris.life);
  const fade = quarter(1 - u);
  if (fade <= 0) return;
  const e = 1 - (1 - u) ** 3;
  const R = gu.r * TS * (0.3 + 0.7 * e);
  const cx = Math.round(gu.x * TS);
  const cy = Math.round(gu.y * TS);
  const spin = (reduced ? 0.5 : 1) * u * 4.4;
  const seed = Math.round(gu.x * 7 + gu.y * 3);
  for (let w = 0; w < 3; w++) {
    const head = seed + w * ((Math.PI * 2) / 3) + spin;
    wisp(L.front, cx, cy, R, head, 1.9, fade, 0.86);
    const hx = cx + Math.round(Math.cos(head) * R);
    const hy = cy + Math.round(Math.sin(head) * R * 0.86);
    L.front.fillStyle(PRISM[(w + seed) % 4]!, fade).fillRect(hx - 1, hy, 3, 1).fillRect(hx, hy - 1, 1, 3);
  }
  for (let w = 0; w < 2; w++) wisp(L.front, cx, cy, R * 0.52, -seed + w * Math.PI - spin * 1.3, 1.5, fade * 0.8, 0.86);
  const N = Math.max(16, Math.round(R * 0.9));
  L.front.fillStyle(WIND[3], 0.3 * fade);
  for (let i = 0; i < N; i += 2) {
    const a = (i / N) * Math.PI * 2 - spin * 0.5;
    L.front.fillRect(cx + Math.round(Math.cos(a) * R * 1.05), cy + Math.round(Math.sin(a) * R * 0.9), 1, 1);
  }
  soft(L.glow, cx, cy, Math.round(R * 0.8), 0xa8fff0, 0.05 * fade);
}

// ---- Atlas: the cast (a sphere gathering high over the target), the fall and the crater.

/** A disc with a checkered fringe two pixels wide (the 16-bit dither between two tones). */
function ditherDisc(g: G, cx: number, cy: number, r: number, color: number, alpha: number): void {
  soft(g, cx, cy, r, color, alpha);
  g.fillStyle(color, alpha);
  for (let dy = -r - 2; dy <= r + 2; dy++) {
    const out = r + 2;
    const h0 = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
    const h1 = Math.floor(Math.sqrt(Math.max(0, out * out - dy * dy)));
    for (let x = -h1; x <= h1; x++) {
      if (Math.abs(dy) <= r && Math.abs(x) <= h0) continue;
      if (((x + dy + cx + cy) & 1) === 0) g.fillRect(cx + x, cy + dy, 1, 1);
    }
  }
}

/**
 * The sphere: void stone shaded from the top left (five tones, a dithered band between the two biggest), a ragged
 * crumbling rim, chunks that hang behind it as it falls, and glowing fissures of void fire across its face.
 */
function sphere(L: GodLayers, cx: number, cy: number, R: number, seed: number, t: number, form: number, falling: number): void {
  const f = L.front;
  const r = Math.max(2, Math.round(R * form));
  // A smoky halo, then the rim: per row its ends are bitten by the hash (stable for this sphere: it crumbles, never shimmers).
  ditherDisc(f, cx, cy, r + 1, VOID[1], 0.55);
  f.fillStyle(VOID[1], 1);
  for (let dy = -r; dy <= r; dy++) {
    const h = Math.sqrt(r * r - dy * dy);
    const bite = (hash(dy + 64, seed) % 7) - 3;
    const l = Math.round(h + (bite < -1 ? bite : 0) * 0.7);
    const rr = Math.round(h + (((hash(dy + 200, seed) % 7) - 3) < -1 ? -1.4 : 0));
    if (l + rr <= 0) continue;
    f.fillRect(cx - l, cy + dy, l + rr + 1, 1);
  }
  const s = (k: number): number => Math.round(r * k);
  soft(f, cx - s(0.06), cy - s(0.06), s(0.86), VOID[2], 1);
  ditherDisc(f, cx - s(0.16), cy - s(0.18), s(0.66), VOID[3], 1);
  soft(f, cx - s(0.28), cy - s(0.3), s(0.4), VOID[4], 1);
  soft(f, cx - s(0.36), cy - s(0.4), Math.max(1, s(0.15)), VOID[5], 1);
  f.fillStyle(P.f2, 1).fillRect(cx - s(0.42), cy - s(0.46), 2, 1);
  // Fissures: four jagged cracks from near the heart outward, void fire with a pale core; a soft glow round them.
  if (form > 0.5) {
    for (let j = 0; j < 4; j++) {
      let a = (j / 4) * Math.PI * 2 + ((hash(j, seed) % 100) / 100) * 1.2;
      let x = cx + Math.cos(a) * r * 0.14;
      let y = cy + Math.sin(a) * r * 0.14;
      const steps = 4 + (hash(j + 9, seed) % 3);
      for (let k = 0; k < steps; k++) {
        a += (((hash(j * 7 + k, seed) % 100) / 100) - 0.5) * 1.1;
        const len = (r * 0.72) / steps;
        const nx = x + Math.cos(a) * len;
        const ny = y + Math.sin(a) * len;
        f.fillStyle(k < steps / 2 ? P.f2 : P.f1, 1);
        line(f, x, y, nx, ny, 1);
        L.glow.fillStyle(P.f1, 0.16 + 0.06 * Math.sin(t * 2.2 + j));
        line(L.glow, x, y, nx, ny, 3);
        x = nx;
        y = ny;
      }
    }
  }
  // Chunks hang behind it as it falls (above it), drifting out and fading; at rest they circle slowly.
  for (let i = 0; i < 8; i++) {
    const h = hash(i, seed + 5);
    const a = -Math.PI / 2 + (((h % 100) / 100) - 0.5) * 2.6;
    const drift = ((t * (10 + (h % 9)) + (h % 17)) % 14) * (0.4 + falling);
    const x = cx + Math.round(Math.cos(a) * (r + 2 + drift * 0.5));
    const y = cy + Math.round(Math.sin(a) * (r + 2) - drift * falling * 1.2);
    f.fillStyle(STONE[i % 3]!, 1 - drift / 16);
    f.fillRect(x, y, i % 3 === 0 ? 2 : 1, 2);
  }
  // The dark's own glow: a wide violet halo (additive), breathing.
  soft(L.glow, cx, cy, Math.round(r * 1.3), P.v4, 0.07 + 0.02 * Math.sin(t * 1.7));
  soft(L.glow, cx, cy, Math.round(r * 0.95), P.f1, 0.04);
}

function drawAtlas(L: GodLayers, a: AtlasState, alpha: number, t: number, reduced: boolean): void {
  const A = BOON.atlas;
  const cx = Math.round(a.x * TS);
  const R = a.r * TS;
  const blastR = Math.round(a.blast * TS);
  const seed = Math.round(a.x * 13);
  if (a.phase === 'burst') {
    const u = Math.min(1, a.tick / A.crater);
    const fy = Math.round(Math.min(a.floor, a.y + a.r) * TS);
    const fade = quarter(1 - u);
    const rx = Math.round(blastR * (0.55 + 0.45 * Math.min(1, u * 5)));
    flat(L.back, cx, fy, rx, 5, VOID[2], 0.6 * fade);
    flat(L.back, cx, fy, Math.round(rx * 0.6), 3, VOID[4], 0.5 * fade);
    flat(L.glow, cx, fy - 1, Math.round(rx * 0.75), 4, P.f1, 0.16 * fade);
    // Void flames lick up out of the crater and sink as it cools.
    const T = reduced ? 0 : t;
    for (let i = 0; i < 9; i++) {
      const h = hash(i, seed);
      const x = cx + Math.round((((h % 100) / 100) * 2 - 1) * rx * 0.8);
      const tall = Math.round((6 + (h % 12) + 3 * Math.sin(T * 7 + i)) * (1 - u));
      for (let yy = 0; yy < tall; yy++) {
        const k = yy / Math.max(1, tall);
        L.front.fillStyle(k < 0.4 ? P.f1 : k < 0.8 ? P.v4 : P.f2, fade);
        L.front.fillRect(x + (k > 0.5 ? Math.round(Math.sin(T * 9 + i) * 1) : 0), fy - 1 - yy, k < 0.5 ? 2 : 1, 1);
      }
    }
    return;
  }
  const y = a.prevY + (a.y - a.prevY) * alpha;
  const cy = Math.round(y * TS);
  const fy = Math.round(a.floor * TS);
  const near = a.phase === 'cast' ? 0 : 1 - Math.max(0, Math.min(1, (a.floor - a.r - y) / A.height));
  // The mark: a dotted ellipse of the blast on the floor, turning; an inner one; a dotted drop line; a growing shadow.
  const spin = reduced ? 0 : t * 0.8;
  const N = 44;
  for (let i = 0; i < N; i++) {
    if (i % 2) continue;
    const ang = (i / N) * Math.PI * 2 + spin;
    L.glow.fillStyle(P.f1, 0.3 + 0.5 * near).fillRect(cx + Math.round(Math.cos(ang) * blastR), fy - 1 + Math.round(Math.sin(ang) * 4), 2, 1);
  }
  for (let i = 0; i < 20; i += 2) {
    const ang = (i / 20) * Math.PI * 2 - spin * 1.5;
    L.glow.fillStyle(P.f2, 0.25 + 0.5 * near).fillRect(cx + Math.round(Math.cos(ang) * R * 0.6), fy - 1 + Math.round(Math.sin(ang) * 2), 1, 1);
  }
  flat(L.back, cx, fy, Math.round(R * (0.4 + 0.6 * near)), 2 + Math.round(2 * near), VOID[1], 0.35 + 0.4 * near);
  for (let yy = cy + Math.round(R) + 6; yy < fy - 4; yy += 7) L.glow.fillStyle(P.v5, 0.18 + 0.3 * near).fillRect(cx, yy, 1, 3);
  if (a.phase === 'cast') {
    // Gathering: the sphere grows out of a turning ring of void.
    const k = Math.min(1, a.tick / A.cast);
    const form = Math.sqrt(k);
    const rr = Math.round(R * (1.5 - 0.5 * k));
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + (reduced ? 0 : t * 3);
      L.front.fillStyle(i % 3 ? P.f1 : P.f2, 0.5 + 0.5 * k).fillRect(cx + Math.round(Math.cos(ang) * rr), cy + Math.round(Math.sin(ang) * rr), 1, 1);
    }
    sphere(L, cx, cy, R, seed, t, form, 0);
    return;
  }
  // Falling: speed lines above it, longer as it gathers speed.
  const fall = Math.min(1, a.vy / 40);
  for (const [dx, k] of [[-0.62, 0.6], [-0.3, 0.9], [0, 1], [0.32, 0.85], [0.6, 0.55]] as const) {
    const lx = cx + Math.round(R * dx);
    const top = cy - Math.round(R * Math.sqrt(1 - dx * dx)) - 3;
    const len = Math.round((8 + 26 * fall) * k);
    L.front.fillStyle(VOID[5], 0.55 * fall).fillRect(lx, top - len, 1, len);
    L.front.fillStyle(P.f2, 0.7 * fall).fillRect(lx, top - Math.round(len * 0.4), 1, Math.round(len * 0.4));
  }
  sphere(L, cx, cy, R, seed, t, 1, fall);
}

// ---- Athena: while the strike waits, a crown of gilt feathers turns about him, motes rise, the spear's gleam stands
// over his head and his weapon hand glints; in its last 0.4 s it dims every other beat (a steady dim under reduced motion).
function drawAthena(L: GodLayers, e: NonNullable<WeaponState['empower']>, nilX: number, feet: number, facing: number, t: number, reduced: boolean): void {
  const f = L.front;
  const ending = e.left < 48;
  const A = ending ? (reduced ? 0.5 : Math.floor(t * 5) % 2 ? 0.45 : 1) : 1;
  const cx = nilX;
  const cy = feet - 17;
  const spin = reduced ? 0 : t * 1.5;
  for (let i = 0; i < 10; i++) {
    const a = spin + (i / 10) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const x = cx + ca * 15;
    const y = cy + sa * 19;
    // A feather four pixels long, laid along the ring and leaning out: a white tip, gilt down the quill.
    for (let j = 0; j < 4; j++) {
      const px = Math.round(x - sa * j * 0.95 + ca * j * 0.3);
      const py = Math.round(y + ca * j * 0.95 + sa * j * 0.3);
      f.fillStyle(j === 0 ? 0xffffff : GILT[Math.min(GILT.length - 1, j - 1)]!, A).fillRect(px, py, 1, 1);
    }
  }
  for (let i = 0; i < 7; i++) {
    const ph = (t * 0.8 + i / 7) % 1;
    const x = cx + ((hash(i, 3) % 23) - 11);
    const y = Math.round(feet - 3 - ph * 34);
    f.fillStyle(i % 2 ? GILT[0] : GILT[1], (1 - ph) * A).fillRect(x, y, 1, 1);
  }
  // The gleam: a four-point star over him that swells and settles slowly.
  const gy = feet - 40;
  const len = 3 + Math.round(1.5 + 1.5 * Math.sin(t * 3));
  f.fillStyle(0xffffff, A).fillRect(cx, gy, 1, 1);
  f.fillStyle(GILT[0], 0.9 * A).fillRect(cx - len, gy, 2 * len + 1, 1).fillRect(cx, gy - len, 1, 2 * len + 1);
  soft(L.glow, cx, gy, 5, 0xffe0a8, 0.12 * A);
  // The weapon hand glints (the next blow carries it): a small star breathing slowly.
  const hx = cx + facing * 7;
  const hy = feet - 11;
  const h = 1 + Math.round(1 + Math.sin(t * 4));
  f.fillStyle(0xffffff, A).fillRect(hx, hy, 1, 1);
  f.fillStyle(GILT[0], 0.85 * A).fillRect(hx - h, hy, 2 * h + 1, 1).fillRect(hx, hy - h, 1, 2 * h + 1);
  soft(L.glow, hx, hy, 4, 0xffe0a8, 0.16 * A);
}

// ---- Artemis: the spectral bow while she draws and the volley leaves it, and every arrow in flight.
function drawBow(L: GodLayers, s: BoonsState, nilX: number, feet: number, facing: number): void {
  const v = s.volley;
  if (s.artemisCast < 0 && !v) return;
  const ang = v ? v.base : facing > 0 ? 0 : Math.PI;
  const ux = Math.cos(ang);
  const uy = Math.sin(ang);
  // The pull: drawing to full through the cast, easing as the volley empties.
  const pull = s.artemisCast >= 0 ? 1 - s.artemisCast / BOON.artemis.cast : v ? v.left / v.n : 0;
  const gx = nilX + ux * 7;
  const gy = feet - 18 + uy * 7;
  const R = 11;
  const ox = gx - ux * R;
  const oy = gy - uy * R;
  const f = L.front;
  // The limbs: an arc bulging toward the aim, pale at the grip, cooling to the tips.
  for (let i = -14; i <= 14; i++) {
    const th = ang + (i / 14) * 1.15;
    f.fillStyle(Math.abs(i) < 5 ? MOON[0] : Math.abs(i) < 10 ? MOON[1] : MOON[3], 1);
    f.fillRect(Math.round(ox + Math.cos(th) * R), Math.round(oy + Math.sin(th) * R), 1, 1);
  }
  // The string, drawn back to the nock; an arrow nocked while it draws.
  const tip = (sgn: number): [number, number] => [ox + Math.cos(ang + sgn * 1.15) * R, oy + Math.sin(ang + sgn * 1.15) * R];
  const [ax, ay] = tip(-1);
  const [bx, by] = tip(1);
  const nx = (ax + bx) / 2 - ux * 5 * pull;
  const ny = (ay + by) / 2 - uy * 5 * pull;
  f.fillStyle(MOON[2], 0.75);
  line(f, ax, ay, nx, ny, 1);
  line(f, bx, by, nx, ny, 1);
  if (pull > 0.2) {
    f.fillStyle(MOON[1], 1);
    line(f, nx, ny, gx + ux * 4, gy + uy * 4, 1);
    f.fillStyle(MOON[0], 1).fillRect(Math.round(gx + ux * 5), Math.round(gy + uy * 5), 1, 1);
  }
  soft(L.glow, Math.round(gx), Math.round(gy), 9, 0xa8fff0, 0.07);
}

function drawArrow(L: GodLayers, a: ArrowState, alpha: number): void {
  const fade = a.idle > 0 ? quarter(1 - a.idle / BOON.artemis.life) : 1;
  if (fade <= 0) return;
  const f = L.front;
  const x = Math.round((a.prevX + (a.x - a.prevX) * alpha) * TS);
  const y = Math.round((a.prevY + (a.y - a.prevY) * alpha) * TS);
  // The trail: moonlight thinning and cooling behind it.
  const n = a.trail.length / 2;
  for (let i = 1; i < n; i++) {
    const k = i / Math.max(1, n - 1);
    f.fillStyle(MOON[k > 0.75 ? 1 : k > 0.5 ? 2 : k > 0.25 ? 4 : 5]!, (0.15 + 0.55 * k) * fade);
    line(f, a.trail[(i - 1) * 2]! * TS, a.trail[(i - 1) * 2 + 1]! * TS, a.trail[i * 2]! * TS, a.trail[i * 2 + 1]! * TS, 1);
  }
  const sp = Math.hypot(a.vx, a.vy) || 1;
  const ux = a.vx / sp;
  const uy = a.vy / sp;
  // The shaft, the head (with its barbs) and the fletching.
  f.fillStyle(MOON[2], fade);
  line(f, x - ux * 7, y - uy * 7, x - ux, y - uy, 1);
  f.fillStyle(MOON[0], fade).fillRect(x, y, 1, 1);
  f.fillRect(Math.round(x - ux * 2 - uy * 1.4), Math.round(y - uy * 2 + ux * 1.4), 1, 1);
  f.fillRect(Math.round(x - ux * 2 + uy * 1.4), Math.round(y - uy * 2 - ux * 1.4), 1, 1);
  f.fillStyle(MOON[3], fade);
  f.fillRect(Math.round(x - ux * 7 - uy * 1.5), Math.round(y - uy * 7 + ux * 1.5), 1, 1);
  f.fillRect(Math.round(x - ux * 7 + uy * 1.5), Math.round(y - uy * 7 - ux * 1.5), 1, 1);
  soft(L.glow, x, y, 3, 0xa8fff0, 0.13 * fade);
}

/**
 * Draws every hero boon for this frame (px; `t` seconds; `alpha` the sim's interpolation, 1 in hit-stop). The caller
 * clears the layers first (the god boons share them).
 */
export function drawHeroBoons(
  L: GodLayers, s: BoonsState, empower: WeaponState['empower'], nilX: number, feet: number, facing: number, alpha: number, t: number, reduced: boolean,
): void {
  if (s.atlas) drawAtlas(L, s.atlas, alpha, t, reduced);
  for (const gu of s.gusts) drawGust(L, gu, reduced);
  if (empower) drawAthena(L, empower, nilX, feet, facing, t, reduced);
  drawBow(L, s, nilX, feet, facing);
  for (const a of s.arrows) drawArrow(L, a, alpha);
}

// ---- One-shot effects (sim `vfx` events, x/y in px here).

// Iris: the double jump's burst (`dir` carries the aura's radius in tiles) and what it shoves.
registerVfx('boon.iris.aura', (fx, x, y, dir) => {
  const R = Math.max(16, dir * TS);
  fx.ring(x, y, 4, R, 0xe8fffb, 0.2);
  fx.burst(x, y, { n: 16, ramp: WIND, speed: [R * 2.4, R * 3.8], life: [0.12, 0.26], drag: 5, streak: 0.024, glow: 1 });
  fx.burst(x, y, { n: 6, colors: PRISM, speed: [R * 1.2, R * 2], life: [0.25, 0.45], drag: 4, glow: 1, shape: 'mote' });
  for (const s of [-1, 1]) puff(fx, x + s * 8, y + 14, s * 40, -4, 2, 6, 0.35);
  fx.light(x, y, R * 1.4, 0xdfe6f8, 0.25);
  fx.juice.rumble(0.08, 0.35, 80);
});
registerVfx('boon.iris.hit', (fx, x, y, dir) => {
  fx.star(x, y, 4, 0xffffff, 0.08);
  fx.burst(x, y, { n: 8, ramp: WIND, speed: [60, 150], angle: dir > 0 ? 0 : Math.PI, spread: 1.4, life: [0.1, 0.24], drag: 4, streak: 0.02, glow: 1 });
  fx.juice.rumble(0.12, 0.3, 40);
});

// Atlas: the cast, the mark (`dir` the blast's radius), the sphere forming (`dir` its radius), crumbling as it falls,
// what the burst strikes and the burst itself (`dir` the blast's radius).
registerVfx('boon.atlas.cast', (fx, x, y, dir) => {
  fx.burst(x + dir * 4, y - 22, { n: 14, ramp: VOIDFIRE, speed: [70, 170], angle: -Math.PI / 2, spread: 0.45, life: [0.25, 0.5], drag: 2, streak: 0.022, glow: 1 });
  fx.ring(x + dir * 4, y - 22, 16, 3, P.f1, 0.25, 2);
  fx.light(x, y - 16, 50, 0xb04cff, 0.35);
  fx.juice.rumble(0.15, 0.3, 160);
});
registerVfx('boon.atlas.mark', (fx, x, y, dir) => {
  const R = dir * TS;
  for (let i = -2; i <= 2; i++) fx.burst(x + (i / 2) * R * 0.8, y - 1, { n: 2, ramp: VOIDFIRE, cool: 0.5, speed: [8, 26], angle: -Math.PI / 2, spread: 0.5, life: [0.5, 0.9], g: -30, glow: 1, shape: 'mote', jitter: 6 });
  fx.juice.rumble(0.08, 0.15, 220);
});
registerVfx('boon.atlas.form', (fx, x, y, dir) => {
  const R = Math.max(16, dir * TS);
  fx.ring(x, y, R * 2, R, P.v5, 0.3, 2);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const d = R * 2;
    fx.burst(x + Math.cos(a) * d, y + Math.sin(a) * d, { n: 1, ramp: VOIDFIRE, speed: [d * 2.7, d * 3.1], angle: a + Math.PI, spread: 0.08, life: [0.28, 0.34], drag: 0.5, glow: 1, streak: 0.02 });
  }
  fx.star(x, y, 10, P.f2, 0.15);
  fx.light(x, y, R * 3, 0xb04cff, 0.5);
  fx.juice.rumble(0.35, 0.25, 260);
});
registerVfx('boon.atlas.crumble', (fx, x, y, dir) => {
  const R = Math.max(16, dir * TS);
  const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
  const px = x + Math.cos(a) * R * 0.92;
  const py = y + Math.sin(a) * R * 0.92;
  chips(fx, px, py, 2, STONE, 0.45, a, 0.8, false);
  fx.burst(px, py, { n: 3, ramp: VOIDFIRE, cool: 0.4, speed: [10, 40], angle: -Math.PI / 2, spread: 1, life: [0.25, 0.5], g: -60, glow: 1, shape: 'mote' });
});
registerVfx('boon.atlas.hit', (fx, x, y, dir) => {
  fx.star(x, y, 7, P.f2, 0.12);
  fx.burst(x, y, { n: 14, ramp: VOIDFIRE, speed: [80, 220], angle: dir > 0 ? 0 : Math.PI, spread: 1.8, life: [0.15, 0.4], drag: 4, streak: 0.02, glow: 1 });
  fx.light(x, y, 40, 0xb04cff, 0.35);
});
registerVfx('boon.atlas.impact', (fx, x, y, dir) => {
  const R = Math.max(32, dir * TS);
  fx.shock(x, y - 10, R * 1.6, P.f1, 0.55, 320);
  fx.ring(x, y - 10, 8, R * 1.4, P.f2, 0.4, 2);
  fx.ring(x, y - 10, 6, R, P.white, 0.25);
  fx.lines(x, y - 10, 22, R * 0.4, R * 1.7, P.f2, 0.32, -Math.PI / 2, Math.PI);
  fx.star(x, y - 14, 14, P.white, 0.2);
  fx.burst(x, y - 8, { n: 70, ramp: VOIDFIRE, speed: [100, 360], angle: -Math.PI / 2, spread: Math.PI * 0.75, life: [0.35, 0.9], g: 260, drag: 1.4, streak: 0.022, glow: 1, bounce: 0.3 });
  chips(fx, x, y - 4, 16, STONE, 1.6, -Math.PI / 2, Math.PI * 0.9, false);
  chips(fx, x, y - 2, 10, fx.ground, 1.3);
  for (const s of [-1, 1]) {
    puff(fx, x + s * R * 0.4, y - 3, s * 70, -10, 3, 10, 0.7);
    puff(fx, x + s * R * 0.8, y - 2, s * 40, -6, 2, 8, 0.6);
  }
  motes(fx, x, y - 6, 14, VOIDFIRE, 40, R * 0.6);
  fx.light(x, y - 16, R * 3.2, 0xb04cff, 1);
  fx.juice.split(3, 0.4);
  fx.juice.kick(0, 5);
  fx.juice.rumble(1, 0.8, 700);
});

// Athena: the cast, the strike landing (the impact frame: a held two-tone frame in gilt and night; `dir` Nil's
// facing) and the charge fading unspent.
registerVfx('boon.athena.cast', (fx, x, y) => {
  fx.ring(x, y - 16, 30, 6, 0xf0d38a, 0.32, 2);
  fx.ring(x, y - 16, 22, 4, 0xfff4c8, 0.25);
  fx.burst(x, y - 16, { n: 18, ramp: GILT, speed: [20, 70], angle: -Math.PI / 2, spread: 1.6, life: [0.4, 0.8], g: -50, drag: 2, glow: 1, shape: 'mote', jitter: 10 });
  fx.star(x, y - 38, 7, 0xffffff, 0.16);
  fx.light(x, y - 16, 60, 0xffe0a8, 0.45);
  fx.juice.rumble(0.3, 0.5, 160);
});
registerVfx('boon.athena.impact', (fx, x, y, dir) => {
  fx.juice.impact(3, { mix: 0.66, ink: 0x120a1f, paper: 0xfff4c8 });
  fx.star(x, y, 16, 0xffffff, 0.22);
  fx.star(x, y, 9, 0xf0d38a, 0.3);
  fx.shock(x, y, 90, 0xf0d38a, 0.55, 300);
  fx.ring(x, y, 4, 54, 0xfff4c8, 0.3, 2);
  fx.ring(x, y, 2, 30, 0xffffff, 0.18);
  fx.lines(x, y, 26, 14, 120, 0xfff4c8, 0.3);
  fx.gash(x, y, dir > 0 ? -0.35 : Math.PI + 0.35, 56, 0xfff4c8, 0.16);
  fx.burst(x, y, { n: 36, ramp: RAMP.heat, speed: [120, 340], angle: dir > 0 ? 0 : Math.PI, spread: 1.5, life: [0.2, 0.5], drag: 3, streak: 0.024, glow: 1 });
  fx.burst(x, y, { n: 18, ramp: GILT, speed: [40, 140], life: [0.4, 0.8], g: 220, drag: 1.5, glow: 1, bounce: 0.35, sizes: [[2, 1], [1, 2], [1, 1]] });
  fx.light(x, y, 130, 0xffe0a8, 0.85);
  fx.juice.split(2, 0.3);
  fx.juice.kick(dir * 4, 1);
  fx.juice.rumble(1, 0.9, 380);
});
registerVfx('boon.athena.fade', (fx, x, y) => {
  fx.ring(x, y - 4, 20, 6, 0xc9a352, 0.25);
  fx.burst(x, y - 8, { n: 10, ramp: GILT, cool: 0.4, speed: [8, 24], life: [0.4, 0.7], g: 50, glow: 1, jitter: 10 });
});

// Artemis: the draw, the volley leaving the bow, an arrow striking home, and one that found nothing fading.
registerVfx('boon.artemis.draw', (fx, x, y, dir) => {
  fx.burst(x + dir * 8, y - 2, { n: 10, ramp: MOON, speed: [10, 40], life: [0.25, 0.45], drag: 3, glow: 1, shape: 'mote', jitter: 8 });
  fx.light(x + dir * 6, y, 40, 0xdfe6f8, 0.3);
  fx.juice.rumble(0.05, 0.25, 90);
});
registerVfx('boon.artemis.loose', (fx, x, y, dir) => {
  fx.ring(x + dir * 6, y, 3, 22, 0xe8fffb, 0.22);
  fx.burst(x + dir * 6, y, { n: 12, ramp: MOON, speed: [60, 180], angle: dir > 0 ? 0 : Math.PI, spread: 1.6, life: [0.1, 0.25], drag: 5, streak: 0.02, glow: 1 });
  fx.juice.rumble(0.2, 0.45, 120);
});
registerVfx('boon.artemis.hit', (fx, x, y, dir) => {
  fx.star(x, y, 5, 0xffffff, 0.08);
  fx.burst(x, y, { n: 7, ramp: MOON, speed: [40, 140], angle: dir > 0 ? 0 : Math.PI, spread: 1.8, life: [0.1, 0.26], drag: 4, streak: 0.016, glow: 1 });
  fx.light(x, y, 24, 0xdfe6f8, 0.25);
  fx.juice.rumble(0.1, 0.35, 35);
});
registerVfx('boon.artemis.fade', (fx, x, y) => {
  fx.burst(x, y, { n: 6, ramp: MOON, cool: 0.4, speed: [6, 20], life: [0.3, 0.6], g: -20, glow: 1, shape: 'mote' });
});
