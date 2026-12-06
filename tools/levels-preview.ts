/**
 * `npm run levels:preview <id> [--reach] [--seed n]` (ARCHITECTURE §5.5): writes `artifacts/levels/<id>.png`, the
 * built level at 16 px per tile in flat colours from the biome's ramps: the frame (card layout: gilt, rounded
 * corners; free layout: the dark bound), backwall, terrain, mechanics, entity markers (rolled mobs ringed cyan),
 * seals, the start (green) and the exit (gilt; free: the index gate) and arenas outlined; ×2 for ranks ≤ 4.
 * `--seed n` rolls the mob slots with the run stream of seed n (`?seed=n` in the game); default: the card's own roll.
 * `--reach` dots every air cell the base kit touches. Open it and look (hard rule 4).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { buildLevel, FRAME, type BuiltLevel } from '../src/sim/level/build.ts';
import { spawnRng } from '../src/sim/level/roll.ts';
import { validateLevel } from '../src/sim/level/validate.ts';
import { T } from '../src/sim/platformer/tilemap.ts';
import { isCardId, parseCard } from '../src/sim/cards.ts';
import { BIOME_PALETTES } from '../src/content/palettes.ts';
import { loadRegistry } from './levels-lib.ts';

const TS = 16;
const MARGIN = 1; // tiles of felt around the card

type RGB = [number, number, number];
const hex = (c: string): RGB => {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

function colours(level: BuiltLevel): { back: RGB; sky: RGB; solid: RGB; solidTop: RGB; solidDark: RGB } {
  const pal = BIOME_PALETTES[level.biome];
  if (pal) {
    const ramps = Object.values(pal.ramps);
    const a = ramps[0]!;
    const b = ramps[1] ?? a;
    return { back: hex(a[1] ?? a[0]!), sky: hex(a[a.length - 1]!), solid: hex(b[1] ?? b[0]!), solidTop: hex(b[b.length - 1]!), solidDark: hex(b[0]!) };
  }
  return { back: hex('#17161c'), sky: hex('#2c2a34'), solid: hex('#46434f'), solidTop: hex('#6b6775'), solidDark: hex('#2c2a34') };
}

class Canvas {
  readonly png: PNG;
  constructor(readonly w: number, readonly h: number) {
    this.png = new PNG({ width: w, height: h });
  }
  px(x: number, y: number, c: RGB): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    this.png.data[i] = c[0];
    this.png.data[i + 1] = c[1];
    this.png.data[i + 2] = c[2];
    this.png.data[i + 3] = 255;
  }
  rect(x: number, y: number, w: number, h: number, c: RGB): void {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.px(xx, yy, c);
  }
  outline(x: number, y: number, w: number, h: number, c: RGB): void {
    this.rect(x, y, w, 1, c);
    this.rect(x, y + h - 1, w, 1, c);
    this.rect(x, y, 1, h, c);
    this.rect(x + w - 1, y, 1, h, c);
  }
}

const INK = hex('#0d0a10');
const FELT = hex('#121a3a');
const VOIDISH = hex('#07060a');
const ROLLED = hex('#5fe3d2');
const GILT = hex('#c9a352');
const GILT_DARK = hex('#7a5a24');

function draw(level: BuiltLevel, reach: Uint8Array | null): PNG {
  const { w: W, h: H, map } = level;
  const free = level.layout === 'free';
  const cv = new Canvas((W + 2 * MARGIN) * TS, (H + 2 * MARGIN) * TS);
  cv.rect(0, 0, cv.w, cv.h, free ? VOIDISH : FELT);
  const col = colours(level);
  const ox = MARGIN * TS;
  const oy = MARGIN * TS;
  const R = FRAME + 4; // outer corner radius in tiles (visual only)
  const outside = (px: number, py: number): boolean => {
    const cx = Math.min(Math.max(px, R * TS), (W - R) * TS);
    const cy = Math.min(Math.max(py, R * TS), (H - R) * TS);
    return Math.hypot(px - cx, py - cy) > R * TS;
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const t = map.get(x, y);
      const X = ox + x * TS;
      const Y = oy + y * TS;
      if (t === T.Frame && free) {
        // The bound: deep bedrock, a sparse dither of the rock colour.
        cv.rect(X, Y, TS, TS, col.solidDark);
        for (let i = 0; i < 6; i++) cv.px(X + ((x * 7 + y * 3 + i * 5) % TS), Y + ((x * 5 + y * 11 + i * 7) % TS), col.solid);
        continue;
      }
      if (t === T.Frame) {
        for (let py = 0; py < TS; py++)
          for (let pxx = 0; pxx < TS; pxx++) {
            const gx = x * TS + pxx;
            const gy = y * TS + py;
            if (outside(gx + 0.5, gy + 0.5)) continue;
            const edge = gx === TS || gy === TS || gx === (W - 1) * TS - 1 || gy === (H - 1) * TS - 1;
            cv.px(X + pxx, Y + py, edge ? GILT : GILT_DARK);
          }
        continue;
      }
      const bw = level.backwall[y * W + x] === 1;
      cv.rect(X, Y, TS, TS, bw ? col.back : col.sky);
      switch (t) {
        case T.Solid:
        case T.Breakable: {
          cv.rect(X, Y, TS, TS, col.solid);
          const open = (dx: number, dy: number): boolean => {
            const n = map.get(x + dx, y + dy);
            return n !== T.Solid && n !== T.Breakable && n !== T.Frame;
          };
          if (open(0, -1)) cv.rect(X, Y, TS, 3, col.solidTop);
          if (open(0, 1)) cv.rect(X, Y + TS - 2, TS, 2, col.solidDark);
          if (open(-1, 0)) cv.rect(X, Y, 2, TS, col.solidDark);
          if (open(1, 0)) cv.rect(X + TS - 2, Y, 2, TS, col.solidDark);
          if (t === T.Breakable) for (let i = 3; i < 13; i++) cv.px(X + i, Y + ((i * 7) % 11) + 2, INK);
          break;
        }
        case T.OneWay:
          cv.rect(X, Y, TS, 4, hex('#8a5a34'));
          cv.rect(X, Y, TS, 1, hex('#e8c870'));
          break;
        case T.Spike:
          for (let i = 0; i < 8; i++) cv.rect(X + i, Y + TS - 2 * i - 2, TS - 2 * i, 2, hex('#ff5468'));
          break;
        case T.Crumble:
          for (let i = 0; i < TS; i += 4) cv.rect(X + i, Y, 3, 6, col.solidTop);
          break;
        case T.Liquid:
          cv.rect(X, Y + 4, TS, TS - 4, hex('#2f6fd0'));
          break;
        case T.Vine:
          cv.rect(X + 7, Y, 2, TS, hex('#39b8a0'));
          break;
        case T.Ladder:
          cv.rect(X + 2, Y, 2, TS, hex('#c88a4a'));
          cv.rect(X + 12, Y, 2, TS, hex('#c88a4a'));
          for (const k of [2, 7, 12]) cv.rect(X + 2, Y + k, 12, 2, hex('#f0c070'));
          break;
        case T.Bounce:
          cv.rect(X + 1, Y + 8, TS - 2, 8, hex('#9d6ad8'));
          break;
        case T.Updraft:
          for (let i = 2; i < TS; i += 5) cv.rect(X + i, Y, 1, TS, hex('#a8fff0'));
          break;
        case T.Bridge:
          for (let i = 0; i < TS; i += 3) cv.rect(X + i, Y, 2, 2, hex('#ffd98a'));
          break;
        case T.Gate:
          for (let i = 2; i < TS; i += 4) cv.rect(X + i, Y, 2, TS, hex('#7a8494'));
          break;
      }
      if (reach && reach[y * W + x] && !map.solid(x, y)) cv.rect(X + 7, Y + 7, 2, 2, hex('#7fd89a'));
    }
  // The start, the exit (free: the index gate's posts and lintel), arenas.
  const tileRect = (r: { x: number; y: number; w: number; h: number }, c: RGB): void => cv.outline(ox + r.x * TS, oy + r.y * TS, r.w * TS, r.h * TS, c);
  tileRect(level.start, hex('#7fd89a'));
  const gate = level.exit;
  if (free) {
    const X = ox + gate.x * TS;
    const Y = oy + gate.y * TS;
    cv.rect(X, Y + 6, 4, gate.h * TS - 6, GILT_DARK);
    cv.rect(X + gate.w * TS - 4, Y + 6, 4, gate.h * TS - 6, GILT_DARK);
    cv.rect(X - 2, Y, gate.w * TS + 4, 6, GILT);
    cv.rect(X + (gate.w * TS) / 2 - 3, Y + 9, 6, 8, GILT);
  }
  tileRect(gate, GILT);
  for (const a of level.arenas) tileRect(a.rect, hex('#ff5468'));
  // Entities: seals as gold diamonds, enemies red, framework props amber, wave spawns hollow.
  for (const e of level.entities) {
    const X = ox + e.x * TS;
    const Y = oy + e.y * TS;
    if (e.id === 'seal' || e.id === 'nest') {
      for (let i = 0; i < 6; i++) cv.rect(X + 8 - i, Y + 2 + i, 2 * i, 1, hex('#ffd88a')), cv.rect(X + 8 - i, Y + 13 - i, 2 * i, 1, hex('#e0a040'));
      continue;
    }
    const c = e.props['bearer'] ? hex('#ffd88a') : ['urn', 'lantern', 'glowbloom', 'rope', 'gust', 'dummy', 'tablet', 'chest', 'fountain', 'pedestal', 'fortune'].includes(e.id) ? hex('#f0a33a') : hex('#c0263b');
    if (e.from === 'wave') cv.outline(X + 3, Y + 3, 10, 10, c);
    else {
      cv.rect(X + 3, Y + 3, 10, 10, c);
      cv.outline(X + 3, Y + 3, 10, 10, INK);
    }
    if (e.props['rolled'] === true) cv.outline(X + 1, Y + 1, 14, 14, ROLLED);
  }
  // Drop-in marker.
  cv.rect(ox + Math.round(level.dropIn.x * TS) - 3, oy + Math.round(level.dropIn.y * TS) - 21, 6, 21, hex('#ece6dc'));
  return cv.png;
}

function scale2(src: PNG): PNG {
  const out = new PNG({ width: src.width * 2, height: src.height * 2 });
  for (let y = 0; y < out.height; y++)
    for (let x = 0; x < out.width; x++) {
      const si = ((y >> 1) * src.width + (x >> 1)) * 4;
      const di = (y * out.width + x) * 4;
      for (let k = 0; k < 4; k++) out.data[di + k] = src.data[si + k]!;
    }
  return out;
}

const args = process.argv.slice(2);
const wantReach = args.includes('--reach');
const si = args.indexOf('--seed');
const seed = si >= 0 ? Number(args[si + 1]) : null;
const ids = args.filter((a, i) => !a.startsWith('--') && !(si >= 0 && i === si + 1)).map((a) => a.toUpperCase());
if (!ids.length || ids.some((i) => !isCardId(i)) || (seed !== null && !Number.isInteger(seed))) {
  console.error('usage: npm run levels:preview -- <cardId…> [--reach] [--seed n]');
  process.exit(2);
}
const reg = await loadRegistry();
mkdirSync('artifacts/levels', { recursive: true });
for (const id of ids) {
  if (!isCardId(id)) continue;
  const card = parseCard(id);
  const level = buildLevel(reg.level(card.id), card, seed !== null ? { rng: spawnRng(seed, card.id) } : {});
  const reach = wantReach ? validateLevel(level, reg).reachBase : null;
  let png = draw(level, reach);
  if (card.kind === 'number' && (card.rank as number) <= 4) png = scale2(png);
  const out = `artifacts/levels/${id}.png`;
  writeFileSync(out, PNG.sync.write(png));
  const rolled = level.entities.filter((e) => e.props['rolled'] === true).map((e) => e.id);
  console.log(`levels:preview: ${out} (${png.width}×${png.height}) ${level.layout}${seed !== null ? ` seed ${seed}` : ''}; rolled: ${rolled.join(', ') || 'none'}`);
}
