/**
 * The Bell Warden's effects (P3-SP-T14; the hooks: `kit.view.ts`). Brain ids at the feet (`.censer` for the censer;
 * the daze at Nil's feet). Offsets are the 96×64 sheet's: the great bell's middle 16 px ahead and 17 up while he lifts
 * it to toll, the censer's bell whirled 46 px up; the glints on the mallet's head (20 px behind, 39 up), the censer's
 * bell (16 ahead, 38 up), the bell's lip drawn back (3 ahead, 7 up) and the censer's drawn back low behind (27 back, 7
 * up). The toll: a bronze flash and rings of sound thrown out to the toll's reach (2 tiles, 32 px; the censer's 2.5,
 * 40 px), the camera kicked; the hum: a thin ring and a few bronze motes as the bell trembles. The daze: pale stars
 * circling over Nil's head for its 0.5 s. The bash: speed lines, then the bell's lip strikes ahead (a bronze clang of
 * sparks, cloud dust); the haul: dust where the lip drags. The clang (a frontal blow on the bell): bronze sparks and a
 * small ring. Struck: ink and a star. Death: a bronze flash, ink, the soul.
 */
import { chips, motes, registerVfx, type Fx } from '../../../../phaser/vfx.ts';
import { BRONZE, dust, flash, fwd, glint, groundBurst, INK, PALE, PEARL_LIGHT, soul, spatter, UP } from './kit.view.ts';

type Draw = (fx: Fx, x: number, y: number, dir: number, censer: boolean) => void;
/** Registers an effect for both looks (`<id>` and `<id>.censer`). */
const both = (id: string, draw: Draw): void => {
  registerVfx(`spades.bell-warden.${id}`, (fx, x, y, dir) => draw(fx, x, y, dir, false));
  registerVfx(`spades.bell-warden.${id}.censer`, (fx, x, y, dir) => draw(fx, x, y, dir, true));
};
const SOUND = 0xf4e3b5;
const BRONZE_LIGHT = 0xc48a45;

/** Where the bell rings out (px from the feet). */
const bellAt = (x: number, y: number, dir: number, censer: boolean): [number, number] => (censer ? [x + dir * 3, y - 46] : [x + dir * 16, y - 17]);

both('tell', (fx, x, y, dir, censer) => {
  const [bx, by] = bellAt(x, y, dir, censer);
  fx.burst(bx, by, { n: 4, ramp: BRONZE, speed: [8, 20], angle: UP, spread: 1.4, life: [0.3, 0.5], drag: 2.5, glow: 1, flicker: 8, sizes: [[1, 1]] });
  dust(fx, x - dir * 5, y, -dir, 1, 0.5);
});
both('glint', (fx, x, y, dir, censer) => (censer ? glint(fx, x + dir * 16, y - 38, 5) : glint(fx, x - dir * 20, y - 39, 5)));

/** The toll: a bronze flash on the bell, rings of sound out to its reach, a kick. */
both('ring', (fx, x, y, dir, censer) => {
  const [bx, by] = bellAt(x, y, dir, censer);
  const R = censer ? 40 : 32;
  flash(fx, bx, by, 6, 0.1, [0xffffff, 0xfff4c8, SOUND, BRONZE_LIGHT]);
  fx.ring(x, y - 18, 6, R, SOUND, 0.24, 2);
  fx.ring(x, y - 18, 4, R * 0.7, PALE, 0.32);
  fx.lines(bx, by, 8, 6, 16, SOUND, 0.1);
  fx.light(x, y - 18, R, PEARL_LIGHT, 0.22);
  fx.juice.kick(0, 2);
});
both('hum', (fx, x, y, dir, censer) => {
  const [bx, by] = bellAt(x, y, dir, censer);
  fx.ring(bx, by, 4, 12, SOUND, 0.18);
  motes(fx, bx, by - 2, 2, BRONZE, 14, 5);
});

