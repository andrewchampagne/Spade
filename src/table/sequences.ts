/**
 * Table sequences (ARCHITECTURE §4.5, a contract file frozen at the `slice` tag; `TableSequence` and
 * `TableSequenceApi` in src/schema/pack.ts). VOID registers `void.deal` and `god.reveal` through
 * `ViewPack.sequences`; the flow plays them with `playSequence` (P2-T12). Until VOID lands, the Dealer's eyes and
 * the timers work and the room dissolve, the deal and the flips are plain stand-ins that resolve on time.
 */
import { audio } from '../audio/api.ts';
import type { CardId, TableSequence, TableSequenceApi, VoidCardId } from '../schema/index.ts';
import type { TableScene } from './TableScene.ts';

const sequences = new Map<string, TableSequence>();

/** Registers a pack's sequences (`ViewPack.sequences`). */
export function registerSequences(seqs: Readonly<Record<string, TableSequence>>, pack = '?'): void {
  for (const [id, seq] of Object.entries(seqs)) {
    if (sequences.has(id)) {
      console.error(`[sequences] ${pack} registers "${id}" twice; the first one stays`);
      continue;
    }
    sequences.set(id, seq);
  }
}

export function hasSequence(id: string): boolean {
  return sequences.has(id);
}

/** The API a sequence drives, over the live table. Timers run on table time (Space-hold speeds them ×3). */
export function sequenceApi(table: TableScene): TableSequenceApi {
  const wait = (seconds: number): Promise<void> => new Promise((resolve) => table.after(Math.max(0, seconds), resolve));
  return {
    // Stand-in until VOID paints the starfield: the table simply holds for the dissolve's length.
    dissolveRoom: () => wait(1.5),
    dealer: async (state) => {
      if (state === 'gone') table.parlor.setEyes('gone');
      else if (state === 'dim') table.parlor.setEyes('dim');
      else {
        table.parlor.setEyes('lit');
        if (state === 'rise') await wait(1.0);
      }
    },
    deal: async (cards: readonly CardId[]) => {
      for (let i = 0; i < cards.length; i++) {
        audio.play('table.slide');
        await wait(1.2 / Math.max(1, cards.length));
      }
    },
    flip: async () => {
      audio.play('table.flip');
      await wait(0.62);
    },
    cue: (id) => audio.play(id),
    wait,
    scene: table.scene,
  };
}

/** Plays a registered sequence; resolves at once (and logs) when none is registered. */
export async function playSequence(id: string, table: TableScene, voidOrder: readonly VoidCardId[]): Promise<void> {
  const seq = sequences.get(id);
  if (!seq) {
    console.info(`[sequences] no "${id}" registered yet (VOID); skipped`);
    return;
  }
  await seq(sequenceApi(table), voidOrder);
}
