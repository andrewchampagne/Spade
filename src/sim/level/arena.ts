/**
 * Arena locks (DESIGN_BIBLE §6.1–§6.2; ranks 4, 8, 10): entering the rect (`trigger: 'enter'`) or breaking its seal
 * (`'seal'`) closes the '!' gates on its edge; the waves spawn in turn, each when the previous is dead, every spawn
 * point glowing 0.6 s first (a `vfx` 'arena.glow' the view draws); the gates open after the last wave. Gates stand
 * open until a lock, and a gate cell Nil or an actor stands in closes once it is clear (nobody is shut in a wall).
 * Space: full-grid tiles. Pure.
 */
import type { EntityProps, SimEvent, SpawnSpec } from '../../schema/index.ts';
import type { PlayerState } from '../platformer/controller.ts';
import { SUB } from '../platformer/collide.ts';
import type { TileMap } from '../platformer/tilemap.ts';
import { OBJECTIVES } from '../tuning.ts';
import type { ActorRecord } from './actors.ts';
import { FRAME, type BuiltArena, type BuiltLevel } from './build.ts';

export type ArenaStage = 'idle' | 'locked' | 'done';

export interface ArenaRun {
  readonly def: BuiltArena;
  stage: ArenaStage;
  /** The wave being fought (0-based) while locked. */
  wave: number;
  /** Ticks since the wave started. */
  t: number;
  /** Spawn specs of this wave already spawned (by index). */
  spawned: boolean[];
  /** Live uids of the wave's enemies. */
  live: number[];
  /** Its gate cells (on or just outside its rect's edge). */
  readonly gates: readonly (readonly [number, number])[];
  /** Gates still waiting to close (someone stood in them). */
  closing: (readonly [number, number])[];
}

export interface ArenaHost {
  readonly level: BuiltLevel;
  readonly map: TileMap;
  readonly player: PlayerState;
  event(e: SimEvent): void;
  /** Spawns an enemy standing at (x, feet), full-grid tiles. */
  spawn(id: string, x: number, y: number, props: EntityProps): ActorRecord | null;
  /** Live actors (gate cells stay open while one stands in them; wave kills). */
  actors(): readonly ActorRecord[];
}

/** Is gate (gx, gy) on, or just outside, the rect's edge (the validator's rule)? */
export function gateOnEdge(gx: number, gy: number, a: { x: number; y: number; w: number; h: number }): boolean {
  const inside = gx >= a.x - 1 && gx <= a.x + a.w && gy >= a.y - 1 && gy <= a.y + a.h;
  const interior = gx > a.x && gx < a.x + a.w - 1 && gy > a.y && gy < a.y + a.h - 1;
  return inside && !interior;
}

const boxHits = (x: number, y: number, x0: number, y0: number, x1: number, y1: number): boolean => x0 < x + 1 && x1 > x && y0 < y + 1 && y1 > y;

export class Arenas {
  readonly list: ArenaRun[];

  constructor(private readonly host: ArenaHost) {
    const { level, map } = host;
    // Gates stand open until their arena locks (the tile map's gates are closed by default).
    for (const [x, y] of level.gates) map.setOpen(x, y, true);
    this.list = level.arenas.map((def) => ({
      def, stage: 'idle', wave: 0, t: 0, spawned: [], live: [], closing: [],
      gates: level.gates.filter(([gx, gy]) => gateOnEdge(gx, gy, def.rect)),
    }));
  }

  /** The locked arena (for the HUD), or null. */
  locked(): ArenaRun | null {
    return this.list.find((a) => a.stage === 'locked') ?? null;
  }

  /** A seal at the full-grid cell (x, y) broke: arenas that trigger on it lock. */
  sealBroke(x: number, y: number): void {
    for (const a of this.list) if (a.stage === 'idle' && a.def.trigger === 'seal' && a.def.sealAt?.x === x && a.def.sealAt.y === y) this.lock(a);
  }

  private lock(a: ArenaRun): void {
    a.stage = 'locked';
    a.closing = [...a.gates];
    this.host.event({ kind: 'cue', id: 'level.gate' });
    this.host.event({ kind: 'shake', trauma: 0.3 });
    this.startWave(a, 0);
  }

  private startWave(a: ArenaRun, w: number): void {
    a.wave = w;
    a.t = 0;
    a.spawned = (a.def.waves[w] ?? []).map(() => false);
    a.live = [];
  }

  private open(a: ArenaRun): void {
    a.stage = 'done';
    a.closing = [];
    for (const [x, y] of a.gates) this.host.map.setOpen(x, y, true);
  }

  /** Debug `clearLevel`: every arena opens and stays open. */
  clearAll(): void {
    for (const a of this.list) if (a.stage !== 'done') this.open(a);
  }

  tick(): void {
    const { host } = this;
    const p = host.player;
    const px0 = p.x / SUB;
    const py0 = p.y / SUB;
    const px1 = (p.x + p.w) / SUB;
    const py1 = (p.y + p.h) / SUB;
    for (const a of this.list) {
      if (a.stage === 'idle' && a.def.trigger === 'enter') {
        const r = a.def.rect;
        if (px0 >= r.x && px1 <= r.x + r.w && py0 >= r.y && py1 <= r.y + r.h) this.lock(a);
      }
      if (a.stage !== 'locked') continue;
      // Close each gate once nobody stands in it.
      for (let i = a.closing.length - 1; i >= 0; i--) {
        const [gx, gy] = a.closing[i]!;
        const blocked = boxHits(gx, gy, px0, py0, px1, py1) ||
          host.actors().some((ac) => !ac.dead && boxHits(gx, gy, ac.x - ac.hitbox.w / 32, ac.y - ac.hitbox.h / 16, ac.x + ac.hitbox.w / 32, ac.y));
        if (blocked) continue;
        host.map.setOpen(gx, gy, false);
        a.closing.splice(i, 1);
      }
      const wave: readonly SpawnSpec[] = a.def.waves[a.wave] ?? [];
      wave.forEach((s, i) => {
        if (a.spawned[i]) return;
        const at = s.delay ?? 0;
        const x = s.x + FRAME + 0.5;
        const y = s.y + FRAME + 1;
        if (a.t === at) {
          host.event({ kind: 'vfx', id: 'arena.glow', x, y });
          host.event({ kind: 'cue', id: 'level.spawn', x, y });
        }
        if (a.t >= at + OBJECTIVES.spawnGlowTicks) {
          a.spawned[i] = true;
          const e = host.spawn(s.enemy, x, y, s.role ? { role: s.role } : {});
          if (e) a.live.push(e.uid);
        }
      });
      a.t++;
      if (a.spawned.every(Boolean)) {
        const actors = host.actors();
        const alive = a.live.some((uid) => actors.some((ac) => ac.uid === uid && !ac.dead && ac.dying === 0));
        if (!alive) {
          if (a.wave + 1 < a.def.waves.length) this.startWave(a, a.wave + 1);
          else {
            this.open(a);
            host.event({ kind: 'cue', id: 'level.gate' });
            host.event({ kind: 'vfx', id: 'arena.clear', x: a.def.rect.x + a.def.rect.w / 2, y: a.def.rect.y + a.def.rect.h / 2 });
          }
        }
      }
    }
  }

  hashString(): string {
    return this.list.map((a) => `${a.stage}${a.wave}:${a.t}:${a.live.join('.')}`).join(',');
  }
}
