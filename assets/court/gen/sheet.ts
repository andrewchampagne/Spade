/**
 * Builds a King's whole `GridSheet` (BOSSES stream): the common clips plus the King's own extras, painted for both
 * looks. Phase 1 clips keep their names; the damaged phase-2 look repeats them suffixed `2`. The roar (phase 1 → 2)
 * and the death (the damaged look) are single clips with the framework's names.
 */
import type { GridSheet } from '../../../src/schema/art.ts';
import { commonClips, type ClipSet, type Kind } from './clips.ts';
import { paintKing, type KingSkin } from './rig.ts';

export function buildSheet(id: string, skin: KingSkin, kind: Kind, extras: (dmg: 0 | 1) => ClipSet): GridSheet {
  const one = commonClips(kind, 0);
  const two = commonClips(kind, 1);
  const x1 = extras(0);
  const x2 = extras(1);
  const clips: Record<string, string[][]> = {};
  const paint = (name: string, poses: ClipSet[string]): void => void (clips[name] = poses.map((q) => paintKing(skin, q)));
  for (const [name, poses] of Object.entries({ ...one, ...x1 })) if (name !== 'roar' && name !== 'death') paint(name, poses);
  for (const [name, poses] of Object.entries({ ...two, ...x2 })) paint(name === 'roar' || name === 'death' ? name : `${name}2`, poses);
  return { id, palette: skin.palette, frameW: 160, frameH: 128, clips };
}
