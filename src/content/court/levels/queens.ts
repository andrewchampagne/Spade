/**
 * The four Queen rooms (the user, 2026-12-10: "make the queen levels a very fast attacking assassin type of each level"):
 * duelling halls on the King footprint (`../arenaSpec.ts`: 48 × 24, the drop-in `S` at the left, the index gate `E` at
 * the right end, a solid ceiling cap, a flat 3-row floor), so the Queens' dashes have the whole floor. Each room has
 * three one-way perches to break her dash lines (she follows: the Shadow Step and her signature reach a perch). No
 * framework lanterns: each room view (`../arena/queen.view.ts`) paints its own light, so the Queen of Lanterns can snuff
 * it. The boss is placed by id at the King's spot, the stage manager in its ceiling pocket. Pure.
 */
import type { LevelDef } from '../../../schema/index.ts';
import { INTERIOR } from '../arenaSpec.ts';
import { QUEEN_BOSSES } from '../bosses/queens.ts';
import { hall, perch, rows, STAGE_X, teeth } from './rooms.ts';

type Card = keyof typeof QUEEN_BOSSES;

function room(card: Card, name: string, biome: string, grid: string[], notes: string): LevelDef {
  return {
    id: card,
    name,
    biome,
    grid,
    legend: {},
    entities: [{ id: QUEEN_BOSSES[card], x: INTERIOR.boss.x, y: INTERIOR.boss.y }, { id: 'court-stage', x: STAGE_X, y: 0 }],
    notes,
  };
}

/** Q♣ The Veiled Gallery: a crypt gallery hung with veils and lanterns; short teeth, two low perches and a high middle one. */
function veiledGallery(): string[] {
  const g = hall();
  teeth(g, [[3, 1], [9, 2], [10, 1], [19, 1], [28, 1], [36, 2], [37, 1], [44, 1]]);
  perch(g, 17, 7, 12);
  perch(g, 13, 21, 26);
  perch(g, 17, 34, 39);
  return rows(g);
}

/** Q♠ The Mourning Chapel: a ruined chapel above the clouds; perches like broken galleries, two high, one low. */
function mourningChapel(): string[] {
  const g = hall();
  perch(g, 14, 5, 10);
  perch(g, 17, 19, 28);
  perch(g, 14, 36, 40);
  return rows(g);
}

/** Q♦ The Thorn Garden: a walled rose garden at dusk; hedge-top perches stepping up to a high middle bower. */
function thornGarden(): string[] {
  const g = hall();
  perch(g, 17, 5, 10);
  perch(g, 13, 20, 27);
  perch(g, 17, 35, 40);
  return rows(g);
}

/** Q♥ The Twilight Hollow: a glade among great trees at twilight; root perches low at the ends, one high bough off-centre. */
function twilightHollow(): string[] {
  const g = hall();
  perch(g, 16, 6, 11);
  perch(g, 12, 25, 30);
  perch(g, 17, 36, 40);
  return rows(g);
}

export const QC = room('QC', 'The Veiled Gallery', 'court-qc', veiledGallery(),
  'Q♣, the Queen of Lanterns. Landmark: a crypt gallery hung with veils and lanterns (the room view paints them; her Lights Out snuffs them). Flat floor for her dashes, perches low at both ends, high in the middle.');
export const QS = room('QS', 'The Mourning Chapel', 'court-qs', mourningChapel(),
  'Q♠, the Queen of Mourning. Landmark: a ruined chapel above the clouds under a pale moon, black veils in the wind. Her Crescent Requiem runs low and high along the floor: the long low perch in the middle is a trap.');
export const QD = room('QD', 'The Thorn Garden', 'court-qd', thornGarden(),
  'Q♦, the Queen of Thorns. Landmark: a walled rose garden at dusk, petals on the wind. Her Thousand Thorns erupt floor to ceiling, so perches give no shelter from them.');
export const QH = room('QH', 'The Twilight Hollow', 'court-qh', twilightHollow(),
  'Q♥, the Queen of Wolves. Landmark: a glade among the Heartwood\'s great trees at twilight, the moon rising through the canopy. Her Moonlit Pounce lands where Nil stands, perch or floor.');

export const QUEEN_LEVELS: readonly LevelDef[] = [QC, QS, QD, QH];
