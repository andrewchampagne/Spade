/**
 * Motley's carnival tent (DESIGN_BIBLE §9.1, §5.1 card layout; P3-BZ-T01): one layout for the Red Joker (`JK1`), the
 * Black Joker (`JK2`) and Loki's Jokers (`JK*` → `JKL1`, `JKL2`…), reskinned by biome (§12.6: a canvas ramp per
 * variant). Landscape 54×38, interior 50×34; the top-left nook is the drop-in, the bottom-right nook the exit flap.
 *
 * Left to right: the drop-in chute → the **wares boardwalk** (a balcony, 5 pedestals) → stairs down onto **Motley's
 * wagon stage** → the midway floor with the **boon altar** (two pedestals either side of Fool's Fortune) → the
 * **exit flap** pit. The roof is a stepped big top (lanterns hang from its steps; card bunting from its eaves); the
 * harlequin canvas is the backwall. No enemies, no seals; Q/E/R do nothing here (§9.1).
 *
 * Positions below are interior tiles (x right, y down); the stage dressing (`dress.view.ts`) and Motley's brain read
 * them, so the art and the logic never drift from the grid. Pure.
 */
import type { WareId } from '../../../schema/index.ts';

/** Interior rows (50×34). Legend: a–e ware pedestals, x/y the altar, f Fool's Fortune, m Motley, l lanterns. */
export const TENT_GRID: readonly string[] = [
  '...###################..l...######################',
  '...################............###################',
  '...#############l................l################',
  '...##########........................#############',
  '...#######..............................##########',
  '...####l..................................l#######',
  '...#..........................................####',
  '..................................................',
  '..................................................',
  '..................................................',
  '..................................................',
  '..................................................',
  '..................................................',
  '..................................................',
  '..................................................',
  '..................................................',
  '..................................................',
  '....a..b..c..d..e.................................',
  '#################.................................',
  '##################................................',
  '###################...............................',
  '####################..............................',
  '#####################.............................',
  '######################.....m......................',
  '###############################...................',
  '###############################...................',
  '###############################..x...f...y........',
  '#############################################.....',
  '#############################################.....',
  '#############################################.....',
  '#############################################.....',
  '#############################################.....',
  '#############################################.....',
  '#############################################.....',
];

/** The five wares in boardwalk order (§9.2), each on its own pedestal (the legend letters a–e). */
export const WARE_ORDER: readonly WareId[] = ['heart-tonic', 'heart-vessel', 'strength-draught', 'invincibility-potion', 'death-defiance'];

/** Interior cells (the air cell each stands in; it stands on y + 1). */
export interface Spot {
  readonly x: number;
  readonly y: number;
}

/** Finds every cell holding `ch`, in reading order. */
export function cellsOf(ch: string, grid: readonly string[] = TENT_GRID): Spot[] {
  const out: Spot[] = [];
  grid.forEach((row, y) => [...row].forEach((c, x) => c === ch && out.push({ x, y })));
  return out;
}

const one = (ch: string): Spot => cellsOf(ch)[0]!;

/** Where everything stands (interior tiles). */
export const SPOTS = {
  wares: ['a', 'b', 'c', 'd', 'e'].map(one),
  altar: [one('x'), one('y')] as const,
  fortune: one('f'),
  motley: one('m'),
  lanterns: cellsOf('l'),
  /** Motley's wagon stage: the solid block he stands on (its top row is the deck). */
  stage: { x: 23, y: 24, w: 8, h: 3 },
  /** The exit flap: the pit over the bottom-right nook. */
  exit: { x: 45, y: 27, w: 5, h: 7 },
  /**
   * Understage dressing over the stage skirt (T01b; `bazaar-under-<v>` 48×48 frames, top-left tile): posters on the
   * balcony's skirt and under the midway, two lamp-lit alcoves of crates and barrels. All over solid ground.
   */
  under: [
    { frame: 'posterMask', x: 2, y: 19 },
    { frame: 'posterCard', x: 11, y: 19 },
    { frame: 'alcove', x: 5, y: 25 },
    { frame: 'alcove', x: 14, y: 26 },
    { frame: 'posterCard', x: 25, y: 28 },
    { frame: 'posterMask', x: 33, y: 28 },
    { frame: 'alcove', x: 39, y: 29 },
  ],
} as const;
