/**
 * The level validator (ARCHITECTURE §5.4), ported from the demo's macro validator. It runs **the real
 * controller** headless from every standing cell with discretised input macros (walks, jumps of several hold
 * lengths with steering switches, drop-through, pogo off spikes), builds a reachability graph, and iterates to a
 * fixed point (light-bridges open once their glowbloom is reachable). Simplifications: gates open, crumbles and
 * breakables solid, gusts calm, ropes as vines, pursuit ignored. Pure (the registry is passed in).
 *
 * Vines (P2-T08): a cell Nil hangs on is a graph node of its own (`VINE + cell`): from it he climbs a cell up or
 * down, jumps off left or right (three holds, four steering variants) or lets go (S + Space); a macro that catches
 * a vine ends there. Ropes are vines down their length (`prepMap`).
 */
import type { Registry } from '../../content/registry.ts';
import type { EnemyRole } from '../../schema/index.ts';
import { boxesOverlap, SUB } from '../platformer/collide.ts';
import {
  BASE_MODS, createPlayer, slashBox, stepPlayer, touchesHazard, type ControllerEnv, type MoveMods, type PlayerInput, type PlayerState,
} from '../platformer/controller.ts';
import { T, type TileMap } from '../platformer/tilemap.ts';
import { FEEL, MECHANICS } from '../tuning.ts';
import { FRAME, NOOK_H, NOOK_W, type BuiltLevel } from './build.ts';
import { matchPips, pipTolerance } from './pips.ts';

export interface Kit {
  readonly name: string;
  readonly mods: MoveMods;
}

export const KITS: readonly Kit[] = [
  { name: 'base', mods: BASE_MODS },
  { name: 'iris', mods: { ...BASE_MODS, airJumps: 1 } },
  { name: 'fujin', mods: { ...BASE_MODS, dash: true } },
  { name: 'both', mods: { ...BASE_MODS, airJumps: 1, dash: true } },
];

/** DESIGN_BIBLE §6.1: the rank that introduces each role (a level uses only roles at its rank or below). */
export const ROLE_RANK: Readonly<Partial<Record<EnemyRole, number>>> = {
  crawler: 2, flitter: 3, ranged: 4, sentinel: 5, warden: 6, brute: 8, elite: 10, hazard: 2,
};

/** DESIGN_BIBLE §6.1: the threat budget `4 + 3(r − 2)`. */
export function threatBudget(rank: number): number {
  return 4 + 3 * (rank - 2);
}

interface Macro {
  dir: -1 | 0 | 1;
  /** Ticks jump is held; 0 = no jump (walk or fall). */
  hold: number;
  /** Air steering: at tick `switchAt` change dir to `switchTo`. */
  switchAt: number;
  switchTo: -1 | 0 | 1;
  running: boolean;
  drop: boolean;
  pogo: boolean;
  /** Iris: press jump again at this tick (0 = never). */
  airJumpAt: number;
  /** Fūjin: dash at this tick (−1 = never). */
  dashAt: number;
  walk: boolean;
}

function macro(m: Partial<Macro>): Macro {
  return { dir: 0, hold: 0, switchAt: -1, switchTo: 0, running: false, drop: false, pogo: false, airJumpAt: 0, dashAt: -1, walk: false, ...m };
}

const HOLDS = [3, 9, 18, 40];

function buildMacros(kit: MoveMods, pogo: boolean): Macro[] {
  const out: Macro[] = [macro({ dir: -1, walk: true }), macro({ dir: 1, walk: true }), macro({ drop: true })];
  for (const dir of [-1, 0, 1] as const) {
    for (const hold of HOLDS) {
      out.push(macro({ dir, hold }));
      if (dir !== 0) {
        out.push(macro({ dir, hold, running: true }));
        out.push(macro({ dir, hold, switchAt: 14, switchTo: 0 }));
        out.push(macro({ dir, hold, switchAt: 26, switchTo: 0 }));
        out.push(macro({ dir, hold, switchAt: 16, switchTo: (-dir) as -1 | 1 }));
      } else {
        out.push(macro({ dir: 0, hold, switchAt: 20, switchTo: 1 }));
        out.push(macro({ dir: 0, hold, switchAt: 20, switchTo: -1 }));
      }
      if (pogo) out.push(macro({ dir, hold, pogo: true }));
    }
  }
  if (kit.airJumps > 0)
    for (const dir of [-1, 0, 1] as const)
      for (const at of [12, 24, 36]) {
        out.push(macro({ dir, hold: 40, airJumpAt: at }));
        if (dir !== 0) out.push(macro({ dir, hold: 40, airJumpAt: at, running: true }));
      }
  if (kit.dash)
    for (const dir of [-1, 1] as const)
      for (const at of [0, 10, 22]) {
        out.push(macro({ dir, hold: at === 0 ? 0 : 40, dashAt: at }));
        if (kit.airJumps > 0) out.push(macro({ dir, hold: 40, dashAt: at, airJumpAt: at + 18 }));
      }
  return out;
}

