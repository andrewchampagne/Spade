/**
 * The Duskwolf's effects (P3-HE-T03; the hooks: `kit.view.ts`). The tell (the crouch): grit scuffed from its forepaws.
 * The glint on its fangs at the windup's last frame. The pounce (the brain's `hearts.duskwolf.pounce`): dust and grit
 * off the hind paws, a kick of the camera; the lope: dust behind its paws. The landing: dust either side and a thump;
 * the skid: dust thrown forward off its braced forepaws; the turn: a flick of grit. Struck: a star and fur tufts away
 * from Nil. Death: fur tufts, dust where it falls, its ember spirit. Offsets follow its sheet (64×36, the body's centre
 * on the frame's centre, the paws on row 35): the fang glint 23 px ahead and 7 up in the crouch.
 */
import { registerVfx } from '../../../../phaser/vfx.ts';
import { dust, flash, fwd, glint, grit, spirit, tufts, UP } from './kit.view.ts';

const FANG = { x: 23, y: 7 } as const;

/** The tell (the cue 16 px over the feet): it sinks into the crouch, grit scuffed from its forepaws. */
registerVfx('cue.enemy.duskwolf.tell', (fx, x, y0, dir) => {
  const feet = y0 + 16;
  dust(fx, x + dir * 9, feet, -dir, 1, 0.6);
  grit(fx, x + dir * 9, feet - 1, UP - dir * 0.6, 3, 0.5, 0.8);
});

registerVfx('hearts.duskwolf.glint', (fx, x, y, dir) => glint(fx, x + dir * FANG.x, y - FANG.y, 4));

/** The pounce (at the feet): dust and grit off the hind paws, a kick of the camera. */
registerVfx('hearts.duskwolf.pounce', (fx, x, y, dir) => {
  dust(fx, x - dir * 10, y, -dir, 3, 1.3);
  grit(fx, x - dir * 10, y - 1, fwd(-dir) - dir * 0.5, 5, 1.1, 0.6);
  fx.juice.kick(Math.sign(dir || 1), 0);
});

/** The lope (every few ticks): a little dust behind its paws. */
registerVfx('hearts.duskwolf.lope', (fx, x, y, dir) => dust(fx, x - dir * 10, y, -dir, 1, 0.8));

/** The landing (at the feet): dust either side, grit, a thump. */
registerVfx('hearts.duskwolf.land', (fx, x, y, dir) => {
  for (const d of [-1, 1]) dust(fx, x + d * 8, y, d, 2, 1);
  grit(fx, x + dir * 6, y - 1, UP, 5, 0.9, 1.2);
  fx.juice.kick(0, 1);
});

/** The skid (at the feet): dust thrown forward off its braced forepaws. */
registerVfx('hearts.duskwolf.skid', (fx, x, y, dir) => {
  dust(fx, x + dir * 12, y, dir, 3, 1.2);
  grit(fx, x + dir * 13, y - 1, fwd(dir) - dir * 0.5, 4, 0.9, 0.6);
});

/** The turn (at the feet): a flick of grit as it wheels round. */
registerVfx('hearts.duskwolf.turn', (fx, x, y, dir) => dust(fx, x - dir * 4, y, -dir, 2, 0.8));

/** Struck (the cue 16 px up): a star and fur tufts torn away from Nil. */
registerVfx('cue.enemy.duskwolf.hurt', (fx, x, y, dir) => {
  fx.star(x, y + 4, 3, 0xffffff, 0.07);
  tufts(fx, x, y + 4, fwd(-dir), 5, 1);
});

/** Death (at its middle): a warm flash, fur tufts drifting, dust where it falls, its ember spirit. */
registerVfx('enemy.duskwolf', (fx, x, y, dir) => {
  flash(fx, x, y, 7, 0.1);
  tufts(fx, x, y, UP, 9, 1);
  dust(fx, x - dir * 8, y + 10, -dir, 2, 0.9);
  spirit(fx, x, y - 6);
  fx.light(x, y, 28, 0xffd36e, 0.14);
});
