/**
 * The Ace sanctum's dressing (DESIGN_BIBLE §10; P3-BZ-T08, T09), view only. The framework draws the fountain and
 * the chest as placeholders and draws no props (Requests #1, #7), so the keeper (`sanctum/keeper.ts`) emits
 * `bazaar.sanctum` on its first tick (dir = suit: 1 ♣, 2 ♦, 3 ♥, 4 ♠) and this dresses the hall through the VFX
 * registry (`Fx.gfx.scene`), at 1× from the pure grids in `sanctum/art.ts`:
 * - the rose window over its sky cells (depth 31, behind the terrain) and the god-rays down from it (an additive
 *   dithered layer over the darkness, breathing slowly) with motes drifting in them: unless the level stands in
 *   COURT's hall biome (`court-sanctum-<s>`, by id), whose room paints the walls, the rose and its light itself;
 * - the two pouring statues (48) and the basin over the fountain's placeholder (49): a pack's `fountain-basin-<S>`
 *   prop by id when registered and its sheet is loaded (clips `idle` ×4, `drained`, glows `idleGlow`/`drainedGlow`
 *   at 100), else BAZAAR's own pip-shaped basin;
 * - the chest over its placeholder (49).
 * The sim's own events finish the story: `fountain.gulp` (a drink below max) stops the pour, drains the basin
 * (0.6 s), pops a heart and a spray of gold motes; `chest.open` opens the chest with a coin burst and a glint.
 * The drain gurgles (`sanctum.fountain.drain`, 0.35 s in). The at-full sip changes nothing here (the fountain is not used up; the sim shows "…already full.").
 */
import type Phaser from 'phaser';
import { audio } from '../../audio/api.ts';
import { registry } from '../packs.ts';
import { registerVfx, type Fx } from '../../phaser/vfx.ts';
import { FRAME } from '../../sim/level/build.ts';
import type { Suit } from '../../schema/index.ts';
import { iconTexture } from './dress.view.ts';
import type { IconPix } from './icons.ts';
import { SANCTUM_SPOTS } from './sanctum/layout.ts';
import { RAYS_H, SANCTUM_INK, basinFrames, chestFrame, rayTexture, roseWindow, statueFrames } from './sanctum/art.ts';

const TS = 16;
const SUITS: readonly Suit[] = ['C', 'D', 'H', 'S'];
const hex = (c: string): number => parseInt(c.slice(1), 16);

interface Hall {
  readonly scene: Phaser.Scene;
  readonly suit: Suit;
  /** A pack's basin sprite (frames `idle/i`, `drained/0`), or null when ours (textures `<key>-basin/i`). */
  readonly propBasin: Phaser.GameObjects.Sprite | null;
  readonly propGlow: Phaser.GameObjects.Image | null;
  readonly basin: Phaser.GameObjects.Image | null;
  readonly statues: Phaser.GameObjects.Image;
  readonly chest: Phaser.GameObjects.Image;
  readonly rays: Phaser.GameObjects.Image | null;
  readonly motes: { r: Phaser.GameObjects.Rectangle; x: number; y: number; v: number; ph: number }[];
  /** Ticks since dressed; the tick the drain began (−1: still full). */
  t: number;
  drained: number;
}

const live = new WeakMap<Phaser.Scene, Hall>();

/** Canvas textures for a list of frames: `key/i`. */
function frames(scene: Phaser.Scene, key: string, list: readonly IconPix[]): string[] {
  return list.map((f, i) => iconTexture(scene, `${key}/${i}`, f));
}

/** Full-grid px of an interior spot: its cell's centre x and the floor under it. */
const at = (s: { x: number; y: number }): { cx: number; floor: number } => ({ cx: (s.x + FRAME) * TS + TS / 2, floor: (s.y + FRAME + 1) * TS });