/** A macro from a vine node (P2-T08). */
interface VineMacro {
  kind: 'up' | 'down' | 'jump' | 'drop';
  dir: -1 | 0 | 1;
  hold: number;
  switchAt: number;
  switchTo: -1 | 0 | 1;
}

function buildVineMacros(): VineMacro[] {
  const out: VineMacro[] = [
    { kind: 'up', dir: 0, hold: 0, switchAt: -1, switchTo: 0 },
    { kind: 'down', dir: 0, hold: 0, switchAt: -1, switchTo: 0 },
  ];
  for (const dir of [-1, 1] as const) {
    for (const hold of [9, 18, 40]) {
      out.push({ kind: 'jump', dir, hold, switchAt: -1, switchTo: 0 });
      out.push({ kind: 'jump', dir, hold, switchAt: 2, switchTo: 0 });
      out.push({ kind: 'jump', dir, hold, switchAt: 14, switchTo: 0 });
      out.push({ kind: 'jump', dir, hold, switchAt: 16, switchTo: (-dir) as -1 | 1 });
    }
  }
  for (const dir of [-1, 0, 1] as const) out.push({ kind: 'drop', dir, hold: 0, switchAt: -1, switchTo: 0 });
  return out;
}

interface Explore {
  touched: Uint8Array;
  nodes: Set<number>;
  edges: Map<number, Set<number>>;
  exitFrom: Set<number>;
  roots: number[];
}

class Explorer {
  readonly W: number;
  readonly H: number;
  readonly macros: Macro[];
  readonly vineMacros: VineMacro[];
  /** Node ids at or above this are vine cells (`VINE + y * W + x`). */
  readonly VINE: number;
  readonly env: ControllerEnv;
  private readonly inp: PlayerInput = { left: false, right: false, up: false, down: false, jumpPressed: false, jumpHeld: false, attackPressed: false, dashPressed: false };
  private readonly box: [number, number, number, number] = [0, 0, 0, 0];

  constructor(readonly level: BuiltLevel, readonly map: TileMap, readonly mods: MoveMods) {
    this.W = level.w;
    this.H = level.h;
    this.macros = buildMacros(mods, hasSpikes(map));
    this.vineMacros = hasTile(map, T.Vine) ? buildVineMacros() : [];
    this.VINE = this.W * this.H;
    this.env = { map, mods };
  }

  /** A valid standing x for cell (tx, ty) with feet at ty + 1, or null. */
  standX(tx: number, ty: number): number | null {
    for (const f of [0.5, 0.36, 0.64, 0.22, 0.78]) {
      const p = createPlayer(tx + f, ty + 1);
      if (this.validStand(p)) return tx + f;
    }
    return null;
  }

  private validStand(p: PlayerState): boolean {
    const m = this.map;
    const x0 = Math.floor(p.x / SUB);
    const x1 = Math.floor((p.x + p.w - 1) / SUB);
    const y0 = Math.floor(p.y / SUB);
    const y1 = Math.floor((p.y + p.h - 1) / SUB);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (m.solid(x, y)) return false;
    let ground = false;
    for (let x = x0; x <= x1; x++) if (m.solid(x, y1 + 1) || m.oneWay(x, y1 + 1)) ground = true;
    return ground && !touchesHazard(m, p);
  }

  nodeOf(p: PlayerState): number {
    if (p.vine >= 0) return this.VINE + Math.floor((p.y + p.h / 2) / SUB) * this.W + Math.floor((p.x + p.w / 2) / SUB);
    return Math.floor((p.y + p.h - 1) / SUB) * this.W + Math.floor((p.x + p.w / 2) / SUB);
  }

