/**
 * The level validator (ARCHITECTURE §5.4), ported from the demo's macro validator. It runs **the real
 * controller** headless from every standing cell with discretised input macros (walks, jumps of several hold
 * lengths with steering switches, drop-through, pogo off spikes), builds a reachability graph, and iterates to a
 * fixed point (light-bridges open once their glowbloom is reachable). Simplifications: gates open, crumbles and
 * breakables solid, gusts calm, ropes as vines, pursuit ignored. Pure (the registry is passed in).
 *
 * Vines (P2-T08): a cell Nil hangs on is a graph node of its own (`VINE + cell`): from it he climbs a cell up or
 * down, jumps off left or right (three holds, four steering variants) or lets go (S + Space); a macro that catches
 * a vine ends there. Ropes are vines down their length (`prepMap`). Ladders ('H', 2026-12-05) are nodes the same
 * way, taken from a standing node by W (at the foot or anywhere along it) or S (standing on its top); climbing past
 * the top stands on it. Mid-air ladder grabs (a jump with W held) are not searched.
 *
 * P2-T16.3: free layouts (size bucket, shape tag, the seal spread rule, S/E from the builder), rolled spawns (a slot's
 * roles by rank, the mob share, the threat budget over seeds 1–32: `rollThreat`) and the suit's theme variety
 * (`themeErrors`). The printed-pip-spot rule is gone.
 */
import { THREAT_COST } from '../../content/roster.ts';
import type { Registry } from '../../content/registry.ts';
import type { CardInfo, EnemyRole, EntityProps, LevelDef, ShapeArchetype } from '../../schema/index.ts';
import { boxesOverlap, SUB } from '../platformer/collide.ts';
import {
  BASE_MODS, createPlayer, slashBox, stepPlayer, touchesHazard, type ControllerEnv, type MoveMods, type PlayerInput, type PlayerState,
} from '../platformer/controller.ts';
import { T, type TileMap } from '../platformer/tilemap.ts';
import { FEEL, MECHANICS } from '../tuning.ts';
import { buildLevel, FRAME, NOOK_H, NOOK_W, type BuildOptions, type BuiltLevel } from './build.ts';
import { sealSpreadErrors } from './pips.ts';
import { MOB, mobRoles, spawnRng } from './roll.ts';
import { airCells, bucketFor, FREE_MIN } from './size.ts';

export interface Kit {
  readonly name: string;
  readonly mods: MoveMods;
}

export const KITS: readonly Kit[] = [
  // The base kit dashes (the user, 2026-12-05: the dash is everyone's); Iris adds the double jump.
  { name: 'base', mods: BASE_MODS },
  { name: 'iris', mods: { ...BASE_MODS, airJumps: 1 } },
];

/** DESIGN_BIBLE §6.1: the rank that introduces each role (a level uses only roles at its rank or below). */
export const ROLE_RANK: Readonly<Partial<Record<EnemyRole, number>>> = {
  crawler: 2, flitter: 3, ranged: 4, sentinel: 5, warden: 6, brute: 8, elite: 10, hazard: 2,
};

/** DESIGN_BIBLE §6.1: the threat budget `4 + 3(r − 2)`. */
export function threatBudget(rank: number): number {
  return 4 + 3 * (rank - 2);
}

/** The budget's tolerances over rolled builds: the mean within ±15%, every roll within ±35%. */
export const BUDGET_TOLERANCE = { mean: 0.15, roll: 0.35 } as const;

/** Seeds `rollThreat` builds a level with (1..32). */
export const ROLL_SEEDS = 32;

/** One authored spawn slot in a def: a `mob` slot (its roles) or a fixed id. */
interface Slot {
  readonly mob: boolean;
  readonly id: string;
  readonly roles: readonly string[];
  readonly props: EntityProps;
  readonly where: string;
}

/** Every placement in a def (grid legend letters, `entities`, arena spawns), before the roll. */
function defSlots(def: LevelDef): Slot[] {
  const out: Slot[] = [];
  const add = (id: string, props: EntityProps, where: string): void => {
    out.push({ mob: id === MOB, id, roles: id === MOB ? mobRoles(props['role']) : [], props, where });
  };
  def.grid.forEach((row, r) =>
    [...row].forEach((ch, c) => {
      const e = ch === 'P' || ch === 'S' || ch === 'E' ? undefined : def.legend[ch];
      if (e !== undefined) add(typeof e === 'string' ? e : e.id, typeof e === 'string' ? {} : (e.props ?? {}), `(${c},${r})`);
    }),
  );
  for (const e of def.entities ?? []) add(e.id, e.props ?? {}, `(${e.x},${e.y})`);
  for (const a of def.arenas ?? [])
    a.waves.forEach((w, wi) => w.forEach((sp, si) => add(sp.enemy, sp.role ? { role: sp.role } : {}, `arena '${a.id}' wave ${wi + 1} spawn ${si + 1}`)));
  return out;
}