function dress(fx: Fx, _x: number, _y: number, dir: number): void {
  const scene = fx.gfx.scene;
  if (live.has(scene)) return;
  const suit = SUITS[Math.max(0, Math.min(3, dir - 1))]!;
  const k = `bazaar-sanctum-${suit}`;
  const f = at(SANCTUM_SPOTS.fountain);
  const c = at(SANCTUM_SPOTS.chest);
  const win = SANCTUM_SPOTS.window;
  const wx = Math.round((win.x + FRAME) * TS);
  const wy = Math.round((win.y + FRAME) * TS);

  // The rose window behind the terrain; the god-rays over the darkness, from its centre to the floor. In COURT's
  // hall the rose, its rays and its motes are the hall's.
  const biome = (scene.sys.settings.data as { sim?: { level: { biome: string } } } | undefined)?.sim?.level.biome ?? '';
  const ours = !biome.startsWith('court-sanctum-');
  if (ours) scene.add.image(wx, wy, iconTexture(scene, `${k}-window`, roseWindow(suit))).setOrigin(0.5).setDepth(31);
  const rays = ours ? scene.add.image(wx, wy + 14, iconTexture(scene, `${k}-rays`, rayTexture(suit))).setOrigin(0.5, 0).setDepth(91).setBlendMode('ADD').setAlpha(0.2) : null;

  // The statues and the basin (a pack's prop by id, else ours).
  const st = statueFrames(suit);
  const stKeys = frames(scene, `${k}-statues`, [...st.idle, st.dry]);
  const statues = scene.add.image(f.cx, f.floor, stKeys[0]!).setOrigin(0.5, 1).setDepth(48);
  const prop = registry.prop(`fountain-basin-${suit}`);
  let propBasin: Phaser.GameObjects.Sprite | null = null;
  let propGlow: Phaser.GameObjects.Image | null = null;
  let basin: Phaser.GameObjects.Image | null = null;
  if (prop && scene.textures.exists(prop.sheet)) {
    propBasin = scene.add.sprite(f.cx, f.floor, prop.sheet, 'idle/0').setOrigin(0.5, 1).setDepth(49);
    if (scene.textures.get(prop.sheet).has('idleGlow/0')) propGlow = scene.add.image(f.cx, f.floor, prop.sheet, 'idleGlow/0').setOrigin(0.5, 1).setDepth(100);
  } else {
    const b = basinFrames(suit);
    frames(scene, `${k}-basin`, [...b.idle, ...b.drain, b.drained]);
    basin = scene.add.image(f.cx, f.floor, `${k}-basin/0`).setOrigin(0.5, 1).setDepth(49);
  }
  const chest = scene.add.image(c.cx, c.floor, iconTexture(scene, `${k}-chest`, chestFrame(suit, false))).setOrigin(0.5, 1).setDepth(49);
  iconTexture(scene, `${k}-chest-open`, chestFrame(suit, true));

  // Motes drifting up through the rays (1 px, additive), placed by a hash: the view needs no randomness.
  const light = hex(SANCTUM_INK[suit].water[3]);
  const motes = Array.from({ length: ours ? 16 : 0 }, (_, i) => {
    const h = ((Math.imul(i + 1, 0x9e3779b1) >>> 0) % 1000) / 1000;
    const h2 = ((Math.imul(i + 7, 0x85ebca6b) >>> 0) % 1000) / 1000;
    const x = wx + (h - 0.5) * 120 * (0.3 + h2);
    const y = wy + 8 + h2 * (RAYS_H - 30);
    const r = scene.add.rectangle(Math.round(x), Math.round(y), 1, 1, light).setOrigin(0).setDepth(92).setBlendMode('ADD').setAlpha(0.7);
    return { r, x, y, v: 3 + h * 5, ph: h * 6.28 };
  });

  const hall: Hall = { scene, suit, propBasin, propGlow, basin, statues, chest, rays, motes, t: 0, drained: -1 };
  live.set(scene, hall);

  const tick = (): void => {
    const t = ++hall.t;
    const dry = hall.drained >= 0;
    // The pour (8 fps) and the basin's shimmer (6 fps), or the drain (4 frames over 0.6 s) and the dry basin.
    hall.statues.setTexture(dry ? stKeys[4]! : stKeys[Math.floor(t / 15) % 4]!);
    if (hall.propBasin) {
      hall.propBasin.setFrame(dry ? 'drained/0' : `idle/${Math.floor(t / 20) % 4}`);
      hall.propGlow?.setFrame(dry ? 'drainedGlow/0' : `idleGlow/${Math.floor(t / 20) % 4}`);
    } else if (hall.basin) {
      const since = t - hall.drained;
      const i = !dry ? Math.floor(t / 20) % 4 : since < 72 ? 4 + Math.floor(since / 18) : 8;
      hall.basin.setTexture(`${k}-basin/${i}`);
    }
    // The rays breathe (a slow 6 s swell); dry, they dim a little.
    const breath = 0.16 + 0.06 * Math.sin((t / 120) * ((Math.PI * 2) / 6));
    hall.rays?.setAlpha(dry ? breath * 0.7 : breath);
    for (const m of hall.motes) {
      m.y -= m.v / 120;
      if (m.y < wy + 22) m.y = wy + RAYS_H - 12;
      m.r.setPosition(Math.round(m.x + Math.sin(t / 90 + m.ph) * 3), Math.round(m.y));
      m.r.setAlpha(0.35 + 0.35 * Math.abs(Math.sin(t / 70 + m.ph)));
    }
  };
  scene.events.on('update', tick);
  scene.events.once('shutdown', () => {
    scene.events.off('update', tick);
    live.delete(scene);
  });
}