  /** Nil hanging on the vine cell of a vine node, or null. */
  private vinePlayer(node: number): PlayerState | null {
    const c = node - this.VINE;
    const tx = c % this.W;
    const ty = (c - tx) / this.W;
    if (this.map.get(tx, ty) !== T.Vine) return null;
    // The centre somewhere in the cell where the body fits (a vine under a ceiling or over a floor).
    for (const f of [0.5, 0.7, 0.3, 0.9, 0.1]) {
      const p = createPlayer(tx + 0.5, ty + f + FEEL.hitboxH / 2);
      if (overlapsSolidBody(this.map, p)) continue;
      p.vine = tx;
      p.airJumps = this.mods.airJumps;
      p.dashCharges = this.mods.dash ? 1 : 0;
      return p;
    }
    return null;
  }

  /** One macro from a vine node: a climb to the next cell, or a jump or drop off to wherever it lands or grabs. */
  simulateVine(p: PlayerState, m: VineMacro, touched: Uint8Array, out: { exit: boolean }): number {
    const inp = this.inp;
    const start = this.nodeOf(p);
    let still = 0;
    let lastY = p.y;
    for (let t = 0; t < 420; t++) {
      const dir = m.switchAt >= 0 && t >= m.switchAt ? m.switchTo : m.dir;
      const climbing = m.kind === 'up' || m.kind === 'down';
      inp.left = !climbing && dir < 0;
      inp.right = !climbing && dir > 0;
      inp.up = m.kind === 'up';
      inp.down = m.kind === 'down' || (m.kind === 'drop' && t < 3);
      inp.jumpPressed = (m.kind === 'jump' || m.kind === 'drop') && t === 0;
      inp.jumpHeld = m.kind === 'jump' && t < m.hold;
      inp.dashPressed = inp.attackPressed = false;
      stepPlayer(p, inp, this.env);
      this.touch(p, touched);
      if (this.exitTouched(p)) out.exit = true;
      if (touchesHazard(this.map, p) || p.y > this.H * SUB) return -2;
      if (climbing) {
        if (p.vine < 0) return p.grounded ? this.nodeOf(p) : -2;
        const n = this.nodeOf(p);
        if (n !== start) return n;
        still = p.y === lastY ? still + 1 : 0;
        lastY = p.y;
        if (still > 3 || t > 60) return -2;
        continue;
      }
      if (t > 0 && p.vine >= 0) {
        const n = this.nodeOf(p);
        return n === start ? -2 : n;
      }
      if (p.grounded && t > 1) return this.nodeOf(p);
    }
    return -2;
  }

