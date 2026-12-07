/**
 * ♦ framework props (DESIGN_BIBLE §12.4): the `lantern` entity as the Weald's torchlight. Hanging (a ceiling above):
 * an iron cresset on a chain, a crown of flame in its basket. Standing (a floor below): a pitch torch on an oak stake,
 * an iron cup at its head. 16×24 frames: hanging art top-aligned (the cell's top), standing art bottom-aligned (the
 * cell's floor), as `src/phaser/biomeView.ts` places them. `*Glow` = the flame pixels only, drawn above the darkness;
 * the view swaps frame 1 in at random (flicker). Drawn new. `DIAMONDS` only.
 */
import { DIAMONDS } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';

const W = 16;
const H = 24;
const r = DIAMONDS.ramps;
const st = r['steel']!;
const bk = r['bark']!;
const lf = r['foliage']!;
const rg = r['roseGold']!;
const palette = ['#000000', r['shadow']![0]!, r['shadow']![1]!, st[0]!, st[1]!, st[2]!, bk[0]!, bk[1]!, bk[2]!, lf[2]!, lf[3]!, rg[0]!, rg[1]!, r['torch']![0]!];
/** o p shadow · i j u steel · k l m bark · c d foliage · e f rose-gold · g torch. */
const KEY: Record<string, number> = { o: 1, p: 2, i: 3, j: 4, u: 5, k: 6, l: 7, m: 8, c: 9, d: 10, e: 11, f: 12, g: 13 };
const EMISSIVE = new Set([KEY.c!, KEY.d!, KEY.e!, KEY.f!, KEY.g!]);

const art = (s: string, topAligned: boolean): Pix => {
  const n = s.split('\n').filter((l) => l.trim().length).length;
  return new Pix(W, H).art(0, topAligned ? 0 : H - n, s, KEY);
};

/** Flame, two frames: the tips lean one way, then the other. */
const flame = (f: 0 | 1): string =>
  f
    ? `
.......c.d......
......cdgd.c....
.....cgefgdc....
.....dgffgec....
......dgfgd.....`
    : `
......d..c......
....c.dgc.......
....cdgfegc.....
.....cgffgd.....
......dgfgd.....`;

/** The cresset on its chain. */
const hang = (f: 0 | 1): Pix =>
  art(
    `
.......j........
.......i........
.......j........
.......i........
.......j........
......iji.......${flame(f)}
...ijuuuuuuji...
....ijjjjjji....
.....ij.ji......
......iji.......
.......i........`,
    true,
  );

/** The pitch torch on its stake. */
const stand = (f: 0 | 1): Pix =>
  art(
    `${flame(f)}
.....ijuuji.....
......ijji......
.......ml.......
.......ml.......
.......lk.......
.......ml.......
.......ml.......
.......lk.......
......kmlk......
.....kkllkk.....`,
    false,
  );

const rows = (ps: Pix[]): string[][] => ps.map((p) => p.rows());
const glow = (ps: Pix[]): string[][] => ps.map((p) => p.only(EMISSIVE).rows());
const lanternHang = [hang(0), hang(1)];
const lanternStand = [stand(0), stand(1)];

const sheet: GridSheet = {
  id: 'diamonds-props',
  palette,
  frameW: W,
  frameH: H,
  clips: {
    lanternHang: rows(lanternHang),
    lanternHangGlow: glow(lanternHang),
    lanternStand: rows(lanternStand),
    lanternStandGlow: glow(lanternStand),
  },
};

export default sheet;
