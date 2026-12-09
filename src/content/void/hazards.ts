/**
 * The Void's invisible actors (VOID stream), all role 'hazard' (never a boon target, never a kill), drawn by the arena
 * view from their state (their own sheet, `void-blank`, is one transparent frame):
 * - `void-stage`: the stage manager each Void card seals in its terrain; it announces the card every 2 s
 *   (`void.arena.install`), which is how the arena view attaches without a framework change (the King rooms' way).
 * - `god-hellfire` / `god-hellfire-down`: one Hellfire volley (the user, 2026-12-08: "an attack similar to the boon of
 *   chaos ... show an outline of where the beam is going to be and fire (with the same visuals) ... 5 of them each
 *   separated by a .7 second window ... randomly near the player"). One actor owns all five beams, so the volley runs
 *   on whatever the God does next (and stays inside the summon cap). `-down` erupts from the ceiling (the Flip).
 * - `god-pyre`: The Last Hand's burning slab (§15.2 "the arena shrinks to 5 floating card platforms"): after a 2.5 s
 *   kindling it scorches Nil off the slab with a hop; it goes out when the exit chute opens (the God's defeat).
 * Pure.
 */
import type { Actor, ActorContext, EnemyDef, PxBox } from '../../schema/index.ts';
import { ARENA_X0, ARENA_X1, full, SLAB_TOP, TABLE } from './spec.ts';

/** A box in world tiles [x0, x1] × [y0, y1] as the actor-relative `PxBox` `ctx.attackBox` wants (it mirrors by facing). */
export function worldBox(self: Actor<unknown>, x0: number, x1: number, y0: number, y1: number): PxBox {
  const a = (x0 - self.x) * 16;
  const b = (x1 - self.x) * 16;
  return { x: self.facing === 1 ? a : -b, y: (y0 - self.y) * 16, w: b - a, h: (y1 - y0) * 16 };
}

const secs = (s: number): number => Math.round(s * 120);

/** Shared body of an invisible hazard. */
const ghost = { suit: 'void', role: 'hazard', size: 'S', hp: 99999, contactDamage: 0, gold: 0, hitbox: { x: -1, y: -2, w: 2, h: 2 }, knockback: 0, pogo: false, threat: 0 } as const;
const BLANK = { sheet: 'void-blank', anims: { idle: { frames: 1, fps: 1 } }, rim: '#a35cf0' } as const;

/** Holds an invisible actor still (and out of the terrain's way). */
function hold(self: Actor<unknown>): void {
  self.gravity = 0;
  self.vx = 0;
  self.vy = 0;
  self.collides = false;
}

export const VOID_STAGE: EnemyDef<null> = {
  ...ghost,
  id: 'void-stage',
  name: 'Stage',
  brain: {
    init: () => null,
    tick(self, ctx) {
      hold(self);
      if (ctx.tick % 120 === 1) ctx.emit({ kind: 'vfx', id: 'void.arena.install', x: self.x, y: self.y });
    },
  },
  view: BLANK,
};

/** The God's stage manager: the same, and on its first tick it shuts the exit gates (the framework opens them all). */
export const GOD_STAGE: EnemyDef<{ shut: boolean }> = {
  ...ghost,
  id: 'god-stage',
  name: 'Stage',
  brain: {
    init: () => ({ shut: false }),
    tick(self, ctx) {
      hold(self);
      if (!self.state.shut) {
        self.state.shut = true;
        for (let x = TABLE.chute.x0; x <= TABLE.chute.x1; x++) ctx.setTile(full(x), full(TABLE.chute.gateRow), '!');
      }
      if (ctx.tick % 120 === 1) ctx.emit({ kind: 'vfx', id: 'void.arena.install', x: self.x, y: self.y });
    },
  },
  view: BLANK,
};

// ---- Hellfire ----------------------------------------------------------------------------------------------------

/**
 * Hellfire timing (ticks; the user's 0.7 s spacing, the Chaos boon's rise 0.3 s / hold 0.5 s / fade 0.4 s and its
 * 1.5-tile half width, `BOON.chaos`). Each beam's outline shows 0.9 s before it erupts; it hurts while it rises (below
 * its front) and holds; the fade is the view's. Beams land within `near` tiles of Nil (x) when their outline appears.
 */
export const HELLFIRE = { count: 5, every: secs(0.7), tele: secs(0.9), rise: secs(0.3), hold: secs(0.5), fade: secs(0.4), halfWidth: 1.5, near: 3.5, damage: 1 } as const;

/** One beam: its column (full-grid tiles: centre x, the ceiling row `top`, the floor row `base`) and its start tick. */
export interface Beam {
  readonly x: number;
  readonly top: number;
  readonly base: number;
  /** The volley tick its outline appeared. */
  readonly t0: number;
}

export interface VolleyState {
  /** Ticks since the volley began. */
  t: number;
  /** Erupts from the ceiling (the Flip holds). */
  readonly down: boolean;
  readonly beams: Beam[];
}

