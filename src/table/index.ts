/**
 * The table's boot (ARCHITECTURE §3, §7): the first canvas of the stack, the scene, the pixel post at 640×360 and
 * the view packs' faces and sequences (ARCHITECTURE §4.5: view packs are discovered by the view side).
 */
import type { ViewPack } from '../schema/index.ts';
import { GRID_H, GRID_W } from '../core/scaler.ts';
import { TABLE_POST_PALETTE } from './art/palette.ts';
import { loadFaceFonts } from './cards/pixelDraw.ts';
import { registerFaces } from './faces.ts';
import { PixelRenderer } from './render/pixelRenderer.ts';
import { TablePost } from './render/tablePost.ts';
import { registerSequences } from './sequences.ts';
import { TableScene } from './TableScene.ts';

export interface TableView {
  readonly canvas: HTMLCanvasElement;
  readonly scene: TableScene;
  /** Draws one frame: interpolated poses, the post, the present. */
  render(alpha: number, realDt: number): void;
}

let packsRegistered = false;

/** Registers every view pack's faces and sequences (once). */
function registerViewPacks(): void {
  if (packsRegistered) return;
  packsRegistered = true;
  const found = import.meta.glob<{ default: ViewPack }>(['../content/*/index.view.ts', '../content/*/index.view.tsx'], { eager: true });
  for (const m of Object.values(found)) {
    const pack = m.default;
    if (pack.faces) registerFaces(pack.faces, pack.id);
    if (pack.sequences) registerSequences(pack.sequences, pack.id);
  }
}

export async function createTable(parent: HTMLElement, before: Element | null): Promise<TableView> {
  const canvas = document.createElement('canvas');
  canvas.id = 'table';
  parent.insertBefore(canvas, before);
  const px = new PixelRenderer(canvas);
  await loadFaceFonts();
  registerViewPacks();
  const scene = new TableScene(GRID_W / GRID_H);
  await scene.init(px.gl);
  const post = new TablePost(px.gl, GRID_W, GRID_H);
  post.setPalette([...TABLE_POST_PALETTE]);
  let cursor = '';
  return {
    canvas,
    scene,
    render(alpha, realDt) {
      scene.update(alpha, realDt);
      px.present(post.render(scene.scene, scene.camera, realDt));
      const c = scene.cursor();
      if (c !== cursor) canvas.style.cursor = cursor = c;
    },
  };
}
