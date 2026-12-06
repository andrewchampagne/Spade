/**
 * The level's traversal mechanics (DESIGN_BIBLE §12, §15.2; ARCHITECTURE §4.3; P2-T08): glowblooms and their
 * light-bridges, gust zones (`windAt`, the `ctx.windAt` seam), ropes, the biome's crumble timing and the God's
 * gravity flip (`flipGravity`, Nil's side of `ctx.flipGravity`; `ctx.setTile` is the actor runtime's). Vines, bounce pads, updrafts and
 * one-ways are tiles the controller reads directly. Streams skin these through `BiomeDef.skins`; they never
 * re-implement them. Pure: the view reads `state`, sound and light travel as events.
 */
import type { Registry } from '../../content/registry.ts';
import type { SimEvent } from '../../schema/index.ts';
import { SUB } from '../platformer/collide.ts';
import { GRAVITY, setGravity, type ControllerEnv, type MoveMods, type PlayerState } from '../platformer/controller.ts';
import { createRope, settleRope, type RopeState } from '../platformer/rope.ts';
import type { TileMap } from '../platformer/tilemap.ts';
import { MECHANICS, TICK_HZ } from '../tuning.ts';
import type { BuiltLevel } from './build.ts';
import type { HitRegistry } from './hits.ts';

const DT = 1 / TICK_HZ;

export interface BloomState {
  /** Index into `level.entities`. */
  readonly entity: number;
  /** Full-grid cell. */
  readonly x: number;
  readonly y: number;
  /** Ticks the bloom (and its bridges) stay lit; 0 = dark. */
  lit: number;
  /** Indices into `level.bridgeGroups` it lights. */
  readonly groups: readonly number[];
}

export type GustPhase = 'calm' | 'tell' | 'blow';

export interface GustState {
  /** The zone in full-grid tiles. */
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  /** Push direction. */
  readonly dir: 1 | -1;
  readonly period: number;
  readonly phase: number;
  /** Where the cycle is now (the view draws streaks in `tell` and `blow`). */
  now: GustPhase;
  /** Ticks into the current phase. */
  t: number;
}

export interface MechanicsState {
  readonly ropes: RopeState[];
  readonly blooms: readonly BloomState[];
  readonly gusts: readonly GustState[];
  /** 1 = down, −1 = inverted (Nil and every grounded actor; the actor runtime reads it). */
  gravity: 1 | -1;
}

export interface MechanicsHost {
  readonly level: BuiltLevel;
  readonly reg: Registry;
  readonly hits: HitRegistry;
  readonly player: PlayerState;
  readonly mods: MoveMods;
  event(e: SimEvent): void;
}

export interface Mechanics {
  readonly state: MechanicsState;
  /** The gust acceleration (tiles/s², signed x) at a full-grid point right now (`ctx.windAt`). */
  windAt(x: number, y: number): number;
  /** One tick (after Nil's): bloom timers, gust phases, free ropes. */
  step(tick: number, nilInPlay: boolean): void;
  /** Crumble respawn guard: is a body on this cell? */
  occupied(x: number, y: number): boolean;
  /** `ctx.flipGravity` (the God's Flip, §15.2). */
  flipGravity(inverted: boolean): void;
}

/** Parses a gust zone's props (BIOME_KIT §4: `{ w, h, dir: ±1, period: 480, phase: 0 }`). */
function gustOf(x: number, y: number, props: Readonly<Record<string, unknown>>): GustState {
  const num = (k: string, d: number): number => (typeof props[k] === 'number' ? (props[k] as number) : d);
  return {
    x0: x, y0: y, x1: x + Math.max(1, num('w', 4)), y1: y + Math.max(1, num('h', 4)),
    dir: num('dir', 1) < 0 ? -1 : 1, period: Math.max(MECHANICS.gustTell + MECHANICS.gustBlow, num('period', MECHANICS.gustPeriod)),
    phase: num('phase', 0), now: 'calm', t: 0,
  };
}

function gustPhase(g: GustState, tick: number): [GustPhase, number] {
  const t = (((tick + g.phase) % g.period) + g.period) % g.period;
  if (t < MECHANICS.gustTell) return ['tell', t];
  if (t < MECHANICS.gustTell + MECHANICS.gustBlow) return ['blow', t - MECHANICS.gustTell];
  return ['calm', t - MECHANICS.gustTell - MECHANICS.gustBlow];
}

