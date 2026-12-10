/**
 * The 8–10 chambers (♣ ♠ ♦): the Jacks' trial rooms' look on a walled number level. The user (2026-12-10): "i really
 * like the trial chambers and the art style and level making (and the platforms). can you incorporate those type of
 * levels in the higher numbers (8-10) so that they arent as open like that, but they use a lot of those themes."
 *
 * The suit's trial sky (`sky.view.ts`: the great light, the far floating ruins, the sea, the cloud strips) shows through
 * every ':' cell. Every solid cell is carved ashlar in the trial's stone, darker the deeper into the mass; every floor
 * wears the trial floor's lit lip and a band of runes; the inner wall behind '.' cells is dark coursed stone; every
 * one-way run is a floating rune slab; `rune-pillar` props stand on the floors; secret '%' walls are cracked stone that
 * goes when they break. Live: the great light's rays, the suit's motes and wind, a summoning circle under every spawn
 * of every locked arena, its floor glowing and its gates burning with runes while shut; the runes flare when a lock
 * starts and blaze once the way is open. Everything here is backdrop and light; the sim is only read.
 */
import Phaser from 'phaser';
import type { BuiltLevel } from '../../../sim/level/build.ts';
import { T } from '../../../sim/platformer/tilemap.ts';
import { CHAMBER_PILLAR } from '../chamberSpec.ts';
import { COURT_FX } from './fx.view.ts';
import { bayer, Pix } from './paint.view.ts';
import type { RoomBuilder, RoomEnv } from './room.view.ts';
import { addCircles, addMotes, addSky, addSkyLights, arenaRuns, paintPillar, paintSlab, skyFactors, THEMES, type Suit, type Theme } from './sky.view.ts';

const TS = 16;

/** Cell kinds for the painter: open air (and mechanics), stone, a secret wall, the bound. */
const OPEN = 0;
const STONE = 1;
const CRACKED = 2;
const BOUND = 3;

/** A cheap stable hash in [0, 1). */
const hash = (a: number, b: number, s = 0): number => {
  let h = Math.imul(a * 374761393 + b * 668265263 + s * 2147483647, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

function classify(level: BuiltLevel): Uint8Array {
  const { w, h, map } = level;
  const k = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const t = map.get(x, y);
      k[y * w + x] = t === T.Solid ? STONE : t === T.Breakable ? CRACKED : t === T.Frame ? BOUND : OPEN;
    }
  // A sealed pocket (the stage manager's): air walled in on all four sides reads as stone.
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (k[i] === OPEN && map.get(x, y) === T.Empty && k[i - 1] && k[i + 1] && k[i - w] && k[i + w]) k[i] = STONE;
    }
  return k;
}

