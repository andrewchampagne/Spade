/**
 * The Void's view side (VOID stream): the room runtime's install beat (the stage actors', `../hazards.ts`) and the
 * God's beats (`../god.ts`). Importing this file turns the Void's skies, shader and fight effects on.
 */
import Phaser from 'phaser';
import { registerVfx } from '../../../phaser/vfx.ts';
import { installVoidRoom, voidBeat } from './room.view.ts';

const sceneOf = (fx: { gfx: Phaser.GameObjects.Graphics }): Phaser.Scene => fx.gfx.scene;

registerVfx('void.arena.install', (fx) => installVoidRoom(sceneOf(fx), fx));
for (const k of ['flip', 'deal', 'ward', 'fall']) registerVfx(`void.god.${k}`, (fx, x, y) => voidBeat(sceneOf(fx), k, x, y));
