/**
 * The game's overlay registry (ARCHITECTURE §4.5): Phase 2's plain overlays, overridden by any view pack's
 * `overlays` (`src/content/<pack>/index.view.ts(x)`), discovered here for the UI side.
 */
import type { ViewPack } from '../schema/index.ts';
import { PLAIN } from './plain.tsx';
import { createOverlayRegistry, type OverlayRegistry } from './registry.ts';

const found = import.meta.glob<{ default: ViewPack }>('../content/*/index.view.{ts,tsx}', { eager: true });

export const overlays: OverlayRegistry = createOverlayRegistry(PLAIN, (m) => console.info(m));
for (const m of Object.values(found)) if (m.default?.overlays) overlays.register(m.default);