/** The daze (at Nil's feet): pale stars circling over his head, a ringing flash. */
both('daze', (fx, x, y) => {
  fx.star(x, y - 26, 3, 0xfff4c8, 0.1);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    fx.burst(x + Math.cos(a) * 6, y - 25 + Math.sin(a) * 2, { n: 1, ramp: [0xffffff, 0xfff4c8, SOUND], speed: [10, 14], angle: a + Math.PI / 2, spread: 0.2, life: [0.45, 0.5], drag: 0.5, glow: 1, flicker: 6, sizes: [[1, 1]] });
  }
  fx.ring(x, y - 12, 4, 14, SOUND, 0.14);
});

both('tell.bash', (fx, x, y, dir) => {
  dust(fx, x - dir * 6, y, -dir, 2, 0.6);
  fx.burst(x + dir * 8, y - 14, { n: 3, ramp: BRONZE, speed: [6, 14], angle: UP, spread: 1, life: [0.3, 0.45], drag: 2, glow: 1, sizes: [[1, 1]] });
});
both('glint.bash', (fx, x, y, dir, censer) => (censer ? glint(fx, x - dir * 27, y - 7, 5) : glint(fx, x + dir * 3, y - 7, 5)));

/** The bash's swing: speed lines along the drive (the censer's over his head and down in front). */
both('swing', (fx, x, y, dir, censer) => {
  if (censer) fx.lines(x + dir * 14, y - 30, 5, 12, 30, PALE, 0.09, fwd(dir) - dir * 0.9, 0.9);
  else fx.lines(x + dir * 10, y - 14, 4, 8, 22, PALE, 0.08, fwd(dir), 0.35);
});

/** The bell's lip strikes ahead: a bronze clang of sparks, a pale flash, cloud dust where it bites. */
both('strike', (fx, x, y, dir, censer) => {
  const sx = x + dir * (censer ? 37 : 28);
  const sy = y - (censer ? 14 : 12);
  flash(fx, sx, sy, 5, 0.08, [0xffffff, 0xfff4c8, SOUND, BRONZE_LIGHT]);
  fx.burst(sx, sy, { n: 7, ramp: BRONZE, speed: [50, 120], angle: fwd(dir), spread: 1.4, life: [0.15, 0.3], drag: 4, glow: 1, streak: 0.02 });
  fx.ring(sx, sy, 3, 14, SOUND, 0.12);
  dust(fx, sx, y, dir, 2, 1);
});
both('haul', (fx, x, y, dir, censer) => {
  const hx = x + dir * (censer ? 30 : 26);
  dust(fx, hx, y, -dir, 2, 0.8);
  chips(fx, hx, y - 1, 2, [0xdcdbe9, 0xb9b8d0, 0x9796b5], 0.5);
});

both('turn', (fx, x, y, dir) => dust(fx, x + dir * 6, y, dir, 2, 0.6));
both('step', (fx, x, y, dir) => dust(fx, x - dir * 3, y, -dir, 1, 0.5));

/** A frontal blow clangs off the bell: bronze sparks back at Nil, a small ring of sound. */
both('clang', (fx, x, y, dir, censer) => {
  const cx = x + dir * (censer ? 10 : 12);
  const cy = y - 12;
  fx.star(cx, cy, 3, 0xfff4c8, 0.08);
  fx.burst(cx, cy, { n: 6, ramp: BRONZE, speed: [40, 100], angle: fwd(dir), spread: 1.6, life: [0.12, 0.25], drag: 4, glow: 1, streak: 0.018 });
  fx.ring(cx, cy, 3, censer ? 9 : 13, SOUND, 0.14);
});

/** Struck (the cue at his middle): a star and ink spattered away from Nil. */
registerVfx('cue.enemy.bell-warden.hurt', (fx, x, y, dir) => {
  fx.star(x, y, 3, 0xffffff, 0.07);
  spatter(fx, x, y, 5, fwd(-dir) - dir * 0.3, 1.2, 0.8);
});

/** Death (at his middle): a bronze flash, ink, the robe's dust as he falls, the soul. */
registerVfx('enemy.bell-warden', (fx, x, y, dir) => {
  flash(fx, x, y - 4, 7, 0.12, [0xffffff, SOUND, BRONZE_LIGHT, 0x8a5a2b]);
  spatter(fx, x, y, 10, UP, 1.8, 1);
  chips(fx, x, y - 6, 8, INK, 1);
  groundBurst(fx, x + dir * 12, y + 17, 0.8);
  soul(fx, x, y - 10);
});
