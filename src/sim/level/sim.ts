/**
 * The level sim (ARCHITECTURE §4.2): `createLevelSim(level, run, reg, seed)` → `step(input)` one tick,
 * read-only `state`, `drainEvents()`, `result`. P2-T04 shipped movement, the seal count and the exit; P2-T05 Nil
 * (`nil.ts`: drop-in, hearts, hurt, hazards, death, clips) and hit-stop; combat (T06), actors (T07) and the
 * objective kit (T08) grow it. Pure; the view never writes to it.
 */
import type { Registry } from '../../content/registry.ts';
import { RngStreams, hashString, type Rng } from '../../core/rng.ts';
import type { RunState, SimEvent } from '../../schema/index.ts';
import { boxesOverlap, SUB } from '../platformer/collide.ts';
import { BASE_MODS, createPlayer, pushPlayer, teleport, type MoveMods, type PlayerInput, type PlayerState } from '../platformer/controller.ts';
import { FRAME, type BuiltLevel } from './build.ts';
import { createNil, type NilState, type PoseClip } from './nil.ts';
import { EDGE } from '../../content/core/weapons.ts';
import type { WeaponState } from './combat.ts';
import { addDummy, tickDummies, type DummyState } from './dummy.ts';
import { HitRegistry, overlaps, playerBox, type TileBox } from './hits.ts';
import { registerSeals } from './seals.ts';
import { createMechanics, type Mechanics, type MechanicsState } from './mechanics.ts';
import { createInteractions, type InteractState, type Interactions } from './interact.ts';

export interface ObjectiveState {
  /** Seals still standing (bearers and nests included). */
  sealsLeft: number;
  /** True once every seal is broken (or the level has none). */
  exitOpen: boolean;
}

export interface LevelState {
  /** Ticks since the level started (hit-stop ticks are skipped, not counted). */
  tick: number;
  player: PlayerState;
  /** Nil's level state: phase, clip and frame, flash, invulnerability, safe ground. */
  readonly nil: NilState;
  /** Nil's position (sub-units) at the start of this tick, for render interpolation. */
  readonly prev: { x: number; y: number };
  /** Live seals (index into `level.seals`) still standing. */
  readonly sealsStanding: boolean[];
  objective: ObjectiveState;
  /** Hit-stop ticks left: the sim is frozen (DESIGN_BIBLE §3.3; ARCHITECTURE §3). */
  hitstop: number;
  /** Nil's weapon: the current swing (kind, chain index, tick), the buffer, counters (P2-T06). */
  readonly weapon: WeaponState;
  /** Training dummies (P2-T06). */
  readonly dummies: readonly DummyState[];
  /** Ropes, glowblooms, gusts, tile edits, gravity (P2-T08, `mechanics.ts`). */
  readonly mechanics: MechanicsState;
  /** Interactables on F and the focused one (P2-T08, `interact.ts`). */
  readonly interact: InteractState;
}

