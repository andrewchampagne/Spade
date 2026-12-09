/**
 * The fallen cherub's and the winged head's effects (P3-SP-T03, redrawn T10; the hooks: `kit.view.ts`). The squash's
 * last frame: the crimson eyes flare (`spades.<id>.glint`, between the eyes on the squashed face: 6 px ahead and 7 up
 * on the Inkling's 24×24 frame, 3 and 4 on the inklet's). The hop: a few ink beads flicked off the floor. The landing: a splat, ink beads either side and a breath of
 * cloud. Struck: ink spatter away from Nil. The split (the Inkling's death): a burst of ink and the two inklets pop out
 * of it; the death's own effect is the splash. The inklet's death: a small splash.
 */
import { registerVfx, type Fx } from '../../../../phaser/vfx.ts';
import { dust, eyeFlare, flash, fwd, spatter, UP } from './kit.view.ts';

const EYE = { inkling: { x: 6, y: 7, r: 3 }, inklet: { x: 3, y: 4, r: 2 } } as const;

function hopFx(id: 'inkling' | 'inklet', s: number): void {
  const eye = EYE[id];
  registerVfx(`spades.${id}.glint`, (fx, x, y, dir) => eyeFlare(fx, x + dir * eye.x, y - eye.y, eye.r));
  registerVfx(`spades.${id}.hop`, (fx, x, y, dir) => {
    spatter(fx, x - dir * 2, y - 1, Math.round(3 * s), fwd(-dir) - dir * 0.9, 0.7, 0.6 * s);
    dust(fx, x - dir * 3, y, -dir, 1, 0.6 * s);
  });
  registerVfx(`spades.${id}.land`, (fx, x, y) => {
    for (const d of [-1, 1]) spatter(fx, x + d * 4 * s, y - 1, Math.round(2 * s), UP + d * 0.9, 0.5, 0.7 * s);
    dust(fx, x - 4 * s, y, -1, 1, 0.5 * s);
    dust(fx, x + 4 * s, y, 1, 1, 0.5 * s);
  });
  registerVfx(`cue.enemy.${id}.hurt`, (fx, x, y, dir) => {
    fx.star(x, y + 8 * s, Math.round(3 * s), 0xffffff, 0.07);
    spatter(fx, x, y + 8 * s, Math.round(5 * s), fwd(-dir) - dir * 0.4, 1, 0.9);
  });
}
hopFx('inkling', 1);
hopFx('inklet', 0.6);

/** A splash (at its middle): a crimson-white flash of the eye going out, ink flung up and round, beads on the floor. */
function splash(fx: Fx, x: number, y: number, s: number): void {
  flash(fx, x, y, 5 * s, 0.08, [0xffffff, 0xff5468, 0xc0263b]);
  spatter(fx, x, y, Math.round(10 * s), UP, 2.4, 1.1 * s);
  fx.ring(x, y + 4 * s, 2, 12 * s, 0x4a4166, 0.12);
}
registerVfx('enemy.inkling', (fx, x, y) => splash(fx, x, y, 1));
registerVfx('enemy.inklet', (fx, x, y) => splash(fx, x, y, 0.6));

/** The split (at the feet): two gouts of ink thrown up either side where the inklets pop out. */
registerVfx('spades.inkling.split', (fx, x, y) => {
  for (const d of [-1, 1]) spatter(fx, x + d * 5, y - 4, 5, UP + d * 0.5, 0.5, 1.2);
});