const HEART: IconPix = (() => {
  const rows = ['.kk.kk.', 'krrkrrk', 'krwrrrk', 'krrrrrk', '.krrrk.', '..krk..', '...k...'];
  const col: Record<string, string> = { k: '#0d0a10', r: '#ff5468', w: '#ffffff' };
  return { w: 7, h: 7, px: rows.join('').split('').map((ch) => col[ch] ?? '') };
})();

/** A small pixel heart rising from (x, y) over 0.9 s, blinking out (beside the sim's "+N"). */
function heartPop(scene: Phaser.Scene, x: number, y: number): void {
  const img = scene.add.image(Math.round(x), Math.round(y), iconTexture(scene, 'bazaar-sanctum-heart', HEART)).setOrigin(0.5, 1).setDepth(112);
  let t = 0;
  const step = (): void => {
    t++;
    img.setY(Math.round(y - Math.min(22, t * 0.35)));
    if (t > 70) img.setAlpha(t % 8 < 4 ? 1 : 0.4);
    if (t > 108) {
      scene.events.off('update', step);
      img.destroy();
    }
  };
  scene.events.on('update', step);
}

registerVfx('bazaar.sanctum', dress);

// A drink below max (the sim's `fountain.gulp` vfx): the pour stops, the basin drains, a heart and gold motes rise.
registerVfx('fountain.gulp', (fx, x, y) => {
  const hall = live.get(fx.gfx.scene);
  const light = hall ? [hex(SANCTUM_INK[hall.suit].water[3]), hex(SANCTUM_INK[hall.suit].water[2])] : [0x9fe8ff, 0xffffff];
  if (hall && hall.drained < 0) {
    hall.drained = hall.t;
    // The basin gurgles empty under the choir swell.
    hall.scene.time.delayedCall(350, () => audio.play('sanctum.fountain.drain', { gain: 0.8 }));
  }
  fx.burst(x, y - 12, { n: 18, colors: [0xe0a040, 0xffd88a, 0xfff4c8, ...light], speed: [20, 60], angle: -Math.PI / 2, spread: Math.PI * 0.7, life: [0.6, 1.1], g: -30, drag: 1.5, sizes: [[1, 1], [2, 2]], jitter: 10 });
  fx.star(x, y - 18, 8, 0xfff4c8, 0.14);
  if (hall) heartPop(hall.scene, x + 14, y - 22);
});

// The chest opens: the lid swings up, coins hop out, a glint.
registerVfx('chest.open', (fx, x, y) => {
  const hall = live.get(fx.gfx.scene);
  if (hall) hall.chest.setTexture(`bazaar-sanctum-${hall.suit}-chest-open`);
  fx.burst(x, y - 6, { n: 16, colors: [0xe0a040, 0xffd88a, 0xc9a352], speed: [50, 100], angle: -Math.PI / 2, spread: Math.PI * 0.8, life: [0.4, 0.7], g: 300, sizes: [[2, 2], [1, 1]] });
  fx.star(x, y - 10, 7, 0xfff4c8, 0.16);
});
