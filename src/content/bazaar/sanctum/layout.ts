/**
 * The Ace sanctum (DESIGN_BIBLE §10, §5.1 free layout, sanctum bucket; P3-BZ-T08): one symmetric layout for the four
 * Aces, reskinned per suit. A domed hall 35×18 (338 air; 39×22 with the bound, so the whole room fits one 40×22.5 view): Nil drops in on the left balcony, takes the terraced steps
 * down to the floor where the **fountain** stands centre-bottom between two pouring statues; the **chest** sits on a
 * dais hung on two chains above it (a 4-tile hop from either upper step, or a 4-tile rise from either lower one; a soft floor below); the
 * right steps climb to the **index gate** on the right balcony, open from the start. A rose window (sky `:`) high
 * in the back wall throws god-rays down over the dais and the fountain; lanterns over both middle steps. No enemies,
 * no seals, no secret.
 *
 * Positions below are interior tiles (x right, y down); the dressing (`sanctum.view.ts`) and the tests read them.
 * Legend: f the fountain, c the chest, k the keeper (an unseen stage hand and the hall's light, under the dais:
 * `keeper.ts`), l lanterns. Pure.
 */

/** Interior rows (35×18), mirror-symmetric about column 17 but for S, E and the keeper. */
export const SANCTUM_GRID: readonly string[] = [
  '###################################',
  '######.......|.......|.......######',
  '###..........|..:::..|..........###',
  '##...........|.:::::.|...........##',
  '##.S.........|.:::::.|...........##',
  '##...........|..:::..|...........##',
  '##...........|.......|...........##',
  '##...........|.......|.........E.##',
  '#######.l....|.......|....l.#######',
  '#######......|...c...|......#######',
  '#######......#########......#######',
  '#########.................#########',
  '#########........k........#########',
  '#########.................#########',
  '###########.............###########',
  '###########......f......###########',
  '###################################',
  '###################################',
];

/** Interior-tile spots the dressing and tests use (x = the cell's column, y = its row; things stand on y + 1). */
export const SANCTUM_SPOTS = {
  fountain: { x: 17, y: 15 },
  chest: { x: 17, y: 9 },
  /** The dais (one row, hung on the chains at its ends). */
  dais: { x0: 13, x1: 21, y: 10 },
  /** The rose window's centre and radius (tiles). */
  window: { x: 17.5, y: 4, r: 2.5 },
  start: { x: 3, y: 4 },
  exit: { x: 31, y: 7 },
} as const;
