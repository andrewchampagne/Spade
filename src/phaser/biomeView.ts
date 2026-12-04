/**
 * A biome kit in the level view (ARCHITECTURE §7.3, docs/BIOME_KIT.md): parallax backdrops, edge decor, lanterns and
 * glowblooms (with emissive overlays above the darkness), ambient particles, foreground silhouettes, and the light
 * pools the darkness layer stamps. Reads the sim only. Never scales or rotates a sprite: layers are `TileSprite`s the
 * size of the card's interior (extended by repeating, never stretched), their offsets snapped to whole pixels.
 */
import Phaser from 'phaser';
import type { BiomeDef } from '../schema/index.ts';
import type { BuiltLevel } from '../sim/level/build.ts';
import { T } from '../sim/platformer/tilemap.ts';
import { makeLightDisc } from './placeholderArt.ts';

const TS = 16;
const VIEW_W = 640;
const VIEW_H = 360;
/** DESIGN_BIBLE §12.2: lantern light 6 tiles; a lit glowbloom lights 7. */
const LANTERN_R = 6 * TS;
const BLOOM_R = 7 * TS;
/** A dim glowbloom still shows where it is. */
const BUD_R = Math.round(1.5 * TS);
const DECOR_DENSITY = { top: 0.45, bottom: 0.32, left: 0.16, right: 0.16 } as const;

/** A light pool in world px for the darkness layer. */
export interface Pool {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly key: string;
  readonly tint: number;
}

