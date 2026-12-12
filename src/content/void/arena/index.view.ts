/**
 * The Void's view side (VOID stream): the room runtime's install beat (the stage actors', `../hazards.ts`) and the
 * God's beats (`../god.ts`). Importing this file turns the Void's skies, shader and fight effects on.
 */
import Phaser from 'phaser';
import { registerVfx } from '../../../phaser/vfx.ts';
import { CHAMBER_BEATS } from '../beat.ts';
import { installVoidRoom, voidBeat, voidEvent } from './room.view.ts';

const sceneOf = (fx: { gfx: Phaser.GameObjects.Graphics }): Phaser.Scene => fx.gfx.scene;

registerVfx('void.arena.install', (fx) => installVoidRoom(sceneOf(fx), fx));
for (const k of ['flip', 'deal', 'ward', 'fall', 'blink']) registerVfx(`void.god.${k}`, (fx, x, y) => voidBeat(sceneOf(fx), k, x, y));
// The chambers' room beats (`../beat.ts`) and their bosses' one-shots (`void.<boss>.<id>`, each id its own entry).
for (const k of CHAMBER_BEATS) registerVfx(`void.chamber.${k}`, (fx, x, y) => voidBeat(sceneOf(fx), `chamber.${k}`, x, y));
const ONE_SHOTS: Readonly<Record<string, readonly string[]>> = {
  bishop: ['mark', 'pillar', 'ward', 'won', 'chant', 'begin', 'wave'],
  cultist: ['cut', 'trail', 'go', 'hop', 'turn', 'vanish', 'appear', 'mark', 'throw', 'charge', 'phase'],
  horror: ['spot', 'slam', 'ebb', 'sweep', 'rise', 'eye', 'burn', 'turn', 'block', 'eyehit', 'roar'],
};
for (const [boss, ids] of Object.entries(ONE_SHOTS)) for (const id of ids) registerVfx(`void.${boss}.${id}`, (fx, x, y, dir) => voidEvent(sceneOf(fx), id, x, y, dir));
