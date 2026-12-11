/**
 * What the Void room runtime (`room.view.ts`) asks of a fight's view: the God's (`god.view.ts`) and the three chambers'
 * (`bishop.view.ts`, `cultist.view.ts`, `horror.view.ts`). A fight view reads the sim each frame and draws the boss's
 * tells, hazards and light from its state; it never writes the sim.
 */
import Phaser from 'phaser';
import type { ActorRecord } from '../../../sim/level/actors.ts';
import type { LevelSim } from '../../../sim/level/sim.ts';

export interface FightView {
  update(t: number, dt: number, cam: Phaser.Cameras.Scene2D.Camera): void;
  /** A room beat (`void.god.*`, `void.chamber.*`) at world px. */
  beat(kind: string, x: number, y: number): void;
  /** A one-shot from the boss's brain (`void.<boss>.<id>`, the id after the boss) at world px. */
  event?(id: string, x: number, y: number, dir: number): void;
  destroy(): void;
}

/** The live boss with this def id, if any (dying bosses count until the shatter). */
export function liveBoss<S>(sim: LevelSim, id: string): ActorRecord<S> | null {
  return (sim.state.actors.find((a) => a.defId === id && !a.dead) as ActorRecord<S> | undefined) ?? null;
}

/** Eases `v` toward `to` at `rate` per second. */
export const ease = (v: number, to: number, rate: number, dt: number): number => v + (to - v) * (1 - Math.exp(-rate * dt));

export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