  private touch(p: PlayerState, touched: Uint8Array): void {
    const x0 = Math.max(0, Math.floor(p.x / SUB));
    const x1 = Math.min(this.W - 1, Math.floor((p.x + p.w - 1) / SUB));
    const y0 = Math.max(0, Math.floor(p.y / SUB));
    const y1 = Math.min(this.H - 1, Math.floor((p.y + p.h - 1) / SUB));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) touched[y * this.W + x] = 1;
  }

  private exitTouched(p: PlayerState): boolean {
    const e = this.level.exit;
    const x0 = p.x / SUB;
    const y0 = p.y / SUB;
    return boxesOverlap(x0, y0, x0 + p.w / SUB, y0 + p.h / SUB, e.x, e.y, e.x + e.w, e.y + e.h);
  }

  /** Simulates one macro from a standing player. Returns the landing node, or −2 (none). */
  simulate(p: PlayerState, m: Macro, touched: Uint8Array, out: { exit: boolean }): number {
    const inp = this.inp;
    const startNode = this.nodeOf(p);
    const startCol = Math.floor((p.x + p.w / 2) / SUB);
    let left = false;
    let still = 0;
    let lastX = p.x;
    const maxTicks = m.walk ? 60 : 420;
    for (let t = 0; t < maxTicks; t++) {
      const dir = m.switchAt >= 0 && t >= m.switchAt ? m.switchTo : m.dir;
      inp.left = dir < 0;
      inp.right = dir > 0;
      inp.up = false;
      inp.down = m.drop && t < 3;
      inp.jumpPressed = (m.hold > 0 && t === 0) || (m.drop && t === 0) || (m.airJumpAt > 0 && t === m.airJumpAt);
      inp.jumpHeld = (m.hold > 0 && t < m.hold) || (m.airJumpAt > 0 && t >= m.airJumpAt && t < m.airJumpAt + 24);
      inp.dashPressed = m.dashAt >= 0 && t === m.dashAt;
      inp.attackPressed = false;
      if (m.pogo && !p.grounded && p.vy > 1 && p.attackCooldown === 0) {
        const saved = p.attackDir;
        p.attackDir = 'down';
        const b = slashBox(p, this.box);
        p.attackDir = saved;
        if (slashHitsSpike(this.map, b)) {
          inp.down = true;
          inp.attackPressed = true;
        }
      }
      stepPlayer(p, inp, this.env);
      this.touch(p, touched);
      if (this.exitTouched(p)) out.exit = true;
      if (touchesHazard(this.map, p) || p.y > this.H * SUB) return -2;
      if (p.vine >= 0) return this.nodeOf(p);
      if (!p.grounded) left = true;
      if (m.walk) {
        still = p.x === lastX ? still + 1 : 0;
        lastX = p.x;
        if (still > 12) return -2;
        if (p.grounded && Math.floor((p.x + p.w / 2) / SUB) !== startCol) return this.nodeOf(p);
        if (!p.grounded) return this.fall(p, dir, touched, out, 420);
        continue;
      }
      if (left && p.grounded && t > 1) {
        const n = this.nodeOf(p);
        return n === startNode && !out.exit ? -2 : n;
      }
    }
    return -2;
  }

  /** Keeps steering `dir` with no other input until landing. */
  private fall(p: PlayerState, dir: number, touched: Uint8Array, out: { exit: boolean }, maxTicks: number, steer?: Macro): number {
    const inp = this.inp;
    for (let t = 0; t < maxTicks; t++) {
      const d = steer ? (steer.switchAt >= 0 && t >= steer.switchAt ? steer.switchTo : steer.dir) : dir;
      inp.left = d < 0;
      inp.right = d > 0;
      inp.jumpPressed = inp.jumpHeld = inp.dashPressed = inp.attackPressed = inp.down = false;
      stepPlayer(p, inp, this.env);
      this.touch(p, touched);
      if (this.exitTouched(p)) out.exit = true;
      if (touchesHazard(this.map, p) || p.y > this.H * SUB) return -2;
      if (p.vine >= 0) return this.nodeOf(p);
      if (p.grounded && (steer === undefined || t > 0)) return this.nodeOf(p);
    }
    return -2;
  }

  standingPlayer(node: number): PlayerState | null {
    if (node >= this.VINE) return this.vinePlayer(node);
    const tx = node % this.W;
    const ty = (node - tx) / this.W;
    const x = this.standX(tx, ty);
    if (x === null) return null;
    const p = createPlayer(x, ty + 1);
    p.grounded = true;
    p.coyote = FEEL.coyoteTicks;
    p.airJumps = this.mods.airJumps;
    p.dashCharges = this.mods.dash ? 1 : 0;
    return p;
  }

  explore(): Explore {
    const touched = new Uint8Array(this.W * this.H);
    const nodes = new Set<number>();
    const edges = new Map<number, Set<number>>();
    const exitFrom = new Set<number>();
    const queue: number[] = [];
    const roots: number[] = [];
    const d = this.level.dropIn;
    // The drop-in: fall from the nook steering left, none or right, switching at a few times.
    for (const dir of [-1, 0, 1] as const)
      for (const sw of [0, 20, 45]) {
        const p = createPlayer(d.x, d.y);
        const out = { exit: false };
        const m = macro({ dir: sw === 0 ? dir : 0, switchAt: sw === 0 ? -1 : sw, switchTo: dir });
        const n = this.fall(p, 0, touched, out, 600, m);
        if (n >= 0 && !nodes.has(n)) {
          nodes.add(n);
          queue.push(n);
          roots.push(n);
        }
      }
    for (let qi = 0; qi < queue.length; qi++) {
      const n = queue[qi]!;
      const set = edges.get(n) ?? new Set<number>();
      edges.set(n, set);
      const sp = this.standingPlayer(n);
      if (!sp) continue;
      this.touch(sp, touched);
      if (this.exitTouched(sp)) exitFrom.add(n);
      if (n >= this.VINE) {
        for (const m of this.vineMacros) {
          const out = { exit: false };
          const to = this.simulateVine(this.standingPlayer(n)!, m, touched, out);
          if (out.exit) exitFrom.add(n);
          if (to >= 0 && to !== n) {
            set.add(to);
            if (!nodes.has(to)) {
              nodes.add(to);
              queue.push(to);
            }
          }
        }
        continue;
      }
      for (const m of this.macros) {
        if (m.running && !this.hasRunway(n, m.dir)) continue;
        const p = this.standingPlayer(n)!;
        if (m.running) p.vx = m.dir * FEEL.run * this.mods.moveSpeed;
        const out = { exit: false };
        const to = this.simulate(p, m, touched, out);
        if (out.exit) exitFrom.add(n);
        if (to >= 0 && to !== n) {
          set.add(to);
          if (!nodes.has(to)) {
            nodes.add(to);
            queue.push(to);
          }
        }
      }
    }
    return { touched, nodes, edges, exitFrom, roots };
  }

  private hasRunway(node: number, dir: number): boolean {
    const tx = node % this.W;
    return this.standX(tx - dir, (node - tx) / this.W) !== null;
  }
}

