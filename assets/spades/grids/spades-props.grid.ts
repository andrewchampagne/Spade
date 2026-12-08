/**
 * ♠ framework props (DESIGN_BIBLE §12.3: "mourning candles"): the `lantern` entity as the Firmament's mourning lights.
 * Hanging (a ceiling above): a bronze censer on a chain, a pearl flame behind its bars. Standing (a floor below): three
 * pale wax candles of three heights on a bronze dish. 16×24 frames: hanging art top-aligned (the cell's top), standing
 * art bottom-aligned (the cell's floor), as `src/phaser/biomeView.ts` places them. `*Glow` = the flame pixels only
 * (pearl), drawn above the darkness; the view swaps frame 1 in at random (flicker). Wax is cloud-white and violet,
 * never pearl, so only the flames glow. Drawn new. `SPADES` only.
 */
import { SPADES } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';

const W = 16;
const H = 24;
const r = SPADES.ramps;
const sh = r['shadow']!;
const cl = r['cloud']!;
const br = r['bronze']!;
const pe = r['pearl']!;
const palette = ['#000000', sh[0]!, sh[1]!, sh[2]!, cl[2]!, cl[3]!, cl[4]!, br[0]!, br[1]!, pe[1]!, pe[2]!];
/** o p q shadow · f g w cloud · k l bronze · b c pearl (flame). */
const KEY: Record<string, number> = { o: 1, p: 2, q: 3, f: 4, g: 5, w: 6, k: 7, l: 8, b: 9, c: 10 };
const EMISSIVE = new Set([KEY.b!, KEY.c!]);

/** A 3×4 flame whose tip sits at (x, y): upright, or leaning (frame 1). */
function flame(p: Pix, x: number, y: number, f: 0 | 1, lean: 1 | -1 = 1): void {
  if (f) p.p(x + lean, y, KEY.c!);
  else p.p(x, y, KEY.c!);
  p.p(x - 1, y + 1, KEY.c!).p(x, y + 1, KEY.b!).p(x + 1, y + 1, KEY.c!);
  p.p(x - 1, y + 2, KEY.b!).p(x, y + 2, KEY.c!).p(x + 1, y + 2, KEY.b!);
  p.p(x, y + 3, KEY.b!);
}

/** A candle `h` px tall whose wick is at (x, top): lit left, violet right, one wax drip. */
function candle(p: Pix, x: number, top: number, h: number): void {
  p.p(x, top, KEY.p!);
  for (let y = top + 1; y < top + 1 + h; y++) p.p(x - 1, y, KEY.w!).p(x, y, KEY.g!).p(x + 1, y, KEY.q!);
  p.p(x - 1, top + 1, KEY.w!).p(x, top + 1, KEY.w!);
  p.p(x - 2, top + 3, KEY.g!).p(x - 2, top + 4, KEY.f!);
}

/** Three mourning candles on a bronze dish. */
function stand(f: 0 | 1): Pix {
  const p = new Pix(W, H);
  const floor = H - 1;
  candle(p, 3, floor - 9, 7);
  candle(p, 8, floor - 15, 13);
  candle(p, 12, floor - 11, 9);
  flame(p, 3, floor - 13, f, -1);
  flame(p, 8, floor - 19, f, 1);
  flame(p, 12, floor - 15, f ? 0 : 1, 1);
  p.art(
    0,
    floor - 1,
    `
.kllllllllllllk.
..kkkkkkkkkkkk..`,
    KEY,
  );
  return p;
}

/** A bronze censer on its chain, the flame behind its bars. */
function hang(f: 0 | 1): Pix {
  const p = new Pix(W, H);
  for (let y = 0; y < 7; y++) p.p(7, y, y % 2 ? KEY.l! : KEY.k!);
  p.art(
    0,
    7,
    `
......klk.......
.....kllllk.....
....kl....lk....
....k......k....
....k......k....
....k......k....
....kl....lk....
.....kllllk.....
......kllk......
.......kk.......
.......q........
......qpq.......`,
    KEY,
  );
  flame(p, 7, 10, f, 1);
  // The bars in front of the flame.
  for (const y of [10, 11, 12, 13]) p.p(5, y, KEY.k!).p(10, y, KEY.k!);
  p.p(7, 14, KEY.l!).p(8, 14, KEY.l!);
  return p;
}

const rows = (ps: Pix[]): string[][] => ps.map((p) => p.rows());
const glow = (ps: Pix[]): string[][] => ps.map((p) => p.only(EMISSIVE).rows());
const lanternHang = [hang(0), hang(1)];
const lanternStand = [stand(0), stand(1)];

const sheet: GridSheet = {
  id: 'spades-props',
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
