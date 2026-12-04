/**
 * The enemy-test kit (P2-T07). Phase 3 streams' enemy and boss tests use it:
 *   - `actorRig(opts)`: the real `ActorSystem` over a small grid room, with a scripted Nil (move him by writing
 *     `rig.nil`), recorded events, hits on Nil and pushes; `rig.step(n)` is the run-N-ticks harness, `rig.hit()`
 *     lands a hit like Nil's weapon, `rig.hash()` the state hash (determinism tests).
 *   - `fakeContext(opts)`: a bare `ActorContext` that records every call, for brain-only tests.
 *   - `room(w, h, floor)`: a quick grid.
 * Coordinates: the grid is the whole map (no frame), so full-grid tiles = grid cells. Pure (Node).
 */
import core from '../../src/content/core/index.ts';
import { createRegistry } from '../../src/content/registry.ts';
import { hashString, RngStreams } from '../../src/core/rng.ts';
import type { ActorContext, ContentPack, EntityProps, HitInfo, PlayerView, ProjectileSpec, PxBox, RunState, SimEvent } from '../../src/schema/index.ts';
import { ActorSystem, sightClear, type ActorRecord } from '../../src/sim/level/actors.ts';
import { GLYPH_TILE } from '../../src/sim/level/build.ts';
import { HitRegistry, overlaps, pxBoxToTiles, type HitResult, type TileBox } from '../../src/sim/level/hits.ts';
import { TileMap } from '../../src/sim/platformer/tilemap.ts';
import { newRun } from '../../src/sim/run.ts';
import { DECK } from '../../src/sim/tuning.ts';

/** A `w`×`h` room: solid walls left and right, air above row `floor`, solid from `floor` down. */
export function room(w = 40, h = 14, floor = 10): string[] {
  return Array.from({ length: h }, (_, y) => (y >= floor ? '#'.repeat(w) : `#${'.'.repeat(w - 2)}#`));
}

/** A TileMap from terrain glyph rows (ARCHITECTURE §5.2). */
export function gridMap(grid: readonly string[]): TileMap {
  const h = grid.length;
  const w = grid[0]!.length;
  const m = new TileMap(w, h);
  grid.forEach((row, y) => [...row].forEach((ch, x) => m.set(x, y, GLYPH_TILE[ch] ?? GLYPH_TILE['.']!)));
  m.computeSpikeDirs();
  return m;
}

/** Nil's hurtbox (11×21 px) at centre x / feet y. */
export const NIL_BOX: PxBox = { x: -5.5, y: -21, w: 11, h: 21 };

export interface RigOptions {
  /** Terrain rows (default `room()`). */
  readonly grid?: readonly string[];
  /** Packs registered after core (your stream's pack). */
  readonly packs?: readonly ContentPack[];
  readonly seed?: number;
  /** Nil's start (centre x, feet y). Default far right, out of sight (x = w − 3). */
  readonly nil?: { readonly x: number; readonly y: number };
  /** Tier 0–2 (HP multipliers, `DECK.hpMults`). */
  readonly tier?: 0 | 1 | 2;
  /** I-frames after a hit on Nil (ticks; default 120, as in the game). */
  readonly iframes?: number;
}

export interface NilHit {
  readonly tick: number;
  readonly hearts: number;
  readonly fromX: number;
}

export interface ActorRig {
  readonly sys: ActorSystem;
  readonly ctx: ActorContext;
  readonly hits: HitRegistry;
  readonly map: TileMap;
  readonly run: RunState;
  /** Every event since the start (or the last `events.length = 0`), with the tick it happened on. */
  readonly events: (SimEvent & { readonly tick: number })[];
  readonly nilHits: NilHit[];
  readonly pushes: { readonly vx: number; readonly vy: number; readonly ticks: number }[];
  /** The scripted Nil: write x / y (centre, feet) to move him. */
  readonly nil: { -readonly [K in keyof PlayerView]: PlayerView[K] };
  readonly tick: number;
  /** Spawns by id standing at (x, feet). Throws when nothing spawns. */
  spawn(id: string, x: number, y: number, props?: EntityProps): ActorRecord;
  /** Runs n ticks (default 1); `each` runs before every tick. */
  step(n?: number, each?: (tick: number) => void): void;
  /** Lands a hit on an actor through its hittable, as Nil's weapon would (default: 10 damage, a side slash). */
  hit(a: ActorRecord, hit?: Partial<HitInfo>): HitResult;
  /** Events of one kind (optionally for one actor's glints). */
  of<K extends SimEvent['kind']>(kind: K): (Extract<SimEvent, { kind: K }> & { readonly tick: number })[];
  /** A hash of every actor and projectile (and the gold), for determinism tests. */
  hash(): number;
}

