/**
 * ♣ prop `spore-drift` (32×32, back): a slow cloud of cyan spores rising off a glowcap bed. Background life: 4 frames
 * looping, each mote rising 2 px a frame and wrapping, swaying a pixel; the bright motes glow.
 */
import { K, propSheet } from '../propkit.ts';
import { h, Pix } from '../../core/gridkit.ts';

const MOTES = Array.from({ length: 16 }, (_, i) => ({ x: 3 + Math.floor(h(41, i) * 26), y: Math.floor(h(42, i) * 32), c: i % 4 === 0 ? K['t']! : i % 2 ? K['s']! : K['q']! }));
const frame = (f: number): Pix => {
  const p = new Pix(32, 32);
  for (const [i, m] of MOTES.entries()) {
    const y = (((m.y - f * 2) % 32) + 32) % 32;
    p.p(m.x + ((f + i) % 4 === 0 ? 1 : 0), y, y < 6 ? K['n']! : m.c);
  }
  return p;
};

export default propSheet('clubs-prop-spore-drift', [0, 1, 2, 3].map(frame));