function overlapsSolidBody(map: TileMap, p: PlayerState): boolean {
  for (let y = Math.floor(p.y / SUB); y <= Math.floor((p.y + p.h - 1) / SUB); y++)
    for (let x = Math.floor(p.x / SUB); x <= Math.floor((p.x + p.w - 1) / SUB); x++) if (map.solid(x, y)) return true;
  return false;
}

function hasSpikes(map: TileMap): boolean {
  return hasTile(map, T.Spike);
}

function hasTile(map: TileMap, t: T): boolean {
  for (let i = 0; i < map.tiles.length; i++) if (map.tiles[i] === t) return true;
  return false;
}

function slashHitsSpike(map: TileMap, b: readonly [number, number, number, number]): boolean {
  for (let ty = Math.floor(b[1]); ty <= Math.floor(b[3] - 1e-6); ty++)
    for (let tx = Math.floor(b[0]); tx <= Math.floor(b[2] - 1e-6); tx++) if (map.get(tx, ty) === T.Spike) return true;
  return false;
}

function nearTouched(touched: Uint8Array, W: number, H: number, x: number, y: number, r: number): boolean {
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      const xx = x + dx;
      const yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < W && yy < H && touched[yy * W + xx]) return true;
    }
  return false;
}

/** The validation map: gates open, light-bridges lit for the reached glowblooms, ropes as vines down their length. */
function prepMap(level: BuiltLevel, blooms: ReadonlySet<number>): TileMap {
  const m = level.map.clone();
  for (const [x, y] of level.gates) m.setOpen(x, y, true);
  for (const e of level.entities) {
    if (e.id !== 'rope' || e.from === 'wave') continue;
    const raw = typeof e.props['length'] === 'number' ? e.props['length'] : MECHANICS.ropeDefault;
    const len = Math.max(MECHANICS.ropeMin, Math.min(MECHANICS.ropeMax, Math.round(raw)));
    for (let y = e.y; y < e.y + len; y++) if (m.get(e.x, y) === T.Empty) m.set(e.x, y, T.Vine);
  }
  for (const g of level.bridgeGroups) if (blooms.has(g.glowbloom)) for (const [x, y] of g.cells) m.setLit(x, y, true);
  return m;
}

function exploreFixedPoint(level: BuiltLevel, mods: MoveMods): Explore {
  const blooms = new Set<number>();
  for (let iter = 0; iter < 8; iter++) {
    const ex = new Explorer(level, prepMap(level, blooms), mods).explore();
    let changed = false;
    level.entities.forEach((e, i) => {
      if (e.id === 'glowbloom' && !blooms.has(i) && nearTouched(ex.touched, level.w, level.h, e.x, e.y, 1)) {
        blooms.add(i);
        changed = true;
      }
    });
    if (!changed) return ex;
  }
  return new Explorer(level, prepMap(level, blooms), mods).explore();
}