function hash(...n: number[]): number {
  let h = 0x2545f491;
  for (const v of n) {
    h ^= v | 0;
    h = Math.imul(h, 0x9e3779b1);
    h ^= h >>> 15;
  }
  h = Math.imul(h ^ (h >>> 13), 0x85ebca6b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const hexNum = (hex: string): number => parseInt(hex.replace('#', ''), 16);

/** Atlas pixels by sheet key (emissive-overlay checks), shared across level restarts. */
const sheetPixels = new Map<string, ImageData | null>();

/** A light colour softened toward white (the MULTIPLY layer tints what it reveals). */
function softTint(hex: string, k = 0.55): number {
  const n = hexNum(hex);
  const mix = (c: number): number => Math.round(c + (255 - c) * k);
  return (mix((n >> 16) & 255) << 16) | (mix((n >> 8) & 255) << 8) | mix(n & 255);
}

interface Layer {
  readonly s: Phaser.GameObjects.TileSprite;
  readonly f: number;
  readonly tw: number;
  readonly th: number;
}

interface Bloom {
  readonly img?: Phaser.GameObjects.Image;
  readonly glow?: Phaser.GameObjects.Image;
  readonly cells: readonly (readonly [number, number])[];
  readonly x: number;
  readonly y: number;
}

export class BiomeView {
  private layers: Layer[] = [];
  private fg: Phaser.GameObjects.TileSprite[] = [];
  private lanterns: { x: number; y: number }[] = [];
  private blooms: Bloom[] = [];
  private temp: { x: number; y: number; r: number; ticks: number; tint: number }[] = [];
  private readonly x0: number;
  private readonly y0: number;
  private readonly iw: number;
  private readonly ih: number;
  private readonly cx: number;
  private readonly cy: number;
  private readonly lanternTint: number;
  private readonly bloomTint: number;
  private glowCache = new Map<string, boolean>();

  constructor(private readonly scene: Phaser.Scene, private readonly level: BuiltLevel, private readonly def: BiomeDef) {
    const frame = (level.w - level.iw) / 2;
    this.x0 = frame * TS;
    this.y0 = frame * TS;
    this.iw = level.iw * TS;
    this.ih = level.ih * TS;
    this.cx = (level.w * TS) / 2;
    this.cy = (level.h * TS) / 2;
    const [cyan, amber] = [def.light.colors[0] ?? '#5fe3d2', def.light.colors[1] ?? def.light.colors[0] ?? '#f0a33a'];
    this.lanternTint = softTint(amber);
    this.bloomTint = softTint(cyan);
    this.makeBackdrops();
    this.makeDecor();
    this.makeProps();
    this.makeParticles();
  }

  private has(key: string): boolean {
    return this.scene.textures.exists(key);
  }

  /** Far/mid/near behind the backwall (seen through ':' sky windows); the foreground strips in front of it all. */
  private makeBackdrops(): void {
    const { level } = this;
    let sky = false;
    for (let i = 0; i < level.w * level.h && !sky; i++) if (!level.backwall[i] && level.map.get(i % level.w, Math.floor(i / level.w)) === T.Empty) sky = true;
    this.def.backdrops.forEach((b, k) => {
      if (!this.has(b.id)) return;
      const src = this.scene.textures.getFrame(b.id, 'layer') ?? this.scene.textures.getFrame(b.id);
      if (b.scroll > 1) {
        // Foreground roots: one strip along the ceiling, one (flipped) along the floor; parallax sideways only.
        const h = Math.min(src.height, this.ih / 2);
        const top = this.scene.add.tileSprite(this.x0, this.y0, this.iw, h, b.id, 'layer').setOrigin(0).setDepth(120);
        const bottom = this.scene.add.tileSprite(this.x0, this.y0 + this.ih - h, this.iw, h, b.id, 'layer').setOrigin(0).setDepth(120).setFlipY(true);
        this.fg.push(top, bottom);
        this.layers.push({ s: top, f: b.scroll, tw: src.width, th: 0 }, { s: bottom, f: b.scroll, tw: src.width, th: 0 });
        return;
      }
      if (!sky) return; // nothing would show through the backwall
      const s = this.scene.add.tileSprite(this.x0, this.y0, this.iw, this.ih, b.id, 'layer').setOrigin(0).setDepth(k * 10);
      this.layers.push({ s, f: b.scroll, tw: src.width, th: src.height });
    });
  }

  /** Does this atlas frame have any opaque pixel? (Emissive overlays are skipped when empty.) */
  private opaque(key: string, frame: string): boolean {
    const id = `${key}:${frame}`;
    let v = this.glowCache.get(id);
    if (v === undefined) {
      v = false;
      const f = this.scene.textures.getFrame(key, frame);
      const px = this.pixels(key);
      if (f && f.name === frame && px)
        for (let y = f.cutY; y < f.cutY + f.height && !v; y++) for (let x = f.cutX; x < f.cutX + f.width && !v; x++) if (px.data[(y * px.width + x) * 4 + 3]! > 0) v = true;
      this.glowCache.set(id, v);
    }
    return v;
  }

  /** The atlas source's pixels, read once per sheet. */
  private pixels(key: string): ImageData | null {
    const cached = sheetPixels.get(key);
    if (cached !== undefined) return cached;
    const img = this.scene.textures.get(key).getSourceImage() as CanvasImageSource & { width: number; height: number };
    const cv = document.createElement('canvas');
    cv.width = img.width;
    cv.height = img.height;
    const g = cv.getContext('2d');
    let data: ImageData | null = null;
    if (g) {
      g.drawImage(img, 0, 0);
      data = g.getImageData(0, 0, img.width, img.height);
    }
    sheetPixels.set(key, data);
    return data;
  }

  private clipLength(key: string, clip: string): number {
    const names = this.scene.textures.get(key).getFrameNames();
    return names.filter((n) => n.startsWith(`${clip}/`)).length;
  }

  private makeDecor(): void {
    const key = this.def.skins?.decorTop;
    if (!key || !this.has(key)) return;
    const { level } = this;
    const map = level.map;
    const counts = { top: this.clipLength(key, 'top'), bottom: this.clipLength(key, 'bottom'), side: this.clipLength(key, 'side') };
    for (const d of level.decor) {
      if (map.get(d.x, d.y) !== T.Solid) continue;
      const [ax, ay] = d.side === 'top' ? [d.x, d.y - 1] : d.side === 'bottom' ? [d.x, d.y + 1] : d.side === 'left' ? [d.x - 1, d.y] : [d.x + 1, d.y];
      if (map.get(ax, ay) !== T.Empty || !level.backwall[ay * level.w + ax]) continue;
      if (hash(d.x, d.y, d.side.length, 7) >= DECOR_DENSITY[d.side]) continue;
      const clip = d.side === 'left' || d.side === 'right' ? 'side' : d.side;
      const n = counts[clip];
      if (!n) continue;
      const frame = `${clip}/${Math.floor(hash(d.x, d.y, 3) * n)}`;
      const flip = d.side === 'left';
      this.scene.add.image(ax * TS, ay * TS, key, frame).setOrigin(0).setDepth(44).setFlipX(flip);
      const glow = `${clip}Glow/${frame.split('/')[1]}`;
      if (this.opaque(key, glow)) this.scene.add.image(ax * TS, ay * TS, key, glow).setOrigin(0).setDepth(100).setFlipX(flip);
    }
  }

  private makeProps(): void {
    const { level } = this;
    const lanternKey = this.def.skins?.lantern;
    const bloomKey = this.def.skins?.glowbloom;
    level.entities.forEach((e, i) => {
      if (e.from === 'wave') return;
      const px = e.x * TS;
      const py = e.y * TS;
      if (e.id === 'lantern') {
        const above = level.map.get(e.x, e.y - 1);
        const hang = above === T.Solid || above === T.Frame || above === T.OneWay;
        this.lanterns.push({ x: px + 8, y: hang ? py + 10 : py });
        if (!lanternKey || !this.has(lanternKey)) return;
        const clip = hang ? 'lanternHang' : 'lanternStand';
        const y = hang ? py : py + TS - 24;
        this.scene.add.image(px, y, lanternKey, `${clip}/0`).setOrigin(0).setDepth(50);
        const glow = this.scene.add.image(px, y, lanternKey, `${clip}Glow/0`).setOrigin(0).setDepth(100);
        glow.setData('clip', `${clip}Glow`);
        this.flickers.push(glow);
      } else if (e.id === 'glowbloom') {
        const group = level.bridgeGroups.find((g) => g.glowbloom === i);
        if (!bloomKey || !this.has(bloomKey)) {
          this.blooms.push({ cells: group?.cells ?? [], x: px + 8, y: py + 6 });
          return;
        }
        const y = py + TS - 24;
        const img = this.scene.add.image(px, y, bloomKey, 'bloom/0').setOrigin(0).setDepth(50);
        const glow = this.scene.add.image(px, y, bloomKey, 'bloomGlow/0').setOrigin(0).setDepth(100);
        this.blooms.push({ img, glow, cells: group?.cells ?? [], x: px + 8, y: py + 6 });
      }
    });
  }

  private flickers: Phaser.GameObjects.Image[] = [];

  private makeParticles(): void {
    if (!this.def.particles?.includes('spores')) return;
    const key = 'spore-1';
    if (!this.has(key)) {
      const t = this.scene.textures.createCanvas(key, 1, 1);
      if (t) {
        t.getContext().fillStyle = '#ffffff';
        t.getContext().fillRect(0, 0, 1, 1);
        t.refresh();
      }
    }
    const cam = this.scene.cameras.main;
    const { x0, y0, iw, ih } = this;
    const colors = Object.values(this.def.ramps).flat().filter((c) => /^#(5fe3d2|a8fff0|39b8a0)$/i.test(c)).map(hexNum);
    // Spawn inside the view ∩ the card's interior (world space, so spores stay put as the camera moves).
    const source = {
      getRandomPoint: (p: Phaser.Types.Math.Vector2Like): Phaser.Types.Math.Vector2Like => {
        const l = Math.max(x0, cam.scrollX);
        const r = Math.min(x0 + iw, cam.scrollX + VIEW_W);
        const t = Math.max(y0, cam.scrollY);
        const b = Math.min(y0 + ih, cam.scrollY + VIEW_H + 24);
        p.x = l + Math.random() * Math.max(1, r - l);
        p.y = t + Math.random() * Math.max(1, b - t);
        return p;
      },
    };
    this.scene.add
      .particles(0, 0, key, {
        emitZone: { type: 'random', source } as Phaser.Types.GameObjects.Particles.EmitZoneData,
        lifespan: { min: 3500, max: 7000 },
        speedY: { min: -12, max: -4 },
        speedX: { min: -3, max: 3 },
        alpha: { start: 0.95, end: 0, ease: 'Sine.easeIn' },
        frequency: 110,
        maxAliveParticles: 40,
        tint: colors.length ? colors : [0x5fe3d2],
        blendMode: Phaser.BlendModes.ADD,
      })
      .setDepth(110);
  }

  /** Light radius disc key (cached textures, never scaled). */
  private disc(r: number): string {
    return makeLightDisc(this.scene, r);
  }

  /** Parallax, flicker, glowbloom state, temporary pools. */
  update(frames: number, dt: number): void {
    const cam = this.scene.cameras.main;
    for (const l of this.layers) {
      // The layer moves at factor f against the camera; centred on the card when the camera is.
      const tx = this.x0 - cam.scrollX * (1 - l.f) + l.tw / 2 - VIEW_W / 2 - l.f * (this.cx - VIEW_W / 2);
      l.s.tilePositionX = Math.round(tx);
      if (l.th) {
        const ty = this.y0 - cam.scrollY * (1 - l.f) + l.th / 2 - VIEW_H / 2 - l.f * (this.cy - VIEW_H / 2);
        l.s.tilePositionY = Math.round(ty);
      }
    }
    this.flickers.forEach((g, i) => {
      const f = hash(frames >> 3, i) < 0.3 ? 1 : 0;
      g.setFrame(`${g.getData('clip') as string}/${f}`);
    });
    for (const b of this.blooms) {
      if (!b.img || !b.glow) continue;
      const lit = this.bloomLit(b);
      const f = lit ? 1 + ((frames >> 4) & 1) : 0;
      b.img.setFrame(`bloom/${f}`);
      b.glow.setFrame(`bloomGlow/${f}`);
    }
    const ticks = dt * 120;
    this.temp = this.temp.filter((p) => (p.ticks -= ticks) > 0);
  }

  private bloomLit(b: Bloom): boolean {
    return b.cells.some(([x, y]) => this.level.map.oneWay(x, y));
  }

  /** A temporary pool from a sim `light` event (tiles, ticks). */
  addPool(x: number, y: number, radius: number, ticks: number, color: string): void {
    this.temp.push({ x: x * TS, y: y * TS, r: Math.round(radius * TS), ticks, tint: softTint(color) });
  }

  /** Every light pool in world px this frame (lanterns flicker by a couple of px). */
  pools(frames: number): Pool[] {
    const out: Pool[] = [];
    this.lanterns.forEach((l, i) => {
      const r = LANTERN_R - (hash(frames >> 3, i, 9) < 0.35 ? 3 : 0);
      out.push({ x: l.x, y: l.y, r, key: this.disc(r), tint: this.lanternTint });
    });
    for (const b of this.blooms) {
      const r = this.bloomLit(b) ? BLOOM_R : BUD_R;
      out.push({ x: b.x, y: b.y, r, key: this.disc(r), tint: this.bloomTint });
    }
    for (const p of this.temp) out.push({ x: p.x, y: p.y, r: p.r, key: this.disc(p.r), tint: p.tint });
    return out;
  }
}