export function createMechanics(host: MechanicsHost): Mechanics {
  const { level, reg, hits, player } = host;
  const map: TileMap = level.map;
  const biome = reg.biome(level.biome);
  // BIOME_KIT §2: the biome's crumble/dissolve timing for '-' (♠ 0.8 s clouds; ♣ ♦ ♥ 0.5 s ledges).
  if (biome?.crumble) {
    map.crumbleDelay = biome.crumble.delay;
    map.crumbleGone = biome.crumble.gone;
  }
  const lightColor = biome?.light.colors[0] ?? '#fff4c8';

  const ropes: RopeState[] = [];
  const blooms: BloomState[] = [];
  const gusts: GustState[] = [];
  level.entities.forEach((e, i) => {
    if (e.from === 'wave') return;
    if (e.id === 'rope') ropes.push(createRope(e.x, e.y, typeof e.props['length'] === 'number' ? e.props['length'] : MECHANICS.ropeDefault));
    else if (e.id === 'gust') gusts.push(gustOf(e.x, e.y, e.props));
    else if (e.id === 'glowbloom') {
      const groups = level.bridgeGroups.flatMap((g, gi) => (g.glowbloom === i ? [gi] : []));
      blooms.push({ entity: i, x: e.x, y: e.y, lit: 0, groups });
    }
  });

  const setBridges = (b: BloomState, lit: boolean): void => {
    for (const gi of b.groups) for (const [x, y] of level.bridgeGroups[gi]!.cells) map.setLit(x, y, lit);
  };

  // A glowbloom is a hittable pogo surface (a bulb, §3.4): a strike lights it and its bridges for 6 s; re-strike relights.
  for (const b of blooms) {
    const box = { x0: b.x, y0: b.y, x1: b.x + 1, y1: b.y + 1 };
    hits.add({
      uid: hits.uid(),
      box: () => box,
      pogo: true,
      surface: true,
      onHit() {
        const cx = b.x + 0.5;
        const cy = b.y + 0.5;
        b.lit = MECHANICS.bloomTicks;
        setBridges(b, true);
        host.event({ kind: 'cue', id: 'level.glowbloom', x: cx, y: cy });
        host.event({ kind: 'vfx', id: 'glowbloom.lit', x: cx, y: cy });
        host.event({ kind: 'light', x: cx, y: cy, radius: MECHANICS.bloomRadius, ticks: MECHANICS.bloomTicks, color: lightColor });
        return { taken: 1, killed: false };
      },
    });
  }

  const state: MechanicsState = { ropes, blooms, gusts, gravity: 1 };
  const env: ControllerEnv = { map, mods: host.mods, ropes };

  return {
    state,
    windAt(x, y) {
      let a = 0;
      for (const g of gusts) if (g.now === 'blow' && x >= g.x0 && x < g.x1 && y >= g.y0 && y < g.y1) a += g.dir * MECHANICS.gustAccel;
      return a;
    },
    step(tick, nilInPlay) {
      for (const b of blooms) {
        if (b.lit > 0 && --b.lit === 0) setBridges(b, false);
      }
      for (const g of gusts) {
        const [now, t] = gustPhase(g, tick);
        if (now === 'tell' && g.now !== 'tell') host.event({ kind: 'cue', id: 'level.gust', x: (g.x0 + g.x1) / 2, y: (g.y0 + g.y1) / 2 });
        g.now = now;
        g.t = t;
      }
      // A hazard respawn or a death lets go of the rope (the controller only runs in play).
      if (!nilInPlay && player.rope >= 0) {
        const r = ropes[player.rope];
        if (r) r.held = false;
        player.rope = -1;
      }
      if (!nilInPlay) player.vine = player.ladder = -1;
      for (const r of ropes) settleRope(r, GRAVITY, DT);
    },
    occupied(x, y) {
      const p = player;
      return p.x < (x + 1) * SUB && p.x + p.w > x * SUB && p.y < (y + 1) * SUB && p.y + p.h > y * SUB;
    },
    flipGravity(inverted) {
      const g: 1 | -1 = inverted ? -1 : 1;
      if (state.gravity === g) return;
      state.gravity = g;
      setGravity(player, env, inverted);
      host.event({ kind: 'cue', id: 'level.flip' });
      host.event({ kind: 'shake', trauma: MECHANICS.flipTrauma });
    },
  };
}
