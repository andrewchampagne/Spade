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

/** A crisp `w`-px line from (x0, y0) to (x1, y1) (px) in `c`, on an ink bed `w + 2` wide so it reads on any sky. */
export function pixLine(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, c: number, a: number, ink: number, w = 1): void {
  const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  const at = (i: number): [number, number] => [Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n)];
  const lo = Math.floor(w / 2);
  g.fillStyle(ink, 0.65 * a);
  for (let i = 0; i <= n; i += w > 1 ? 1 : 2) {
    const [x, y] = at(i);
    g.fillRect(x - lo - 1, y - lo - 1, w + 2, w + 2);
  }
  g.fillStyle(c, a);
  for (let i = 0; i <= n; i++) {
    const [x, y] = at(i);
    g.fillRect(x - lo, y - lo, w, w);
  }
}
