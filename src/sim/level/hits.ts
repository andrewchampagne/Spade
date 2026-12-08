/**
 * The hittable registry (P2-T06): anything Nil's weapon can strike registers here: seals (`seals.ts`), the training
 * dummy (`dummy.ts`), and next the actors (P2-T07: enemies, bosses, hazard actors) and the objective props (P2-T08:
 * urns, breakable walls, nests, bearers). One uid space for all of them (`uid()`). The weapon runtime (`combat.ts`)
 * queries it for hits and pogo; the other direction (an enemy box hitting Nil) is `LevelSim.attackNil`. Pure.
 *
 * Boxes are in full-grid tiles (frame included, y down), the same space as `PlayerState` / SUB.
 */
import type { HitInfo, PxBox, SizeClass } from '../../schema/index.ts';
import { SUB } from '../platformer/collide.ts';
import type { PlayerState } from '../platformer/controller.ts';
import { COMBAT } from '../tuning.ts';

const TS = 16;

/** A box in full-grid tiles: left, top, right, bottom. */
export interface TileBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** What a hit did; the weapon runtime turns it into feedback (hit-stop, shake, cue, spark). */
export interface HitResult {
  /** HP actually taken (0 when blocked). Seals and props that break on any hit report 1. */
  readonly taken: number;
  /** Killed or broken by this hit (kill hit-stop and trauma). */
  readonly killed: boolean;
  /** A frontal shield or immunity stopped it: the weapon's clang and Nil's recoil, no damage feedback. */
  readonly blocked?: boolean;
}

/** One thing with a hurtbox. */
export interface Hittable {
  /** From `HitRegistry.uid()` (actors use the same uid as their `Actor.uid`). */
  readonly uid: number;
  /** The hurtbox now (full-grid tiles). */
  box(): TileBox;
  /** A down attack on it pogoes Nil. */
  readonly pogo: boolean;
  /** A pogo surface (seal, bell, bulb, dummy): every weapon bounces at least the base pogo off it (§3.4). */
  readonly surface?: boolean;
  /** Bosses: a crit doubles instead of killing (§7.1). */
  readonly boss?: boolean;
  /** For crits and percent effects (§7.1 steps 3–4); HP-less props leave them out. */
  hp?(): number;
  maxHp?(): number;
  /** False while it cannot be hit (dying, spawning). Default: always hittable while registered. */
  alive?(): boolean;
  /** Takes the hit (after Nil's multipliers): applies defense (§7.1 step 5), HP, flash, knockback, stagger. */
  onHit(hit: HitInfo): HitResult;
  /**
   * A stun (the Staff's grenade): frozen for `ticks`, harmless meanwhile. Returns false when it cannot be stunned
   * (bosses, hazards, the dying, anything that is not a living enemy).
   */
  stun?(ticks: number): boolean;
}

export const overlaps = (a: TileBox, b: TileBox): boolean => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/** A `PxBox` (px from a bottom-centre, drawn facing right) at (cx, feet) tiles, mirrored when facing left. */
export function pxBoxToTiles(cx: number, feet: number, facing: 1 | -1, b: PxBox, out: TileBox = { x0: 0, y0: 0, x1: 0, y1: 0 }): TileBox {
  if (facing > 0) {
    out.x0 = cx + b.x / TS;
    out.x1 = out.x0 + b.w / TS;
  } else {
    out.x1 = cx - b.x / TS;
    out.x0 = out.x1 - b.w / TS;
  }
  out.y0 = feet + b.y / TS;
  out.y1 = out.y0 + b.h / TS;
  return out;
}

/** Nil's hurtbox (his body, 11×21 px) in full-grid tiles. */
export function playerBox(p: PlayerState, out: TileBox = { x0: 0, y0: 0, x1: 0, y1: 0 }): TileBox {
  out.x0 = p.x / SUB;
  out.y0 = p.y / SUB;
  out.x1 = (p.x + p.w) / SUB;
  out.y1 = (p.y + p.h) / SUB;
  return out;
}

/**
 * §7.1 knockback dealt by size: S takes the full knockback and 10 ticks of stagger, M half of both, L and XL none.
 * `resist` is `EnemyDef.knockback` (0 immovable … 1 full). Returns the push (tiles/s, signed away from `fromX`) and
 * the stun ticks. P2-T07's actor runtime applies it on every hit.
 */
export function knockbackFor(size: SizeClass, hit: HitInfo, targetX: number, resist = 1): { vx: number; stun: number } {
  const k = COMBAT.sizeKnock[size] * resist;
  const dir = targetX >= hit.fromX ? 1 : -1;
  const kb = hit.knockback ?? 0;
  return { vx: kb > 0 ? dir * kb * k : 0, stun: kb > 0 || hit.stagger ? Math.round(COMBAT.staggerTicks * k) : 0 };
}

/** The registry. Iteration is in registration order (deterministic). */
export class HitRegistry {
  private readonly list: Hittable[] = [];
  private next = 1;

  /** A fresh uid (actors, props and seals share one space). */
  uid(): number {
    return this.next++;
  }

  add(h: Hittable): void {
    this.list.push(h);
  }

  remove(uid: number): void {
    const i = this.list.findIndex((h) => h.uid === uid);
    if (i >= 0) this.list.splice(i, 1);
  }

  get(uid: number): Hittable | undefined {
    return this.list.find((h) => h.uid === uid);
  }

  /** Everything registered (the `?hitboxes` overlay draws it). */
  all(): readonly Hittable[] {
    return this.list;
  }

  /** Hittables whose hurtbox overlaps `box`, in registration order. */
  overlapping(box: TileBox, out: Hittable[] = []): Hittable[] {
    out.length = 0;
    for (const h of this.list) if ((h.alive?.() ?? true) && overlaps(box, h.box())) out.push(h);
    return out;
  }

  /** The first pogo-able hittable under `box`, or null. */
  pogoAt(box: TileBox): Hittable | null {
    for (const h of this.list) if (h.pogo && (h.alive?.() ?? true) && overlaps(box, h.box())) return h;
    return null;
  }
}
