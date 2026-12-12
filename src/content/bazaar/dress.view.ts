/**
 * The tent's stage dressing (P3-BZ-T01), view only. The framework draws pedestals, the Fortune and the altar as
 * plain placeholders and has no skin slots or prop drawing for them yet (Requests #1, #3), so Motley's brain emits
 * VFX events (`motley.ts`) and these handlers dress the scene through the VFX registry (`src/phaser/vfx.ts`,
 * reaching the scene through `Fx.gfx.scene`):
 * - `bazaar.dress` (dir 1 red · 2 black · 3 loki): the wagon stage, the ware drums, the altar columns, the Fortune
 *   cabinet and card garlands across the big top, over the placeholders (depth 49) and under the actors (60); the
 *   understage posters and alcoves over the stage skirt (43);
 * - `bazaar.offer` / `bazaar.offer.<boon>` / `bazaar.offer.fortune`: an offer shows on its stall (the item floats
 *   and bobs above it), `bazaar.gone`: it sold out, was taken, or the Fortune is spent;
 * - `shop.buy` (the sim's): coins and a gilt star burst at the pedestal.
 * Positions are full-grid tiles (the sim's space); the layout lives in `shop/layout.ts`.
 */
import type Phaser from 'phaser';
import { registerVfx, type Fx } from '../../phaser/vfx.ts';
import { BOONS } from '../../sim/boons.ts';
import { FRAME } from '../../sim/level/build.ts';
import type { BoonId } from '../../schema/index.ts';
import { installBigTop } from './bigtop.view.ts';
import { SPOTS, WARE_ORDER } from './shop/layout.ts';
import type { IconPix } from './icons.ts';
import { emblemIcon, wareArt } from './icons.view.ts';
import { SHOP } from '../palettes.ts';

const TS = 16;
const VARIANTS = ['red', 'black', 'loki'] as const;

interface Dressing {
  readonly scene: Phaser.Scene;
  readonly variant: (typeof VARIANTS)[number];
  /** Floating items by cell key, with their resting y. */
  readonly items: Map<string, { img: Phaser.GameObjects.Image; y: number }>;
  cabinet: Phaser.GameObjects.Sprite | null;
  frame: number;
}

const live = new WeakMap<Phaser.Scene, Dressing>();
const cell = (x: number, y: number): string => `${Math.floor(x)},${Math.floor(y)}`;

/** Paints an icon grid into a canvas texture once (no scaling: drawn at its own size). */
export function iconTexture(scene: Phaser.Scene, key: string, icon: IconPix): string {
  if (scene.textures.exists(key)) return key;
  const t = scene.textures.createCanvas(key, icon.w, icon.h);
  if (!t) return key;
  const g = t.getContext();
  icon.px.forEach((c, i) => {
    if (!c) return;
    g.fillStyle = c;
    g.fillRect(i % icon.w, Math.floor(i / icon.w), 1, 1);
  });
  t.refresh();
  return key;
}

/**
 * An item on its stall, outlined so it reads over the stripes and the night sky (the user, 2026-12-12: "can you make
 * the items have outlines so theyre easier to see?"): a solid ink ring (8-neighbour), then a rounded cream rim
 * (4-neighbour) outside it. The icon grows by 2 px a side.
 */
function outlined(icon: IconPix): IconPix {
  const w = icon.w + 4;
  const h = icon.h + 4;
  const px: string[] = new Array<string>(w * h).fill('');
  for (let y = 0; y < icon.h; y++) for (let x = 0; x < icon.w; x++) px[(y + 2) * w + x + 2] = icon.px[y * icon.w + x] ?? '';
  const ring = (colour: string, diag: boolean): void => {
    const solid = px.map((c) => c !== '');
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (solid[y * w + x]) continue;
        let near = false;
        for (let dy = -1; dy <= 1 && !near; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            if ((!dx && !dy) || (!diag && dx && dy)) continue;
            const nx = x + dx;
            const ny = y + dy;
            if (nx >= 0 && ny >= 0 && nx < w && ny < h && solid[ny * w + nx]) {
              near = true;
              break;
            }
          }
        if (near) px[y * w + x] = colour;
      }
  };
  ring(SHOP.ramps.inkParch![0]!, true);
  ring(SHOP.ramps.cream![2]!, false);
  return { w, h, px };
}

