/**
 * The 8–10 chambers: the number levels that wear the Jacks' trial look. The user (2026-12-10): "i really like the trial
 * chambers and the art style and level making (and the platforms). can you incorporate those type of levels in the
 * higher numbers (8-10) so that they arent as open like that, but they use a lot of those themes."
 *
 * The CONTRACT between the suits' 8–10 levels and the chamber rooms (`arena/chamber.view.ts`), by id only: a chamber
 * level sets `biome` to its suit's chamber biome (`biomes.chambers.ts`), places the stage manager (`court-stage`) in a
 * sealed one-cell pocket of its stone (which announces the room), and may stand `rune-pillar` props on its floors
 * (`broken`: px off the top). Its sky shows through ':' cells; its one-ways become floating rune slabs. Pure.
 */
import type { PropDef } from '../../schema/index.ts';

/** The cards whose levels are chambers (their rooms are registered by these ids). */
export const CHAMBER_CARDS = ['8C', '9C', '10C', '8S', '9S', '10S', '8D', '9D', '10D'] as const;

/** Each suit's chamber biome id. */
export const CHAMBER_BIOME = { C: 'court-chamber-c', S: 'court-chamber-s', D: 'court-chamber-d' } as const;

/** The stage manager's id (`arena/stage.ts`): it announces the room from its sealed pocket. */
export const CHAMBER_STAGE = 'court-stage';

/** A ruined rune pillar standing on a floor (painted by the room; nothing else draws props yet). */
export const CHAMBER_PILLAR = 'rune-pillar';

export const CHAMBER_PROPS: readonly PropDef[] = [{ id: CHAMBER_PILLAR, sheet: 'court-rune-pillar', w: 28, h: 128, layer: 'back' }];
