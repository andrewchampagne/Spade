/**
 * Boot stub (P1-T02): a blank 640×360 canvas, integer-scaled on the ink letterbox.
 * Phase 2 (P2-T01) replaces this with the app shell: canvas stack (three + Phaser), Preact root, loop, input.
 */
import { GRID_H, GRID_W, attachScaler } from './core/scaler.ts';

const stage = document.getElementById('stage');
if (!stage) throw new Error('#stage missing from index.html');

const canvas = document.createElement('canvas');
canvas.width = GRID_W;
canvas.height = GRID_H;
canvas.id = 'boot';
stage.prepend(canvas);

const g = canvas.getContext('2d');
if (g) {
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#121a3a'; // the table's midnight felt, so the stage reads against the ink letterbox
  g.fillRect(0, 0, GRID_W, GRID_H);
  g.fillStyle = '#c9a352'; // gilt
  g.fillRect(0, 0, GRID_W, 1);
  g.fillRect(0, GRID_H - 1, GRID_W, 1);
  g.fillRect(0, 0, 1, GRID_H);
  g.fillRect(GRID_W - 1, 0, 1, GRID_H);
}

attachScaler(stage, (s) => {
  stage.dataset['scale'] = String(s);
});