function dress(fx: Fx, xT: number, yT: number, dir: number): void {
  const scene = fx.gfx.scene;
  const variant = VARIANTS[Math.max(0, Math.min(2, dir - 1))]!;
  const d: Dressing = { scene, variant, items: new Map(), cabinet: null, frame: 0 };
  live.set(scene, d);
  // The bright big top (2026-12-12): no card border, the canopy and poles, the carnival behind.
  installBigTop(scene, variant);
  void xT;
  void yT;
  const sheet = (name: string): string => `bazaar-${name}-${variant}`;
  const has = (key: string): boolean => scene.textures.exists(key);
  const at = (s: { x: number; y: number }): { cx: number; floor: number } => ({ cx: (s.x + FRAME) * TS + TS / 2, floor: (s.y + FRAME + 1) * TS });

  // Garlands across the big top: two sagging rows of card pennants (behind the terrain's lip, over the canvas).
  if (has(sheet('garland'))) {
    for (let x = 6; x < 46; x += 4) scene.add.image((x + FRAME) * TS, (7 + FRAME) * TS, sheet('garland'), 'idle/0').setOrigin(0).setDepth(35);
    for (let x = 18; x < 42; x += 4) scene.add.image((x + FRAME) * TS, (13 + FRAME) * TS, sheet('garland'), 'idle/0').setOrigin(0).setDepth(35);
  }
  // The understage (T01b): posters and lamp-lit alcoves over the stage skirt (above the terrain, under the edge decor);
  // the alcove lamps' flames over the darkness.
  if (has(sheet('under'))) {
    for (const u of SPOTS.under) {
      const x = (u.x + FRAME) * TS;
      const y = (u.y + FRAME) * TS;
      scene.add.image(x, y, sheet('under'), `${u.frame}/0`).setOrigin(0).setDepth(43);
      if (u.frame === 'alcove') scene.add.image(x, y, sheet('under'), 'alcoveGlow/0').setOrigin(0).setDepth(100);
    }
  }
  // The wagon stage: its box over the stage block, the proscenium behind Motley.
  if (has(sheet('wagon'))) {
    const s = SPOTS.stage;
    scene.add.image((s.x + FRAME) * TS, (s.y + FRAME) * TS - 64, sheet('wagon'), 'idle/0').setOrigin(0).setDepth(49);
  }
  if (has(sheet('stall'))) {
    for (const s of SPOTS.wares) {
      const p = at(s);
      scene.add.image(p.cx, p.floor, sheet('stall'), 'pedestal/0').setOrigin(0.5, 1).setDepth(49);
    }
    for (const s of SPOTS.altar) {
      const p = at(s);
      scene.add.image(p.cx, p.floor, sheet('stall'), 'altar/0').setOrigin(0.5, 1).setDepth(49);
    }
  }
  if (has(sheet('cabinet'))) {
    const p = at(SPOTS.fortune);
    d.cabinet = scene.add.sprite(p.cx, p.floor, sheet('cabinet'), 'idle/0').setOrigin(0.5, 1).setDepth(49);
  }
  // The bob and the marquee chase, ticking with the scene.
  const tick = (): void => {
    d.frame++;
    const bob = Math.floor(d.frame / 30) % 2;
    for (const it of d.items.values()) it.img.setY(it.y - bob);
    if (d.cabinet && d.cabinet.frame.name !== 'spent/0') d.cabinet.setFrame(`idle/${Math.floor(d.frame / 20) % 2}`);
  };
  scene.events.on('update', tick);
  scene.events.once('shutdown', () => {
    scene.events.off('update', tick);
    live.delete(scene);
  });
}

/** Shows an item floating over the stall at (x, y) (full-grid tiles). */
function offer(fx: Fx, x: number, y: number, key: string, icon: IconPix, lift: number): void {
  const d = live.get(fx.gfx.scene);
  if (!d) return;
  const id = cell(x, y);
  d.items.get(id)?.img.destroy();
  const tex = iconTexture(d.scene, `${key}-outlined`, outlined(icon));
  const cx = Math.floor(x) * TS + TS / 2;
  const top = (Math.floor(y) + 1) * TS - lift + 2;
  const img = d.scene.add.image(cx, top, tex).setOrigin(0.5, 1).setDepth(52);
  d.items.set(id, { img, y: top });
}

registerVfx('bazaar.dress', dress);
registerVfx('bazaar.offer', (fx, x, y) => {
  const i = SPOTS.wares.findIndex((s) => s.x + FRAME === Math.floor(x / TS) && s.y + FRAME === Math.floor(y / TS));
  const w = WARE_ORDER[i];
  if (w) offer(fx, x / TS, y / TS, `bazaar-ware-${w}`, wareArt(w), 15);
});
for (const b of BOONS) {
  registerVfx(`bazaar.offer.${b.id}`, (fx, x, y) => offer(fx, x / TS, y / TS, `bazaar-boon-${b.id}`, emblemIcon(b.id as BoonId), 24));
}
registerVfx('bazaar.offer.fortune', (fx) => {
  live.get(fx.gfx.scene)?.cabinet?.setFrame('idle/0');
});
registerVfx('bazaar.gone', (fx, x, y) => {
  const d = live.get(fx.gfx.scene);
  if (!d) return;
  const id = cell(x / TS, y / TS);
  const it = d.items.get(id);
  if (it) {
    it.img.destroy();
    d.items.delete(id);
  }
  const f = SPOTS.fortune;
  if (Math.floor(x / TS) === f.x + FRAME && Math.floor(y / TS) === f.y + FRAME) d.cabinet?.setFrame('spent/0');
});
// A purchase: coins hop out of the stall and a gilt star pops.
registerVfx('shop.buy', (fx, x, y) => {
  fx.burst(x, y - 10, { n: 14, colors: [0xe0a040, 0xffd88a, 0xc9a352], speed: [40, 90], angle: -Math.PI / 2, spread: Math.PI * 0.9, life: [0.35, 0.6], g: 260, sizes: [[2, 2], [1, 1]] });
  fx.star(x, y - 14, 6, 0xfff4c8, 0.16);
});