/** The air column through (x, y): the first solid above and below (full-grid rows; the floor row is the solid's top). */
export function airColumn(ctx: ActorContext, x: number, y: number): { top: number; base: number } {
  const tx = Math.floor(x);
  let ty = Math.floor(y);
  while (ty > 0 && ctx.solid(tx, ty)) ty--;
  let top = ty;
  while (top > 0 && !ctx.solid(tx, top - 1)) top--;
  let base = ty + 1;
  while (base < 400 && !ctx.solid(tx, base)) base++;
  return { top, base };
}

/** Is the beam hurting at volley tick t, and where is its front? Returns [y0, y1] of the burning part, or null. */
export function beamBurn(b: Beam, t: number, down: boolean): readonly [number, number] | null {
  const age = t - b.t0 - HELLFIRE.tele;
  if (age < 0 || age >= HELLFIRE.rise + HELLFIRE.hold) return null;
  const u = Math.min(1, (age + 1) / HELLFIRE.rise);
  const len = (b.base - b.top) * u;
  return down ? [b.top, b.top + len] : [b.base - len, b.base];
}

/** The volley's last tick (its last beam faded). */
export const volleyEnd = (): number => (HELLFIRE.count - 1) * HELLFIRE.every + HELLFIRE.tele + HELLFIRE.rise + HELLFIRE.hold + HELLFIRE.fade;

function volley(id: string, down: boolean): EnemyDef<VolleyState> {
  return {
    ...ghost,
    id,
    name: 'Hellfire',
    brain: {
      init(self) {
        // Out of reach: into the ceiling's frame (nothing can swing at it); the beams carry their own columns.
        self.y = 1.5;
        return { t: 0, down, beams: [] };
      },
      tick(self, ctx) {
        hold(self);
        const s = self.state;
        const t = s.t;
        const H = HELLFIRE;
        if (t % H.every === 0 && s.beams.length < H.count) {
          const p = ctx.player;
          const x = Math.max(ARENA_X0 + H.halfWidth, Math.min(ARENA_X1 - H.halfWidth, p.x + (ctx.rng.next() * 2 - 1) * H.near));
          const col = airColumn(ctx, x, p.y - 0.5);
          s.beams.push({ x, top: col.top, base: col.base, t0: t });
          ctx.emit({ kind: 'cue', id: 'boss.god.hellfire.mark', x, y: down ? col.top : col.base });
        }
        for (const b of s.beams) {
          const age = t - b.t0;
          if (age === H.tele) {
            ctx.emit({ kind: 'cue', id: 'boss.god.hellfire.erupt', x: b.x, y: down ? b.top : b.base });
            ctx.emit({ kind: 'shake', trauma: 0.22 });
            ctx.emit({ kind: 'light', x: b.x, y: (b.top + b.base) / 2, radius: 4, ticks: H.rise + H.hold, color: '#b04cff' });
          }
          const burn = beamBurn(b, t, down);
          if (burn) ctx.attackBox(self, worldBox(self, b.x - H.halfWidth, b.x + H.halfWidth, burn[0], burn[1]), H.damage);
        }
        s.t++;
        if (s.t > volleyEnd()) self.dead = true;
      },
    },
    view: BLANK,
  };
}

export const GOD_HELLFIRE = volley('god-hellfire', false);
export const GOD_HELLFIRE_DOWN = volley('god-hellfire-down', true);

// ---- The burning slab ----------------------------------------------------------------------------------------------

/** The pyre: 2.5 s of kindling (embers, a warning), then the slab scorches (1 heart) and tosses Nil up. */
export const PYRE = { kindle: secs(2.5), hop: -16, hopTicks: 10, damage: 1 } as const;

export interface PyreState {
  t: number;
}

/** The chute's gates are gone (the God's defeat opened them). */
export const chuteOpen = (ctx: ActorContext): boolean => !ctx.solid(full(TABLE.chute.x0), full(TABLE.chute.gateRow));

export const GOD_PYRE: EnemyDef<PyreState> = {
  ...ghost,
  id: 'god-pyre',
  name: 'Pyre',
  brain: {
    init(self) {
      // Inside the slab, out of reach.
      self.y = SLAB_TOP + 2.9;
      return { t: 0 };
    },
    tick(self, ctx) {
      hold(self);
      const s = self.state;
      if (chuteOpen(ctx)) {
        self.dead = true;
        return;
      }
      if (s.t === PYRE.kindle) ctx.emit({ kind: 'cue', id: 'boss.god.pyre', x: self.x, y: SLAB_TOP });
      s.t++;
      if (s.t <= PYRE.kindle) return;
      const p = ctx.player;
      if (!p.onGround || Math.abs(p.y - SLAB_TOP) > 0.2 || p.x < ARENA_X0 || p.x > ARENA_X1) return;
      ctx.attackBox(self, worldBox(self, p.x - 0.6, p.x + 0.6, SLAB_TOP - 1.2, SLAB_TOP), PYRE.damage);
      ctx.push(0, PYRE.hop, PYRE.hopTicks);
    },
  },
  view: BLANK,
};

export const VOID_HAZARDS: readonly EnemyDef<never>[] = [VOID_STAGE, GOD_STAGE, GOD_HELLFIRE, GOD_HELLFIRE_DOWN, GOD_PYRE] as unknown as EnemyDef<never>[];
