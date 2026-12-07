/**
 * `weald-rosebush` (P3-DI-T12): a mound of the Weald's thorn roses, maroon leaves on dark canes, seven blooms open in
 * the dusk (blood red with a pink heart, a cream glint). 24×16, `back`.
 */
import { art, OUTLINE, Pix, propSheet } from '../propkit.ts';

const p = new Pix(24, 16);
art(p, 0, 3, `
.........aab...aa
......aabbbba.abba
....aabbcbbbaabbbaa
...abbcbbbbbbbbcbbba
..abbbbbabbbcbbbbbbba
.abbabbbbbbbbbbabbbbba
.abbbbcbbbabbbbbbbcbba
abbbbbbbbbbbbbabbbbbbba
abababbbabbbbbbbbabbbba
aaqaabaaabaabaabaaqaaaa
.aqqaaqaaqaaqaaqaaqqqa.
..qkq.qqkqq.qqkqq.qkq..
...k...k.l...k.l...k...
`);
// The blooms.
const ROSE = `
dgd
gfg
dgd
`;
for (const [x, y] of [[5, 5], [14, 4], [8, 8], [17, 7], [2, 10], [12, 10], [19, 11]] as const) art(p, x, y, ROSE);
for (const [x, y] of [[10, 5], [21, 9], [6, 12], [16, 12]] as const) art(p, x, y, 'd');
p.outline(OUTLINE);

export default propSheet('diamonds-prop-weald-rosebush', 24, 16, [p]);
