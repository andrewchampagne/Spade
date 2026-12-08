/**
 * Inklet (P3-SP-T03, ♠ minion S, 8×7 hurtbox): what an Inkling bursts into. The Inkling's painter
 * (`spades-inkling.grid.ts`, `blotSheet`) at a smaller scale: one crimson pixel for an eye, nubs for horns, the same
 * clips (idle 6, move 4, windup 8 with the eye flare last, attack 4, land 4, hurt 2, death 6). 16×16 frames, the feet on
 * the bottom row. 8 colours, as the Inkling.
 */
import { blotSheet } from './spades-inkling.grid.ts';

export default blotSheet('spades-inklet', 16, 16, 0.6);