/** Distance (cells, 4-way) from each solid cell to the nearest open one, capped at 6; 0 for open cells. */
function depthMap(k: Uint8Array, w: number, h: number): Uint8Array {
  const d = new Uint8Array(w * h).fill(255);
  const q: number[] = [];
  for (let i = 0; i < w * h; i++) if (k[i] === OPEN) (d[i] = 0), q.push(i);
  for (let qi = 0; qi < q.length; qi++) {
    const i = q[qi]!;
    if (d[i]! >= 6) continue;
    const x = i % w;
    for (const j of [i - w, i + w, x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) {
      if (j < 0 || j >= w * h || d[j] !== 255) continue;
      d[j] = d[i]! + 1;
      q.push(j);
    }
  }
  for (let i = 0; i < w * h; i++) if (d[i] === 255) d[i] = 6;
  return d;
}

interface Masonry {
  readonly stone: Pix;
  readonly runes: Pix;
  readonly back: Pix;
}

/**
 * Paints the level's masonry: every stone cell as ashlar (two-tile blocks in one-tile courses, offset row by row), the
 * trial floor's lip and a rune band on every floor run of four or more, a carved trim under ceilings, a lit edge on
 * the side facing the great light; the inner wall behind backwalled cells; runes go in their own (additive) layer.
 */
function paintMasonry(t: Theme, level: BuiltLevel, k: Uint8Array): Masonry {
  const { w, h } = level;
  const W = w * TS;
  const H = h * TS;
  const stone = new Pix(W, H);
  const runes = new Pix(W, H);
  const back = new Pix(W, H);
  const [o, dark, mid, light, lip] = t.stone as [number, number, number, number, number];
  const depth = depthMap(k, w, h);
  const open = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && k[y * w + x] === OPEN;
  const sunLeft = t.sun.x < 416;
  const put = (p: Pix, x: number, y: number, c: number): void => {
    const i = (y * p.w + x) * 4;
    p.px[i] = (c >> 16) & 255;
    p.px[i + 1] = (c >> 8) & 255;
    p.px[i + 2] = c & 255;
    p.px[i + 3] = 255;
  };
  const darker = (c: number): number => (c === lip ? light : c === light ? mid : c === mid ? dark : o);

  // ---- The inner wall behind backwalled air (and behind every secret wall, for when it breaks): dark ashlar, a dim
  // rune now and then; where it meets the open sky its edge is outlined, lit on top, and its corners are chipped off.
  const walled = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && level.backwall[y * w + x] === 1;
  const backed = new Uint8Array(w * h);
  for (let cy = 0; cy < h; cy++)
    for (let cx = 0; cx < w; cx++) {
      const i = cy * w + cx;
      const tile = level.map.get(cx, cy);
      const under = k[i] === OPEN && tile !== T.Empty && (walled(cx - 1, cy) || walled(cx + 1, cy) || walled(cx, cy - 1) || walled(cx, cy + 1));
      if (k[i] === CRACKED || (k[i] === OPEN && (level.backwall[i] || under))) backed[i] = 1;
    }
  const sky = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && k[y * w + x] === OPEN && !backed[y * w + x];
  const dimRune = ((((t.rune >> 16) & 255) * 0.45) << 16) | ((((t.rune >> 8) & 255) * 0.45) << 8) | ((t.rune & 255) * 0.45);
  for (let cy = 0; cy < h; cy++)
    for (let cx = 0; cx < w; cx++) {
      const i = cy * w + cx;
      if (!backed[i]) continue;
      const su = sky(cx, cy - 1);
      const sd = sky(cx, cy + 1);
      const sl = sky(cx - 1, cy);
      const sr = sky(cx + 1, cy);
      const off = (cy & 1) * TS;
      for (let ly = 0; ly < TS; ly++)
        for (let lx = 0; lx < TS; lx++) {
          // Chipped corners: the cut is clear (the sky shows), its edge outlined.
          const cut = Math.min(su && sl ? lx + ly : 99, su && sr ? TS - 1 - lx + ly : 99, sd && sl ? lx + TS - 1 - ly : 99, sd && sr ? 2 * TS - 2 - lx - ly : 99);
          if (cut < 5) continue;
          const px = cx * TS + lx;
          const py = cy * TS + ly;
          const bx = (px + off) % 32;
          let c = ly === 0 || bx === 0 ? o : ly === 1 ? (bayer(px, py) < 0.5 ? mid : dark) : bayer(px, py) < 0.4 ? o : dark;
          if (su && ly <= 1) c = ly === 0 ? o : mid;
          if (sd && ly === TS - 1) c = o;
          if (sl && lx <= 1) c = lx === 0 ? o : sunLeft ? mid : dark;
          if (sr && lx >= TS - 2) c = lx === TS - 1 ? o : sunLeft ? dark : mid;
          if (cut < 6) c = o;
          else if (cut < 7 && su) c = mid;
          put(back, px, py, c);
        }
      const block = Math.floor((cx * TS + off) / 32);
      if (k[i] === OPEN && hash(block, cy, 3) < 0.07 && (cx * TS + off) % 32 === 16) {
        // A dim rune carved in this block's middle.
        const gx = cx * TS;
        const gy = cy * TS + 8;
        for (const [dx, dy] of [[0, -3], [1, -2], [2, -1], [3, 0], [2, 1], [1, 2], [0, 3], [-1, 2], [-2, 1], [-3, 0], [-2, -1], [-1, -2]] as const) put(runes, gx + dx, gy + dy, dimRune);
      }
    }

  // ---- The stone.
  const floorRun = new Uint8Array(w * h);
  for (let cy = 0; cy < h; cy++) {
    let x0 = -1;
    for (let cx = 0; cx <= w; cx++) {
      const top = cx < w && k[cy * w + cx] === STONE && open(cx, cy - 1) && cy + 1 < h && k[(cy + 1) * w + cx] !== OPEN;
      if (top && x0 < 0) x0 = cx;
      if (!top && x0 >= 0) {
        if (cx - x0 >= 4) for (let x = x0; x < cx; x++) floorRun[cy * w + x] = 1;
        x0 = -1;
      }
    }
  }
  for (let cy = 0; cy < h; cy++)
    for (let cx = 0; cx < w; cx++) {
      const i = cy * w + cx;
      if (k[i] !== STONE && k[i] !== CRACKED) continue;
      const d = depth[i]!;
      const up = open(cx, cy - 1);
      const down = open(cx, cy + 1);
      const left = open(cx - 1, cy);
      const right = open(cx + 1, cy);
      const off = (cy & 1) * TS;
      const block = Math.floor((cx * TS + off) / 32);
      const worn = hash(block, cy, 1) < 0.16;
      // Tone by depth: the surface course lit, the mass darkening inward (Hollow Knight's readable edge, dark interior).
      const fill = d <= 1 ? (worn ? dark : mid) : d === 2 ? mid : dark;
      const hi = d <= 2 ? light : mid;
      const lo = d <= 2 ? dark : o;
      for (let ly = 0; ly < TS; ly++)
        for (let lx = 0; lx < TS; lx++) {
          const px = cx * TS + lx;
          const py = cy * TS + ly;
          const bx = (px + off) % 32;
          let c = ly === 0 || bx === 0 ? o : ly === 1 ? hi : ly === TS - 1 ? lo : fill;
          if (d === 2 && c === fill && bayer(px, py) < 0.3) c = dark;
          if (d >= 4 && c === fill && bayer(px, py) < 0.45) c = o;
          if (up) {
            // The trial floor's walking edge: a lit lip, a dark band, a mortar line, then the block below it.
            if (ly <= 1) c = lip;
            else if (ly === 2) c = light;
            else if (ly <= 4) c = dark;
            else if (ly === 5) c = o;
            else if (ly === 6 && bx !== 0) c = light;
          }
          if (down && ly >= TS - 3) c = ly === TS - 3 ? dark : o;
          if (left && lx <= 1 && !(up && ly <= 2)) c = lx === 0 ? o : sunLeft ? light : dark;
          if (right && lx >= TS - 2 && !(up && ly <= 2)) c = lx === TS - 1 ? o : sunLeft ? dark : light;
          put(stone, px, py, c);
        }
      // A crack across some blocks (and every secret wall's).
      if ((k[i] === CRACKED || hash(block, cy, 2) < 0.08) && !up) {
        let x = cx * TS + 3 + Math.floor(hash(cx, cy, 5) * 8);
        for (let y = cy * TS + 3; y < cy * TS + 13; y++) {
          put(stone, x, y, o);
          if (hash(x, y, 6) < 0.5) x += hash(x, y, 7) < 0.5 ? -1 : 1;
          x = Math.max(cx * TS + 1, Math.min(cx * TS + 14, x));
        }
      }
      if (k[i] === CRACKED) for (let y = cy * TS + 2; y < cy * TS + 14; y += 3) put(stone, cx * TS + 8 + ((y >> 2) & 1), y, darker(fill));
    }

  // ---- The rune band along every floor run: a broken line with a glyph every 24 px, carved and glowing.
  for (let cy = 0; cy < h; cy++) {
    let cx = 0;
    while (cx < w) {
      if (!floorRun[cy * w + cx]) {
        cx++;
        continue;
      }
      const x0 = cx;
      while (cx < w && floorRun[cy * w + cx]) cx++;
      const a = x0 * TS + 4;
      const b = cx * TS - 4;
      const ry = cy * TS + 10;
      for (let x = a; x < b; x++) if (x % 3 !== 0) runes.set(x, ry, t.rune);
      for (let gi = 0, x = a + 8; x < b - 6; gi++, x += 24) {
        const kind = (gi + x0) % 4;
        if (kind === 0) runes.poly([[x, ry - 3], [x + 3, ry], [x, ry + 3], [x - 3, ry]], t.rune);
        else if (kind === 1) for (const dx of [-2, 0, 2]) runes.rect(x + dx, ry - 3 + Math.abs(dx), 1, 7 - Math.abs(dx) * 2, t.rune);
        else if (kind === 2) {
          for (let s = 0; s < 12; s++) runes.set(Math.round(x + Math.cos((s / 12) * Math.PI * 2) * 3), Math.round(ry + Math.sin((s / 12) * Math.PI * 2) * 3), t.rune);
          runes.set(x, ry, t.runeHot);
        } else for (const dy of [-2, 2]) runes.rect(x - 3, ry + dy, 7, 1, t.rune);
      }
    }
  }
  // Carve the runes into the stone (dark grooves) so they read when unlit.
  for (let i = 0; i < runes.px.length; i += 4) if (runes.px[i + 3] && stone.px[i + 3]) stone.px.set([(o >> 16) & 255, (o >> 8) & 255, o & 255, 255], i);
  return { stone, runes, back };
}

/** Horizontal runs of one-way tiles: [row, x0, x1] (full grid, inclusive). */
function slabRuns(level: BuiltLevel): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let y = 0; y < level.h; y++) {
    let x0 = -1;
    for (let x = 0; x <= level.w; x++) {
      const one = x < level.w && level.map.get(x, y) === T.OneWay;
      if (one && x0 < 0) x0 = x;
      if (!one && x0 >= 0) {
        out.push([y, x0, x - 1]);
        x0 = -1;
      }
    }
  }
  return out;
}

