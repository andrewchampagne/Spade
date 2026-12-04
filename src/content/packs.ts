/**
 * Pack discovery for the browser (ARCHITECTURE §4.3; a contract file). Every `src/content/<pack>/index.ts`
 * registers, `core` first. Node tools and tests import packs directly and call `createRegistry`.
 * View packs (`index.view.ts(x)`) are discovered by the view side (`src/phaser`, `src/ui`, `src/table`).
 */
import type { ContentPack } from '../schema/index.ts';
import { createRegistry, type Registry } from './registry.ts';

const found = import.meta.glob<{ default: ContentPack }>('./*/index.ts', { eager: true });

export const PACKS: readonly ContentPack[] = Object.values(found).map((m) => m.default);

/** The game's registry. */
export const registry: Registry = createRegistry(PACKS, (m) => console.info(m));
