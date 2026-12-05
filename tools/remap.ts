/**
 * `npm run remap -- <src.png> <palette> <out.png> [--map map.json] [--ramps a,b]` (ARCHITECTURE §8.3): recolours an
 * import from the sample packs (`assets/source/`) onto one palette of `src/content/palettes.ts`. Each source colour
 * goes to the nearest colour of the palette's ramps in OKLab (`--ramps` limits which ramps), or to what `--map` says.
 * Alpha becomes 1-bit (< 128 transparent). Prints the colour mapping with pixel counts. Then edit the output by hand
 * and add a provenance row to `docs/ART_SOURCES.md` §3. Open it and look (hard rule 4).
 *
 * `--map` is JSON: `{ "#5a4a3c": "stone.2", "#ff00ff": "transparent", "#222": "#0d0a10" }`: a source colour → a ramp
 * entry (`ramp.index`, any ramp of the palette), a hex colour, or `transparent`. Unlisted colours use the nearest.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { PNG } from 'pngjs';
import * as palettes from '../src/content/palettes.ts';
import type { Palette } from '../src/content/palettes.ts';

const USAGE = 'usage: npm run remap -- <src.png> <palette> <out.png> [--map map.json] [--ramps a,b]';
const MAX_ROWS = 64; // mapping rows printed (most-used first)

function fail(msg: string): never {
  console.error(`remap: ${msg}`);
  process.exit(2);
}

// ---- args ----
const positional: string[] = [];
let mapFile: string | null = null;
let rampFilter: string[] | null = null;
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i]!;
  if (a === '--map') mapFile = argv[++i] ?? fail('--map needs a file');
  else if (a === '--ramps') rampFilter = (argv[++i] ?? fail('--ramps needs a list')).split(',').map((s) => s.trim()).filter(Boolean);
  else if (a.startsWith('--')) fail(`unknown option ${a}\n${USAGE}`);
  else positional.push(a);
}
if (positional.length !== 3) fail(USAGE);
const [srcPath, paletteName, outPath] = positional as [string, string, string];

const PALETTES = new Map<string, Palette>();
for (const [name, v] of Object.entries(palettes)) {
  if (v && typeof v === 'object' && 'ramps' in v && 'name' in v) PALETTES.set(name.toUpperCase(), v as Palette);
}
const palette = PALETTES.get(paletteName.toUpperCase()) ?? fail(`no palette "${paletteName}"; one of ${[...PALETTES.keys()].join(', ')}`);
const paletteKey = paletteName.toUpperCase();

// ---- colour maths ----
type RGB = readonly [number, number, number];
type Lab = readonly [number, number, number];

function parseHex(s: string): number | null {
  let h = s.trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{3}$/.test(h)) h = [...h].map((c) => c + c).join('');
  return /^[0-9a-f]{6}$/.test(h) ? parseInt(h, 16) : null;
}
const rgbOf = (n: number): RGB => [(n >> 16) & 255, (n >> 8) & 255, n & 255];
const hexOf = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;

/** sRGB (0–255) → OKLab (Björn Ottosson). */
function oklab([r8, g8, b8]: RGB): Lab {
  const lin = (c: number): number => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const r = lin(r8), g = lin(g8), b = lin(b8);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
const dist = (a: Lab, b: Lab): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// ---- the target colours ----
interface Target { readonly label: string; readonly rgb: number; readonly lab: Lab }
const allTargets: Target[] = [];
for (const [ramp, colors] of Object.entries(palette.ramps)) {
  colors.forEach((c, i) => {
    const rgb = parseHex(c) ?? fail(`palette ${paletteKey}: bad colour ${c} in ${ramp}`);
    allTargets.push({ label: `${ramp}.${i}`, rgb, lab: oklab(rgbOf(rgb)) });
  });
}
if (rampFilter) {
  const missing = rampFilter.filter((r) => !(r in palette.ramps));
  if (missing.length) fail(`${paletteKey} has no ramp ${missing.join(', ')}; ramps: ${Object.keys(palette.ramps).join(', ')}`);
}
const candidates = rampFilter ? allTargets.filter((t) => rampFilter.includes(t.label.split('.')[0]!)) : allTargets;
const TRANSPARENT = -1;

// ---- the explicit map ----
const explicit = new Map<number, { rgb: number; label: string }>();
if (mapFile) {
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(mapFile, 'utf8'));
  } catch (e) {
    fail(`--map ${mapFile}: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (!json || typeof json !== 'object' || Array.isArray(json)) fail(`--map ${mapFile}: expected an object { "#src": "ramp.i" | "#hex" | "transparent" }`);
  for (const [k, v] of Object.entries(json as Record<string, unknown>)) {
    const src = parseHex(k) ?? fail(`--map: "${k}" is not a hex colour`);
    if (typeof v !== 'string') fail(`--map: value for ${k} must be a string`);
    if (v.toLowerCase() === 'transparent') {
      explicit.set(src, { rgb: TRANSPARENT, label: 'transparent' });
      continue;
    }
    const t = allTargets.find((x) => x.label === v);
    if (t) {
      explicit.set(src, { rgb: t.rgb, label: t.label });
      continue;
    }
    const hex = parseHex(v) ?? fail(`--map: "${v}" is not ramp.index, a hex colour or transparent (ramps: ${Object.keys(palette.ramps).join(', ')})`);
    const onPalette = allTargets.find((x) => x.rgb === hex);
    if (!onPalette) console.warn(`remap: warning: --map sends ${hexOf(src)} to ${hexOf(hex)}, which is not in ${paletteKey}`);
    explicit.set(src, { rgb: hex, label: onPalette?.label ?? 'off-palette' });
  }
}

// ---- remap ----
let png: PNG;
try {
  png = PNG.sync.read(readFileSync(srcPath));
} catch (e) {
  fail(`cannot read ${srcPath}: ${e instanceof Error ? e.message : String(e)}`);
}
const { width: W, height: H, data } = png;

interface Row { count: number; to: number; label: string; de: number | null }
const rows = new Map<number, Row>();
let transparent = 0;
let snappedAlpha = 0;
for (let i = 0; i < data.length; i += 4) {
  const a = data[i + 3]!;
  if (a < 128) {
    transparent++;
    data[i] = data[i + 1] = data[i + 2] = data[i + 3] = 0;
    continue;
  }
  if (a < 255) snappedAlpha++;
  const src = (data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!;
  let row = rows.get(src);
  if (!row) {
    const ex = explicit.get(src);
    if (ex) row = { count: 0, to: ex.rgb, label: ex.label, de: null };
    else {
      const lab = oklab(rgbOf(src));
      let best = candidates[0]!;
      let bestD = Infinity;
      for (const t of candidates) {
        const d = dist(lab, t.lab);
        if (d < bestD) (bestD = d), (best = t);
      }
      row = { count: 0, to: best.rgb, label: best.label, de: bestD };
    }
    rows.set(src, row);
  }
  row.count++;
  if (row.to === TRANSPARENT) {
    data[i] = data[i + 1] = data[i + 2] = data[i + 3] = 0;
    continue;
  }
  data[i] = (row.to >> 16) & 255;
  data[i + 1] = (row.to >> 8) & 255;
  data[i + 2] = row.to & 255;
  data[i + 3] = 255;
}

mkdirSync(dirname(outPath) || '.', { recursive: true });
writeFileSync(outPath, PNG.sync.write(png));

// ---- report ----
const n = (x: number): string => x.toLocaleString('en-US');
const opaque = W * H - transparent;
const ramps = rampFilter ?? Object.keys(palette.ramps);
console.log(`remap: ${srcPath} (${W}×${H}) → ${outPath} onto ${paletteKey} [${ramps.join(', ')}]${mapFile ? ` with ${mapFile}` : ''}`);
console.log(`  ${rows.size} source colours; ${n(opaque)} px opaque, ${n(transparent)} transparent${snappedAlpha ? `, ${n(snappedAlpha)} semi-transparent px made opaque` : ''}`);
const sorted = [...rows.entries()].sort((a, b) => b[1].count - a[1].count);
const labelW = Math.max(11, ...sorted.map(([, r]) => r.label.length));
console.log(`  ${'source'.padEnd(8)} ${'px'.padStart(9)}    ${'target'.padEnd(labelW)} ${''.padEnd(7)}  ΔE`);
for (const [src, r] of sorted.slice(0, MAX_ROWS)) {
  const to = r.to === TRANSPARENT ? ''.padEnd(7) : hexOf(r.to);
  const de = r.de === null ? 'map' : (r.de * 100).toFixed(1);
  console.log(`  ${hexOf(src)} ${n(r.count).padStart(9)} →  ${r.label.padEnd(labelW)} ${to}  ${de}`);
}
if (sorted.length > MAX_ROWS) console.log(`  … ${sorted.length - MAX_ROWS} more colours (${n(sorted.slice(MAX_ROWS).reduce((s, [, r]) => s + r.count, 0))} px)`);

const usage = new Map<string, { rgb: number; px: number; from: number }>();
for (const [, r] of sorted) {
  const u = usage.get(r.label) ?? { rgb: r.to, px: 0, from: 0 };
  u.px += r.count;
  u.from++;
  usage.set(r.label, u);
}
console.log('  target usage:');
for (const [label, u] of [...usage.entries()].sort((a, b) => b[1].px - a[1].px)) {
  console.log(`    ${label.padEnd(labelW)} ${u.rgb === TRANSPARENT ? ''.padEnd(7) : hexOf(u.rgb)} ${n(u.px).padStart(9)} px ← ${u.from} colour${u.from === 1 ? '' : 's'}`);
}
const unused = [...explicit.keys()].filter((k) => !rows.has(k));
if (unused.length) console.warn(`remap: warning: --map colours not in the source: ${unused.map(hexOf).join(', ')}`);
const worst = sorted.filter(([, r]) => r.de !== null).reduce((m, [, r]) => Math.max(m, r.de!), 0);
console.log(`remap: ${rows.size} colours → ${usage.size} of ${candidates.length} palette colours; worst ΔE ${(worst * 100).toFixed(1)} (OKLab ×100). Now edit it by hand and log it in docs/ART_SOURCES.md §3.`);
