/**
 * Phaser boot (ARCHITECTURE §3, §7.2). Phaser is the level view only and does not own the clock: after boot
 * its loop sleeps, and our FixedLoop calls `step()` once per level frame after the sim ticks (verified P2-T01).
 */
import Phaser from 'phaser';
import { GRID_H, GRID_W } from '../core/scaler.ts';
import { loadAtlases } from './assets.ts';
import { LevelScene, type LevelSceneData } from './LevelScene.ts';

export interface LevelView {
  readonly game: Phaser.Game;
  readonly canvas: HTMLCanvasElement;
  /** (Re)starts the level scene. It is created on the next `render`. */
  start(data: LevelSceneData): void;
  /** Renders one Phaser frame (scene update + render) with this frame's interpolation alpha and look input. */
  render(alpha: number, look: -1 | 0 | 1, nowMs: number, dtMs: number): void;
  /** The scene (camera scroll for aiming, frame count for checks). */
  readonly scene: LevelScene;
}

export function bootPhaser(parent: HTMLElement, before: Element | null): Promise<LevelView> {
  return new Promise((resolve) => {
    new Phaser.Game({
      type: Phaser.WEBGL,
      width: GRID_W,
      height: GRID_H,
      parent,
      pixelArt: true,
      roundPixels: true,
      antialias: false,
      backgroundColor: '#0d0a10',
      banner: false,
      disableContextMenu: true,
      scale: { mode: Phaser.Scale.NONE },
      input: { keyboard: false, gamepad: false },
      scene: [],
      callbacks: {
        postBoot: (g) => {
          // Phaser calls postBoot *before* `loop.start()`, which would wake a loop slept here; sleep it in a
          // microtask instead, after the start and before its first RAF (P2-T01 finding).
          queueMicrotask(() => g.loop.sleep());
          const canvas = g.canvas;
          canvas.id = 'phaser';
          // Keep the stack order: three → Phaser → #ui (ARCHITECTURE §7.1).
          if (before && canvas.parentElement === parent) parent.insertBefore(canvas, before);
          const scene = new LevelScene();
          g.scene.add('level', scene, false);
          // Atlases first (ARCHITECTURE §8.2), so scenes never wait on a loader.
          void loadAtlases(g.textures).then((keys) => {
            if (keys.length) console.info(`[assets] atlases: ${keys.join(', ')}`);
            resolve({
            game: g,
            canvas,
            scene,
            start: (data) => {
              if (g.scene.isActive('level')) scene.scene.restart(data);
              else g.scene.start('level', data);
            },
            render: (alpha, look, nowMs, dtMs) => {
              scene.alpha = alpha;
              scene.look = look;
              g.step(nowMs, dtMs);
            },
            });
          });
        },
      },
    });
  });
}