/**
 * A crumbling slab, one cell: the rune slab's body cut into its own block, cracked through, its runes dead. Rows 0–8
 * are opaque edge to edge, so the framework's 9-px plank never shows past it (♦'s is near-black on the inner wall).
 */
function paintCrumble(t: Theme, cx: number, cy: number): Pix {
  const p = new Pix(TS, TS);
  const [o, dark, mid, light, lip] = t.stone as [number, number, number, number, number];
  p.rect(0, 0, TS, 9, mid);
  p.rect(0, 0, TS, 1, lip);
  p.rect(0, 1, TS, 1, light);
  p.rect(0, 8, TS, 1, dark);
  // Each cell its own block: a seam on both sides.
  p.rect(0, 1, 1, 8, dark);
  p.rect(TS - 1, 0, 1, 9, o);
  for (let x = 3; x < 13; x++) if (x % 4 !== 1) p.set(x, 4, dark);
  // A crack from a chip in the lip down through the block.
  let x = 4 + Math.floor(hash(cx, cy, 7) * 8);
  p.set(x, 0, dark);
  for (let y = 1; y < 9; y++) {
    p.set(x, y, o);
    const r = hash(cx, cy * 31 + y, 9);
    if (r < 0.3) x = Math.max(2, x - 1);
    else if (r > 0.7) x = Math.min(13, x + 1);
  }
  // A short broken underside.
  p.rect(2, 9, 12, 2, dark);
  p.rect(5, 11, 5, 1, dark);
  p.outline(o);
  return p;
}