export interface LevelSim {
  readonly level: BuiltLevel;
  readonly state: LevelState;
  step(input: PlayerInput): void;
  drainEvents(): SimEvent[];
  readonly result: null | 'clear' | 'dead';
  /** Damage to Nil (DESIGN_BIBLE §3.3): hearts (heavy = 2), knockback away from `fromX` (full-grid tiles). */
  hurt(hearts: number, fromX: number): boolean;
  /** Plays an action clip over movement (interact, drink, casts). */
  pose(clip: PoseClip, ticks?: number): void;
  /** Debug: Nil takes no damage. */
  setGod(on: boolean): void;
  /** Debug: clears every seal and opens the exit. */
  clearSeals(): void;
  /** Debug: moves Nil (interior tiles: centre x, feet y). */
  teleport(x: number, y: number): void;
  /** A hash of the sim state (the determinism test). */
  hash(): number;
  /**
   * The hittable registry (P2-T06): P2-T07 registers actors, P2-T08 urns, walls, nests and bearers. Uids from `hits.uid()`.
   */
  readonly hits: HitRegistry;
  /**
   * An enemy attack on Nil (P2-T07's `ctx.attackBox`, projectiles, contact): if `box` (full-grid tiles) overlaps Nil's
   * hurtbox, he takes `hearts` (heavy 2) with knockback away from `fromX`. Returns true if it hurt him.
   */
  attackNil(box: TileBox, hearts: number, fromX: number): boolean;
  /** Nil's live weapon hitbox (full-grid tiles), or null (the `?hitboxes` overlay). */
  attackBox(): TileBox | null;
  /** Debug and tests: a training dummy standing on (x, feet), interior tiles. */
  spawnDummy(x: number, y: number): void;
  /** The level's mechanics (P2-T08): `windAt`, `setTile`, `flipGravity` back the `ActorContext` seams of the same names. */
  readonly mechanics: Mechanics;
  /** Interactables (P2-T08): the focused one's prompt and shop tooltip, for the UI. */
  readonly interactions: Interactions;
  /** `ctx.push`: pushes Nil (vx, vy tiles/s for `ticks`) without damage; he keeps control. */
  push(vx: number, vy: number, ticks: number): void;
  /** `ctx.flipGravity`: the God's Flip (DESIGN_BIBLE §15.2). */
  flipGravity(inverted: boolean): void;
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

export function createLevelSim(level: BuiltLevel, run: RunState, reg: Registry, seed: number): LevelSim {
  const streams = new RngStreams(seed);
  const _rng: Rng = streams.get(`level:${level.card.id}`);
  void _rng;
  const events: SimEvent[] = [];
  const mods = moveModsFor(run);
  const player = createPlayer(level.dropIn.x, level.dropIn.y);
  const sealsStanding = level.seals.map(() => true);
  const prev = { x: player.x, y: player.y };
  let result: LevelSim['result'] = null;
  let tick = 0;
  let hitstop = 0;
  const hits = new HitRegistry();
  const dummies: DummyState[] = [];
  const pushEvent = (e: SimEvent): void => {
    if (e.kind === 'hitstop') hitstop = Math.max(hitstop, e.ticks);
    events.push(e);
  };

  const mech = createMechanics({ level, reg, hits, player, mods, event: pushEvent });

  const nil = createNil({
    ropes: mech.state.ropes,
    windAt: (x, y) => mech.windAt(x, y),
    map: level.map,
    run,
    player,
    mods,
    hits,
    // ARCHITECTURE §4.3: a weapon id nobody registered plays as the Edge (the view tints it by its suit).
    weapon: reg.weapon(run.weapon) ?? reg.weapon('edge') ?? EDGE,
    rng: streams.get(`combat:${level.card.id}`),
    tick: () => tick,
    event: pushEvent,
    snapPrev() {
      prev.x = player.x;
      prev.y = player.y;
    },
    died() {
      result = 'dead';
    },
  });

  const state: LevelState = {
    get tick() {
      return tick;
    },
    player,
    nil: nil.state,
    prev,
    sealsStanding,
    objective: { sealsLeft: sealsStanding.length, exitOpen: sealsStanding.length === 0 },
    get hitstop() {
      return hitstop;
    },
    weapon: nil.weapon.state,
    dummies,
    mechanics: mech.state,
    get interact() {
      return interactions.state;
    },
  };

  const openExit = (): void => {
    if (state.objective.exitOpen) return;
    state.objective.exitOpen = true;
    events.push({ kind: 'cue', id: 'level.exit-open' });
  };
  const interactions = createInteractions({ level, run, player, streams, event: pushEvent, pose: (c) => nil.pose(c) });
  const sealUids = registerSeals({ level, hits, standing: sealsStanding, objective: state.objective, event: pushEvent, openExit });
  for (const e of level.entities) if (e.id === 'dummy' && e.from !== 'wave') addDummy(hits, dummies, e.x + 0.5, e.y + 1);
  const hurtbox: TileBox = { x0: 0, y0: 0, x1: 0, y1: 0 };

  // Presses that land during hit-stop are delivered on the first tick after it (forgiving inputs, BIBLE §1.2).
  const held = { jump: false, attack: false, dash: false };

  return {
    level,
    state,
    get result() {
      return result;
    },
    step(input) {
      if (result) return;
      if (hitstop > 0) {
        hitstop--;
        held.jump ||= input.jumpPressed;
        held.attack ||= input.attackPressed;
        held.dash ||= input.dashPressed;
        // Frozen means frozen: no interpolation wobble between the last two ticks while stopped.
        prev.x = player.x;
        prev.y = player.y;
        return;
      }
      const inp: PlayerInput = held.jump || held.attack || held.dash
        ? { ...input, jumpPressed: input.jumpPressed || held.jump, attackPressed: input.attackPressed || held.attack, dashPressed: input.dashPressed || held.dash }
        : input;
      held.jump = held.attack = held.dash = false;
      prev.x = player.x;
      prev.y = player.y;
      nil.step(inp);
      tickDummies(dummies);
      interactions.step(inp.interactPressed ?? false, nil.state.phase === 'play');
      mech.step(tick, nil.state.phase === 'play');
      level.map.tick(mech.occupied);
      const e = level.exit;
      const x0 = player.x / SUB;
      const y0 = player.y / SUB;
      if (!result && nil.state.phase === 'play' && state.objective.exitOpen && boxesOverlap(x0, y0, x0 + player.w / SUB, y0 + player.h / SUB, e.x, e.y, e.x + e.w, e.y + e.h)) {
        result = 'clear';
        events.push({ kind: 'cue', id: 'level.clear' });
      }
      tick++;
    },
    drainEvents() {
      return events.splice(0, events.length);
    },
    hurt: (hearts, fromX) => nil.hurt(hearts, fromX),
    pose: (clip, ticks) => nil.pose(clip, ticks),
    setGod(on) {
      nil.state.god = on;
    },
    clearSeals() {
      for (const uid of sealUids) if (uid >= 0) hits.remove(uid);
      sealsStanding.fill(false);
      state.objective.sealsLeft = 0;
      openExit();
    },
    teleport(x, y) {
      teleport(player, x + FRAME, y + FRAME);
      prev.x = player.x;
      prev.y = player.y;
    },
    hash() {
      const n = nil.state;
      return hashString(
        `${tick}|${player.x}|${player.y}|${player.vx.toFixed(6)}|${player.vy.toFixed(6)}|${state.objective.sealsLeft}|${result}|` +
          `${run.hearts}|${n.phase}|${n.clip}|${n.frame}|${n.safeX},${n.safeY}|${hitstop}|` +
          `${nil.weapon.state.swings},${nil.weapon.state.hitsLanded},${nil.weapon.state.chain}|${dummies.map((d) => d.total).join(',')}|` +
          `${player.grav},${player.vine},${player.rope},${player.windVx.toFixed(4)}|${mech.state.ropes.map((r) => r.theta.toFixed(4)).join(',')}`,
      );
    },
    hits,
    attackNil(box, hearts, fromX) {
      if (nil.state.phase !== 'play' || !overlaps(box, playerBox(player, hurtbox))) return false;
      return nil.hurt(hearts, fromX);
    },
    attackBox: () => nil.weapon.activeBox(),
    spawnDummy(x, y) {
      addDummy(hits, dummies, x + FRAME, y + FRAME);
    },
    mechanics: mech,
    interactions,
    push(vx, vy, ticks) {
      pushPlayer(player, vx, vy, ticks);
    },
    flipGravity: (inverted) => mech.flipGravity(inverted),
  };
}
