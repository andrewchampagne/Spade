/**
 * Breakable props (DESIGN_BIBLE §5.3, §11.1): urns (`urn`, one hit → 2–5 gold from the `loot` stream, a pogo surface)
 * and breakable walls (`%`, secrets): each 4-connected group of `%` cells is one wall that breaks as a whole after
 * 3 hits (cracks show per hit), its cells going to air (`TileMap.breakTile`); the view refreshes the terrain blob
 * around them. Full-grid tiles. Pure.
 */
import type { Rng } from '../../core/rng.ts';
import type { RunState, SimEvent } from '../../schema/index.ts';
import { T, type TileMap } from '../platformer/tilemap.ts';
import { GOLD, OBJECTIVES } from '../tuning.ts';
import type { BuiltLevel } from './build.ts';
import { blobIndex, neighbourMask } from './blob.ts';
import type { HitRegistry } from './hits.ts';
import { payGold } from './seals.ts';

/** Is (x, y) drawn as terrain right now (solid rock, the frame, an unbroken `%`)? Out of bounds counts. */
export function isTerrain(map: TileMap, x: number, y: number): boolean {
  const t = map.get(x, y);
  return t === T.Solid || t === T.Frame || (t === T.Breakable && map.solid(x, y));
}

/**
 * The 47-blob frame a terrain cell needs now (255 for no terrain): the builder's rule on the live map, so the view
 * can refresh the cells around a broken wall or an `ActorContext.setTile` edit (ARCHITECTURE §5.3).
 */
export function blobAt(map: TileMap, x: number, y: number): number {
  const t = map.get(x, y);
  if (t === T.Frame || !isTerrain(map, x, y)) return 255;
  return blobIndex(neighbourMask(x, y, (nx, ny) => isTerrain(map, nx, ny)));
}

export interface UrnRun {
  readonly x: number;
  readonly y: number;
  broken: boolean;
  /** Gold it paid (0 until broken). */
  gold: number;
}

export interface WallRun {
  readonly cells: readonly (readonly [number, number])[];
  hits: number;
  broken: boolean;
}

export interface BreakableHost {
  readonly level: BuiltLevel;
  readonly map: TileMap;
  readonly hits: HitRegistry;
  readonly run: RunState;
  /** The level's `loot` stream (urn gold). */
  readonly rng: Rng;
  event(e: SimEvent): void;
}

/** 4-connected groups of the map's Breakable cells, in row-major order of their first cell. */
export function wallGroups(map: TileMap): [number, number][][] {
  const seen = new Uint8Array(map.w * map.h);
  const out: [number, number][][] = [];
  for (let y = 0; y < map.h; y++)
    for (let x = 0; x < map.w; x++) {
      if (seen[map.idx(x, y)] || map.get(x, y) !== T.Breakable) continue;
      const g: [number, number][] = [];
      const stack: [number, number][] = [[x, y]];
      seen[map.idx(x, y)] = 1;
      while (stack.length) {
        const [cx, cy] = stack.pop()!;
        g.push([cx, cy]);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (!map.inBounds(nx, ny) || seen[map.idx(nx, ny)] || map.get(nx, ny) !== T.Breakable) continue;
          seen[map.idx(nx, ny)] = 1;
          stack.push([nx, ny]);
        }
      }
      out.push(g);
    }
  return out;
}

export class Breakables {
  readonly urns: UrnRun[] = [];
  readonly walls: WallRun[] = [];
  private readonly uids: number[] = [];

  constructor(private readonly host: BreakableHost) {
    const { level, hits } = host;
    for (const e of level.entities) {
      if (e.id !== 'urn' || e.from === 'wave') continue;
      const u: UrnRun = { x: e.x, y: e.y, broken: false, gold: 0 };
      this.urns.push(u);
      const uid = hits.uid();
      this.uids.push(uid);
      // A pot on the floor: the lower ¾ of its cell.
      const box = { x0: e.x + 0.125, y0: e.y + 0.25, x1: e.x + 0.875, y1: e.y + 1 };
      hits.add({ uid, box: () => box, pogo: true, surface: true, alive: () => !u.broken, onHit: () => this.breakUrn(u, uid) });
    }
    for (const cells of wallGroups(host.map)) {
      const w: WallRun = { cells, hits: 0, broken: false };
      this.walls.push(w);
      const uid = hits.uid();
      this.uids.push(uid);
      const box = {
        x0: Math.min(...cells.map((c) => c[0])), y0: Math.min(...cells.map((c) => c[1])),
        x1: Math.max(...cells.map((c) => c[0])) + 1, y1: Math.max(...cells.map((c) => c[1])) + 1,
      };
      hits.add({ uid, box: () => box, pogo: false, alive: () => !w.broken, onHit: () => this.hitWall(w, uid, box) });
    }
  }

  private breakUrn(u: UrnRun, uid: number): { taken: number; killed: boolean } {
    const { host } = this;
    u.broken = true;
    host.hits.remove(uid);
    u.gold = host.rng.intRange(GOLD.urnMin, GOLD.urnMax);
    const x = u.x + 0.5;
    const y = u.y + 0.6;
    host.event({ kind: 'cue', id: 'level.urn', x, y });
    host.event({ kind: 'vfx', id: 'urn.break', x, y });
    payGold(host.run, (e) => host.event(e), u.gold, x, y - 0.4);
    return { taken: 1, killed: true };
  }

  private hitWall(w: WallRun, uid: number, box: { x0: number; y0: number; x1: number; y1: number }): { taken: number; killed: boolean } {
    const { host } = this;
    w.hits++;
    const cx = (box.x0 + box.x1) / 2;
    const cy = (box.y0 + box.y1) / 2;
    if (w.hits < OBJECTIVES.wallHits) {
      host.event({ kind: 'cue', id: 'level.wall', x: cx, y: cy });
      host.event({ kind: 'vfx', id: 'wall.chip', x: cx, y: cy });
      return { taken: 1, killed: false };
    }
    w.broken = true;
    host.hits.remove(uid);
    for (const [x, y] of w.cells) {
      host.map.breakTile(x, y);
      host.event({ kind: 'vfx', id: 'wall.break', x: x + 0.5, y: y + 0.5 });
    }
    host.event({ kind: 'cue', id: 'level.wall.break', x: cx, y: cy });
    host.event({ kind: 'shake', trauma: 0.3 });
    return { taken: 1, killed: true };
  }

  hashString(): string {
    return `${this.urns.map((u) => (u.broken ? u.gold : '-')).join('')}|${this.walls.map((w) => w.hits).join('')}`;
  }
}
