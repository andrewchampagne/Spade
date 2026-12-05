/** ♣ prop `oil-barrel` (16×16, actor; 6♣'s lamplighters' cellars): a staved root-wood barrel in iron bands, lamp oil pooled black at its foot. */
import { art, propSheet } from '../propkit.ts';

const p = art(16, 16, `
...oooooooooo...
..obccbccbccbo..
..ouvvvvvvvvuo..
.obbcbbcbbcbbbo.
.obbcbbcbbcbbbo.
.obbcbbcbbcbbbo.
.ouvvvvvvvvvvuo.
.obbcbbcbbcbbbo.
.obbcbbcbbcbbbo.
.obacbacbacbabo.
.ouvvvvvvvvvvuo.
..oaabaabaabao..
..oaaaaaaaaaao..
...oooooooooo...
.ooiioooooooiioo
..oooooooooooo..`);

export default propSheet('clubs-prop-oil-barrel', [p]);
