/**
 * ♣ prop `lantern-chain` (16×48, back, hangs: top-aligned under a ceiling): two small amber lanterns strung on one
 * chain. Background life: it sways (4 frames), each row shifted by up to 2 px at the bottom; no rotation.
 */
import { K, propSheet } from '../propkit.ts';
import { Pix } from '../../core/gridkit.ts';

const LANTERN = ['.ouo.', 'oefeo', 'ofgfo', 'ofhfo', 'oefeo', '.ouo.', '..e..'];
const still = new Pix(16, 48);
for (let y = 0; y < 44; y++) still.p(7, y, y % 2 ? K['u']! : K['v']!);
const hang = (top: number): void => LANTERN.forEach((row, dy) => [...row].forEach((ch, dx) => ch !== '.' && still.p(5 + dx, top + dy, K[ch]!)));
hang(18);
hang(37);

const sway = (s: number): Pix => {
  const o = new Pix(16, 48);
  for (let y = 0; y < 48; y++) {
    const dx = Math.round((s * y) / 47);
    for (let x = 0; x < 16; x++) o.p(x + dx, y, still.get(x, y));
  }
  return o;
};

export default propSheet('clubs-prop-lantern-chain', [sway(0), sway(2), sway(0), sway(-2)]);
