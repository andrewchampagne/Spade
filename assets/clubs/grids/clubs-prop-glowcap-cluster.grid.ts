/** ♣ prop `glowcap-cluster` (32×24, back): four glowcaps of falling height on a moss hummock; the gills and spots glow cyan. */
import { K, mushroom, propSheet } from '../propkit.ts';
import { Pix } from '../../core/gridkit.ts';

const p = new Pix(32, 24);
p.r(3, 22, 26, 2, K['m']!).r(6, 21, 19, 1, K['n']!).r(9, 20, 9, 1, K['n']!);
mushroom(p, 11, 21, 9, 6, [-3, 1, 3]);
mushroom(p, 21, 22, 5, 4, [-1, 2]);
mushroom(p, 5, 23, 3, 3, [0]);
mushroom(p, 27, 23, 2, 2);
p.outline(K['o']!);

export default propSheet('clubs-prop-glowcap-cluster', [p]);
