/**
 * Which head Nil wears (the Settings row "Hair instead of hood"): the hood (default) or long hair. The view picks his
 * sheet, his anchors and his weapon sheets by it (`nil` / `nil-hair`, `bazaar-nil-<weapon>` / `bazaar-nil-<weapon>-hair`).
 */
import type { NilLook } from '../content/core/nilRig.ts';
import { store } from '../ui/store.ts';

export type { NilLook };

export const nilLook = (): NilLook => (store.settings.value.hair ? 'hair' : 'hood');
export const nilSheetKey = (look: NilLook = nilLook()): string => (look === 'hair' ? 'nil-hair' : 'nil');
export const weaponSheetKey = (weapon: string, look: NilLook = nilLook()): string => `bazaar-nil-${weapon}${look === 'hair' ? '-hair' : ''}`;
