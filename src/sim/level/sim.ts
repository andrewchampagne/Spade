/**
 * The level sim (ARCHITECTURE §4.2): `createLevelSim(level, run, reg, seed)` → `step(input)` one tick,
 * read-only `state`, `drainEvents()`, `result`. P2-T04 ships Nil's movement, the seal count and the exit;
 * combat (T06), actors (T07) and the objective kit (T08) grow it. Pure; the view never writes to it.
 */
import type { Registry } from '../../content/registry.ts';
import { RngStreams, hashString, type Rng } from '../../core/rng.ts';
import type { RunState, SimEvent } from '../../schema/index.ts';
import { boxesOverlap, SUB } from '../platformer/collide.ts';
import { BASE_MODS, createPlayer, stepPlayer, teleport, type MoveMods, type PlayerInput, type PlayerState } from '../platformer/controller.ts';
import { FRAME, type BuiltLevel } from './build.ts';

export interface ObjectiveState {
  /** Seals still standing (bearers and nests included). */
  sealsLeft: number;
  /** True once every seal is broken (or the level has none). */
  exitOpen: boolean;
}

export interface LevelState {
  /** Ticks since the level started. */
  tick: number;
  player: PlayerState;
  /** Nil's position (sub-units) at the start of this tick, for render interpolation. */
  readonly prev: { x: number; y: number };
  /** Live seals (index into `level.seals`) still standing. */
  readonly sealsStanding: boolean[];
  objective: ObjectiveState;
}

export interface LevelSim {
  readonly level: BuiltLevel;
  readonly state: LevelState;
  step(input: PlayerInput): void;
  drainEvents(): SimEvent[];
  readonly result: null | 'clear' | 'dead';
  /** Debug: clears every seal and opens the exit. */
  clearSeals(): void;
  /** Debug: moves Nil (interior tiles: centre x, feet y). */
  teleport(x: number, y: number): void;
  /** A hash of the sim state (the determinism test). */
  hash(): number;
}

/** Movement mods from the run's boons (Hermes, Iris, Fūjin; DESIGN_BIBLE §8.2). Fenrir's attack speed lands in T06. */
export function moveModsFor(run: RunState): MoveMods {
  return {
    ...BASE_MODS,
    moveSpeed: run.boons.includes('hermes') ? 1.2 : 1,
    accel: run.boons.includes('hermes') ? 1.15 : 1,
    airJumps: run.boons.includes('iris') ? 1 : 0,
    dash: run.boons.includes('fujin'),
  };
}

export function createLevelSim(level: BuiltLevel, run: RunState, _reg: Registry, seed: number): LevelSim {
  const streams = new RngStreams(seed);
  const _rng: Rng = streams.get(`level:${level.card.id}`);
  void _rng;
  const events: SimEvent[] = [];
  const mods = moveModsFor(run);
  const player = createPlayer(level.dropIn.x, level.dropIn.y);
  const sealsStanding = level.seals.map(() => true);
  const state: LevelState = {
    tick: 0,
    player,
    prev: { x: player.x, y: player.y },
    sealsStanding,
    objective: { sealsLeft: sealsStanding.length, exitOpen: sealsStanding.length === 0 },
  };
  let result: LevelSim['result'] = null;

  const emit = (ev: string): void => {
    events.push({ kind: 'cue', id: `player.${ev.replace(':', '.')}`, x: player.x / SUB, y: player.y / SUB });
  };
  const env = { map: level.map, mods, emit };

  const openExit = (): void => {
    if (state.objective.exitOpen) return;
    state.objective.exitOpen = true;
    events.push({ kind: 'cue', id: 'level.exit-open' });
  };

  return {
    level,
    state,
    get result() {
      return result;
    },
    step(input) {
      if (result) return;
      state.prev.x = player.x;
      state.prev.y = player.y;
      stepPlayer(player, input, env);
      level.map.tick(() => false);
      // Fell out of the world (should not happen inside a frame): back to the drop-in.
      if (player.y > level.h * SUB) teleport(player, level.dropIn.x, level.dropIn.y);
      const e = level.exit;
      const x0 = player.x / SUB;
      const y0 = player.y / SUB;
      if (state.objective.exitOpen && boxesOverlap(x0, y0, x0 + player.w / SUB, y0 + player.h / SUB, e.x, e.y, e.x + e.w, e.y + e.h)) {
        result = 'clear';
        events.push({ kind: 'cue', id: 'level.clear' });
      }
      state.tick++;
    },
    drainEvents() {
      return events.splice(0, events.length);
    },
    clearSeals() {
      sealsStanding.fill(false);
      state.objective.sealsLeft = 0;
      openExit();
    },
    teleport(x, y) {
      teleport(player, x + FRAME, y + FRAME);
      state.prev.x = player.x;
      state.prev.y = player.y;
    },
    hash() {
      return hashString(`${state.tick}|${player.x}|${player.y}|${player.vx.toFixed(6)}|${player.vy.toFixed(6)}|${state.objective.sealsLeft}|${result}`);
    },
  };
}
