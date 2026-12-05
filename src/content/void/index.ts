/**
 * The VOID content pack (Phase 3 stream VOID; brief: docs/phases/PHASE_3_VOID.md). Registered by
 * `src/content/packs.ts`. Pure except *.view.ts(x). Empty at the `slice` tag: the stream fills it.
 */
import type { ContentPack } from '../../schema/index.ts';

const voidPack: ContentPack = { id: 'void' };

export default voidPack;
