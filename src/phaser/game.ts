/**
 * Phaser boot (ARCHITECTURE §3, §7.2). Phaser is the level view only and does not own the clock:
 * after boot its loop sleeps, and our FixedLoop calls `step()` once per level frame after the sim ticks.
 * P2-T01 verified `game.loop.sleep()` + `game.step()` on Phaser 3.90 (see `verifyStepped`).
 */
import Phaser from 'phaser';
import { GRID_H, GRID_W } from '../core/scaler.ts';

/** Placeholder scene until LevelScene (P2-T04): a graybox card so the stack can be seen and stepped. */
class StubScene extends Phaser.Scene {
  updates = 0;
  private label?: Phaser.GameObjects.Text;
  private marker?: Phaser.GameObjects.Rectangle;

  constructor() {
    super('stub');
  }

  create(data: { card?: string }): void {
    const cw = 15 * 16;
    const ch = 21 * 16;
    const x = (GRID_W - cw) / 2;
    const y = (GRID_H - ch) / 2;
    this.add.rectangle(x, y, cw, ch, 0x3f4f7a).setOrigin(0);
    this.add.rectangle(x + 32, y + 32, cw - 64, ch - 64, 0x141a35).setOrigin(0);
    this.label = this.add.text(GRID_W / 2, y + 48, data.card ?? 'level', { fontFamily: 'Silkscreen', fontSize: '8px', color: '#ecdfc2' }).setOrigin(0.5, 0);
    this.marker = this.add.rectangle(x + 32, y + ch - 48, 8, 8, 0xf0a33a).setOrigin(0);
  }

  override update(): void {
    this.updates++;
    // A dot that walks with Phaser's own updates: it moves only when we step the game.
    if (this.marker) this.marker.x = (GRID_W - 15 * 16) / 2 + 32 + ((this.updates * 2) % (15 * 16 - 72));
    this.label?.setText(`${(this.scene.settings.data as { card?: string }).card ?? 'level'} · step ${this.updates}`);
  }
}

export interface LevelView {
  readonly game: Phaser.Game;
  readonly canvas: HTMLCanvasElement;
  /** Renders one Phaser frame (scene update + render). Our loop calls it in `level` mode. */
  step(nowMs: number, dtMs: number): void;
  /** Starts the stub scene for a card (LevelScene replaces it in P2-T04). */
  showStub(card: string): void;
  /** How many updates the stub scene has run (proves stepping works). */
  stubUpdates(): number;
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
          // Phaser calls postBoot *before* `loop.start()`, which would wake a loop slept here; sleep it
          // in a microtask instead, after the start and before its first RAF (P2-T01 finding).
          queueMicrotask(() => g.loop.sleep());
          const canvas = g.canvas;
          canvas.id = 'phaser';
          // Keep the stack order: three → Phaser → #ui (ARCHITECTURE §7.1).
          if (before && canvas.parentElement === parent) parent.insertBefore(canvas, before);
          g.scene.add('stub', StubScene, false);
          resolve({
            game: g,
            canvas,
            step: (nowMs, dtMs) => g.step(nowMs, dtMs),
            showStub: (card) => {
              if (g.scene.isActive('stub')) g.scene.getScene('stub').scene.restart({ card });
              else g.scene.start('stub', { card });
            },
            stubUpdates: () => (g.scene.getScene('stub') as StubScene | null)?.updates ?? 0,
          });
        },
      },
    });
  });
}