export interface RollReport {
  readonly budget: number;
  readonly mean: number;
  readonly min: number;
  readonly max: number;
  readonly errors: string[];
}

/**
 * The threat budget over rolled builds (P2-T16.3): builds the level with `spawnRng(seed, card.id)` for seeds 1–32;
 * the mean must sit within ±15% of `4 + 3(r − 2)` and every roll within ±35%. Number cards (any level, test or not).
 */
export function rollThreat(def: LevelDef, card: CardInfo, reg: Registry, opts: Omit<BuildOptions, 'rng'> = {}, seeds = ROLL_SEEDS): RollReport {
  const budget = threatBudget(card.rank as number);
  const totals: number[] = [];
  for (let seed = 1; seed <= seeds; seed++) {
    const built = buildLevel(def, card, { ...opts, rng: spawnRng(seed, card.id) });
    totals.push(built.entities.reduce((s, e) => {
      const info = reg.entityInfo(e.id, e.props);
      return s + (info.kind === 'enemy' ? info.threat : 0);
    }, 0));
  }
  const mean = totals.reduce((a, b) => a + b, 0) / totals.length;
  const min = Math.min(...totals);
  const max = Math.max(...totals);
  const errors: string[] = [];
  const lo = (k: number): number => budget * (1 - k);
  const hi = (k: number): number => budget * (1 + k);
  if (mean < lo(BUDGET_TOLERANCE.mean) - 1e-9 || mean > hi(BUDGET_TOLERANCE.mean) + 1e-9)
    errors.push(`mean threat ${mean.toFixed(2)} (seeds 1–${seeds}) outside ${budget} ±15% [${lo(BUDGET_TOLERANCE.mean).toFixed(1)}, ${hi(BUDGET_TOLERANCE.mean).toFixed(1)}]`);
  const bad = totals.map((t, i) => [t, i + 1] as const).filter(([t]) => t < lo(BUDGET_TOLERANCE.roll) - 1e-9 || t > hi(BUDGET_TOLERANCE.roll) + 1e-9);
  if (bad.length)
    errors.push(`threat outside ${budget} ±35% [${lo(BUDGET_TOLERANCE.roll).toFixed(1)}, ${hi(BUDGET_TOLERANCE.roll).toFixed(1)}] on ${bad.length} seed(s), e.g. seed ${bad[0]![1]}: ${bad[0]![0]}`);
  return { budget, mean, min, max, errors };
}

/**
 * A suit's theme variety (P2-T16.3, DESIGN_BIBLE §5): its authored (non-test) number levels never repeat a shape on
 * two consecutive ranks, and once all nine are authored they use at least 6 different shapes.
 */
export function themeErrors(suit: string, levels: readonly { readonly rank: number; readonly shape: ShapeArchetype | undefined }[]): string[] {
  const errors: string[] = [];
  const byRank = new Map(levels.map((l) => [l.rank, l.shape]));
  for (let r = 2; r < 10; r++) {
    const a = byRank.get(r);
    if (a !== undefined && a === byRank.get(r + 1)) errors.push(`${suit}: ranks ${r} and ${r + 1} share the shape '${a}'`);
  }
  if (levels.length >= 9) {
    const shapes = new Set(levels.map((l) => l.shape).filter(Boolean));
    if (shapes.size < 6) errors.push(`${suit}: the nine number levels use ${shapes.size} shapes (at least 6)`);
  }
  return errors;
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
  /** Dash at this tick (−1 = never). */
  dashAt: number;
  walk: boolean;
  /** Ladders: hold W (−1) or S (1) from standing to take one. */
  climb: -1 | 0 | 1;
}

function macro(m: Partial<Macro>): Macro {
  return { dir: 0, hold: 0, switchAt: -1, switchTo: 0, running: false, drop: false, pogo: false, airJumpAt: 0, dashAt: -1, walk: false, climb: 0, ...m };
}

const HOLDS = [3, 9, 18, 40];

