/**
 * The brain kit (P2-T07): small pure helpers every enemy brain may import (streams too, ARCHITECTURE §4.3): sensing
 * with §13.1's aware / lose-interest rule, facing, patrols that never walk off ledges, the attack cycle
 * (windup with its glint and tell → active → recover → cooldown; BIOME_KIT §5) and the two aims (straight, lob).
 * All positions are full-grid tiles: bottom-centre for actors, centre x / feet y for Nil (`ActorContext.player`).
 */
import type { Actor, ActorContext } from '../../schema/index.ts';
import { ACTORS } from '../tuning.ts';

/** Nil's body centre (tiles above the feet), for aiming and sight lines. */
export const NIL_MID = 0.66;

/** §13.1 awareness memory, kept in the brain's state. */
export interface Awareness {
  aware: boolean;
  /** Ticks since Nil was last seen. */
  unseen: number;
}

export const newAwareness = (): Awareness => ({ aware: false, unseen: 0 });

/** Horizontal distance to Nil (signed: + means Nil is to the right). */
export const dxToNil = (self: Actor<unknown>, ctx: ActorContext): number => ctx.player.x - self.x;

/**
 * §13.1: aware when Nil is in sight within `range` tiles (crawlers 6, others 10, Elites 14); loses interest after 4 s
 * unseen. `eye` is the eye height above the feet (tiles). Returns the awareness after this tick.
 */
export function sense(self: Actor<unknown>, mem: Awareness, ctx: ActorContext, range: number = ACTORS.aware, eye = 1): boolean {
  const p = ctx.player;
  const ex = self.x;
  const ey = self.y - eye;
  const px = p.x;
  const py = p.y - NIL_MID;
  const d2 = (px - ex) * (px - ex) + (py - ey) * (py - ey);
  const seen = d2 <= range * range && ctx.sightClear(ex, ey, px, py);
  if (seen) {
    mem.aware = true;
    mem.unseen = 0;
  } else if (mem.aware && ++mem.unseen >= ACTORS.loseInterestTicks) mem.aware = false;
  return mem.aware;
}

/** Faces Nil (no change when he is straight above or below, within `dead` tiles). */
export function faceNil(self: Actor<unknown>, ctx: ActorContext, dead = 0.25): void {
  const dx = dxToNil(self, ctx);
  if (Math.abs(dx) > dead) self.facing = dx > 0 ? 1 : -1;
}

/** A wall right in front of a body `halfW` tiles wide (checked at the lowest body row). */
export function wallAhead(self: Actor<unknown>, ctx: ActorContext, halfW: number, dir: 1 | -1 = self.facing): boolean {
  return ctx.solid(Math.floor(self.x + dir * (halfW + 0.06)), Math.floor(self.y - 0.5));
}

/** No ground under the leading foot (only meaningful on the ground): §13.1, enemies never walk off ledges. */
export function ledgeAhead(self: Actor<unknown>, ctx: ActorContext, halfW: number, dir: 1 | -1 = self.facing): boolean {
  return !ctx.ground(Math.floor(self.x + dir * (halfW + 0.06)), Math.floor(self.y + 0.05));
}

/** True if a grounded body may step `dir` this tick: no wall, no ledge. */
export function canStep(self: Actor<unknown>, ctx: ActorContext, halfW: number, dir: 1 | -1): boolean {
  return !wallAhead(self, ctx, halfW, dir) && (!self.onGround || !ledgeAhead(self, ctx, halfW, dir));
}

/** Patrol memory: the home column and the reach either side of it. */
export interface Patrol {
  readonly homeX: number;
  readonly range: number;
}

/**
 * One patrol tick at `speed` tiles/s: walks `self.facing`, turns at walls, ledge ends and the range ends.
 * Sets vx and anim ('move').
 */
export function patrol(self: Actor<unknown>, ctx: ActorContext, p: Patrol, halfW: number, speed: number): void {
  const out = (self.x - p.homeX) * self.facing >= p.range;
  if (out || !canStep(self, ctx, halfW, self.facing)) self.facing = self.facing > 0 ? -1 : 1;
  self.vx = canStep(self, ctx, halfW, self.facing) ? self.facing * speed : 0;
  self.anim = self.vx !== 0 ? 'move' : 'idle';
}

/** Timings of one attack (ticks): windup (≥ 54), active, recover (the punish window), cooldown after it. */
export interface CycleTiming {
  readonly windup: number;
  readonly active: number;
  readonly recover: number;
  readonly cooldown: number;
}

/** An attack cycle's state, kept in the brain's state. */
export interface AttackCycle {
  stage: 'ready' | 'windup' | 'active' | 'recover';
  /** Ticks in the current stage. */
  t: number;
  /** Ticks until the next attack may start (counts down in 'ready'). */
  cooldown: number;
}

export const newCycle = (cooldown = 0): AttackCycle => ({ stage: 'ready', t: 0, cooldown });

/**
 * Starts the windup: the `glint` event and the audio tell (`<cue>.tell`, e.g. `enemy.lantern-monk.tell`) fire now,
 * as every attack must (§1.2 rule 3, BIOME_KIT §5).
 */
export function startWindup(c: AttackCycle, self: Actor<unknown>, ctx: ActorContext, cue: string): void {
  c.stage = 'windup';
  c.t = 0;
  ctx.emit({ kind: 'glint', actor: self.uid });
  ctx.emit({ kind: 'cue', id: `${cue}.tell`, x: self.x, y: self.y - 1 });
}

/**
 * Advances a cycle one tick. Returns 'fire' on the tick the windup ends (the attack happens: shoot, lunge, place
 * the box), then the stage runs active → recover → ready with the cooldown set. In 'ready' it counts the cooldown.
 */
export function stepCycle(c: AttackCycle, t: CycleTiming): 'fire' | null {
  if (c.stage === 'ready') {
    if (c.cooldown > 0) c.cooldown--;
    return null;
  }
  c.t++;
  if (c.stage === 'windup' && c.t >= Math.max(ACTORS.minWindup, t.windup)) {
    c.stage = 'active';
    c.t = 0;
    return 'fire';
  }
  if (c.stage === 'active' && c.t >= t.active) {
    c.stage = 'recover';
    c.t = 0;
  } else if (c.stage === 'recover' && c.t >= t.recover) {
    c.stage = 'ready';
    c.t = 0;
    c.cooldown = t.cooldown;
  }
  return null;
}

/** Cancels a windup (an interrupt): back to ready with `cooldown`. */
export function interrupt(c: AttackCycle, cooldown: number): void {
  c.stage = 'ready';
  c.t = 0;
  c.cooldown = cooldown;
}

/** Velocity (tiles/s) of a straight shot from (x0, y0) toward (x1, y1) at `speed`. */
export function aimAt(x0: number, y0: number, x1: number, y1: number, speed: number): { vx: number; vy: number } {
  const d = Math.hypot(x1 - x0, y1 - y0) || 1;
  return { vx: ((x1 - x0) / d) * speed, vy: ((y1 - y0) / d) * speed };
}

/**
 * A ballistic lob from (x0, y0) landing on (x1, y1) under `g` tiles/s², peaking `rise` tiles above the higher of the
 * two points. Returns the launch velocity and the flight time (s).
 */
export function lob(x0: number, y0: number, x1: number, y1: number, g: number, rise: number): { vx: number; vy: number; time: number } {
  const apex = Math.min(y0, y1) - rise;
  const vy = -Math.sqrt(2 * g * (y0 - apex));
  const time = -vy / g + Math.sqrt((2 * (y1 - apex)) / g);
  return { vx: (x1 - x0) / time, vy, time };
}
