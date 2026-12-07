/**
 * `weald-perch` (P3-DI-T12): the falconers' perch in the mews (3♦): a padded crossbar on an oak post, an azure hood
 * with a gold plume resting on it, the jesses hanging, a falconer's gauntlet on its hook. 16×24, `back`.
 */
import { art, KEY, OUTLINE, Pix, propSheet } from '../propkit.ts';

const p = new Pix(16, 24);
const K = (c: string): number => KEY[c]!;
p.r(7, 7, 2, 15, K('m')).r(8, 7, 1, 15, K('l'));
p.r(3, 21, 10, 1, K('m')).r(2, 22, 12, 2, K('l')).r(2, 22, 12, 1, K('m'));
// The padded bar.
p.r(1, 5, 14, 2, K('c')).r(1, 5, 14, 1, K('d')).r(1, 7, 14, 1, K('b'));
p.p(0, 6, K('m')).p(15, 6, K('m'));
// The hood on the bar.
art(p, 2, 1, `
..j.
.yyx
yyyx
yhxx
`);
// The jesses and the gauntlet on its hook.
art(p, 11, 8, `
f.
f.
.f
`);
art(p, 9, 10, `
.kk..
.n...
nnmm.
nnmml
.nmml
.mml.
.ff..
`);
p.outline(OUTLINE);

export default propSheet('diamonds-prop-weald-perch', 16, 24, [p]);