function buildMacros(kit: MoveMods, pogo: boolean, ladders = false): Macro[] {
  const out: Macro[] = [macro({ dir: -1, walk: true }), macro({ dir: 1, walk: true }), macro({ drop: true })];
  if (ladders) out.push(macro({ climb: -1 }), macro({ climb: 1 }));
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
    const ladders = hasTile(map, T.Ladder);
    this.macros = buildMacros(mods, hasSpikes(map), ladders);
    this.vineMacros = hasTile(map, T.Vine) || ladders ? buildVineMacros() : [];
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
    if (p.vine >= 0 || p.ladder >= 0) return this.VINE + Math.floor((p.y + p.h / 2) / SUB) * this.W + Math.floor((p.x + p.w / 2) / SUB);
    return Math.floor((p.y + p.h - 1) / SUB) * this.W + Math.floor((p.x + p.w / 2) / SUB);
  }

  /** Is a vine node's cell a vine or a ladder? */
  private climbCell(node: number): boolean {
    const c = node - this.VINE;
    if (c < 0) return false;
    const t = this.map.get(c % this.W, Math.floor(c / this.W));
    return t === T.Vine || t === T.Ladder;
  }

  /** Nil hanging on the vine (or ladder) cell of a vine node, or null. */
  private vinePlayer(node: number): PlayerState | null {
    const c = node - this.VINE;
    const tx = c % this.W;
    const ty = (c - tx) / this.W;
    const tile = this.map.get(tx, ty);
    if (tile !== T.Vine && tile !== T.Ladder) return null;
    // The centre somewhere in the cell where the body fits (a vine under a ceiling or over a floor).
    for (const f of [0.5, 0.7, 0.3, 0.9, 0.1]) {
      const p = createPlayer(tx + 0.5, ty + f + FEEL.hitboxH / 2);
      if (overlapsSolidBody(this.map, p)) continue;
      if (tile === T.Ladder) p.ladder = tx;
      else p.vine = tx;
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
        if (p.vine < 0 && p.ladder < 0) return p.grounded ? this.nodeOf(p) : -2;
        const n = this.nodeOf(p);
        // (Near a ladder's top his centre is over it while his feet are still on it: climb on to the top.)
        if (n !== start && this.climbCell(n)) return n;
        still = p.y === lastY ? still + 1 : 0;
        lastY = p.y;
        if (still > 3 || t > 60) return -2;
        continue;
      }
      if (t > 0 && (p.vine >= 0 || p.ladder >= 0)) {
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
      inp.up = m.climb < 0;
      inp.down = (m.drop && t < 3) || m.climb > 0;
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
      if (p.ladder >= 0) {
        // Taken from its top, the centre is still over it: keep climbing down until it is on a ladder cell.
        if (!this.climbCell(this.nodeOf(p)) && t < 40) continue;
        return this.nodeOf(p);
      }
      if (m.climb !== 0) {
        if (t >= 2) return -2;
        continue;
      }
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
  /** This build's threat and the budget (number cards; the budget itself is checked over rolls by `rollThreat`). */
  readonly threat: { readonly total: number; readonly budget: number } | null;
}

export interface ValidateOptions {
  /** Also explore with Iris to tag optional areas (slower; for the preview). */
  readonly boonKits?: boolean;
}

/**
 * A number level that places a boss (the 7s' limbo, the Shade; the user, 2026-12-12): the boss is its objective, so it
 * has no seals, no rank setup, no rolled threat budget; the exit opens when the boss falls (`sim.ts`).
 */
export function placesBoss(def: LevelDef, reg: Registry): boolean {
  const ids = [...(def.entities ?? []).map((e) => e.id), ...Object.values(def.legend ?? {}).map((v) => (typeof v === 'string' ? v : v.id))];
  return ids.some((id) => reg.boss(id) !== undefined);
}

export function validateLevel(level: BuiltLevel, reg: Registry, opts: ValidateOptions = {}): ValidationReport {
  const errors = [...level.errors];
  const warnings: string[] = [];
  const { def, card, w: W, h: H, iw, ih } = level;
  const rank = card.kind === 'number' ? (card.rank as number) : null;
  const bossRoom = rank !== null && placesBoss(def, reg);
  const ix = (x: number): number => x - FRAME;
  const nodeCell = (n: number): number => (n >= W * H ? n - W * H : n);

  // ---- shape: nooks left '.' (card layout), spikes supported, gates on an arena edge
  if (level.layout === 'card')
    def.grid.forEach((row, r) => {
      [...row].forEach((ch, c) => {
        const inNook = (c < NOOK_W && r < NOOK_H) || (c >= iw - NOOK_W && r >= ih - NOOK_H);
        if (inNook && ch !== '.') errors.push(`nook cell (${c},${r}) must be '.' (found '${ch}')`);
      });
    });
  // ---- free layout (P2-T16.3): the size bucket and the shape tag (not for test levels)
  const bucket = level.layout === 'free' && !def.test ? bucketFor(card) : null;
  if (bucket) {
    const air = airCells(def.grid);
    if (iw < FREE_MIN.w || ih < FREE_MIN.h) errors.push(`grid ${iw}×${ih} is under the ${FREE_MIN.w}×${FREE_MIN.h} minimum`);
    if (iw > bucket.maxW || ih > bucket.maxH) errors.push(`grid ${iw}×${ih} is over the ${bucket.id} bucket's ${bucket.maxW}×${bucket.maxH}`);
    if (air < bucket.minAir || air > bucket.maxAir) errors.push(`${air} air cells outside the ${bucket.id} bucket's ${bucket.minAir}–${bucket.maxAir}`);
  }
  if (rank !== null && level.layout === 'free' && !def.test && !def.shape) errors.push(`a number level sets its shape (ShapeArchetype)`);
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

  // ---- seals: exactly N; in a free level spread out (≥ 5 apart, ≥ 6 from 'S')
  if (rank !== null && !bossRoom && level.seals.length !== rank) errors.push(`${level.seals.length} seals; ${card.id} needs exactly ${rank}`);
  if (bossRoom && level.seals.length) errors.push(`${level.seals.length} seals; a boss room has none (the boss is the objective)`);
  if (level.layout === 'free' && level.seals.length) {
    const startCell = def.grid.some((row) => row.includes('S')) ? ([ix(level.start.x + 1), ix(level.start.y + 2)] as const) : null;
    errors.push(...sealSpreadErrors(level.seals.map((s) => [ix(s.x), ix(s.y)] as const), startCell));
  }
  for (const a of level.arenas)
    if (a.trigger === 'seal' && !level.seals.some((s) => a.sealAt && s.x === a.sealAt.x && s.y === a.sealAt.y))
      errors.push(`arena '${a.id}' triggers on a seal at ${a.sealAt ? `(${ix(a.sealAt.x)},${ix(a.sealAt.y)})` : '(none)'} that isn't there`);

  // ---- mob slots: known roles (every level)
  const slots = defSlots(def);
  for (const s of slots) for (const role of s.roles) if (!(role in THREAT_COST) || role === 'minion') errors.push(`mob at ${s.where}: '${role}' is not a role`);

  // ---- setup, roles, mob share (number cards; skipped for test levels). The budget is `rollThreat`'s (levels:check).
  let threat: ValidationReport['threat'] = null;
  if (rank !== null && !def.test && !bossRoom) {
    const enemies = level.entities.map((e) => ({ e, info: reg.entityInfo(e.id, e.props) })).filter(({ info }) => info.kind === 'enemy');
    threat = { total: enemies.reduce((s, { info }) => s + info.threat, 0), budget: threatBudget(rank) };
    const allowed = new Set(def.allowRoles ?? []);
    for (const { e, info } of enemies) {
      const intro = info.role && !allowed.has(info.role) ? ROLE_RANK[info.role] : undefined;
      if (info.role === 'minion' || (intro !== undefined && intro > rank)) errors.push(`'${e.id}' (${info.role}) is not allowed at rank ${rank}`);
    }
    // A slot's roles must all be introduced at this rank or below (whatever the roll picks).
    for (const s of slots)
      for (const role of s.roles) {
        const intro = allowed.has(role) ? undefined : ROLE_RANK[role as EnemyRole];
        if (intro !== undefined && intro > rank) errors.push(`mob at ${s.where}: '${role}' is not allowed at rank ${rank}`);
      }
    // At least half the enemies come from mob slots (fixed ids are set pieces; hazards and bosses don't count).
    const fixed = slots.filter((s) => {
      if (s.mob) return false;
      const info = reg.entityInfo(s.id, s.props);
      return info.kind === 'enemy' && info.role !== 'hazard';
    }).length;
    const mobs = slots.filter((s) => s.mob).length;
    if (mobs < fixed) errors.push(`${mobs} of ${mobs + fixed} enemies are mob slots; at least half must be`);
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
    return { id: card.id, ok: false, errors, warnings, reachBase: empty, reachAny: empty, nodes: 0, softlocks: [], threat };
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
  return { id: card.id, ok: errors.length === 0, errors, warnings, reachBase: touched, reachAny, nodes: base.nodes.size, softlocks, threat };
}