export function actorRig(opts: RigOptions = {}): ActorRig {
  const grid = opts.grid ?? room();
  const map = gridMap(grid);
  const reg = createRegistry([core, ...(opts.packs ?? [])]);
  const seed = opts.seed ?? 1;
  const streams = new RngStreams(seed);
  const run = newRun(seed, streams, {});
  run.n = (opts.tier ?? 0) * DECK.tierSize + 1;
  const hits = new HitRegistry();
  const events: (SimEvent & { tick: number })[] = [];
  const nilHits: NilHit[] = [];
  const pushes: { vx: number; vy: number; ticks: number }[] = [];
  const floorY = grid.findIndex((r, y) => y > 0 && r.slice(1, -1).includes('#'));
  const nil = { x: opts.nil?.x ?? map.w - 3, y: opts.nil?.y ?? (floorY > 0 ? floorY : map.h - 1), vx: 0, vy: 0, onGround: true, facing: -1 as 1 | -1, invulnerable: false };
  let tick = 0;
  let iframes = 0;
  const nilBox: TileBox = { x0: 0, y0: 0, x1: 0, y1: 0 };
  const sys = new ActorSystem({
    map, reg, run, hits, rng: streams.get('actors:test'),
    tick: () => tick,
    player: () => ({ ...nil, invulnerable: nil.invulnerable || iframes > 0 }),
    event: (e) => void events.push({ ...e, tick }),
    attackNil(box, hearts, fromX) {
      if (nil.invulnerable || iframes > 0 || !overlaps(box, pxBoxToTiles(nil.x, nil.y, 1, NIL_BOX, nilBox))) return false;
      nilHits.push({ tick, hearts, fromX });
      iframes = opts.iframes ?? 120;
      return true;
    },
    pushNil: (vx, vy, ticks) => void pushes.push({ vx, vy, ticks }),
  });
  const rig: ActorRig = {
    sys, ctx: sys.ctx, hits, map, run, events, nilHits, pushes, nil,
    get tick() {
      return tick;
    },
    spawn(id, x, y, props) {
      const a = sys.spawn(id, x, y, props);
      if (!a) throw new Error(`[actorRig] nothing spawned for '${id}'`);
      return a;
    },
    step(n = 1, each) {
      for (let i = 0; i < n; i++) {
        each?.(tick);
        sys.tick();
        if (iframes > 0) iframes--;
        tick++;
      }
    },
    hit(a, partial = {}) {
      const h = hits.get(a.uid);
      if (!h) throw new Error(`[actorRig] actor ${a.uid} is not hittable`);
      return h.onHit({ damage: 10, source: 'melee', dir: 'side', fromX: nil.x, crit: false, stagger: false, breaksShield: false, ...partial });
    },
    of: (kind) => events.filter((e) => e.kind === kind) as never,
    hash: () => hashString(`${tick}|${run.gold}|${run.hearts}|${sys.hashString()}`),
  };
  return rig;
}

/** What a `fakeContext` recorded. */
export interface FakeLog {
  readonly events: SimEvent[];
  readonly shots: ProjectileSpec[];
  readonly attacks: { readonly box: PxBox; readonly hearts: number }[];
  readonly pushes: { readonly vx: number; readonly vy: number; readonly ticks: number }[];
  readonly spawns: { readonly id: string; readonly x: number; readonly y: number }[];
  readonly tiles: { readonly x: number; readonly y: number; readonly glyph: string; readonly ticks?: number }[];
  readonly flips: boolean[];
}

/**
 * A bare `ActorContext` for brain-only tests: `solid`/`ground`/`sightClear` read the grid, the player is the given
 * object (mutate it), `tick` and the RNG are yours, and every action is recorded in `log`.
 */
export function fakeContext(opts: { grid?: readonly string[]; player?: Partial<PlayerView>; seed?: number; run?: RunState } = {}): {
  ctx: ActorContext & { tick: number };
  player: { -readonly [K in keyof PlayerView]: PlayerView[K] };
  log: FakeLog;
} {
  const map = gridMap(opts.grid ?? room());
  const streams = new RngStreams(opts.seed ?? 1);
  const r = streams.get('actors:fake');
  const player = { x: 10, y: 10, vx: 0, vy: 0, onGround: true, facing: 1 as 1 | -1, invulnerable: false, ...opts.player };
  const log: FakeLog = { events: [], shots: [], attacks: [], pushes: [], spawns: [], tiles: [], flips: [] };
  const ctx = {
    tick: 0,
    rng: { next: () => r.next(), int: (lo: number, hi: number) => r.intRange(lo, hi), chance: (p: number) => r.chance(p), pick: <T>(xs: readonly T[]) => xs[r.int(xs.length)]! },
    player,
    solid: (x: number, y: number) => map.solid(x, y),
    ground: (x: number, y: number) => map.solid(x, y) || map.oneWay(x, y),
    sightClear: (x0: number, y0: number, x1: number, y1: number) => sightClear(map, x0, y0, x1, y1),
    attackBox: (_self: unknown, box: PxBox, hearts: number) => void log.attacks.push({ box, hearts }),
    shoot: (spec: ProjectileSpec) => void log.shots.push(spec),
    push: (vx: number, vy: number, ticks: number) => void log.pushes.push({ vx, vy, ticks }),
    windAt: () => 0,
    spawn: (id: string, x: number, y: number) => void log.spawns.push({ id, x, y }),
    emit: (e: SimEvent) => void log.events.push(e),
    setTile: (x: number, y: number, glyph: string, ticks?: number) => void log.tiles.push({ x, y, glyph, ...(ticks !== undefined ? { ticks } : {}) }),
    flipGravity: (on: boolean) => void log.flips.push(on),
    run: opts.run ?? newRun(1, streams, {}),
  };
  return { ctx, player, log };
}