/** Gate columns: [x, y0, y1] (full grid, inclusive), one per vertical run of '!' cells. */
function gateRuns(level: BuiltLevel): [number, number, number][] {
  const cells = [...level.gates].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const out: [number, number, number][] = [];
  for (const [x, y] of cells) {
    const last = out[out.length - 1];
    if (last && last[0] === x && last[2] === y - 1) last[2] = y;
    else out.push([x, y, y]);
  }
  return out;
}

/**
 * A chamber's sky: the suit's trial sky with its great light moved over the middle of the view (the trials keep it low
 * to one side, where a chamber's walls would hide it), so it shines down through the broken roofs. Own texture keys.
 */
const SUN_X: Record<Suit, number> = { C: 470, S: 450, D: 560, H: 470 };
const chamberTheme = (suit: Suit): Theme => ({ ...THEMES[suit], key: `${THEMES[suit].key}-ch`, sun: { ...THEMES[suit].sun, x: SUN_X[suit] } });

export function buildChamber(suit: Suit): RoomBuilder {
  return (env: RoomEnv) => {
    const t = chamberTheme(suit);
    const scene = env.scene;
    const level = env.sim.level;
    const id = level.card.id;
    const live: Phaser.GameObjects.GameObject[] = [];
    const f = skyFactors(env, true);
    // The sky sits higher than the open trials': its horizon and great light clear the chamber's walls.
    const LIFT = 72;
    const sky = addSky(env, t, f, LIFT);
    live.push(...sky.live);

    // ---- The masonry over the terrain (under the mechanics), the inner wall over the backwall.
    const k = classify(level);
    const m = paintMasonry(t, level, k);
    // Secret walls: each cracked cell is lifted out of the masonry into its own cover, which goes when the wall breaks.
    const secrets: { x: number; y: number; img: Phaser.GameObjects.Image }[] = [];
    for (let y = 0; y < level.h; y++)
      for (let x = 0; x < level.w; x++) {
        if (k[y * level.w + x] !== CRACKED) continue;
        const key = `court-ch-${id}-crack-${x}-${y}`;
        const p = new Pix(TS, TS);
        for (let ly = 0; ly < TS; ly++) {
          const i = ((y * TS + ly) * m.stone.w + x * TS) * 4;
          p.px.set(m.stone.px.subarray(i, i + TS * 4), ly * TS * 4);
          m.stone.px.fill(0, i, i + TS * 4);
        }
        p.texture(scene, key);
        secrets.push({ x, y, img: scene.add.image(x * TS, y * TS, key).setOrigin(0).setDepth(40.55) });
      }
    const keys = { stone: `court-ch-${id}-stone`, runes: `court-ch-${id}-runes`, back: `court-ch-${id}-back` };
    m.back.texture(scene, keys.back);
    m.stone.texture(scene, keys.stone);
    m.runes.texture(scene, keys.runes);
    live.push(scene.add.image(0, 0, keys.back).setOrigin(0).setDepth(30.5));
    // The framework's backwall tiles hide under the painted inner wall; hidden, the wall's chipped edges show the sky.
    const frameBack = scene.children.list.filter((o): o is Phaser.Tilemaps.TilemapLayer => o instanceof Phaser.Tilemaps.TilemapLayer && o.layer.name === 'back');
    frameBack.forEach((l) => l.setVisible(false));
    live.push(scene.add.image(0, 0, keys.stone).setOrigin(0).setDepth(40.5));
    const runeGlow = scene.add.image(0, 0, keys.runes).setOrigin(0).setDepth(40.6).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.35);
    live.push(runeGlow, ...secrets.map((s) => s.img));

    // ---- The rune slabs over every one-way run, the pillars on the floors.
    const glows: Phaser.GameObjects.Image[] = [];
    slabRuns(level).forEach(([row, x0, x1], i) => {
      const sl = paintSlab(t, x1 - x0 + 1);
      const key = `court-ch-${id}-slab-${i}`;
      sl.stone.texture(scene, key);
      sl.runes.texture(scene, `${key}-runes`);
      live.push(scene.add.image(x0 * TS, row * TS, key).setOrigin(0).setDepth(41.5));
      const gl = scene.add.image(x0 * TS, row * TS, `${key}-runes`).setOrigin(0).setDepth(41.6).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.4);
      glows.push(gl);
      live.push(gl);
    });
    level.entities.forEach((e, i) => {
      if (e.id !== CHAMBER_PILLAR || e.from === 'wave') return;
      let fy = e.y;
      while (fy < level.h - 1 && !level.map.solid(e.x, fy) && !level.map.oneWay(e.x, fy)) fy++;
      const broken = Number((e.props as { broken?: number } | undefined)?.broken ?? 0);
      const pl = paintPillar(t, Math.max(0, Math.min(60, broken)));
      const key = `court-ch-${id}-pillar-${i}`;
      pl.stone.texture(scene, key);
      pl.runes.texture(scene, `${key}-runes`);
      const x = e.x * TS + 8;
      live.push(scene.add.image(x, fy * TS + 4, key).setOrigin(0.5, 1).setDepth(35));
      const gl = scene.add.image(x, fy * TS + 4, `${key}-runes`).setOrigin(0.5, 1).setDepth(35.1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.4);
      glows.push(gl);
      live.push(gl);
    });
    // Crumbling slabs: a cracked block over each crumble cell's plank; it shakes and goes with the sim's state.
    const crumbles: { x: number; y: number; img: Phaser.GameObjects.Image }[] = [];
    for (let y = 0; y < level.h; y++)
      for (let x = 0; x < level.w; x++) {
        if (level.map.get(x, y) !== T.Crumble) continue;
        const key = `court-ch-${id}-crumble-${x}-${y}`;
        paintCrumble(t, x, y).texture(scene, key);
        const img = scene.add.image(x * TS, y * TS, key).setOrigin(0).setDepth(41.7);
        crumbles.push({ x, y, img });
        live.push(img);
      }
    const crumblesUpdate = (time: number): void => {
      for (const c of crumbles) {
        const st = level.map.crumbleState(c.x, c.y);
        c.img.setVisible(st !== 'gone');
        // The framework's shake frame sits 1 px right: shake the same way, so its plank stays covered.
        c.img.x = c.x * TS + (st === 'shaking' && Math.floor(time * 20) % 2 === 0 ? 1 : 0);
      }
    };

    const pass = env.pass;
    if (pass) {
      pass.tint = [...t.grade.tint];
      pass.sat = t.grade.sat;
      pass.contrast = t.grade.contrast;
      pass.vig = t.grade.vig;
      pass.bloom = t.grade.bloom;
    }
    const secretsUpdate = (): void => {
      for (let i = secrets.length - 1; i >= 0; i--) {
        const s = secrets[i]!;
        if (level.map.solid(s.x, s.y)) continue;
        s.img.destroy();
        secrets.splice(i, 1);
      }
    };
    if (!COURT_FX.lights)
      return {
        update: (t2, dt) => {
          sky.scroll(dt, 1);
          secretsUpdate();
          crumblesUpdate(t2);
        },
        destroy: () => {
          live.forEach((o) => o.destroy());
          frameBack.forEach((l) => l.active && l.setVisible(true));
        },
      };

    // ---- Lights: the great light; each arena's floor; each gate while it is shut.
    const sun = addSkyLights(env, t, f.sky, 0.8, { lift: LIFT });
    live.push(...sun.live);
    const floors = arenaRuns(env).map((a) => {
      const r = a.def.rect;
      const img = env.light(t.rune, 400, (r.x + r.w / 2) * TS, (r.y + r.h) * TS + 4, 0).setDisplaySize(r.w * TS * 1.1, 84).setDepth(99);
      live.push(img);
      return { img, flash: 0, was: 'idle' };
    });
    const gates = gateRuns(level).map(([x, y0, y1]) => {
      const img = env.light(t.runeHot, 48, x * TS + 8, ((y0 + y1 + 1) / 2) * TS, 0).setDisplaySize(44, (y1 - y0 + 1) * TS + 28).setDepth(99);
      live.push(img);
      return { x, y: y0, img };
    });
    const motes = addMotes(env, t);
    live.push(...motes.live);
    const circles = addCircles(env, t);

    let runeBoost = 0;
    let open = false;
    return {
      update(time, dt, cam) {
        const mood = env.mood;
        sky.scroll(dt, open ? 0.6 : 1);
        sun.update(time, mood);
        secretsUpdate();
        crumblesUpdate(time);
        const runs = arenaRuns(env);
        const locked = runs.some((a) => a.stage === 'locked');
        // A lock flares the runes as it shuts and again as it opens; the way opening sets them blazing.
        runs.forEach((a, i) => {
          const fl = floors[i];
          if (!fl) return;
          if (a.stage !== fl.was) {
            if (a.stage === 'locked' || a.stage === 'done') {
              runeBoost = 1;
              fl.flash = 1;
            }
            fl.was = a.stage;
          }
          fl.flash = Math.max(0, fl.flash - dt * 0.9);
          const base = a.stage === 'locked' ? 0.14 + 0.04 * Math.sin(time * 3) : a.stage === 'done' ? 0.06 : 0.03;
          fl.img.setAlpha(base + 0.22 * fl.flash);
        });
        if (!open && env.sim.state.objective.exitOpen) {
          open = true;
          runeBoost = 1;
        }
        runeBoost = Math.max(0, runeBoost - dt * 0.8);
        const base = open ? 0.85 : locked ? 0.55 : 0.32;
        runeGlow.setAlpha(Math.min(1, base + 0.1 * Math.sin(time * 2.2) + runeBoost));
        glows.forEach((g, i) => g.setAlpha(Math.min(1, base + 0.15 * Math.sin(time * 1.7 + i) + runeBoost)));
        for (const g of gates) g.img.setAlpha(level.map.solid(g.x, g.y) ? 0.3 + 0.1 * Math.sin(time * 4 + g.x) : Math.max(0, g.img.alpha - dt * 2));
        motes.update(time, dt, cam, (open ? 0.5 : 1) * (1 + mood.energy * 0.5));
        circles.update(time);
      },
      destroy() {
        live.forEach((o) => o.destroy());
        circles.destroy();
        frameBack.forEach((l) => l.active && l.setVisible(true));
      },
    };
  };
}
