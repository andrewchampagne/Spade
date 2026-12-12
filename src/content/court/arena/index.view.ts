/**
 * The ARENAS stream's view side: registers the King, Queen, Jack, 8–10 chamber and Ace sanctum rooms and the beat handlers the bosses fire
 * (`court.arena.<kind>`, `../beats.ts`). Importing this file is what turns the rooms on; remove the import in
 * `../index.view.ts` to turn them all off.
 */
import { registerVfx } from '../../../phaser/vfx.ts';
import type { BeatKind } from '../beats.ts';
import { CHAMBER_CARDS } from '../chamberSpec.ts';
import { SANCTUM_CARDS } from '../sanctumSpec.ts';
import { buildChamber } from './chamber.view.ts';
import { buildKC } from './kc.view.ts';
import { buildKD } from './kd.view.ts';
import { buildKH } from './kh.view.ts';
import { buildKS } from './ks.view.ts';
import { LIMBO_CARDS } from '../levels/limbo.ts';
import { buildLimbo } from './limbo.view.ts';
import { buildQueen } from './queen.view.ts';
import { registerRoom, roomBeat } from './room.view.ts';
import { buildSanctum } from './sanctum.view.ts';
import { buildTrial } from './trial.view.ts';
import './trial.fx.view.ts';

registerRoom('KC', buildKC);
registerRoom('KS', buildKS);
registerRoom('KD', buildKD);
registerRoom('KH', buildKH);
// The Jacks' swarm trials: one builder, four themes.
for (const suit of ['C', 'S', 'D', 'H'] as const) registerRoom(`J${suit}`, buildTrial(suit));
// The Queens' duelling halls: one builder, four themes.
for (const suit of ['C', 'S', 'D', 'H'] as const) registerRoom(`Q${suit}`, buildQueen(suit));
// The 8–10 chambers: the trials' look on walled number levels (`../chamberSpec.ts`), one builder per suit.
for (const id of CHAMBER_CARDS) registerRoom(id, buildChamber(id.slice(-1) as 'C' | 'S' | 'D'));
// The 7s: the Shade's limbo, one room for all four.
for (const id of LIMBO_CARDS) registerRoom(id, buildLimbo());
// The Ace sanctums: BAZAAR's fountain halls raised into cathedrals of the trial skies (`../sanctumSpec.ts`).
for (const id of SANCTUM_CARDS) registerRoom(id, buildSanctum(id.slice(-1) as 'C' | 'S' | 'D' | 'H'));

const KINDS: readonly BeatKind[] = ['install', 'init', 'tell', 'strike', 'slam', 'decree', 'beam', 'roar', 'armor', 'defeat'];
for (const k of KINDS) registerVfx(`court.arena.${k}`, (fx, x, y, dir) => roomBeat(fx.gfx.scene, k, x, y, dir));