export interface ValidationReport {
  readonly id: string;
  readonly ok: boolean;
  readonly errors: string[];
  readonly warnings: string[];
  /** Cells touched with the base kit, and with any kit (full-grid, row-major). */
  readonly reachBase: Uint8Array;
  readonly reachAny: Uint8Array;
  readonly nodes: number;
  readonly softlocks: [number, number][];
  /** Per-seal distance to its matched pip spot (number cards). */
  readonly pipDistances: number[] | null;
  readonly threat: { readonly total: number; readonly budget: number } | null;
}

export interface ValidateOptions {
  /** Also explore with Iris/Fūjin to tag optional areas (slower; for the preview). */
  readonly boonKits?: boolean;
}

export function validateLevel(level: BuiltLevel, reg: Registry, opts: ValidateOptions = {}): ValidationReport {
  const errors = [...level.errors];
  const warnings: string[] = [];
  const { def, card, w: W, h: H, iw, ih } = level;
  const rank = card.kind === 'number' ? (card.rank as number) : null;
  const ix = (x: number): number => x - FRAME;
  const nodeCell = (n: number): number => (n >= W * H ? n - W * H : n);

  // ---- shape: nooks left '.', spikes supported, gates on an arena edge
  def.grid.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      const inNook = (c < NOOK_W && r < NOOK_H) || (c >= iw - NOOK_W && r >= ih - NOOK_H);
      if (inNook && ch !== '.') errors.push(`nook cell (${c},${r}) must be '.' (found '${ch}')`);
    });
  });
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (level.map.get(x, y) === T.Spike && !level.map.solid(x, y + 1) && !level.map.solid(x, y - 1) && !level.map.solid(x - 1, y) && !level.map.solid(x + 1, y))
        errors.push(`spike at (${ix(x)},${ix(y)}) has no solid neighbour`);
  for (const [gx, gy] of level.gates) {
    const onEdge = level.arenas.some(({ rect: a }) => {
      const inside = gx >= a.x - 1 && gx <= a.x + a.w && gy >= a.y - 1 && gy <= a.y + a.h;
      const interior = gx > a.x && gx < a.x + a.w - 1 && gy > a.y && gy < a.y + a.h - 1;
      return inside && !interior;
    });
    if (!onEdge) errors.push(`gate at (${ix(gx)},${ix(gy)}) is not on an arena's edge`);
  }
  for (const g of level.bridgeGroups) if (g.glowbloom < 0) errors.push(`light-bridge at (${ix(g.cells[0]![0])},${ix(g.cells[0]![1])}) has no glowbloom`);

  // ---- ids resolve (a fallback is a warning)
  const seenIds = new Set<string>();
  for (const e of level.entities) {
    const info = reg.entityInfo(e.id, e.props);
    if (!info.fallback || seenIds.has(e.id)) continue;
    seenIds.add(e.id);
    warnings.push(info.kind === 'unknown' ? `'${e.id}' is unknown: an inert marker stands in` : `'${e.id}' not registered yet: a ${info.role} placeholder stands in`);
  }

  // ---- seals: exactly N, matched one-to-one to the pip spots
  let pipDistances: number[] | null = null;
  if (rank !== null) {
    const seals = level.seals.map((s) => [ix(s.x) + 0.5, ix(s.y) + 0.5] as [number, number]);
    if (seals.length !== rank) errors.push(`${seals.length} seals; ${card.id} needs exactly ${rank}`);
    else {
      pipDistances = matchPips(seals, level.pipSpots);
      const tol = pipTolerance(iw);
      pipDistances?.forEach((d, i) => {
        const s = level.seals[i]!;
        if (d > tol) errors.push(`seal ${i + 1} at (${ix(s.x)},${ix(s.y)}) is ${d.toFixed(1)} tiles from its pip spot (max ${tol.toFixed(1)})`);
      });
    }
  }
  for (const a of level.arenas)
    if (a.trigger === 'seal' && !level.seals.some((s) => a.sealAt && s.x === a.sealAt.x && s.y === a.sealAt.y))
      errors.push(`arena '${a.id}' triggers on a seal at ${a.sealAt ? `(${ix(a.sealAt.x)},${ix(a.sealAt.y)})` : '(none)'} that isn't there`);

  // ---- setup, budget and roles (number cards; skipped for test levels)
  let threat: ValidationReport['threat'] = null;
  if (rank !== null && !def.test) {
    const enemies = level.entities.map((e) => ({ e, info: reg.entityInfo(e.id, e.props) })).filter(({ info }) => info.kind === 'enemy');
    const total = enemies.reduce((s, { info }) => s + info.threat, 0);
    const budget = threatBudget(rank);
    threat = { total, budget };
    if (total < budget * 0.85 - 1e-9 || total > budget * 1.15 + 1e-9)
      errors.push(`threat ${total} outside ${budget} ±15% [${(budget * 0.85).toFixed(1)}, ${(budget * 1.15).toFixed(1)}]`);
    for (const { e, info } of enemies) {
      const intro = info.role ? ROLE_RANK[info.role] : undefined;
      if (info.role === 'minion' || (intro !== undefined && intro > rank)) errors.push(`'${e.id}' (${info.role}) is not allowed at rank ${rank}`);
    }
    if (rank === 6 && level.seals.filter((s) => s.kind === 'bearer').length !== 3) errors.push('The Hunt: exactly 3 seals ride on Pip-Bearers');
    if (rank === 9 && level.seals.some((s) => s.kind !== 'nest')) errors.push('The Nest: every seal is a nest');
    if (rank === 10) {
      if (level.arenas.length !== 3) errors.push('The Crucible: exactly 3 arenas');
      const last = level.arenas[level.arenas.length - 1]?.waves.at(-1) ?? [];
      if (!last.some((s) => reg.entityInfo(s.enemy, s.role ? { role: s.role } : {}).role === 'elite')) errors.push("The Crucible: the last arena's last wave holds the Elite");
    }
  }

  const empty = new Uint8Array(W * H);
  if (errors.some((e) => e.includes('rows') || e.includes('columns'))) {
    return { id: card.id, ok: false, errors, warnings, reachBase: empty, reachAny: empty, nodes: 0, softlocks: [], pipDistances, threat };
  }

  // ---- reachability with the base kit
  const base = exploreFixedPoint(level, BASE_MODS);
  const touched = base.touched;
  if (base.roots.length === 0) errors.push('the drop-in never lands on standable ground');
  if (base.exitFrom.size === 0) errors.push('the exit is not reachable with the base kit');
  level.seals.forEach((s, i) => {
    const r = s.kind === 'bearer' ? 2 : 1; // a slash reaches the next cell; bearers move
    if (!nearTouched(touched, W, H, s.x, s.y, r)) errors.push(`seal ${i + 1} (${s.kind}) at (${ix(s.x)},${ix(s.y)}) is unreachable`);
  });
  level.arenas.forEach((a) => {
    let any = false;
    for (let y = a.rect.y; y < a.rect.y + a.rect.h && !any; y++) for (let x = a.rect.x; x < a.rect.x + a.rect.w && !any; x++) if (touched[y * W + x]) any = true;
    if (!any) errors.push(`arena '${a.id}' is unreachable`);
  });

  // ---- softlocks: every reached node must still reach the exit
  const softlocks: [number, number][] = [];
  if (base.exitFrom.size > 0) {
    const rev = new Map<number, number[]>();
    for (const [from, tos] of base.edges) for (const to of tos) (rev.get(to) ?? rev.set(to, []).get(to)!).push(from);
    const can = new Set<number>(base.exitFrom);
    const q = [...base.exitFrom];
    for (let qi = 0; qi < q.length; qi++) for (const f of rev.get(q[qi]!) ?? []) if (!can.has(f)) {
      can.add(f);
      q.push(f);
    }
    for (const n of base.nodes) if (!can.has(n)) softlocks.push([ix(nodeCell(n) % W), ix(Math.floor(nodeCell(n) / W))]);
    if (softlocks.length) errors.push(`${softlocks.length} softlock cell(s), e.g. ${softlocks.slice(0, 4).map(([x, y]) => `(${x},${y})`).join(' ')}`);
  }

  // ---- boon kits (optional areas)
  const reachAny = new Uint8Array(touched);
  if (opts.boonKits) for (const kit of KITS.slice(1)) {
    const r = exploreFixedPoint(level, kit.mods);
    for (let i = 0; i < reachAny.length; i++) if (r.touched[i]) reachAny[i] = 1;
  }
  return { id: card.id, ok: errors.length === 0, errors, warnings, reachBase: touched, reachAny, nodes: base.nodes.size, softlocks, pipDistances, threat };
}
