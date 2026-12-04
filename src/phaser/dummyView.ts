/**
 * The training dummy in the view (P2-T06): a straw-stuffed burlap sack on a wooden post with crossbar arms, a rope
 * belt and a stitched cross for a face (20×30 px, 1-bit, flat shading, its darkest colour as the outline). It flashes
 * white on a hit and sways away from the blow in whole-pixel steps (no rotation). Reads the sim only.
 */
import type Phaser from 'phaser';
import type { DummyState } from '../sim/level/dummy.ts';
import { COMBAT } from '../sim/tuning.ts';

const KEY = 'fx-dummy';
const TS = 16;

/** Letter-art, bottom row = the feet. o outline, w wood, W wood light, s straw, S straw light, b burlap, B burlap light, r rope. */
const ART = [
  '.......oooooo.......',
  '......obbBBBbo......',
  '.....obBBBBBBbo.....',
  '.....obBoBBoBbo.....',
  '.....obBBooBBbo.....',
  '.....obBBooBBbo.....',
  '.....obBoBBoBbo.....',
  '.....obbBBBBbbo.....',
  '......obbbbbbo......',
  'oooooooooWWooooooooo',
  'oSssWWWWWWWWWWWWssSo',
  'oooooooobsSSbooooooo',
  '.......obsSSSbo.....',
  '......obssSSSsbo....',
  '......obsSSSSsbo....',
  '......orrrrrrrro....',
  '......obsSSSSsbo....',
  '......obsSSSSsbo....',
  '......obssSSssbo....',
  '.......obsssbbo.....',
  '........oowWoo......',
  '.........owWo.......',
  '.........owWo.......',
  '.........owWo.......',
  '.........owWo.......',
  '.........owWo.......',
  '.........owWo.......',
  '........oowWoo......',
  '......oowwwWwwoo....',
  '.....oooooooooooo...',
];
const PAL: Record<string, string> = {
  o: '#1f1812', w: '#4a3426', W: '#6e5038', s: '#8a6f3a', S: '#b79a5a', b: '#7d6a4e', B: '#a8916a', r: '#3a2a22',
};

function makeTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(KEY)) return;
  const h = ART.length;
  const w = ART[0]!.length;
  const tex = scene.textures.createCanvas(KEY, w, h);
  if (!tex) return;
  const g = tex.getContext();
  ART.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const c = PAL[ch];
      if (!c) return;
      g.fillStyle = c;
      g.fillRect(x, y, 1, 1);
    }),
  );
  tex.refresh();
}

/** Whole-pixel sway offsets over the sway's life (away from the blow, back past centre, settle). */
const SWAY = [2, 2, 2, 1, 1, 0, -1, -1, 0, 0];

export class DummyView {
  private readonly sprites = new Map<number, Phaser.GameObjects.Image>();

  constructor(private readonly scene: Phaser.Scene) {
    makeTexture(scene);
  }

  update(list: readonly DummyState[]): void {
    for (const d of list) {
      let s = this.sprites.get(d.uid);
      if (!s) {
        s = this.scene.add.image(0, 0, KEY).setOrigin(0.5, 1).setDepth(55);
        this.sprites.set(d.uid, s);
      }
      const k = d.sway > 0 ? SWAY[Math.min(SWAY.length - 1, Math.floor(((COMBAT.dummySwayTicks - d.sway) / COMBAT.dummySwayTicks) * SWAY.length))]! : 0;
      s.setPosition(Math.round(d.x * TS) + k * d.swayDir, Math.round(d.y * TS));
      if (d.flash > 0) s.setTintFill(0xffffff);
      else s.clearTint();
    }
  }
}
