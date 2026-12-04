/**
 * Pip-Bearers (DESIGN_BIBLE §6.1–§6.2, ARCHITECTURE §4.3; rank 6): any non-Elite enemy placed with `bearer: true`
 * carries one seal. While it carries, the framework replaces its brain with a flee behaviour: on the ground it runs
 * from Nil within 9 tiles and cowers when a wall or ledge stops it; a flyer keeps 8 tiles away and cowers against
 * walls; out of sight for 1 s it calms (a slow patrol, or a hover). It drops its seal where it dies: the seal lands
 * on the floor below and breaks on one hit like any other. Full-grid tiles. Pure.
 */
import type { ActorContext } from '../../schema/index.ts';
import type { TileMap } from '../platformer/tilemap.ts';
import { OBJECTIVES } from '../tuning.ts';
import type { ActorRecord } from './actors.ts';
import { canStep, NIL_MID, patrol } from './actorsKit.ts';

export interface BearerRun {
  /** Index into `level.seals`. */
  readonly seal: number;
  /** The carrier's uid. */
  readonly uid: number;
  /** True until it dies (then the seal lies on the floor) or the debug clear. */
  carrying: boolean;
  /** Ticks since Nil was last seen within reach. */
  unseen: number;
  /** Fleeing (scared) or cowering (cornered): the view shivers it. */
  scared: boolean;
  cowering: boolean;
}

/** One flee tick for a carrier (instead of its brain). */
export function fleeTick(a: ActorRecord, ctx: ActorContext, b: BearerRun): void {
  const p = ctx.player;
  const flyer = a.gravity === 0;
  const eye = a.hitbox.h / 32;
  const dx = p.x - a.x;
  const dy = p.y - NIL_MID - (a.y - eye);
  const d = Math.hypot(dx, dy);
  const reach = flyer ? OBJECTIVES.bearerFlyKeep : OBJECTIVES.bearerFlee;
  const seen = d <= OBJECTIVES.bearerFlee && ctx.sightClear(a.x, a.y - eye, p.x, p.y - NIL_MID);
  b.unseen = seen ? 0 : b.unseen + 1;
  b.scared = seen || (b.scared && b.unseen < OBJECTIVES.bearerCalmTicks);
  b.cowering = false;
  const speed = OBJECTIVES.bearerSpeed;
  if (flyer) {
    if (b.scared && d < reach) {
      const ux = d > 0.01 ? -dx / d : -a.facing;
      const uy = d > 0.01 ? -dy / d : 0;
      const hx = Math.floor(a.x + ux * 0.8);
      const hy = Math.floor(a.y - eye + uy * 0.8);
      if (ctx.solid(hx, hy)) {
        b.cowering = true;
        a.vx *= 0.8;
        a.vy *= 0.8;
      } else {
        a.vx = ux * speed;
        a.vy = uy * speed;
      }
    } else {
      a.vx *= 0.9;
      a.vy = Math.sin(ctx.tick / 40) * 0.6;
    }
    if (Math.abs(dx) > 0.25) a.facing = dx > 0 ? 1 : -1;
    a.anim = b.cowering ? 'idle' : 'move';
    return;
  }
  const halfW = a.hitbox.w / 32;
  if (b.scared) {
    const away: 1 | -1 = Math.abs(dx) > 0.25 ? (dx > 0 ? -1 : 1) : a.facing;
    if (canStep(a, ctx, halfW, away)) {
      a.facing = away;
      a.vx = away * speed;
      a.anim = 'move';
    } else {
      // Cornered: it turns to face Nil and trembles.
      b.cowering = true;
      a.facing = away > 0 ? -1 : 1;
      a.vx = 0;
      a.anim = 'idle';
    }
    return;
  }
  patrol(a, ctx, { homeX: a.homeX, range: 3 }, halfW, speed / 3);
}

/** Where a dropped seal lands: the air cell on the floor below (x, feet), full-grid tiles. */
export function dropCell(map: TileMap, x: number, feet: number): { x: number; y: number } {
  const cx = Math.floor(x);
  let cy = Math.floor(feet - 0.01);
  while (cy > 0 && map.solid(cx, cy)) cy--;
  while (cy < map.h - 2 && !map.solid(cx, cy + 1) && !map.oneWay(cx, cy + 1)) cy++;
  return { x: cx, y: cy };
}
